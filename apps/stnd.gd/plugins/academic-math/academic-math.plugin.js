/**
 * Academic Math Spore
 *
 * Purpose:
 * - Activate KaTeX for notes containing math.
 * - Inject CSS + JS in <head> (no core changes, no shims).
 *
 * Detection (lightweight):
 * - Frontmatter: type: math or math: true
 * - Content markers: $$block$$, $inline$, \frac, \sum, \int, \sqrt
 */

const KAtexVersion = "0.16.9";

const inlineHead = `
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@${KAtexVersion}/dist/katex.min.css">
<script defer src="https://cdn.jsdelivr.net/npm/katex@${KAtexVersion}/dist/katex.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@${KAtexVersion}/dist/contrib/auto-render.min.js"></script>
<script>
(function() {
  const config = {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
      { left: '\\\\[', right: '\\\\]', display: true },
      { left: '\\\\(', right: '\\\\)', display: false }
    ],
    throwOnError: false,
    trust: false
  };

  function ready(fn) {
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      return fn();
    }
    document.addEventListener('DOMContentLoaded', fn, { once: true });
  }

  function init() {
    if (typeof renderMathInElement !== 'function') {
      // KaTeX not yet loaded; retry shortly (max ~1s)
      let attempts = 0;
      const maxAttempts = 8;
      const backoff = () => Math.min(50 * Math.pow(2, attempts), 200);
      const tick = () => {
        if (typeof renderMathInElement === 'function') {
          renderMathInElement(document.body, config);
          return;
        }
        if (attempts++ >= maxAttempts) return;
        setTimeout(tick, backoff());
      };
      tick();
      return;
    }
    renderMathInElement(document.body, config);
  }

  ready(init);
})();
</script>
`;

function containsMath(frontmatter = {}, content = "") {
  if (
    frontmatter.type === "math" ||
    frontmatter.math === true ||
    frontmatter.math === "true"
  ) {
    return true;
  }
  if (typeof content !== "string") return false;
  if (content.includes("$$")) return true;
  if (content.includes("$") && /\$[^$]+\$/m.test(content)) return true;
  const latexMarkers = [
    "\\frac",
    "\\sum",
    "\\int",
    "\\sqrt",
    "\\alpha",
    "\\beta",
    "\\gamma",
    "\\Delta",
  ];
  return latexMarkers.some((m) => content.includes(m));
}

export default {
  id: "academic-math",
  name: "Academic Math",
  description: "Mathematical notation rendering with KaTeX",
  head: [{ inline: inlineHead }],
  press: {
    match: ({ frontmatter, content }) => containsMath(frontmatter, content),
    render: (html) => html, // pass-through; rendering is handled client-side by KaTeX
  },
  metadata: {
    version: "2.0.0",
    tags: ["math", "katex", "latex", "academic"],
  },
};
