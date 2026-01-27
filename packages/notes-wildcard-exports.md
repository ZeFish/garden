# Simplify per-package exports to wildcard mapping

**Date:** 2026-01-27

## Summary

We replaced repetitive per-subpackage `exports` entries with wildcard mappings in a small set of packages to reduce maintenance burden and keep package manifests DRY.

PR: https://github.com/ZeFish/Standard-Garden/pull/556 (branch: `chore/wildcard-exports`)

## Context

The `@stnd` fonts package had an explicit export for every font:
```json
"./inter": "./inter/index.plugin.js",
"./inter/*": "./inter/*",
"./kalice": "./kalice/index.plugin.js",
"./kalice/*": "./kalice/*",
...
```

Maintaining this list by hand is error-prone and repetitive. We followed the project's "DRY" principle and replaced these repetitive listings with safe wildcard exports that preserve the same resolution semantics.

## Implementation

- `packages/fonts/package.json` — replaced the long explicit exports list with the following:
```json
"exports": {
  "./*": "./*/index.plugin.js",
  "./*/*": "./*/*"
}
```
This maps:
- `@stnd/fonts/<font>` → `./<font>/index.plugin.js`
- `@stnd/fonts/<font>/<asset>` → `./<font>/<asset>`

- `packages/plugins/package.json` — consolidated repetitive plugin exports while keeping explicit top-level files:
```json
"exports": {
  ".": "./loader.js",
  "./loader.js": "./loader.js",
  "./virtual.js": "./virtual.js",
  "./*": "./*/index.js",
  "./*/*": "./*/*"
}
```
We kept explicit mappings for top-level files (e.g., `./loader.js`, `./virtual.js`) to avoid accidental collisions and to preserve direct top-file imports.

## Key files modified

- `packages/fonts/package.json`
- `packages/plugins/package.json`

(Committed on branch `chore/wildcard-exports`, PR linked above.)

## Rationale & Decisions

- DRY: minimizing repeated declarations makes adding/removing fonts/plugins trivial.
- Predictable: `@stnd/<pkg>/<name>` will now consistently resolve to `./<name>/index.*`.
- Safe: we added `./*/*` to keep nested asset imports intact (e.g. `@stnd/fonts/inter/inter.css` remains accessible).
- Conservative with top-level files: when packages had meaningful top-level files (e.g. `loader.js`), we retained explicit exports for them.

If a submodule does not follow the `index.*` convention (rare), we should add an explicit export for that case rather than attempt a universal rule.

## Testing checklist (suggested manual tests)

- [ ] In your local workspace, run a dependency install (pnpm preferred):
  - `pnpm install` (or `pnpm -w install`)
- [ ] Verify basic import resolution in Node (after install):
  - `node -e "import('@stnd/fonts/inter').then(m => console.log('ok')).catch(e => console.error(e))"`
  - `node -e "import('@stnd/plugins/robots').then(m => console.log('ok')).catch(e => console.error(e))"`
- [ ] Verify nested asset access:
  - Ensure `@stnd/fonts/inter/inter.css` or similar resolves when the package is consumed by an app.
- [ ] Run the dev server(s) that rely on fonts/plugins and ensure there are no module-not-found errors:
  - `pnpm -w run dev` or run the relevant app (e.g., `pnpm -C apps/ade dev`, `pnpm -C apps/web dev`)
- [ ] Run the test-suite / build step: `pnpm -w build` / `pnpm -w test`

## Rollback / Recovery

Reverting is straightforward:
- Revert the commit or the PR (`git revert <commit>` or use GitHub UI to revert the PR) and re-add explicit exports.

## Notes / Next steps

- If TypeScript consumers require precise subpath typings, consider adding `types`/`typesVersions` entries (only if needed).
- If you prefer a fully explicit listing (for strict control), we could add a small generator script that builds the `exports` map automatically from the filesystem to keep it in-sync (this was considered but not implemented since wildcard mapping is both simpler and safe for our use case).

---

If you'd like, I can run the smoke tests (dev builds) and merge the PR once you've reviewed. Otherwise, feel free to request any additional changes (e.g., keep explicit exports for a specific package).