// Paths inside a folder of notes: always "/", always relative to the folder.
// Pure string work, so the same rules hold in the terminal and in an editor.

export const dirname = (p) => {
  const i = p.lastIndexOf("/");
  return i < 0 ? "" : p.slice(0, i);
};

export const basename = (p) => p.slice(p.lastIndexOf("/") + 1);

/** Resolve "." and ".." segments and drop empty ones. */
export function normalizePath(p) {
  const out = [];
  for (const seg of String(p).split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") out.pop();
    else out.push(seg);
  }
  return out.join("/");
}

export const joinPath = (...parts) => normalizePath(parts.filter(Boolean).join("/"));

/** The path to `to` as seen from the folder `fromDir` ("../" where needed). */
export function relativePath(fromDir, to) {
  const a = normalizePath(fromDir).split("/").filter(Boolean);
  const b = normalizePath(to).split("/");
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return "../".repeat(a.length - i) + b.slice(i).join("/");
}
