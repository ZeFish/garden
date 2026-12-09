/**
 * Billing's client service, provided to the app through the manifest `store`
 * key and read by others as `inject("billing")`. Callers (the launcher's
 * settings) depend on this name, not on the billing module's actions.
 */
import { actions } from "astro:actions";

export const billing = {
  /**
   * Opens the Stripe Customer Portal for a Paid user, Checkout otherwise.
   * Resolves like an Astro action: `{ data, error }`.
   */
  openPortalOrCheckout: (isPaid) =>
    (isPaid ? actions.createPortalSession : actions.createCheckoutSession)(),
};
