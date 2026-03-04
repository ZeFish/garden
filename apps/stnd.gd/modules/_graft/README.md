# Graft Toolbar Folio

Provides the global selection toolbar that surfaces Layer 4 (Graft) folio actions.

This folio registers the `GraftToolbar.svelte` component into the `backpack` zone so it is available across the site UI. The toolbar:

- Listens for text selection
- Asks the folio registry who can handle a selection
- Renders available graft actions from folios (label, icon, action)

Design notes:

- This is a system-level component and should stay lightweight
- Use folio `graft` hook to expose an action (see `apps/web/folios/README.md` for folio anatomy)

To disable this feature temporarily, rename the folder to `_graft/`.
