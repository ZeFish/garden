/**
 * Creative p5 Spore
 *
 * Purpose:
 * - Detect notes that include p5.js sketches.
 * - Inject p5.js + local initializer via <head> (no core changes).
 * - Leave rendering to client-side (initializer mounts canvases).
 *
 * Detection (conservative):
 * - Frontmatter: type: sketch OR p5: true
 * - Code fences: ```js p5 or ```p5
 * - Presence of both setup() and draw() in content
 */

const P5_VERSION = "1.7.0";

const headMarkup = `
<link rel="stylesheet" href="/plugins/p5.css">
<script defer src="https://cdn.jsdelivr.net/npm/p5@${P5_VERSION}/lib/p5.min.js"></script>
<script defer src="/plugins/p5-init.js"></script>
`;

function containsP5(frontmatter = {}, content = "") {
  if (
    frontmatter.type === "sketch" ||
    frontmatter.p5 === true ||
    frontmatter.p5 === "true"
  ) {
    return true;
  }

  if (typeof content !== "string") return false;

  if (content.includes("```p5") || content.includes("```js p5")) {
    return true;
  }

  const hasSetup =
    /function\s+setup\s*\(/.test(content) || /const\s+setup\s*=/.test(content);
  const hasDraw =
    /function\s+draw\s*\(/.test(content) || /const\s+draw\s*=/.test(content);

  return hasSetup && hasDraw;
}

export default {
  id: "creative-p5",
  name: "Creative p5",
  description: "Interactive creative coding with p5.js",
  head: [{ inline: headMarkup }],
  press: {
    match: ({ frontmatter, content }) => containsP5(frontmatter, content),
    render: (html) => html, // pass-through; p5-init handles client rendering
  },
  metadata: {
    version: "2.0.0",
    tags: ["creative", "p5js", "generative", "art", "canvas"],
  },
};
