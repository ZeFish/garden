import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Log from "@stnd/log";

const log = Log({ scope: "Headers" });
const MARKER = "# stnd:security-headers";

/**
 * astro:build:done — the middleware only sees responses the Worker produces.
 * Prerendered pages are static files served straight from Cloudflare's asset
 * store, never reaching it, so they get the same headers through the build's
 * `_headers` file. Headers the app's own `_headers` already sets are left alone
 * (Cloudflare would otherwise send both values).
 */
export default async function writeStaticHeaders({ dir }) {
  const options = globalThis.__STANDARD_CONFIG__?.security || {};
  if (options.enabled === false) return;

  const { securityHeaders } = await import("@stnd/server/security");
  const wanted = securityHeaders(new URL("https://static.invalid/"), "text/html", options);

  const outDir = fileURLToPath(dir);
  const file = path.join(outDir, "_headers");
  const existing = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (existing.includes(MARKER)) return;

  const declared = new Set(
    [...existing.matchAll(/^[ \t]+([A-Za-z0-9-]+):/gm)].map((m) => m[1].toLowerCase()),
  );
  const lines = Object.entries(wanted)
    .filter(([name]) => !declared.has(name.toLowerCase()))
    .map(([name, value]) => `  ${name}: ${value}`);
  if (!lines.length) return;

  const block = `${existing && !existing.endsWith("\n") ? "\n" : ""}\n${MARKER}\n/*\n${lines.join("\n")}\n`;
  fs.writeFileSync(file, existing + block);
  log.info(`Security headers added to ${path.relative(process.cwd(), file) || file} for prerendered files`);
}
