import { existsSync, mkdirSync, utimesSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { slugify } from "@stnd/utils";
import { basename, dirname } from "node:path";
import { localizeAttachments } from "./attachments.js";
import { resolveCredentials } from "./publish.js";
import { fileNameForSlug, updateFrontmatter } from "./core/index.js";

// Commands that read or write the account. They need only a way to sign in
// (an API key or a browser login) and the API.


function parseArgs(args) {
  const positional = [];
  const options = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--key" && args[i + 1]) options.key = args[++i];
    else if (a === "--url" && args[i + 1]) options.url = args[++i];
    else if (a === "--out" && args[i + 1]) options.out = args[++i];
    else if (a === "--to" && args[i + 1]) options.to = args[++i];
    else if (a === "--force") options.force = true;
    else if (a === "--json") options.json = true;
    else if (!a.startsWith("-")) positional.push(a);
  }
  return { positional, options };
}

async function api(path, { apiUrl, apiKey, method = "GET" } = {}) {
  const res = await fetch(`${apiUrl}${path}`, {
    method,
    headers: { "x-api-key": apiKey },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      `${method} ${path} failed (${res.status}): ${data.error || res.statusText}`,
    );
  }
  return data;
}

/** garden whoami — which account this key belongs to, and its size. */
export async function runWhoami(args) {
  const { options } = parseArgs(args);
  const { apiKey, apiUrl, source } = resolveCredentials(options);
  const me = await api("/me", { apiUrl, apiKey });
  const how = source === "browser-login" ? "browser login" : "API key";
  console.log(`Account:   @${me.username} (signed in with ${how})`);
  console.log(`Tier:      ${me.tier}`);
  console.log(`Notes:     ${me.notesCount} online`);
  console.log(`Last sync: ${me.lastSync || "never"}`);
}

/** garden list — the notes online for this account. */
export async function runList(args) {
  const { options } = parseArgs(args);
  const { apiKey, apiUrl } = resolveCredentials(options);
  const data = await api("/publish", { apiUrl, apiKey });
  const notes = data.notes || [];
  if (options.json) {
    console.log(JSON.stringify(notes, null, 2));
    return;
  }
  if (notes.length === 0) {
    console.log("No notes online yet. Try `garden push <file.md>`.");
    return;
  }
  for (const n of notes) {
    const when = n.updated_at ? String(n.updated_at).slice(0, 10) : "----------";
    const id = (n.nano_id || "").padEnd(8);
    console.log(`${when}  ${id}  ${String(n.slug).padEnd(40)}  ${n.title || ""}`);
  }
  console.log(`\n${notes.length} note(s)`);
}

/**
 * garden pull <slug> [--out dir] [--force] — write an online note to a local
 * file. Refuses to replace an existing file unless --force. The file takes the
 * online date, so the next push compares like with like.
 */
export async function runPull(args) {
  const { positional, options } = parseArgs(args);
  const slug = positional[0];
  if (!slug) throw new Error("Usage: garden pull <slug> [--out dir] [--force]");

  const { apiKey, apiUrl } = resolveCredentials(options);
  const note = await api(`/publish/${encodeURIComponent(slug)}`, {
    apiUrl,
    apiKey,
  });

  // --to is an exact file (a sync updating a note where it already lives);
  // --out is a folder, where the note takes its name from its slug.
  const path = options.to ? resolve(options.to) : join(resolve(options.out || process.cwd()), fileNameForSlug(slug));
  const fileName = basename(path);
  mkdirSync(dirname(path), { recursive: true });
  if (existsSync(path) && !options.force) {
    throw new Error(
      `Not written: ${fileName} already exists. Use --force to replace it.`,
    );
  }

  // The server keeps the content as it was pushed, before the CLI wrote its
  // own fields back. Restore them so the file keeps its identity.
  const fields = {};
  const index = await api("/publish", { apiUrl, apiKey });
  const entry = (index.notes || []).find((n) => n.slug === slug);
  if (entry?.nano_id) fields["garden-short"] = `https://stnd.gd/${entry.nano_id}`;
  fields.permalink = slug === "~root" ? "/" : slug;
  // Hosted files come down next to the notes, so the folder works offline.
  const withIds = updateFrontmatter(note.content || "", fields);
  const { content: text, downloaded } = await localizeAttachments(withIds, {
    notePath: path,
    folder: join(options.out ? resolve(options.out) : dirname(path), "attachments"),
    apiUrl,
    apiKey,
  });
  if (downloaded) console.log(`Downloaded ${downloaded} attachment(s) to attachments/`);
  writeFileSync(path, text, "utf8");
  if (note.updated_at) {
    const t = new Date(note.updated_at);
    if (Number.isFinite(t.getTime())) utimesSync(path, t, t);
  }
  console.log(`Pulled: ${slug} -> ${path}`);
}

/** garden new "Title" [--out dir] — a local note ready to push. */
export async function runNew(args) {
  const { positional, options } = parseArgs(args);
  const title = positional.join(" ").trim();
  if (!title) throw new Error('Usage: garden new "Title" [--out dir]');

  const outDir = resolve(options.out || process.cwd());
  mkdirSync(outDir, { recursive: true });
  const path = join(outDir, `${slugify(title)}.md`);
  if (existsSync(path) && !options.force) {
    throw new Error(`Not created: ${path} already exists.`);
  }
  const today = new Date().toISOString().slice(0, 10);
  writeFileSync(
    path,
    `---\ntitle: ${title}\ncreated: ${today}\n---\n\n# ${title}\n`,
    "utf8",
  );
  console.log(`Created: ${path}`);
}
