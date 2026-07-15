---
title: patches
aliases: []
created: 2026-07-14 22:45
modified: 2026-07-14 22:45
mode: read
publish: false
tags:
  - tooling
  - patches
theme: technical
type: note
visibility: private
---

# patches

> Local dependency patches tracked in the repository.

Use this folder for committed patch files when upstream packages need temporary fixes before official releases.

## Conventions

- Keep patches minimal and focused on one issue.
- Name patches clearly by package and version.
- Remove patches once the upstream fix is released and adopted.
- If a patch is added, document why and the expected removal condition in the relevant package README.
