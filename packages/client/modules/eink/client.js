/**
 * E-Ink - Self-initializing Module
 *
 * Auto-detects e-ink displays and applies optimized styling.
 */
import { initEInk } from "../../eink.js";

if (typeof window !== "undefined") {
    initEInk();
}
