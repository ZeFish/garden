# Standard Garden OS Scope

> **@stnd** is the modular ecosystem that powers the Standard Garden OS. It provides a comprehensive suite of packages for aesthetic web development, plugin management, and fine-art typography. For repository-level developer utilities (for example, the Journal helper that creates `logs/YYMMDD.md`), see `/scripts/README.md`.

## 📦 Core Packagess

| Package | Description |
| :--- | :--- |
| **`@stnd/astro`** | The integration layer. Orchestrates plugins, virtual modules, and configuration injection. |
| **`@stnd/plugins`** | The flexible plugins definition system and loader. |
| **`@stnd/design`** | CSS Fine-art typography framework, tokens, and golden-ratio-based design system. |
| **`@stnd/fonts`** | Curated collection of high-quality open-source typefaces. |
| **`@stnd/compo`** | Reusable components. |
| **`@stnd/utils`** | Shared utility functions for content processing, string manipulation, and dates. |
| **`@stnd/log`** | Scoped, colorful logging utility for server and client side. |

---

## 🚀 @stnd/astro

The core integration that brings everything together.

### Usage in `astro.config.mjs`

```javascript
import { defineConfig } from "astro/config";
import standard from "@stnd/astro";

export default defineConfig({
  integrations: [
    standard({
      // 1. Log Level
      logLevel: "DEBUG", // 'INFO', 'WARN', 'ERROR', 'SILENT'

      // 2. Plugin Discovery
      // Where to look for *.plugin.js files
      pluginFolder: "src/plugins", 
      
      // 3. Manual Plugin Loading
      // Explicitly load plugins from packages
      // Usefull to load plugins available from @stnd/plugins
      pluginLoad: [
        "@stnd/plugins/robots",
        "@stnd/plugins/headers",
        "@stnd/plugins/manifest",
      ],
    }),
  ],
});
```

This single Integration:
1.  **Bootstraps the Plugin System**: Scans `src/plugins` and loads definitions.
2.  **Configures Vite**: Sets up aliases (`@stnd/*`, plugins), virtual modules, and styling.
3.  **Injects Globals**: Makes the Design System available explicitly or implicitly.
4.  **Orchestrates Middleware**: Chains middleware from all loaded plugins.

---

## 🎨 @stnd/design

The design system is based on **classical typography** and the **golden ratio**. It provides a set of SCSS modules that layer up to a full framework.

### 📐 Foundations (Tokens)

The system automatically calculates scales based on mathematical ratios.

#### Ratios
*   **Golden Ratio** (`1.618`): Used for major layout blocks.
*   **Silver Ratio** (`1.414`): Used for **font scaling** and **line heights** (optical ratio).
*   **Halfstep** (`1.272`): Square root of Golden Ratio.

#### Typographic Scale
Variable size tokens generated from the base font size (`1rem` / `16px`) and the Optical Ratio.

| Token | Class | Description |
| :--- | :--- | :--- |
| `--scale-8` | `.scale-8` | Massive Display |
| ... | ... | ... |
| `--scale-2` | `.large` | Subheading |
| **`--scale`** | `body` | **Base Size** |
| `--scale-d2` | `.small` | Small Text |
| `--scale-d3` | `.smaller` | Footnotes |
| `--scale-d4` | `.micro` | metadata |
| `--scale-d5` | `.nano` | tiny labels |

#### Spacing Scale
Based on the vertical rhythm (`1rlh` or `1rem` base).

*   `--space`: Base spacing unit.
*   `--space-half`: 50% of base.
*   `--space-1` to `--space-12`: Multipliers.
*   `--space-d2` to `--space-d8`: Divisors (1/2 to 1/8).

#### Color System (OKLCH)
The system uses **OKLCH** color spaces to generate a harmonic palette from a single "Seed" color.

**Semantic Colors:**
*   `--color-background` / `--color-foreground`
*   `--color-accent`: The primary brand color.
*   `--color-muted` / `--color-subtle`: Lower contrast text.
*   `--color-border`: Automatically calculated borders.
*   `--color-surface`: Card/Panel backgrounds.
*   `--color-success` / `warning` / `error` / `info`.

**Harmonic Palette:**
*   `--color-red`, `--color-orange`, `--color-yellow`, `--color-green`, `--color-cyan`, `--color-blue`, `--color-magenta`.

---

### 🧰 CSS Utilities

Class-based utilities for rapid development.

#### Layout
*   **Display**: `.block`, `.inline`, `.flex`, `.flex-col`, `.hidden`, `.visually-hidden`.
*   **Sizing**: `.w-full`, `.h-screen`, `.w-auto`, `.max-width-screen`.
*   **Centering**: `.center-content` (flex center), `.mh-auto` (margin auto).

#### Spacing (Margin & Padding)
Format: `[property][side]-[size]`
*   **Property**: `m` (margin), `p` (padding).
*   **Side**: `t` (top), `r`, `b`, `l`, `x` (inline), `y` (block).
*   **Size**: `0`, `half`, `trim`, `leading`, `1`...`12`.
*   *Example*: `.mt-2` (Margin top 2 units), `.px-half` (Padding horizontal half).

#### Text & Typography
*   **Size**: `.large`, `.small`, `.micro`.
*   **Weight**: `.bold`, `.normal`.
*   **Align**: `.left`, `.center`, `.right`, `.justify`.
*   **Style**: `.uppercase`, `.lowercase`, `.capitalize`, `.no-wrap`, `.ellipsis`.
*   **Color**: `.muted`, `.subtle`, `.accent`, `.red`, `.blue`...

#### Colors (Backgrounds)
*   `.bg-background`, `.bg-surface`, `.bg-secondary`.
*   `.bg-red`, `.bg-blue`, etc.
*   `.invert`: Swaps background and foreground colors.

---

## 🧩 @stnd/plugins

The Standard Plugin System enables a vertical-slice architecture. Plugins (formerly "Spores") are self-contained modules that can inject routes, middleware, integrations, and tap into the Astro build lifecycle.

### Anatomy of a Plugin

A plugin is defined by a `*.plugin.js` (or `.ts`) file.

```javascript
export default {
  id: "my-advanced-plugin",
  name: "Advanced Feature",
  description: "Demonstrates full capabilities",

  // 1. ALIASES
  // Define module aliases local to your plugin or global
  aliases: {
    "@my-feature": "."
  },

  // 2. ROUTING (Astro Pages & Endpoints)
  // Inject pages directly into the app structure
  routes: [
    { path: "/feature", entrypoint: "routes/index.astro" },
    { path: "/api/feature", entrypoint: "routes/api.js" }
  ],

  // 3. MIDDLEWARE
  // Inject middleware automatically. Standard chains them in order.
  // Supports ordering via object syntax or simple string path.
  middleware: [
    { entrypoint: "middleware/auth.js", order: 10 }
  ],

  // 4. ASTRO NATIVE HOOKS
  // Tap directly into Astro's lifecycle hooks.
  // All 'astro:*' hooks are supported and proxied to the build process.
  hooks: {
    "astro:build:done": "hooks/on-build-complete.js",
    "astro:server:setup": "hooks/dev-server.js"
  },

  // 5. COMPOSING INTEGRATIONS
  // Your plugin can load other Astro integrations
  integrations: [
    // tailwind(), sitemap(), etc.
  ],

  // 6. UI ZONES (Component Injection)
  // Inject components into layout zones (e.g., 'backpack', 'head', 'footer')
  components: {
    "backpack": ["components/GlobalWidget.astro"]
  },

  // 7. GLOBAL ASSETS
  styles: ["styles/global.css"],
  scripts: ["client/global.js"]
};
```

### Advanced Usage

#### Native Astro Hooks
You can use any hook from the [Astro Integration API](https://docs.astro.build/en/reference/integrations-reference/#integration-hooks).
- Define the hook name as the key in the `hooks` object (e.g., `astro:build:generated`).
- The value must be a path to a file that default exports the hook handler function.

```javascript
// hooks/on-build.js
export default async function({ dir, routes }) {
  console.log("Build complete!");
}
```

#### Middleware Injection
Middleware defined in plugins is automatically aggregated by `@stnd/astro`.
- No need to manually wrap `sequence()` in your main `middleware.js`.
- Plugins can define execution order to ensure auth runs before logic.

#### Composite Integrations
Plugins are not just internal code; they can wrap external libraries. If you need `react()` or `tailwind()`, you can register them in the `integrations` array of your plugin definition. This makes dependencies modular—remove the plugin, and its integrations are removed too.

---

## 🔠 @stnd/fonts

A collection of self-hosting plugins for beautiful typography.

### Available Fonts

| Font Family | Package Path |
| :--- | :--- |
| **Inter** | `@stnd/fonts/inter` |
| **Instrument Sans** | `@stnd/fonts/instrument-sans` |
| **Instrument Serif** | `@stnd/fonts/instrument-serif` |
| **IBM Plex Mono** | `@stnd/fonts/ibm-plex-mono` |
| **Kalice** | `@stnd/fonts/kalice` |
| **Newsreader** | `@stnd/fonts/newsreader` |
| **Fraunces** | `@stnd/fonts/fraunces` |
| **EB Garamond** | `@stnd/fonts/eb-garamond` |
| **Brixton TC** | `@stnd/fonts/brixton-tc` |
| **Cal Sans** | `@stnd/fonts/calsans` |
| **Cargo Series** | `@stnd/fonts/cargo-*` (Arizona, Diatype, etc.) |
| **Courier Prime** | `@stnd/fonts/courier-prime` |
| **Fern** | `@stnd/fonts/fern` |
| **Forrest** | `@stnd/fonts/forrest` |
| **Futura Now** | `@stnd/fonts/futura-now` |
| **Gnomon** | `@stnd/fonts/gnomon` |
| **Gorton** | `@stnd/fonts/gorton` |
| **Graveur** | `@stnd/fonts/graveur` |
| **Helvetica (Mono/Now)** | `@stnd/fonts/helvetica-*` |
| **Joly** | `@stnd/fonts/joly` |
| **Literata** | `@stnd/fonts/literata` |
| **Maple** | `@stnd/fonts/maple` |
| **Monaspace** | `@stnd/fonts/monaspace` |
| **MonoLisa** | `@stnd/fonts/monolisa` |
| **Monosten** | `@stnd/fonts/monosten` |
| **National Park** | `@stnd/fonts/national-park` |
| **Oktah** | `@stnd/fonts/oktah` |
| **Söhne** | `@stnd/fonts/sohne` |
| **Source Serif 4** | `@stnd/fonts/source-serif-4` |
| **Souvenir Mono** | `@stnd/fonts/souvenir-mono` |
| **TC Jimmy Serif** | `@stnd/fonts/tc-jimmy-serif-pro` |

---

## 🧱 @stnd/compo

Core UI components available via `import from "@stnd/compo/..."`.

### Components

*   **`StandardPlugin.astro`**: The Zone renderer for the spore system.
*   **`Toast.astro`**: Notifications system.
*   **`Shad.astro`**: Shadow DOM / Encapsulated style wrapper.
*   **`Backlinks.astro`**: Automatic backlink listing.
*   **`Comments.astro`**: Comment thread component.
*   **`Dropdown.astro`**: Accessible dropdown menu.
*   **`Logo.astro` / `LogoIcon.astro`**: Branding assets.
*   **`Menu.astro`**: Navigation menu.
*   **`ReadingTime.astro`**: Estimated reading time indicator.

---

## 🛠 @stnd/utils

Helper library for content processing. `import ... from "@stnd/utils"`.

### String & Content
*   `slugify(text)` - Robust slug generation (normalizes accents).
*   `excerptWords(content, maxWords)` - Generates excerpts from Markdown/HTML.
*   `firstParagraph(content)` - Extracts the first paragraph.
*   `getReadingTime(text)` - Calculates reading time.
*   `numberOfWords(text)` - Word count.
*   `removeTags(content, tags)` - Strip specific HTML tags.
*   `filterTags(content, tags)` - Keep only specific HTML tags.
*   `stripText(content)` - Remove all HTML tags.

### Filenames & IDs
*   `isNanoId(str)` - Validate Nano ID format.
*   `generateShortId(length)` - Generate random short ID.
*   `sanitizeFilename(name, fallback)` - Safe filename string.
*   `makeUniqueFilename(base, usedSet)` - Ensure unique filename.
*   `generatePermalink(fileIdOrStem)` - Create standard URL paths.

### CSS Sanitization (Security)
*   `sanitizeCssColor(value)` - Validates CSS color strings (hex, rgb, hsl, oklch).
*   `sanitizeCssFontFamily(value)` - Validates font family strings.
*   `sanitizeCssNumber(value)` - Validates numeric values with units (px, rem, %, etc.).

### Date & Time
*   `formatDate(date, format)` - Formats: 'iso', 'html', 'dot', or locale default.
*   `getYear(date)` - Extract year.
*   `timeAgo(timestamp)` - Relative time ("5m ago", "2d ago").

### Data & Logic
*   `deepMerge(target, ...sources)` - Deep object merging.
*   `validateEmail(email)` - Basic email validation.
*   `generateApiKey()` - Secure random API key generation.
*   `filterData(arr, path, value)` - Filter array by nested property.

---

## 📡 @stnd/log

A simple, colorful logger for the ecosystem.

```javascript
import Log from "@stnd/log";
const log = Log({ scope: "MyScope" });

log.info("Hello world");
log.warn("Something happened");
log.error("Critical failure", error);
log.success("Operation complete");
log.debug("Debug info");
```
