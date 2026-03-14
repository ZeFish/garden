/**
 * @stnd/icon — Astro Integration
 *
 * Handles icon and Lottie asset delivery:
 *
 *  Dev mode:
 *    - Serves packages/icon/icons/** at /icons/* via a Vite dev-server middleware
 *    - Serves packages/icon/lottie/** at /lottie/* via a Vite dev-server middleware
 *
 *  Build mode:
 *    - Collects icons from three sources:
 *        1. usedIcons Set from resolve.server.js (Astro/SSR components)
 *        2. Static analysis of source files (icon="prefix:name" literals in Svelte/JS)
 *        3. config.icon.preload list (escape hatch for dynamic icons)
 *    - Copies only the used SVGs to {outDir}/icons/{prefix}/{name}.svg
 *    - Copies all Lottie JSON files to {outDir}/lottie/*.json (small files)
 *
 * Registered via the Standard Garden module system (@stnd/icon/module).
 * Can also be added manually to astro.config integrations array.
 */

import { fileURLToPath } from "url";
import * as path from "path";
import * as fs from "fs/promises";
import { tokens as defaultTokens } from "./tokens.js";
import Log from "@stnd/log";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ICONS_SOURCE = path.join(__dirname, "icons");
const LOTTIE_SOURCE = path.join(__dirname, "lottie");

/**
 * @param {{ preload?: string[] }} [iconConfig]
 */
export default function iconAssets(iconConfig = {}) {
  const log = Log({ scope: "Icon" });
  /** @type {Set<string>} Icons collected via static source analysis */
  const collectedIcons = new Set();

  return {
    name: "@stnd/icon-assets",
    hooks: {
      "astro:config:setup": ({ updateConfig }) => {
        updateConfig({
          vite: {
            plugins: [
              {
                name: "vite-plugin-stnd-icons",

                // Static analysis: scan source files for attribute-style, property-style, and literal icon usages
                transform(code, id) {
                  if (!/\.(astro|svelte|tsx?|jsx?|mdx?)$/.test(id)) return;

                  // Attribute forms: icon="prefix:name" and name="prefix:name"
                  for (const match of code.matchAll(
                    /(?:icon|name)=["'`]([a-z0-9-]+:[a-z0-9-]+)["'`]/gi,
                  )) {
                    collectedIcons.add(match[1]);
                  }

                  // Property-style forms: icon: "prefix:name" or icon:"prefix:name" (with optional spaces)
                  for (const match of code.matchAll(
                    /(?:icon)\s*:\s*["'`]([a-z0-9-]+:[a-z0-9-]+)["'`]/gi,
                  )) {
                    collectedIcons.add(match[1]);
                  }

                  // Also collect plain quoted icon literals that may appear inside arrays/objects
                  for (const match of code.matchAll(
                    /["'`]([a-z0-9-]+:[a-z0-9-]+)["'`]/gi,
                  )) {
                    collectedIcons.add(match[1]);
                  }

                  return null; // no transform, just collect
                },

                // Dev server: serve icons and lottie as virtual static files
                configureServer(server) {
                  server.middlewares.use(async (req, res, next) => {
                    const url = req.url ?? "";

                    if (url.startsWith("/icons/")) {
                      const rel = url.slice("/icons/".length).split("?")[0];
                      const filePath = path.join(ICONS_SOURCE, rel);
                      try {
                        const content = await fs.readFile(filePath);
                        res.setHeader("Content-Type", "image/svg+xml");
                        res.setHeader(
                          "Cache-Control",
                          "public, max-age=31536000, immutable",
                        );
                        res.end(content);
                        return;
                      } catch {
                        // file not found — fall through to next middleware
                      }
                    }

                    if (url.startsWith("/lottie/")) {
                      const rel = url.slice("/lottie/".length).split("?")[0];
                      const filePath = path.join(LOTTIE_SOURCE, rel);
                      try {
                        const content = await fs.readFile(filePath);
                        res.setHeader("Content-Type", "application/json");
                        res.setHeader(
                          "Cache-Control",
                          "public, max-age=31536000, immutable",
                        );
                        res.end(content);
                        return;
                      } catch {
                        // fall through
                      }
                    }

                    next();
                  });
                },
              },
            ],
          },
        });
      },

      "astro:build:done": async ({ dir }) => {
        // Import usedIcons from resolve.server — populated during SSR/build rendering
        let runtimeIcons = new Set();
        try {
          const { usedIcons } = await import("./resolve.server.js");
          runtimeIcons = usedIcons;
        } catch {
          // resolve.server may not be loaded if no Icon.astro components were rendered
        }

        // Resolve app-level token overrides → their target icon IDs must also be copied.
        // e.g. tokens: { search: 'lucide:search' } → 'lucide:search' must be in dist.
        const tokenTargets = Object.values(iconConfig?.tokens ?? {}).filter(
          (v) => typeof v === "string" && v.includes(":"),
        );

        const defaultTokenTargets = Object.values(defaultTokens).filter(
          (v) => typeof v === "string" && v.includes(":"),
        );

        // Union all four sources
        const preloadIcons = new Set(iconConfig?.preload ?? []);
        const allIconIds = new Set([
          ...runtimeIcons,
          ...collectedIcons,
          ...preloadIcons,
          ...tokenTargets,
          ...defaultTokenTargets,
        ]);

        const outBase = fileURLToPath(dir);

        // ── Copy icons ───────────────────────────────────────────────────────
        if (allIconIds.size > 0) {
          let copied = 0;
          let missing = 0;

          for (const iconId of allIconIds) {
            const colonIdx = iconId.indexOf(":");
            if (colonIdx === -1) continue;
            const prefix = iconId.substring(0, colonIdx);
            const name = iconId.substring(colonIdx + 1);

            const src = path.join(ICONS_SOURCE, prefix, `${name}.svg`);
            const dest = path.join(outBase, "icons", prefix, `${name}.svg`);

            try {
              await fs.mkdir(path.dirname(dest), { recursive: true });
              await fs.copyFile(src, dest);
              copied++;
            } catch {
              missing++;
            }
          }

          log.info(
            `Copied ${copied} icon(s) to dist/icons/${missing > 0 ? ` (${missing} missing from local library — check packages/icon/icons/)` : ""}`,
          );
        } else {
          log.info("No icons to copy.");
        }

        // ── Copy all Lottie files ────────────────────────────────────────────
        try {
          const entries = await fs.readdir(LOTTIE_SOURCE);
          const jsonFiles = entries.filter((f) => f.endsWith(".json"));

          if (jsonFiles.length > 0) {
            const lottieOut = path.join(outBase, "lottie");
            await fs.mkdir(lottieOut, { recursive: true });
            for (const file of jsonFiles) {
              await fs.copyFile(
                path.join(LOTTIE_SOURCE, file),
                path.join(lottieOut, file),
              );
            }
            log.info(
              `Copied ${jsonFiles.length} Lottie file(s) to dist/lottie/`,
            );
          }
        } catch {
          // lottie dir doesn't exist yet — that's fine
        }
      },
    },
  };
}
