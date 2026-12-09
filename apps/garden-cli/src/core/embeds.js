// Notes a note embeds (`![[Other note]]`, `![[Other note#Section]]`,
// `![[Other note#^block]]`). The garden has no such embed, so the copy sent is
// the text with each embed replaced by what it points at. Pure: the caller
// brings a way to read a note.

const EMBED = /!\[\[([^\]\n]+)\]\]/g;
const FILE_EXT = /\.(?!md$)[A-Za-z0-9]{1,8}$/i;

const stripFrontmatter = (t) => String(t).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");

/** Every embed of a note: { start, end, name, part } (`part` is what follows the `#`). */
export function noteEmbeds(content) {
  const found = [];
  for (const m of String(content).matchAll(EMBED)) {
    const [target] = m[1].split("|");
    const [name, ...rest] = target.split("#");
    const clean = name.trim();
    if (!clean || FILE_EXT.test(clean)) continue; // a file, not a note
    found.push({ start: m.index, end: m.index + m[0].length, name: clean.replace(/\.md$/i, ""), part: rest.join("#").trim() });
  }
  return found;
}

/** The lines of a heading and what is under it, up to the next heading of the same or higher level. */
function section(body, heading) {
  const lines = body.split("\n");
  const at = lines.findIndex((l) => /^#{1,6}\s/.test(l) && l.replace(/^#+\s+/, "").trim().toLowerCase() === heading.toLowerCase());
  if (at < 0) return null;
  const level = lines[at].match(/^#+/)[0].length;
  let end = lines.length;
  for (let i = at + 1; i < lines.length; i++) {
    const h = lines[i].match(/^(#{1,6})\s/);
    if (h && h[1].length <= level) {
      end = i;
      break;
    }
  }
  return lines.slice(at, end).join("\n");
}

/** The paragraph that ends with `^id`, without the marker. */
function block(body, id) {
  const marker = new RegExp(`\\s*\\^${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "m");
  const para = body.split(/\n\s*\n/).find((p) => marker.test(p));
  return para ? para.replace(marker, "") : null;
}

/**
 * The note with every embed of a note replaced by its text.
 * `read(name)` returns `{ id, text, mtimeMs }` or null. An embed that cannot be
 * read, that comes back to a note being expanded (a loop), or that is deeper
 * than `maxDepth`, stays as written. `deps` lists what was used, for its dates.
 */
export async function expandEmbeds(content, read, { self = null, maxDepth = 3 } = {}) {
  const deps = [];
  async function walk(text, depth, stack) {
    if (depth >= maxDepth) return text;
    let out = text;
    for (const ref of noteEmbeds(text).reverse()) {
      const hit = await read(ref.name);
      if (!hit || stack.includes(hit.id)) continue;
      let body = stripFrontmatter(hit.text);
      if (ref.part.startsWith("^")) body = block(body, ref.part.slice(1));
      else if (ref.part) body = section(body, ref.part);
      if (body == null) continue; // a section or block that is not there
      deps.push({ name: ref.name, mtimeMs: hit.mtimeMs });
      body = await walk(body, depth + 1, [...stack, hit.id]);
      out = out.slice(0, ref.start) + body.trim() + out.slice(ref.end);
    }
    return out;
  }
  return { content: await walk(content, 0, self ? [self] : []), deps };
}
