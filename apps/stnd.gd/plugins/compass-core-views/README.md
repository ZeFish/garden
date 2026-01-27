# Core Compass Views Spore

This spore packages the built-in Compass views as first-class extensions under the `compass:view` zone. By moving them out of core, the Compass remains slim while still exposing the familiar views.

## What it provides
- ::share — Share view
- ::api — API key view
- ::login — Login view
- ::soul — Identity view
- ::welcome — Welcome experience
- ::help — Field Guide
- ::midcentury — Midcentury art view
- ::molds — Slime molds view
- ::moderator — Moderator panel (restricted to moderator/admin roles)
- ::first-time — First-time experience for anonymous users

## How it works
- Declares `extensions.compass:view` entries in `compass-core-views.spore.js`.
- Each entry maps a trigger, metadata (title, desc, icon, size, context/roles), and a component path.
- Core Compass loads all `compass:view` extensions via `virtual:standard/components` and registers them at startup.

## Why
- Keeps core thin; views are removable without touching Compass internals.
- Aligns with the extension-slot architecture (StandardPlugin + virtual UI module).
- Enables future per-view overrides by replacing or disabling this spore.

## Notes
- Role gating is handled through `meta.requireRole` (e.g., moderator/admin).
- Components live in `apps/web/src/compass/views/` and are imported by the spore.