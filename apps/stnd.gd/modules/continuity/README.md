---
title: continuity module
last_audited: 2026-07-06
publish: false
---

# continuity module

Page-continuity and return-flow module.

## Responsibilities

- Track the user's last meaningful page on the client.
- Expose `/resume` endpoint for returning to the last page.
- Register launcher action for continuity-driven navigation.

## Entrypoints

- Manifest: `index.module.js`
- Route: `resume.endpoint.js` (`/resume`)
- Client script: `tracker.js`
- Launcher action: `actions/resume.js`

## Behavior notes

- Uses a cookie-based approach so both client tracking and server endpoint redirection can share state.
- Includes redirect-path validation to avoid open-redirect behavior.
