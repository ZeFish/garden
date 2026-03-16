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
  const defaultImageRenderer = md.renderer.rules.image ||
    function (tokens, idx, opts, env, self) {
      return self.renderToken(tokens, idx, opts);
    };

  md.renderer.rules.image = function (tokens, idx, opts, env, self) {
    const token = tokens[idx];
    const src = token.attrGet("src");
    const alt = token.attrGet("alt") || "";

    if (!src) {
      return defaultImageRenderer(tokens, idx, opts, env, self);
    }

    // Generate optimized srcset
    const defaultWidth = 1280;
    const widths = [640, 960, 1280, 1920];
    const imgSrc = cfImage(src, { width: defaultWidth, quality: 85 });
    const srcset = cfImageSrcset(src, { widths, quality: 85 });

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
