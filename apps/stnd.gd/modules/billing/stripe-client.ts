/**
 * Stripe client factory for the Workers runtime.
 *
 * Uses the fetch-based HTTP client (the Node http client doesn't exist in
 * Workers). Returns null when STRIPE_SECRET_KEY isn't set so callers can
 * degrade gracefully — billing simply reads as "not configured".
 */
import Stripe from "stripe";

export function getStripe(env: any): Stripe | null {
  const key = env?.STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key, {
    httpClient: Stripe.createFetchHttpClient(),
  });
}
