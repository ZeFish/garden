# Continuity Folio 🔄

A removable folio that provides page continuity tracking and restoration for Standard Garden.

## What It Does

The Continuity folio tracks which pages users visit and provides a `/resume` endpoint to return to the last visited page. It's like a "Where was I?" feature that works across sessions.

## Features

- **Automatic Tracking**: Client-side script tracks page visits in a cookie (`continuity:last-page`)
- **Resume Endpoint**: `/resume` redirects to the last visited page
- **Command Palette**: Type `::resume` in the Launcher to jump back
- **Security**: Path validation prevents open redirect vulnerabilities
- **Production Ready**: Secure cookie flags and no debug logging
- **Removable**: Delete this spore and the site still works - it just won't track continuity

## Architecture

This spore demonstrates the full folio architecture:

### 1. Roots Layer (Build-Time)

```javascript
roots: {
  routes: [
    { path: "/resume", entrypoint: "./continuity/resume.endpoint.js" }
  ],
  scripts: ["./continuity/tracker.js"]
}
```

- Injects the `/resume` route
- Injects client-side tracking script on every page

### 2. Runtime Layer (Client-Side)

```javascript
launcher: {
  label: "Resume Last Page",
  icon: "ph:arrow-u-up-left",
  trigger: (q) => q === "::resume" || /resume|continue|back/i.test(q),
  action: () => { window.location.href = "/resume"; }
}
```

- Adds "Resume" action to the Launcher (command palette)
- Responds to queries like "resume", "continue", "back"

## Cookie Schema

**Name**: `continuity:last-page`  
**Format**: URL pathname (e.g., `/@alice/my-note`)  
**Lifetime**: 7 days  
**Scope**: Entire site (`path=/`)  
**Security**: `Secure` flag enabled, `SameSite=Lax`

The `continuity:` prefix follows the "folio:setting" naming convention, making it clear this cookie belongs to a folio.

## Usage Examples

### For Users

1. **Visit some pages**: Browse around the site normally
2. **Go home**: Navigate to `/` or close the tab
3. **Resume**: Visit `/resume` or type `::resume` in the Launcher
4. **Restored**: You're back where you left off!

### For Developers

**Remove the folio**:

```bash
rm -rf apps/web/src/folios/continuity/
```

The site will continue to work - no dependencies on core systems.

**Test the endpoint**:

```bash
# Visit a page (sets cookie)
curl -c cookies.txt http://localhost:8089/@alice/some-note

# Resume (reads cookie)
curl -b cookies.txt -L http://localhost:8089/resume
# Should redirect to /@alice/some-note
```

## Excluded Paths

The tracker skips these paths to avoid noise:

- Homepage (`/`)
- Resume endpoint itself (`/resume`)
- API routes (`/api/*`)
- Internal routes (`/_*`)
- Assets (images, CSS, JS, fonts)

## Why a Cookie, Not localStorage?

Cookies work both client-side (JavaScript) and server-side (endpoint). This lets us:

1. **Track on client**: No server roundtrip for tracking
2. **Read on server**: `/resume` endpoint can read the value
3. **Persist across sessions**: Works even if you close the tab

## Security

The spore includes multiple security measures:

### Open Redirect Prevention

The `/resume` endpoint validates all redirect paths to prevent open redirect vulnerabilities:

- ✅ Allows: Valid relative paths like `/@alice/note`
- ❌ Rejects: Protocol-relative URLs like `//evil.com`
- ❌ Rejects: Absolute URLs like `http://evil.com`
- ❌ Rejects: JavaScript URLs like `javascript:alert(1)`
- ❌ Rejects: Data URLs like `data:text/html,...`

### Cookie Security

- `Secure` flag ensures cookies only transmit over HTTPS in production
- `SameSite=Lax` prevents CSRF attacks
- 7-day expiration limits exposure window

### No Production Logging

Debug logging removed from production code to avoid console clutter and potential information leakage.

## Comparison to Old System

### Before (Middleware-based)

- Hardcoded in `middleware.js`
- Cookie: `stdn_last_path`
- Automatic redirect from `/` → last page
- Couldn't be removed without breaking site

### After (Spore-based)

- Self-contained folio
- Cookie: `continuity:last-page`
- Manual opt-in via `/resume` endpoint
- Removable without side effects

## Philosophy

This spore embodies Standard Garden's principle: **Features should be removable.**

Page continuity is nice-to-have, not need-to-have. By making it a spore:

- New users don't need to learn it
- Power users can discover it organically
- Developers can remove it if it doesn't fit their use case

The site is a utility, not a trap. We provide continuity as a tool, not a leash.

---

**Created**: 2025-01-13  
**Type**: Navigation Enhancement  
**Removable**: Yes  
**Dependencies**: None
