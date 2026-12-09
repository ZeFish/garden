// Files a note embeds: images, and any other attachment. Finding them, telling
// a hosted one from a local one, and rewriting them. Pure: no Node, no I/O.
// The garden names a hosted file by the SHA-256 of its bytes, so two files with
// the same content are the same file, wherever they live.

const WIKI = /!\[\[([^\]\n]+)\]\]/g;
// A plain link to a file ([[doc.pdf]], [[a/b.zip|the plan]]): no `!`, so not an
// embed. It may also be a link to a note whose name ends like an extension
// ([[Node.js]]); the shell tells them apart by whether the file exists.
const WIKILINK = /(?<!!)\[\[([^\]\n]+)\]\]/g;
const MARKDOWN = /!\[([^\]\n]*)\]\(([^)\n]+)\)/g;
// A plain link to a hosted file ([name](…/attachments/<sha>.pdf)): how a
// non-image attachment comes back from the garden.
const LINK = /(?<!!)\[([^\]\n]*)\]\(([^)\n]+)\)/g;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg|avif|bmp|tiff?|heic)$/i;
const HOSTED = /\/attachments\/([0-9a-f]{64})\.([A-Za-z0-9]+)(?:[?#].*)?$/;

/** The SHA-256 in a hosted file's address, or null when it is not one. */
export function hostedHash(target) {
  const m = String(target).match(HOSTED);
  return m ? m[1] : null;
}

/** A target with no scheme (a path), not an address on the web. */
export function isLocalTarget(target) {
  return !/^[a-z][a-z0-9+.-]*:/i.test(target) && !target.startsWith("//") && hostedHash(target) === null;
}

export function isImageName(name) {
  return IMAGE_EXT.test(name);
}

const hasExtension = (name) => /\.[A-Za-z0-9]{1,8}$/.test(name) && !/\.md$/i.test(name);

function decode(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/**
 * Every embedded attachment, in order: { start, end, kind, target, alt, raw }.
 * `![[name.png|alias]]` and `![alt](path "title")` are both found; an embed of a
 * note (`![[Other note]]`) is not an attachment and is left alone.
 */
export function findAttachments(content) {
  const found = [];
  for (const m of content.matchAll(WIKI)) {
    const [name, alias] = m[1].split("|");
    const target = name.split("#")[0].trim();
    if (!hasExtension(target)) continue;
    const label = alias && !/^\d+(x\d+)?$/.test(alias.trim()) ? alias.trim() : target.replace(/^.*\//, "").replace(/\.[^.]+$/, "");
    found.push({ start: m.index, end: m.index + m[0].length, kind: "wiki", target, alt: label, raw: m[0] });
  }
  for (const m of content.matchAll(WIKILINK)) {
    const [name, alias] = m[1].split("|");
    const target = name.split("#")[0].trim();
    if (!hasExtension(target)) continue;
    const label = alias ? alias.trim() : target.replace(/^.*\//, "");
    found.push({ start: m.index, end: m.index + m[0].length, kind: "wikilink", target, alt: label, raw: m[0] });
  }
  for (const m of content.matchAll(MARKDOWN)) {
    let inner = m[2].trim();
    inner = inner.startsWith("<") ? inner.slice(1, inner.indexOf(">")) : inner.split(/\s+/)[0];
    const target = decode(inner);
    if (!hasExtension(target.split(/[?#]/)[0])) continue;
    found.push({ start: m.index, end: m.index + m[0].length, kind: "markdown", target, alt: m[1], raw: m[0] });
  }
  for (const m of content.matchAll(LINK)) {
    const target = m[2].trim().split(/\s+/)[0];
    if (hostedHash(target) === null) continue;
    found.push({ start: m.index, end: m.index + m[0].length, kind: "link", target, alt: m[1], raw: m[0] });
  }
  return found.sort((a, b) => a.start - b.start);
}

/**
 * Rewrite attachments. `fn(ref)` returns the replacement text, or null to keep
 * the reference as written.
 */
export function replaceAttachments(content, fn) {
  let out = content;
  for (const ref of findAttachments(content).reverse()) {
    const next = fn(ref);
    if (next !== null && next !== undefined) out = out.slice(0, ref.start) + next + out.slice(ref.end);
  }
  return out;
}

/** An embed as Markdown at an address: an image, or a link for any other file. */
export function embedAt(ref, url) {
  const label = ref.alt || ref.target.replace(/^.*\//, "");
  // A link stays a link, whatever the file is: `[[photo.png]]` is not an embed.
  return ref.kind !== "wikilink" && isImageName(ref.target.split(/[?#]/)[0]) ? `![${label}](${url})` : `[${label}](${url})`;
}

// What a front matter value can point at: the files a site shows or plays.
// A fixed set on purpose: `permalink: 404.html` has an extension too, and is not a file.
const FRONTMATTER_FILE = /\.(png|jpe?g|gif|webp|svg|avif|ico|bmp|tiff?|heic|pdf|mp3|m4a|wav|mp4|mov|webm)$/i;

/**
 * Rewrite the front matter values that point at a file (garden-favicon,
 * garden-brand, a cover…): `./logo.svg`, `[[logo.svg]]` or a hosted address.
 * Any key does: the CLI names none. `fn({ key, value, target })` returns the new
 * value, or null to keep it. Only the first level is read.
 */
export function mapFrontmatterFiles(content, fn) {
  const m = String(content).match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/);
  if (!m) return content;
  const block = m[2].split("\n").map((line) => {
    const kv = line.match(/^([A-Za-z0-9_-]+):[ \t]*(.+?)[ \t\r]*$/);
    if (!kv) return line;
    const value = kv[2].replace(/^(["'])(.*)\1$/, "$2");
    const target = value.replace(/^!?\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]$/, "$1").trim();
    if (!FRONTMATTER_FILE.test(target.split(/[?#]/)[0])) return line;
    if (!isLocalTarget(target) && hostedHash(target) === null) return line; // an address elsewhere
    const next = fn({ key: kv[1], value, target });
    return next === null || next === undefined ? line : `${kv[1]}: ${next}`;
  });
  return m[1] + block.join("\n") + m[3] + String(content).slice(m[0].length);
}
