# Launcher Core

This plugin provides the core actions and views for the Launcher command palette.

## Views Provided
- `::share` — Share view
- `::api` — API key view
- `::login` — Login view
- `::soul` — Identity view
- `::welcome` — Welcome experience
- `::help` — Field Guide
- `::midcentury` — Midcentury art view
- `::molds` — Slime molds view
- `::moderator` — Moderator panel (restricted to moderator/admin roles)
- `::first-time` — First-time experience for anonymous users

## Action Modules Provided
- `navigation.js`
- `colormodes.js`
- `languages.js`
- `editor.js`
- `notes.js`
- `system.js`
- `debug.js`
- `sharing.js`

## Architecture
This plugin uses the Standard Plugin system to register components in the `launcher:view` zone and actions in the `launcher:action` zone. Combined for efficiency and clarity.
