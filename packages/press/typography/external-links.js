/**
 * Typography Plugin: External Links
 *
 * Adds `target="_blank"` and `rel="noopener noreferrer"` to any link
 * whose href starts with http:// or https://.
 *
 * @plugin typography-external-links
 * @stage markdown
 */

export function markdownPlugin(md) {
  const defaultLinkOpen =
    md.renderer.rules.link_open ||
    function (tokens, idx, opts, env, self) {
      return self.renderToken(tokens, idx, opts);
    };

  md.renderer.rules.link_open = function (tokens, idx, opts, env, self) {
    const token = tokens[idx];
    const href = token.attrGet("href") || "";
    if (href.startsWith("http://") || href.startsWith("https://")) {
      token.attrSet("target", "_blank");
      token.attrSet("rel", "noopener noreferrer");
    }
    return defaultLinkOpen(tokens, idx, opts, env, self);
  };
}

export const detect = () => true;

export const metadata = {
  name: "External Links",
  id: "typography-external-links",
  description: "Opens external links in a new tab with security attributes",
  version: "1.0.0",
  stage: "markdown",
  priority: 6,
  locale: "all",
};
