/**
 * Billing Module — Perennial tier subscriptions via Stripe.
 *
 * Actions (astro:actions):
 *   createCheckoutSession — Stripe Checkout for the $80/year Paid tier
 *   createPortalSession   — Stripe Customer Portal (manage / cancel)
 *
 * Routes:
 *   POST /api/webhooks/stripe — signature-verified subscription lifecycle
 *                               (flips user.tier paid/free)
 *
 * Setup: docs/stripe-setup.md. Secrets: STRIPE_SECRET_KEY,
 * STRIPE_WEBHOOK_SECRET (wrangler secret put) + STRIPE_PRICE_ID (toml var).
 * Until they are set, the actions return a clear "not configured" error and
 * the webhook answers 503 — the module is safe to ship dormant-but-active.
 */
export default {
  id: "billing",
  name: "Billing",
  description: "Stripe subscriptions for the Paid tier",
  actions: "./actions.ts",
  routes: [
    {
      path: "/api/webhooks/stripe",
      entrypoint: "./routes/api/webhooks/stripe.ts",
    },
  ],
};
