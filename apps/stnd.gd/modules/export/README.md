---
title: export module
last_audited: 2026-11-28
publish: false
---

# export module

Note and garden export capabilities (Markdown, standalone offline HTML, and portable ZIP archives).

## Responsibilities

- Provide markdown/plain-text note export endpoints (`/[...slug].md`, `/[...slug].txt`, `/[...slug]/md`).
- Provide standalone offline HTML export endpoints (`/[...slug].html`, `/[...slug]/html`) and full-garden offline HTML website ZIP export (`/api/export/garden-html`).
- Expose launcher export actions (`::export`, `::export-html`, `::export-with-attachments`, `::export-my-garden`, `::export-garden-html`).

## Entrypoints

- Manifest: `index.module.js`
- Builder: `html-builder.js`
- Routes: `routes/md-endpoint.js`, `routes/html-endpoint.js`, `routes/garden-html-endpoint.js`
- Actions: `actions/export.js`
- Helpers: `utils.js`

## Notes

- Export output format is part of user trust. Changes should preserve deterministic, portable output.
