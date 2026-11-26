import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packagesThemesDir = path.resolve(__dirname, "..");
const atelierThemesDir = path.resolve(__dirname, "../../../atelier/themes");
const buildScript = path.join(__dirname, "build.js");

function build(theme) {
  const label = theme || "all themes";
  console.log(`[themes] building ${label}...`);
  const args = [buildScript, theme].filter(Boolean);
  const result = spawnSync("node", args, { cwd: packagesThemesDir, stdio: "inherit" });
  if (result.status !== 0) {
    console.error(`[themes] build failed for ${label} (see above)`);
  }
}

// One full build on startup so dev never serves stale theme output.
build();

const roots = [packagesThemesDir, atelierThemesDir].filter((d) => fs.existsSync(d));
console.log("[themes] watching <theme>/<theme>.md files for changes...");

const timers = new Map();
for (const root of roots) {
  fs.watch(root, { recursive: true }, (_event, filename) => {
    if (!filename || !filename.endsWith(".md")) return;
    const parts = filename.split(path.sep);
    if (parts.length !== 2) return;
    const [theme, file] = parts;
    if (theme.startsWith("_") || file !== `${theme}.md`) return;
    clearTimeout(timers.get(theme));
    timers.set(
      theme,
      setTimeout(() => build(theme), 150),
    );
  });
}
