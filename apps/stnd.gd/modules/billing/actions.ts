/**
 * Billing Actions — Stripe Checkout + Customer Portal.
 *
 * Both actions require an authenticated session (root.user via middleware).
 * Tier flips happen ONLY in the webhook (routes/api/webhooks/stripe.ts) after
 * Stripe confirms payment — never optimistically here.
 */
import { defineAction } from "astro:actions";
import { z } from "zod";
import Log from "@stnd/log";
import { getStripe } from "./stripe-client";

const log = Log({ scope: "billing" });

function requireUser(context: any) {
  const { root } = context.locals;
  if (!root?.user?.raw?.isAuthenticated) {
    throw new Error("Sign in to manage your subscription.");
  }
  return { root, user: root.user.raw };
}

function siteOrigin(context: any): string {
  return new URL(context.request.url).origin;
}

export const actions = {
  createCheckoutSession: defineAction({
    accept: "json",
    handler: async (_input, context) => {
      const { root, user } = requireUser(context);

      if (user.tier === "paid") {
        throw new Error("You are already on the Paid tier.");
      }

      const stripe = getStripe(root.env);
      const priceId = root.env?.STRIPE_PRICE_ID;
      if (!stripe || !priceId) {
        throw new Error("Billing is not configured yet. Try again soon.");
      }

      const origin = siteOrigin(context);
      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        line_items: [{ price: priceId, quantity: 1 }],
        // Reuse the Stripe customer if they subscribed before (re-upgrade
        // path); otherwise let Checkout create one from their email.
        ...(user.stripe_customer_id
          ? { customer: user.stripe_customer_id }
          : { customer_email: user.email }),
        client_reference_id: user.id,
        metadata: { user_id: user.id },
        subscription_data: { metadata: { user_id: user.id } },
        success_url: `${origin}/pro?checkout=success`,
        cancel_url: `${origin}/pro?checkout=cancelled`,
        allow_promotion_codes: true,
      });

      log.info(`Checkout session created for ${user.username || user.id}`);
      return { url: session.url };
    },
  }),

  createPortalSession: defineAction({
    accept: "json",
    handler: async (_input, context) => {
      const { root, user } = requireUser(context);

      if (!user.stripe_customer_id) {
        throw new Error("No subscription found for this account.");
      }

      const stripe = getStripe(root.env);
      if (!stripe) {
        throw new Error("Billing is not configured yet. Try again soon.");
      }

      const session = await stripe.billingPortal.sessions.create({
        customer: user.stripe_customer_id,
        return_url: `${siteOrigin(context)}/pro`,
      });

      return { url: session.url };
    },
  }),

  requestFounderAccess: defineAction({
    accept: "json",
    input: z.object({
      email: z.string().email(),
      note: z.string().max(1000).optional(),
    }),
    handler: async ({ email, note }, context) => {
      const { root } = context.locals;
      const currentUser = root?.user?.raw || root?.garden?.user?.raw;
      const username = currentUser?.username || null;
      const userId = currentUser?.id || null;

      if (root?.db) {
        try {
          await root.db
            .prepare(`
              CREATE TABLE IF NOT EXISTS pro_waitlist (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL,
                user_id TEXT,
                username TEXT,
                note TEXT,
                created_at TEXT DEFAULT (datetime('now'))
              );
            `)
            .run();

          await root.db
            .prepare(`
              INSERT INTO pro_waitlist (email, user_id, username, note)
              VALUES (?, ?, ?, ?);
            `)
            .bind(email, userId, username, note || null)
            .run();

          log.info(`Founder access requested for ${email}`);
        } catch (dbErr) {
          log.error("Failed to persist waitlist row:", dbErr);
        }
      }

      const resendKey = root?.env?.RESEND_API_KEY;
      if (resendKey) {
        try {
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: "Standard Garden <hello@standard.garden>",
              to: ["francisfontaine@gmail.com"],
              subject: `🌱 [Standard Garden] Founder Access Request: ${email}`,
              html: `
                <div style="font-family: sans-serif; line-height: 1.5; color: #222;">
                  <h2>New Founder Cohort Request</h2>
                  <p>A user requested Early Access to Standard Pro ($49/yr rate):</p>
                  <ul>
                    <li><strong>Email:</strong> ${email}</li>
                    ${username ? `<li><strong>Username:</strong> @${username}</li>` : ""}
                    ${note ? `<li><strong>Note:</strong> ${note}</li>` : ""}
                  </ul>
                  <p style="color: #666; font-size: 13px;">Sent from standard.garden/pro</p>
                </div>
              `,
            }),
          });
        } catch (emailErr) {
          log.warn("Failed to notify via Resend:", emailErr);
        }
      }

      return {
        success: true,
        message: "You're on the founder list! We'll reach out to set up your domain and lock in your $49/year rate.",
      };
    },
  }),
};

export default actions;
