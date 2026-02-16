/**
 * Image Zoom - Self-initializing Module
 *
 * Automatically enables click-to-zoom on images on load and after navigation.
 */
import { initImageZoom, rescanImages } from "../../image-zoom.js";

if (typeof window !== "undefined") {
    initImageZoom();

    document.addEventListener("astro:after-swap", () => {
        rescanImages();
    });
}
