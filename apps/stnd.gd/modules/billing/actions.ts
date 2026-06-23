/**
 * Billing Actions — Stripe Checkout + Customer Portal.
 *
 * Both actions require an authenticated session (root.user via middleware).
 * Tier flips happen ONLY in the webhook (routes/api/webhooks/stripe.ts) after
 * Stripe confirms payment — never optimistically here.
 */
import { defineAction } from "astro:actions";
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
        success_url: `${origin}/pricing?checkout=success`,
        cancel_url: `${origin}/pricing?checkout=cancelled`,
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
        return_url: `${siteOrigin(context)}/pricing`,
      });

      return { url: session.url };
    },
  }),
};

export default actions;
