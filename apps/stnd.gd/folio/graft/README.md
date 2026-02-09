# Graft Toolbar Plugin

Provides the global selection toolbar that surfaces Layer 4 (Graft) plugin actions.

This plugin registers the `GraftToolbar.svelte` component into the `backpack` zone so it is available across the site UI. The toolbar:

- Listens for text selection
- Asks the plugin registry who can handle a selection
- Renders available graft actions from plugins (label, icon, action)

Design notes:
- This is a system-level component and should stay lightweight
- Use plugin `graft` hook to expose an action (see `apps/web/plugins/README.md` for plugin anatomy)

To disable this feature temporarily, rename the folder to `_graft/`.
