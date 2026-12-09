import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { createEngine, createGardenClient } from "./engine/index.js";
import { createNodeFolder } from "./node-folder.js";
import {
  extractShortId,
  missingDates,
  parseFrontmatter,
  publishState,
  resolveNoteSlug,
  updateFrontmatter,
} from "./core/index.js";
import { readCredentials } from "./login.js";

const slash = (p) => p.split("\\").join("/");
const DEFAULT_API_URL = "https://standard.garden/api";

/**
 * Resolve how to sign in. Two ways only:
 *   1. an API key: --key, or STANDARD_GARDEN_API_KEY / STND_API_KEY;
 *   2. a browser login saved by `garden login` on this computer.
 * An explicit key always wins over a saved login.
 */
export function resolveCredentials(options = {}) {
  let apiKey =
    options.key ||
    process.env.STANDARD_GARDEN_API_KEY ||
    process.env.STND_API_KEY ||
    "";
  let apiUrl = options.url || process.env.STANDARD_GARDEN_API_URL || "";
  let source = apiKey ? "api-key" : null;

  if (!apiKey) {
    const saved = readCredentials();
    if (saved) {
      apiKey = saved.apiKey;
      source = "browser-login";
      if (!apiUrl && saved.apiUrl) apiUrl = saved.apiUrl;
    }
  }

  if (!apiUrl) apiUrl = DEFAULT_API_URL;
  apiUrl = apiUrl.replace(/\/+$/, "");

  if (!apiKey) {
    throw new Error(
      "Not signed in. Run `garden login`, or set STANDARD_GARDEN_API_KEY.",
    );
  }

  return { apiKey, apiUrl, source };
}




function parseCliArgs(args) {
  const targets = [];
  const options = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--key" && args[i + 1]) {
      options.key = args[++i];
    } else if (arg === "--url" && args[i + 1]) {
      options.url = args[++i];
    } else if (arg === "--root" && args[i + 1]) {
      options.root = args[++i];
    } else if (arg === "--force") {
      options.force = true;
    } else if (!arg.startsWith("-")) {
      targets.push(arg);
    }
  }

  return { targets, options };
}


/**
 * Push one or more local markdown files to Standard Garden. The engine holds the
 * rules; this only reads the arguments and says what happened.
 */
export async function runPush(args) {
  const { targets, options } = parseCliArgs(args);
  if (targets.length === 0) {
    throw new Error("Usage: garden push <file.md...> [--key <api_key>]");
  }

  const { apiKey, apiUrl } = resolveCredentials(options);
  const garden = createGardenClient({ apiUrl, apiKey });

  for (const target of targets) {
    const absPath = resolve(target);
    if (!existsSync(absPath)) throw new Error(`File not found: ${absPath}`);
    // Attachments are found next to the note, then from the root folder (the
    // note's own folder unless --root says otherwise), then by name under it.
    const folder = createNodeFolder(options.root || dirname(absPath));
    const engine = createEngine({ folder, garden });
    const result = await engine.push(slash(relative(folder.root, absPath)), { force: options.force });
    if (result.status === "skipped") {
      console.log(`Not published: ${target} ${result.reason}. Nothing was sent.`);
    } else {
      console.log(`Published: ${target} -> ${result.url}`);
    }
  }
}

/**
 * Unpublish one or more notes (by markdown file path or slug) via DELETE /api/publish/:slug.
 */
export async function runUnpublish(args) {
  const { targets, options } = parseCliArgs(args);
  if (targets.length === 0) {
    throw new Error(
      "Usage: garden unpublish <file.md | slug...> [--key <api_key>]",
    );
  }

  const { apiKey, apiUrl } = resolveCredentials(options);

  for (const target of targets) {
    let slug = target.trim().replace(/^\/+|\/+$/g, "");
    const absPath = resolve(target);
    const isLocalFile = target.endsWith(".md") && existsSync(absPath);
    let content = null;
    let fm = {};

    if (isLocalFile) {
      content = readFileSync(absPath, "utf8");
      fm = parseFrontmatter(content);
      slug = resolveNoteSlug(absPath, fm);
    } else if (target === "/") {
      slug = "~root";
    }

    const res = await fetch(`${apiUrl}/publish/${encodeURIComponent(slug)}`, {
      method: "DELETE",
      headers: {
        "x-api-key": apiKey,
      },
    });

    const data = await res.json().catch(() => ({}));
    const alreadyGone = res.status === 404;
    if (!res.ok && !alreadyGone) {
      throw new Error(
        `Unpublish failed for ${target} (${res.status}): ${data.error || res.statusText}`,
      );
    }

    if (isLocalFile && content !== null) {
      const cleaned = updateFrontmatter(content, {}, [
        "garden-url",
        "garden-short",
      ]);
      if (cleaned !== content) {
        writeFileSync(absPath, cleaned, "utf8");
      }
    }

    if (alreadyGone) {
      console.log(`Already unpublished (404), cleaned local state: ${target} (${slug})`);
    } else {
      console.log(`Unpublished: ${target} (${slug})`);
    }
  }
}
