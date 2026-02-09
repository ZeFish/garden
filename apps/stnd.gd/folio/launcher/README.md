# Launcher: The Command Palette System

**Status**: ✅ FULLY CONSOLIDATED (v5.0)  
**Type**: Removable Feature  
**Dependencies**: Core (none), Shared (none)

---

## What is Launcher?

Launcher (formerly "Gate") is Standard Garden's universal command interface - a keyboard-driven palette that provides instant access to all system functions. Think of it as the operating system's control panel.

**Key Capabilities:**

- 🔍 **Unified Search**: Find commands and notes in one interface
- ⌨️ **Keyboard Navigation**: Full keyboard support (Cmd/Ctrl+K to open)
- 🎯 **Context-Aware**: Shows relevant commands based on current page
- 🎨 **View System**: Complex UI screens (login, settings) rendered inline
- ⚡ **Lazy Loading**: Editor commands only load when needed

---

## Architecture (v5.0 - Ultimate Consolidation)

### Evolution

**v1.0**: Monolithic `commands.js` (770 lines)  
**v2.0**: Modular with scattered files (directives.js, utils.js, registry.js)  
**v3.0**: Consolidated into `LauncherModel.ts` with event helpers + Svelte actions  
**v4.0**: Merged into 2 core files (compass.ts + modules.ts)  
**v5.0**: **Ultimate consolidation - single `compass.ts` file**

### Current Structure

```
launcher/
├── launcher.ts            # ALL logic in one file (~570 lines)
├── Launcher.svelte        # UI component
└── views/                # Svelte view components
    ├── ApiView.svelte
    ├── DynamicWelcomeView.svelte
    ├── FieldGuide.svelte
    ├── FirstTimeView.svelte
    ├── LoginView.svelte
    ├── MidcenturyView.svelte
    ├── ModeratorView.svelte
    ├── Molds.svelte
    ├── ShareView.svelte
    ├── SoulView.svelte
    └── WelcomeView.svelte
```

**Benefits:**

- ✅ **Single file**: All logic in one place - no more confusion!
- ✅ **Single import source**: Everything from `./compass`
- ✅ **Maximum DRY**: Zero duplication across files
- ✅ **Easy to understand**: One file to read, one place to edit
- ✅ **True vertical slice**: Complete feature in one folder
- ✅ **No legacy code**: Current-only architecture

---

## Usage

### For Users

**Opening the Launcher:**

- Press `Cmd+K` (Mac) or `Ctrl+K` (Windows/Linux)
- Click the command icon in the header

**Using Commands:**

- Type `::` to see all available commands
- Type `::theme-swiss` to switch themes
- Type `::logout` to log out
- Type plain text to search notes

**Context-Aware Commands:**
Some commands only appear in specific contexts:

- Editor commands (`::bold`, `::heading`) only in `/writer`
- Note commands (`::edit`, `::delete`) only on note pages

### For Developers

**Opening the Launcher Programmatically:**

There are three clean approaches to open The Launcher in your code:

#### 1. HTML Data Attributes (Universal - Works Everywhere)

Perfect for vanilla HTML, Astro components, or any framework. No JavaScript required!

```html
<!-- Open a specific view -->
<button data-launcher-view="::login">Sign Up / Login</button>
<button data-launcher-view="::soul">Profile</button>
<button data-launcher-view="::help">Help</button>

<!-- Toggle the Launcher open/closed -->
<button data-launcher-toggle>Open Launcher</button>

<!-- Open Launcher with search prompt -->
<button data-launcher-prompt="search term">Search</button>
```

**How it works:** Launcher.svelte listens for clicks on any element with `data-launcher-view`, `data-launcher-prompt`, or `data-launcher-toggle` attributes.

Customize vertical position:
You can control the Launcher's vertical offset by setting the CSS variable `--launcher-top` (default: 15vh). For mobile, set `--launcher-mobile-top` as needed.

Example:

```css
:root {
  --launcher-top: 22vh;
  --launcher-mobile-top: 1rem;
}
```

#### 2. Svelte Actions (For Svelte Components)

Reactive and type-safe. Use when building Svelte islands.

```svelte
<script>
  // Canonical imports
  import { openLauncher, toggleLauncher } from "../launcher/launcher";
</script>

<!-- Open a specific view -->
<button use:openLauncher="::login">Sign Up / Login</button>

<!-- Open Launcher with search toggle -->
<button use:toggleLauncher="search term">Search</button>

<!-- Advanced: Object syntax -->
<button use:openLauncher={{ view: "::soul" }}>Profile</button>
<button use:openLauncher={{ prompt: "my query" }}>Search</button>
```

**Benefits:**

- Automatic cleanup (removes event listeners on component destroy)
- Reactive (updates if parameter changes)
- Type-safe in TypeScript projects

#### 3. JavaScript Utilities (Programmatic Control)

For complex logic or conditional opening.

```javascript
// Canonical imports
import { launcherView, launcherOpenWithPrompt, launcherPrompt, launcherToggle } from "../launcher/launcher";

// Open a specific view
launcherView("::login");
launcherView("::help");

// Execute a command directly
launcherPrompt("::edit");

// Open Launcher with pre-filled search
launcherOpenWithPrompt("search query");

// Toggle Launcher
launcherToggle();
```

---

**Registering a New Command:**

```javascript
// In your module file (e.g., modules/custom.js)
export function initCustom(register) {
  register(
    "::my-command",
    {
      title: "My Command",
      desc: "Description of what it does",
      type: "action",
      icon: "ph:star",
      context: "global", // or "editor", "note", etc.
    },
    () => {
      // Command logic here
      console.log("Command executed!");
    },
  );
}
```

**Adding a New Module:**

1. Create file in `modules/yourmodule.js`
2. Export an `init` function (e.g., `initYourModule`)
3. Import and call it in `index.js`:

```javascript
// In index.js
import { initYourModule } from "./modules/yourmodule.js";

export async function bootLauncher() {
  // ... existing code
  initYourModule(register);
  // ...
}
```

**Registering a View (Complex UI):**

```javascript
// In modules/views.js
const MyView = await import("../views/MyView.svelte");

register(
  "::my-view",
  {
    title: "My View",
    desc: "Custom UI screen",
    type: "view",
    icon: "ph:window",
    size: { width: "standard", height: "standard" },
  },
  MyView.default,
);
```

---

## Module Reference

### `compass.ts` - The Complete Module

**Purpose**: All Launcher logic in a single, cohesive file.

**Contains:**

- **Registry Store**: Svelte writable for commands/views
- **Registration Functions**: `register()`, `registerCommand()`, `registerView()`
- **Context Filtering**: `getPageState()`, `getContextualCommands()`
- **Event Helpers**: `launcherView()`, `launcherOpenWithPrompt()`, `launcherPrompt()`, `launcherToggle()`
- **Svelte Actions**: `openLauncher()`, `toggleLauncher()`
- **Plugin Registration**: `initActions()`, `initViews()` (internal)
- **Boot Function**: `bootLauncher()`

**All exports from a single file:**

```typescript
import { 
  bootLauncher, 
  register, 
  registry, 
  launcherView, 
  launcherOpenWithPrompt, 
  launcherPrompt,
  launcherToggle,
  openLauncher,
  toggleLauncher,
  Launcher
} from "../launcher/launcher";

await bootLauncher();
---



### `Launcher.svelte` - The UI Component

**Purpose**: Renders the command palette interface.

**Features:**

- Search input with keyboard navigation
- Command list with filtering
- View rendering system
- Context-aware command display
- Integration with plugin system

---



---

## Context System

Commands can be restricted to specific contexts:

**Available Contexts:**

- `global` - Available everywhere (default)
- `editor` - Only in `/writer`
- `note` - Only on note pages
- `profile` - Only on user profile pages
- `mycelium` - Only on mycelium page
- `home` - Only on homepage

**How It Works:**

1. `getPageState()` checks the current URL
2. `getContextualCommands()` filters commands by context and user role
3. Launcher UI only shows relevant commands

**Example:**

```javascript
register("::bold", { title: "Bold", context: "editor" }, () => {
  /* only available in /writer */
});
```

---

## Performance

**Bundle Size:**

- Base Launcher: ~22 KB (gzipped)
- LauncherModel: ~2 KB (event helpers + actions)
- Each module: 1-3 KB
- Views: Lazy loaded on demand

**Optimization:**

- Editor commands: Conditionally loaded (saves ~3 KB on non-editor pages)
- Views: Dynamic imports (no upfront cost)
- Registry: Single Svelte store (reactive updates)
- Consolidated model: Reduced duplication from scattered files

---

## Testing

**Manual Testing:**

1. Open Launcher with `Cmd+K`
2. Type `::` to see all commands
3. Try each command category:
   - Navigation: `::home`, `::mycelium`
   - Themes: `::theme-swiss`, `::dark`
   - Notes: `::new`, `::copy`
   - Views: `::login`, `::help`

**Automated Testing:**

- Unit tests: `__tests__/dynamic-buttons.spec.js`
- Playwright tests in `/tests/command-palette.spec.js`
- Run with: `npm test` or `npm run test:playwright`

---

## Migration Guide

### From v2.0 (Gate) to v3.0 (Launcher)

**Terminology Update:**

- "Gate" → "Launcher" (formerly "Launcher")
- `bootLauncher()` is the only boot entrypoint
- `data-launcher-*` attributes are the only supported HTML hooks (`data-launcher-view`, `data-launcher-prompt`, `data-launcher-toggle`)
- `toggle-launcher` is the only supported event

**Current Usage:**

```javascript
import { 
  bootLauncher,
  launcherView,
  launcherOpenWithPrompt,
  launcherPrompt,
  launcherToggle,
  openLauncher,
  toggleLauncher,
} from "../launcher/launcher";

await bootLauncher();

// Event helpers
launcherView("::login");
launcherPrompt("::edit");
launcherOpenWithPrompt("search");
launcherToggle();

// Svelte actions
// <button use:openLauncher="::login">Sign Up / Login</button>
// <button use:toggleLauncher="search query">Search</button>
```

**Benefits of This Structure:**

- ✅ Clearer naming (Launcher = navigation/control)
- ✅ Consolidated logic (no scattered files)
- ✅ Better TypeScript support
- ✅ Simpler imports (one source of truth)



## Troubleshooting

**Launcher doesn't open:**

- Check keyboard shortcut isn't overridden by browser/OS
- Verify `bootLauncher()` is called in `client/boot.js`
- Check console for initialization errors


**Command not showing:**

- Check command context matches current page
- Verify module is imported in `index.js`
- Check for typos in trigger string
- Verify user role if command has `requireRole`

**View not rendering:**

- Verify view component exports `default`
- Check view registration in `modules/views.js`
- Ensure view component is valid Svelte 5 (with runes)



---

## Future Improvements

- [ ] Command history (recently used commands)
- [ ] Command aliases (e.g., `::h` for `::home`)
- [ ] Plugin system (register commands from external packages)
- [ ] Command chaining (e.g., `::theme-swiss && ::dark`)
- [ ] AI-powered command suggestions
- [ ] Command palette theming (match note themes)
- [ ] Keyboard navigation improvements
- [ ] Search performance optimization

---

**Last Updated:** 2026-01-19 (v5.0 - Ultimate Consolidation)  
**Architecture Version:** 5.0 (Single File)  
**Breaking Changes:** Current-only (no legacy guarantees)
