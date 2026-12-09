# @stnd/loader-vault

## 0.4.0

### Minor Changes

- Auto-bumped @stnd/loader-vault due to modified code.

## 0.3.0

### Minor Changes

- b88d40a: Breaking: the `vault` singleton export (and `globalThis.__vaultInstance`, the `Vault` class, `VaultMeta`) is removed. It existed because `getCollection()` returned `[]` under `astro dev` for routes added with `injectRoute()` on Astro 6.x; that no longer reproduces on Astro 7.3.6 + `@astrojs/cloudflare` 14.3.4. Read entries with `getCollection("<your collection>")`. `vaultLoader` and `resolveSlug` are unchanged, and the loader no longer logs the "getCollection returns [] in dev mode" line.

## 0.2.0

### Minor Changes

- Auto-bumped @stnd/loader-vault due to modified code.

## 0.1.3

### Patch Changes

- c6305f2: `wrangler` is now a dev dependency. Nothing in these packages imports it, but it was declared as a runtime dependency everywhere, so installing any `@stnd/*` package pulled in wrangler, workerd and miniflare (about 240 MB). The Obsidian plugin's dependency tree drops from 63 packages to 19.

## 0.1.2

### Patch Changes

- Auto-bumped @stnd/loader-vault due to modified code.

## 0.1.1

### Patch Changes

- Auto-bumped @stnd/loader-vault due to modified code.
