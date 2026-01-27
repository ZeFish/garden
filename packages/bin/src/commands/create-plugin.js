import fs from "node:fs";
import path from "node:path";
import enquirer from "enquirer";
const { prompt } = enquirer;

const TEMPLATE = `
/**
 * 🌿 STANDARD PLUGIN MANIFEST
 * -----------------------------------------------------------------------------
 * This file defines a "Vertical Slice" (Spore) of your application.
 *
 * HOW TO USE:
 * 1. Uncomment the sections you need.
 * 2. Create the referenced files (e.g., ./routes/index.astro).
 * 3. Restart your dev server to load the new manifest.
 *
 * DOCS: https://github.com/standard-garden/docs (placeholder)
 * -----------------------------------------------------------------------------
 */

export default {
  // ---------------------------------------------------------------------------
  // 1. IDENTITY
  // The unique signature of this spore.
  // ---------------------------------------------------------------------------
  id: "id_placeholder",
  name: "name_placeholder",
  description: "Briefly explain what this plugin adds to the garden.",

  // ---------------------------------------------------------------------------
  // 2. ROUTES (Astro)
  // Map URLs to .astro views or .js endpoints.
  // ---------------------------------------------------------------------------
  // routes: [
  //   {
  //     path: "/my-page",
  //     entrypoint: "./routes/page.astro" // Create this file
  //   },
  //   {
  //     path: "/api/data.json",
  //     entrypoint: "./routes/api.js"     // Create this file
  //   }
  // ],

  // ---------------------------------------------------------------------------
  // 3. UI EXTENSIONS (Zones)
  // Inject components into existing layouts (e.g., sidebar, footer, backpack).
  //
  // meta: { "client:load": true } -> Hydrate Svelte component on client.
  // ---------------------------------------------------------------------------
  // extensions: {
  //   "sidebar": [
  //     {
  //       component: "./components/SidebarWidget.svelte",
  //       meta: { "client:idle": true }
  //     }
  //   ],
  //   "settings-page": [
  //     "./components/SettingsPanel.astro" // Static Astro component
  //   ]
  // },

  // ---------------------------------------------------------------------------
  // 4. GLOBAL ASSETS
  // Styles and scripts injected into every page of the application.
  // ---------------------------------------------------------------------------
  // styles: [
  //   "./styles/global.css",   // Local file
  //   "@package/style.css"     // NPM package
  // ],
  // scripts: [
  //   "./scripts/analytics.js" // Client-side logic
  // ],
  // head: [
  //   { inline: "<meta name='theme-color' content='#ff0000'>" }
  // ],

  // ---------------------------------------------------------------------------
  // 5. MIDDLEWARE
  // Intercept server requests before they reach the page.
  // ---------------------------------------------------------------------------
  // middleware: [
  //   { entrypoint: "./middleware.js", order: 10 }
  // ],

  // ---------------------------------------------------------------------------
  // 6. HOOKS (Lifecycle)
  // React to system events or integration hooks.
  // ---------------------------------------------------------------------------
  // hooks: {
  //   "app:db:init": "./hooks/init-db.js", // Custom app hook
  //   "astro:config:setup": "./hooks/astro-setup.js" // Astro integration hook
  // }
};
`;

/**
 * Scout: Looks for the declared garden bed in astro.config.mjs
 * Strategy: Static Analysis (Regex) > Default Convention
 */
function getPluginDirectory(cwd) {
  // 1. Try to read astro.config.mjs
  const configPath = path.join(cwd, "astro.config.mjs");

  if (fs.existsSync(configPath)) {
    try {
      const content = fs.readFileSync(configPath, "utf-8");
      // Regex to find: pluginFolder: "some/path"
      // Tolerates single/double quotes and whitespace
      const match = content.match(/pluginFolder:\s*["']([^"']+)["']/);

      if (match && match[1]) {
        // Return the path relative to CWD
        return match[1];
      }
    } catch (err) {
      // If reading fails, silently fall back to default
    }
  }

  // 2. Default Standard Convention
  return "src/plugins";
}

export async function createPlugin(args) {
  const cwd = process.cwd();

  // 1. Locate Garden
  const pluginsRelPath = getPluginDirectory(cwd);
  const absolutePluginsDir = path.join(cwd, pluginsRelPath);
  let pluginsDir = absolutePluginsDir;

  // Validation: Does the folder actually exist?
  if (!fs.existsSync(absolutePluginsDir)) {
    console.warn(`⚠️  Plugins folder not found at: ${pluginsRelPath}`);

    // Interactive fallback: Ask the user
    try {
      const response = await prompt({
        type: "input",
        name: "path",
        message: "Where is your plugins folder located?",
        initial: "src/plugins",
      });

      pluginsDir = path.join(cwd, response.path);
      // Create it if it doesn't exist (safety net)
      if (!fs.existsSync(pluginsDir)) {
        fs.mkdirSync(pluginsDir, { recursive: true });
      }
    } catch (error) {
      // Handle cancellation
      process.exit(0);
    }
  } else {
    //console.log(`🍃 Planting...`);
  }

  // 2. Name Spore
  let pluginName = args[0];
  if (!pluginName) {
    try {
      const response = await prompt({
        type: "input",
        name: "name",
        message: "Name of the new plugin?",
      });
      pluginName = response.name;
    } catch (error) {
      process.exit(0);
    }
  }

  const cleanId = pluginName.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const targetDir = path.join(pluginsDir, cleanId);

  // 3. Scaffold
  if (fs.existsSync(targetDir)) {
    console.error(`❌ Plugin "${cleanId}" already exists.`);
    process.exit(1);
  }

  //console.log(`🌱 Planting... "${pluginsRelPath}"/"${pluginName}"`);
  fs.mkdirSync(targetDir, { recursive: true });
  fs.mkdirSync(path.join(targetDir, "components"));
  fs.mkdirSync(path.join(targetDir, "routes"));

  // 4. Write Manifest
  const content = TEMPLATE.replace("id_placeholder", cleanId).replace(
    "name_placeholder",
    pluginName,
  );

  const filename = "index.plugin.js";
  fs.writeFileSync(path.join(targetDir, filename), content.trim());

  const relativePath = path.relative(
    process.cwd(),
    path.join(targetDir, filename),
  );

  console.log(`Planted! ::🌳:: ${relativePath}`);
}
