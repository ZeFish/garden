---
publish: false
---
# API Endpoints Directory

This directory contains **only** Astro API endpoints that require special response types. All other functionality has been migrated to Astro Actions.

## Current Endpoints (2 files)

### `og.png.js`

- **Purpose**: OpenGraph image generator (returns PNG/SVG binary data)
- **Why API**: Must return binary image data, not JSON
- **Route**: `GET /api/og.png?title=...&theme=...&author=...`

### `users/[id]/custom.css.ts`

- **Purpose**: Serves user's custom CSS with CDN-friendly caching (ETags, 304 responses)
- **Why API**: Must be accessible via `<link>` tag, requires special caching headers
- **Route**: `GET /api/users/:id/custom.css`

## Migrated to Actions (2025-01-21)

The following endpoints were migrated to Astro Actions for type-safety and consistency:

| Former Endpoint                       | New Action                                                |
| ------------------------------------- | --------------------------------------------------------- |
| `POST /api/auth/challenge`            | `requestAuthChallenge`                                    |
| `POST /api/auth/verify`               | `verifyAuthCode`                                          |
| `GET /api/notes/[slug]`               | `getNote` (with `includeHtml`, `includeVitality` options) |
| `PUT /api/notes/[slug]`               | `updateNote`                                              |
| `DELETE /api/notes/[slug]`            | `deleteNote`                                              |
| `GET /api/user/preferences`           | `getPreferences`                                          |
| `PUT /api/user/preferences`           | `updatePreferences`                                       |
| `GET /api/user/custom-domain`         | `getCustomDomain`                                         |
| `POST /api/user/custom-domain`        | `setCustomDomain`                                         |
| `DELETE /api/user/custom-domain`      | `removeCustomDomain`                                      |
| `POST /api/user/custom-domain/verify` | `verifyCustomDomain`                                      |
| `GET /api/user/email-address`         | `getEmailAddress`                                         |
| `POST /api/user/email-address`        | `regenerateEmailAddress`                                  |
| `GET /api/moderator/stats`            | `getModeratorStats`                                       |

## Guidelines

### When to Add an API Endpoint

Only add an API endpoint when:

1. **Binary response**: Must return non-JSON (images, CSS, binary data)
2. **CDN caching**: Requires ETag, 304 Not Modified, or special Cache-Control headers
3. **External access**: Needs to be **accessed by URL** (e.g., `<link>`, `<img>`)

### When to Use an Action Instead

Use an Astro Action for everything else:

- Internal JSON responses
- Form mutations (create, update, delete)
- Type-safe validation with Zod
- Both client and server-side callable

## See Also

- `src/actions/index.ts` - All Astro Actions
- `AGENTS.md` - Architecture overview
