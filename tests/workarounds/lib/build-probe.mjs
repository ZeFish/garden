/**
 * Clean-dist build + artifact inspection — the "green build is not proof" half
 * of the README re-test protocol.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { ROOT, walk } from "./repo.mjs";

export function buildClean(app, env = {}) {
  const appDir = path.join(ROOT, "apps", app);
  rmSync(path.join(appDir, "dist"), { recursive: true, force: true });
  rmSync(path.join(appDir, ".astro"), { recursive: true, force: true });
  const res = spawnSync("pnpm", ["exec", "astro", "build"], {
    cwd: appDir,
    env: { ...process.env, CLOUDFLARE_VITE_FORCE_LOCAL: "true", ...env },
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return { appDir, exit: res.status, log: (res.stdout ?? "") + (res.stderr ?? "") };
}

/** What a build actually emitted, counted the way the baselines are. */
export function inspectArtifacts(appDir) {
  const client = path.join(appDir, "dist", "client");
  const astroDir = path.join(client, "_astro");
  const chunks = existsSync(astroDir) ? readdirSync(astroDir).filter((f) => f.endsWith(".js")) : [];
  const htmlFiles = existsSync(client) ? walk(client, { ext: [".html"], skip: [] }) : [];

  // Every relative import between chunks must land on a file that exists.
  const brokenImports = [];
  for (const f of chunks) {
    const src = readFileSync(path.join(astroDir, f), "utf8");
    for (const m of src.matchAll(/(?:from|import)\s*\(?\s*["'](\.\/[^"']+)["']/g)) {
      if (!existsSync(path.join(astroDir, m[1]))) brokenImports.push(`${f} -> ${m[1]}`);
    }
  }
  // Every /_astro/ asset a page references must exist.
  const missingAssets = [];
  for (const f of htmlFiles) {
    const html = readFileSync(f, "utf8");
    for (const m of html.matchAll(/(?:src|href)="(\/_astro\/[^"?#]+)"/g)) {
      if (!existsSync(path.join(client, m[1]))) missingAssets.push(`${path.relative(client, f)} -> ${m[1]}`);
    }
  }
  const rssPath = path.join(client, "rss.xml");
  const rssItems = existsSync(rssPath) ? (readFileSync(rssPath, "utf8").match(/<item>/g) ?? []).length : null;
  return { clientChunks: chunks.length, pages: htmlFiles.length, rssItems, brokenImports, missingAssets };
}
