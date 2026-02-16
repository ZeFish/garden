/**
 * Iconify - Self-initializing Module
 *
 * Configures Iconify API endpoints for reliable icon loading.
 */
import { initIconify } from "../../iconify.js";

if (typeof window !== "undefined") {
    initIconify();
}
