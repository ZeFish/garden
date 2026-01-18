# Scripts

We keep scripts here the way we keep chisels: sharp, labeled, and only as many as we truly need.

## What belongs here

- **One-off maintenance** tasks that shouldn’t live in app code.
- **Operational helpers** for local setup or verification.
- **Project hygiene** tools that keep the garden tidy.

## What does not belong here

- App logic.
- Long-term workflows better expressed in `package.json` scripts.
- Backward-compatibility shims. We don’t keep them.

## How to add a script

- Keep it small and single‑purpose.
- Name it clearly.
- Explain the *why* in a comment at the top.

If you don’t need it this month, you probably don’t need it at all.