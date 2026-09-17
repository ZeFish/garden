---
title: "@stnd/log"
aliases: []
created: 2026-07-05 07:44
modified: 2026-09-16T17:28:34.585Z
last_audited: 2026-07-14
audit_interval_days: 90
next_audit: 2026-10-12
audit_priority: 3
maturity: tree
mode: read
publish: true
status: active
tags:
  - package
  - stnd
theme: kernel
type: package
visibility: public
garden-url: https://standard.garden/@francis/readme
garden-short: https://stnd.gd/wAgx4e
permalink: readme
---

# @[stnd](../README)/log

Centralized logging for the Standard framework. Colored, leveled, scoped terminal output.

## ELI5

`console.log` with a name tag and a volume knob. Every `@stnd/*` package’s terminal output goes through this, so it’s consistently colored and can be turned down (`STND_LOG_LEVEL=ERROR`) without touching code.

**Use it:**

```javascript
import Log from "@stnd/log";
const log = Log({ scope: "MyModule" });
log.info("Doing the thing");
```

## Install

```bash
npm install @stnd/log
```

## Usage

### Static methods (quick & easy)

```js
import Log from "@stnd/log";

Log.info("Server started on port 3000");
Log.success("Build complete");
Log.warn("Deprecated API usage");
Log.error("Connection failed");
Log.debug("Raw payload:", data);
```

### Static methods with scope

When multiple arguments are passed, the first is treated as a scope:

```js
Log.info("Markdown", "Processing 42 files...");
Log.warn("Build", "Missing config, using defaults");
Log.error("Auth", "Token expired");
```

### Instance-based (persistent scope)

Create a scoped instance when logging repeatedly from the same module:

```js
const log = Log({ scope: "Markdown" });

log.info("Processing files...");
log.success("Compiled 42 files");
log.warn("Missing frontmatter in post.md");
log.error("Failed to parse YAML", error);
log.debug("Raw block data:", blockData);
```

### Banner

```js
Log.banner("0.18.0");
Log.banner("0.18.0", "https://custom.url");
Log.bannerSuccess("Build complete!");
```

### Fatal (throws)

```js
log.fatal("Missing required config"); // logs then throws Error
```

## Log levels

| Level   | Value | Description                          |
| ------- | ----- | ------------------------------------ |
| `DEBUG` | 0     | Development debugging                |
| `INFO`  | 1     | General information (default in dev) |
| `WARN`  | 2     | Warnings (default in production)     |
| `ERROR` | 3     | Errors only                          |
| `NONE`  | 4     | Silent                               |

### Setting the level

Priority order (highest wins):

1. **Explicit option** — `Log({ level: 'DEBUG' })`
2. **Global config** — `globalThis.__STANDARD_CONFIG__.logLevel`
3. **Environment variable** — `STND_LOG_LEVEL` or `LOG_LEVEL`
4. **Default** — `INFO` in development, `WARN` in production

```js
// Instance with explicit level
const log = Log({ level: "DEBUG", scope: "Loader" });

// Or via environment
// STND_LOG_LEVEL=DEBUG node build.js
```

### Accessing levels programmatically

```js
Log.LEVELS.DEBUG; // 0
Log.LEVELS.INFO; // 1
Log.LEVELS.WARN; // 2
Log.LEVELS.ERROR; // 3
Log.LEVELS.NONE; // 4
```

## Notes / Observations

*(jot down anything noticed here — quirks, gotchas, ideas)*

## Todo

- [ ] Nothing tracked yet. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: framework]

## License

MIT
