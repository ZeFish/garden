/**
 * Custom-domain client service, provided through the manifest `store` key and
 * read by others as `inject("customDomain")`. Each method resolves like an
 * Astro action: `{ data, error }`.
 */
import { actions } from "astro:actions";

export const customDomain = {
  get: () => actions.getCustomDomain(),
  set: (domain) => actions.setCustomDomain({ domain }),
  verify: () => actions.verifyCustomDomain(),
  remove: () => actions.removeCustomDomain(),
};
