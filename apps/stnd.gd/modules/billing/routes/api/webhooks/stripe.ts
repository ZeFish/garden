/**
 * Stripe Webhook — subscription lifecycle → user.tier.
 * POST /api/webhooks/stripe
 *
 * The ONLY place user.tier flips between 'paid' and 'free'. Signature-verified
 * with constructEventAsync (SubtleCrypto — the sync variant throws on Workers).
 *
 * Events (configure exactly these in the Stripe dashboard):
 *   checkout.session.completed     → tier='paid', store customer/subscription ids
 *   customer.subscription.updated  → sync status; active/trialing/past_due stay
 *                                    'paid' (past_due = grace period), terminal
 *                                    statuses drop to 'free'
 *   customer.subscription.deleted  → tier='free', status='canceled'
 *
 * Setup: docs/stripe-setup.md
 */
import Log from "@stnd/log";
import { getStripe } from "../../../stripe-client";

const log = Log({ scope: "stripe-webhook" });

// Statuses that keep the Paid tier. past_due is a grace period — Stripe
// retries the charge; we don't punish a flaky card instantly.
const PAID_STATUSES = new Set(["active", "trialing", "past_due"]);

// subscription_status column CHECK constraint — anything else becomes null.
const VALID_STATUSES = new Set([
  "active",
  "canceled",
  "past_due",
  "trialing",
  "incomplete",
  "incomplete_expired",
  "unpaid",
]);

export async function POST({ request, locals }: any) {
  const { root } = locals;
  if (!root?.db) return json({ error: "Service unavailable" }, 503);

  const stripe = getStripe(root.env);
  const webhookSecret = root.env?.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !webhookSecret) {
    return json({ error: "Billing not configured" }, 503);
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return json({ error: "Missing signature" }, 400);

  let event: any;
  try {
    const body = await request.text();
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      webhookSecret,
    );
  } catch (err: any) {
    log.error("Webhook signature verification failed:", err?.message);
    return json({ error: "Invalid signature" }, 400);
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const userId = session.client_reference_id || session.metadata?.user_id;
        if (!userId) {
          log.warn("checkout.session.completed without user reference");
          break;
        }
        await root.db
          .prepare(
            `UPDATE "user" SET
               tier = 'paid',
               stripe_customer_id = ?,
               stripe_subscription_id = ?,
               subscription_status = 'active',
               subscription_start_date = datetime('now'),
               subscription_end_date = NULL
             WHERE id = ?`,
          )
          .bind(String(session.customer), String(session.subscription), userId)
          .run();
        log.info(`Tier upgraded to paid for user ${userId}`);
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object;
        const status = VALID_STATUSES.has(sub.status) ? sub.status : null;
        const tier = PAID_STATUSES.has(sub.status) ? "paid" : "free";
        const periodEnd = sub.current_period_end
          ? new Date(sub.current_period_end * 1000).toISOString()
          : null;

        const result = await root.db
          .prepare(
            `UPDATE "user" SET
               tier = ?,
               subscription_status = ?,
               subscription_end_date = ?
             WHERE stripe_customer_id = ?`,
          )
          .bind(tier, status, periodEnd, String(sub.customer))
          .run();

        // Fallback: customer not linked yet (webhook raced the checkout one)
        if (!result?.meta?.changes && sub.metadata?.user_id) {
          await root.db
            .prepare(
              `UPDATE "user" SET
                 tier = ?,
                 stripe_customer_id = ?,
                 stripe_subscription_id = ?,
                 subscription_status = ?,
                 subscription_end_date = ?
               WHERE id = ?`,
            )
            .bind(
              tier,
              String(sub.customer),
              String(sub.id),
              status,
              periodEnd,
              sub.metadata.user_id,
            )
            .run();
        }
        log.info(`Subscription ${sub.id} → ${sub.status} (tier: ${tier})`);
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object;
        await root.db
          .prepare(
            `UPDATE "user" SET
               tier = 'free',
               subscription_status = 'canceled',
               subscription_end_date = datetime('now')
             WHERE stripe_customer_id = ?`,
          )
          .bind(String(sub.customer))
          .run();
        log.info(`Subscription deleted for customer ${sub.customer} → free`);
        break;
      }

      default:
        log.info(`Unhandled webhook event: ${event.type}`);
    }
  } catch (err: any) {
    // Return 500 so Stripe retries — their retry schedule is the safety net.
    log.error(`Webhook handler failed for ${event.type}:`, err);
    return json({ error: "Handler error" }, 500);
  }

  return json({ received: true });
}

function json(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
