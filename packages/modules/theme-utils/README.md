---
publish: false
---
# Theme Utils Module

Global theme switcher for managing themes across the entire site.

## Setup

Add to your base layout (e.g., `Base.astro`):

```astro
<script>
  import { initThemeSwitcher } from "@stnd/modules/theme-utils/client.js";
  initThemeSwitcher();
</script>
```

## Usage

### Buttons

Add buttons anywhere with `data-theme` attribute:

```astro
<button data-theme="documentation">Documentation</button>
<button data-theme="academic">Academic</button>
<button data-theme="garden">Garden</button>
```

### Programmatic Control

```js
import { setTheme, getCurrentTheme } from "@stnd/modules/theme-utils/client.js";

// Set theme
setTheme("documentation");

// Get current theme
const theme = getCurrentTheme(); // "documentation"
```

### Custom Configuration

```js
initThemeSwitcher({
  storageKey: "my-theme-key",
  defaultTheme: "academic",
  selector: "[data-switch-theme]"
});
```

## How It Works

- Listens for clicks on elements with `data-theme` attribute
- Sets `data-theme` on `<html>` element
- Persists selection to localStorage
- Restores theme on page load

## API

### `initThemeSwitcher(options)`

Initialize the switcher.

**Options:**
- `storageKey` - localStorage key (default: `"stnd-theme-global"`)
- `defaultTheme` - fallback theme (default: `"garden"`)
- `selector` - button selector (default: `"button[data-theme]"`)

### `setTheme(themeName, storageKey?)`

Programmatically set theme.

### `getCurrentTheme(storageKey?)`

Get current theme from localStorage.
