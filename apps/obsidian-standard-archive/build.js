const esbuild = require("esbuild");
const builtins = require("module").builtinModules;
const fs = require("fs");
const path = require("path");

esbuild
  .build({
    entryPoints: ["src/main.js"],
    bundle: true,
    platform: "browser",
    outfile: "main.js",
    external: [
      "obsidian",
      "electron",
      "@electron/remote",
      ...builtins,
    ],
    format: "cjs",
    target: "es2020",
    minify: false,
  })
  .then(() => {
    const featuresDir = path.join(__dirname, "src/features");
    let combinedCss = "";

    if (fs.existsSync(featuresDir)) {
      for (const feature of fs.readdirSync(featuresDir)) {
        const cssFile = path.join(featuresDir, feature, "styles.css");
        if (fs.existsSync(cssFile)) {
          combinedCss += `/* --- Feature: ${feature} --- */\n`;
          combinedCss += fs.readFileSync(cssFile, "utf8") + "\n\n";
        }
      }
    }

    const cssPath = path.join(__dirname, "styles.css");
    fs.writeFileSync(cssPath, combinedCss);
    console.log("Built main.js and styles.css");

    const vaultPlugins =
      process.env.VAULT_PLUGINS ||
      path.join(
        require("os").homedir(),
        "Documents",
        "Atelier",
        ".obsidian",
        "plugins",
      );
    const dest = path.join(vaultPlugins, "standard-archive");
    if (fs.existsSync(vaultPlugins)) {
      if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
      fs.copyFileSync(path.join(__dirname, "main.js"), path.join(dest, "main.js"));
      fs.copyFileSync(cssPath, path.join(dest, "styles.css"));
      fs.copyFileSync(
        path.join(__dirname, "manifest.json"),
        path.join(dest, "manifest.json"),
      );
      console.log(`Deployed to vault: ${dest}`);
    } else {
      console.log("Vault not found — skipped deploy (set VAULT_PLUGINS to enable).");
    }
  })
  .catch(() => process.exit(1));
