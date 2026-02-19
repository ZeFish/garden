/**
 * Iconify - Self-initializing Module
 *
 * Configures Iconify API endpoints for reliable icon loading.
 */
import { initIconify } from "@stnd/client/iconify.js";

if (typeof window !== "undefined") {
  initIconify();
}
