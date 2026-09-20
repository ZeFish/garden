/**
 * Pro Module — Standard Pro subscription showcase.
 *
 * Route:
 *   /pro — marketing/comparison page with upgrade & portal CTAs.
 *
 * Checkout/portal sessions and the Stripe webhook live in `modules/billing`;
 * this module only owns the showcase page itself.
 */
export default {
  id: "pro",
  name: "Pro",
  description: "Standard Pro subscription showcase page.",
  routes: [{ path: "/pro", entrypoint: "routes/pro.astro" }],
};
