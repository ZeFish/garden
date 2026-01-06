# Non-Critical Dependency Updates

**Date**: December 27, 2025  
**Priority**: LOW (Optional updates for next maintenance cycle)

This document lists non-critical dependency updates that are available but not required for the framework audit. These can be applied during regular maintenance cycles.

---

## Web App (`apps/web`)

### Minor Updates Available

| Package | Current | Latest | Type | Priority |
|---------|---------|--------|------|----------|
| @codemirror/language | 6.11.3 | 6.12.1 | Minor | Low |
| @codemirror/state | 6.5.2 | 6.5.3 | Patch | Low |
| @codemirror/view | 6.39.4 | 6.39.7 | Patch | Low |
| isomorphic-dompurify | 2.34.0 | 2.35.0 | Minor | Low |
| jsdom | 27.3.0 | 27.4.0 | Minor | Low |

### Notes
- All updates are minor/patch versions
- No breaking changes expected
- Can be applied in next maintenance cycle
- CodeMirror updates may include minor editor improvements

---

## Desktop App (`apps/desktop`)

### Minor Updates Available

| Package | Current | Latest | Type | Priority |
|---------|---------|--------|------|----------|
| @sveltejs/vite-plugin-svelte | 5.1.1 | 6.2.1 | Major | Medium |
| svelte | 5.46.0 | 5.46.1 | Patch | Low |
| vite | 6.4.1 | 7.3.0 | Major | Medium |

### Notes
- **vite-plugin-svelte 6.x** is a major update - review breaking changes
- **Vite 7.x** is a major update - test thoroughly before upgrading
- Svelte patch update is trivial and safe

---

## Standard Package (`packages/standard`)

### Minor Updates Available

| Package | Current | Latest | Type | Priority |
|---------|---------|--------|------|----------|
| @lucide/astro | 0.556.0 | 0.562.0 | Minor | Low |
| @types/node | 24.10.2 | 25.0.3 | Major | Low |
| sass | 1.95.0 | 1.97.1 | Minor | Low |

### Notes
- Lucide icon updates usually just add new icons
- @types/node major version is low risk
- Sass updates typically include bug fixes

---

## Recommendations

### Apply Immediately (Critical)
- ✅ **DONE** - All critical framework alignments completed

### Apply in Next Maintenance Cycle (30 days)
- [ ] CodeMirror patches (safe, low impact)
- [ ] Svelte patch updates (safe, always recommended)
- [ ] Sass minor update (safe, build tool)
- [ ] jsdom updates (safe, dev dependency)

### Apply After Testing (90 days)
- [ ] Vite 7.x (major version - needs testing)
- [ ] @sveltejs/vite-plugin-svelte 6.x (major - needs testing)
- [ ] @types/node 25.x (major - usually safe but verify)

### Monitor Continuously
- [ ] SvelteKit cookie vulnerability fix (upstream issue)
- [ ] Astro updates (rapid release cycle)
- [ ] Cloudflare Workers runtime updates

---

## Update Strategy

### 1. Patch Updates (x.x.X)
- **Frequency**: Monthly
- **Risk**: Very Low
- **Testing**: Smoke test only
- **Examples**: 5.46.0 → 5.46.1

### 2. Minor Updates (x.X.0)
- **Frequency**: Quarterly
- **Risk**: Low
- **Testing**: Full regression test
- **Examples**: 5.46.0 → 5.47.0

### 3. Major Updates (X.0.0)
- **Frequency**: As needed
- **Risk**: Medium to High
- **Testing**: Full QA cycle + beta testing
- **Examples**: 5.46.0 → 6.0.0

---

## Optional Dependencies

The following packages are listed as MISSING in npm outdated but are **optional**:

### Rollup Platform-Specific Binaries
```
@rollup/rollup-android-arm-eabi
@rollup/rollup-android-arm64
@rollup/rollup-darwin-arm64
@rollup/rollup-darwin-x64
@rollup/rollup-freebsd-arm64
@rollup/rollup-freebsd-x64
@rollup/rollup-linux-arm-gnueabihf
@rollup/rollup-linux-arm-musleabihf
@rollup/rollup-linux-arm64-gnu
@rollup/rollup-linux-arm64-musl
@rollup/rollup-linux-loong64-gnu
@rollup/rollup-linux-ppc64-gnu
@rollup/rollup-linux-riscv64-gnu
@rollup/rollup-linux-riscv64-musl
@rollup/rollup-linux-s390x-gnu
@rollup/rollup-openharmony-arm64
@rollup/rollup-win32-arm64-msvc
@rollup/rollup-win32-ia32-msvc
@rollup/rollup-win32-x64-gnu
@rollup/rollup-win32-x64-msvc
```

**Status**: ✅ **IGNORE**  
**Reason**: These are platform-specific optional dependencies. Rollup will use the generic version if platform-specific binaries are missing. No action required.

---

## Automation Recommendations

### Option 1: Dependabot (GitHub Native)
```yaml
# .github/dependabot.yml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    groups:
      patch-updates:
        patterns:
          - "*"
        update-types:
          - "patch"
      minor-updates:
        patterns:
          - "*"
        update-types:
          - "minor"
```

### Option 2: Renovate
```json
{
  "extends": ["config:base"],
  "schedule": ["before 5am on monday"],
  "packageRules": [
    {
      "matchUpdateTypes": ["patch"],
      "automerge": true
    }
  ]
}
```

### Benefits of Automation
- Automated PR creation for updates
- Grouped updates by severity
- Automatic testing via CI/CD
- Reduces manual maintenance burden

---

## Conclusion

All **critical** framework updates have been completed. The remaining updates are **optional** and can be applied during regular maintenance cycles according to the risk levels and testing requirements outlined above.

**Current Status**: ✅ **HEALTHY**  
**Next Review**: March 27, 2026 (90 days)
