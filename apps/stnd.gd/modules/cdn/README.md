---
title: cdn module
last_audited: 2026-07-06
publish: false
---

# cdn module

R2-backed content delivery route for published assets.

## Responsibilities

- Serve `/cdn/[...path]` objects from `GARDEN_BUCKET`.
- Return content-type metadata and long-lived cache headers for static asset delivery.

## Entrypoints

- Manifest: `cdn.module.ts`
- Route: `routes/[...path].js`

## This route is an origin, not the delivery layer

It streams `object.body` from R2 **untransformed, on purpose** — do not add image resizing here. Reader-facing `<img>` tags never point at `/cdn/…` directly: `@stnd/press` rewrites every rendered image src through `cfImage()` into `/cdn-cgi/image/format=auto,quality=85,width=…/cdn/…`, so Cloudflare Image Transformations sits *in front* of this route and pulls the original from it. The tuning (widths, `sizes`, quality, sharpen, and the `origins` allowlist) lives in `modules/core/index.module.js` under `press.images.cfImage`.

Two consequences worth knowing before touching anything:

- **Adding transformation here would double-transform.** The bytes this route returns are meant to be the full-resolution source.
- **Dev serves originals.** The `cfImage` layer is guarded by `!import.meta.env.DEV` (`packages/press/press.js`), because `/cdn-cgi/image/` 404s when Cloudflare isn't in front. Full-size images in `astro dev` are expected, not a bug.

## Notes

- In development or missing-object cases, the route returns a controlled 404 response.
