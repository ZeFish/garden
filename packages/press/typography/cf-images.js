/**
 * Typography Plugin: Cloudflare Image Optimization
 *
 * Overrides the markdown-it image renderer to output optimized srcset attributes
 * using cfImage utilities. Generates responsive images with multiple widths.
 *
 * @plugin typography-cf-images
 * @stage markdown
 */

import { cfImage, cfImageSrcset } from "@stnd/utils";

export function markdownPlugin(md) {
  const defaultImageRenderer =
    md.renderer.rules.image ||
    function (tokens, idx, opts, env, self) {
      return self.renderToken(tokens, idx, opts);
    };

  md.renderer.rules.image = function (tokens, idx, opts, env, self) {
    const token = tokens[idx];
    const src = token.attrGet("src");
    const rawAlt = token.attrGet("alt") || "";
    const alt = rawAlt.split("/").pop() || rawAlt;

    if (!src) {
      return defaultImageRenderer(tokens, idx, opts, env, self);
    }

    // Generate optimized srcset using only the filename (flattened structure)
    // The images will be moved to /assets/vault/ by the app's transformImages pass
    const filename = src.split("/").pop() || src;
    const finalSrc = `/assets/vault/${encodeURIComponent(decodeURIComponent(filename))}`;

    const defaultWidth = 1280;
    const widths = [640, 960, 1280, 1920];
    
    // Check if we are running in development or production.
    const isProd = import.meta.env ? import.meta.env.PROD : process.env.NODE_ENV === "production";
    
    const imgSrc = cfImage(finalSrc, { width: defaultWidth, quality: 85 }, isProd);
    const srcset = cfImageSrcset(finalSrc, { widths, quality: 85 }, isProd);

    // Build img tag with srcset
    const attrs = [
      `src="${imgSrc}"`,
      `alt="${alt}"`,
      srcset ? `srcset="${srcset}"` : null,
      srcset ? `sizes="100vw"` : null,
    ]
      .filter(Boolean)
      .join(" ");

    return `<img ${attrs} />`;
  };
}

export const detect = () => true;

export const metadata = {
  name: "Cloudflare Image Optimization",
  id: "typography-cf-images",
  description:
    "Optimizes image tags with Cloudflare Image Transformations srcset attributes",
  version: "1.0.0",
  stage: "markdown",
  priority: 12, // Before obsidian-images (13) so it can process the rendered output
  locale: "all",
};
