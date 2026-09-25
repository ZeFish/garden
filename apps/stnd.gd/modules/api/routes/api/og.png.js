/**
 * OG Image Generator for Standard Garden
 *
 * Generates beautiful, typographic Open Graph images on-the-fly.
 * Uses Satori (via workers-og) to convert HTML/CSS to SVG, then to PNG.
 * Optimized for Cloudflare Workers/Pages.
 *
 * GET /api/og.png?title=Note+Title&theme=technical&author=username&date=2025-01-20
 *
 * NOTE: workers-og uses bare WASM imports that only work in Cloudflare Workers runtime.
 * We use dynamic import to avoid module resolution errors during build/dev.
 */

import Log from "@stnd/log";
/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
  if (!text) return "";

  const htmlEscapeMap = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return text.replace(/[&<>"']/g, (char) => htmlEscapeMap[char]);
}

const log = Log({ scope: "OGImageGenerator" });

export const prerender = false;

// Fallback SVG for when workers-og fails to load (dev/test environments)
const FALLBACK_SVG = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="#f0f0f0"/>
  <text x="600" y="315" font-family="monospace" font-size="48" fill="#333" text-anchor="middle">
    standard::garden
  </text>
</svg>`;

// Theme color mappings (from standard-garden.css)
const THEME_COLORS = {
  international: {
    paper: "#ffffff",
    ink: "#000000",
    signal: "#ff3b30", // International Orange
  },
  technical: {
    paper: "#1a4d7a", // Blueprint Blue
    ink: "#f0f4f8", // Chalk White
    signal: "#ff9500", // Safety Orange
  },
  humanist: {
    paper: "#fdfcf3", // Cream
    ink: "#2b2b2b", // Soft Black
    signal: "#7a5a2e", // Earth / Clay
  },
  editorial: {
    paper: "#ffffff",
    ink: "#111111",
    signal: "#0044cc", // Hyperlink Blue
  },
  academic: {
    paper: "#fffbe9", // Aged Paper
    ink: "#241b10", // Iron Gall Ink
    signal: "#9c392e", // Red Annotation
  },
  gallery: {
    paper: "#ffffff",
    ink: "#666666", // Receded captions
    signal: "#000000",
  },
};

export async function GET({ request, url }) {
  try {
    // In test environments we avoid importing workers-og (it bundles WASM with bare imports
    // that Node cannot resolve in this environment). Return a lightweight SVG fallback to
    // keep pages rendering for Playwright/CI instead of failing noise.
    const isTest =
      typeof process !== "undefined" &&
      (process.env.NODE_ENV === "test" || !!process.env.PLAYWRIGHT_WORKER);
    const isDev =
      typeof process !== "undefined" && process.env.NODE_ENV === "development";
    const isViteDev =
      typeof import.meta !== "undefined" &&
      import.meta.env &&
      import.meta.env.DEV;

    if (isTest || isDev || isViteDev) {
      log.info(
        "OG image generation skipped in test/dev environment; returning fallback SVG",
      );
      return new Response(FALLBACK_SVG, {
        status: 200,
        headers: {
          "Content-Type": "image/svg+xml",
          "Cache-Control": "public, max-age=60",
        },
      });
    }

    // Dynamic import of workers-og to avoid WASM module resolution errors during build.
    // workers-og uses bare WASM imports that only work in Cloudflare Workers runtime.
    const { ImageResponse } = await import("workers-og");

    // Parse query parameters
    const title = url.searchParams.get("title") || "Untitled";
    const theme = url.searchParams.get("theme") || "international";
    const author = url.searchParams.get("author") || "";
    const date = url.searchParams.get("date") || "";

    // Get theme colors
    const colors = THEME_COLORS[theme] || THEME_COLORS.international;

    // Format date if provided
    let formattedDate = "";
    if (date) {
      try {
        const dateObj = new Date(date);
        // Check if date is valid
        if (!isNaN(dateObj.getTime())) {
          formattedDate = dateObj.toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
          });
        }
      } catch (e) {
        // Invalid date format - skip formatting
        formattedDate = "";
      }
    }

    // Determine font family based on theme
    const fontFamily =
      theme === "documentation"
        ? "monospace"
        : theme === "humanist"
          ? "serif"
          : "sans-serif";

    // Determine title size based on length
    const titleSize = title.length > 50 ? "56px" : "72px";

    // Escape user-supplied content to prevent XSS
    const safeTitle = escapeHtml(title);
    const safeAuthor = escapeHtml(author);
    const safeFormattedDate = escapeHtml(formattedDate);

    // Build HTML string for workers-og
    const html = `
      <div style="display: flex; flex-direction: column; width: 100%; height: 100%; background-color: ${colors.paper}; padding: 80px; justify-content: space-between; font-family: ${fontFamily};">
        <div style="display: flex; flex-direction: column; font-size: ${titleSize}; font-weight: ${theme === "international" ? "900" : "700"}; color: ${colors.ink}; line-height: 1.2; letter-spacing: ${theme === "documentation" ? "0.05em" : "normal"};">
          ${safeTitle}
        </div>
        <div style="display: flex; justify-content: space-between; align-items: flex-end; width: 100%;">
          <div style="display: flex; flex-direction: column; gap: 8px;">
            ${safeAuthor ? `<div style="font-size: 28px; color: ${colors.ink}; opacity: 0.7;">@${safeAuthor}</div>` : ""}
            ${safeFormattedDate ? `<div style="font-size: 24px; color: ${colors.ink}; opacity: 0.5;">${safeFormattedDate}</div>` : ""}
          </div>
          <div style="font-size: 48px; color: ${colors.signal}; font-weight: 700; font-family: monospace;">::</div>
        </div>
      </div>
    `;

    // Generate image using workers-og
    return new ImageResponse(html, {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    log.error("Failed to generate OG image", { error, stack: error.stack });

    // Return a graceful fallback response when workers-og fails to load
    // This can happen during dev/build when WASM modules aren't available
    return new Response(FALLBACK_SVG, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=60",
      },
    });
  }
}
