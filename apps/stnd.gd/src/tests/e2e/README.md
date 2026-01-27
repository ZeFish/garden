# Standard Garden - Playwright Tests

Comprehensive end-to-end tests for Standard Garden using Playwright.

> **📖 For detailed testing documentation, see [TESTING.md](./TESTING.md)**

## Quick Start

```bash
# Run all tests
npm run test:playwright

# Run with UI for debugging
npm run test:ui

# Run specific test file
npx playwright test anonymous-user.spec.js
```

## Setup

Before running tests, ensure you have:

1. **Dependencies installed**: `npm install` in the monorepo root
2. **Browsers installed**: `npx playwright install --with-deps chromium`
3. **Database ready** (for local tests): Run `npm run db:reset:local` to set up test data

## Test Files

### `anonymous-user.spec.js`

Tests the complete anonymous user journey:

- Homepage loading and basic functionality
- Anonymous note creation
- Note viewing and expiration notices
- Basic navigation

### `authenticated-user.spec.js`

Tests authenticated user features:

- Login flow through command palette
- User profile pages
- Private vs public note access
- User-specific navigation

### `command-palette.spec.js`

Tests the StandardGate command system:

- Keyboard shortcuts (Cmd+K/Ctrl+K)
- Command search and navigation
- Mouse interaction
- Help system access

### `note-management.spec.js`

Tests note management and API endpoints:

- API connectivity and responses
- Note viewing and metadata
- Search functionality
- User profiles and note listings

## Running Tests

```bash
# Run all tests
npm run test:playwright

# Run with UI for debugging
npm run test:ui

# Run specific test file
npx playwright test anonymous-user.spec.js

# Run in debug mode
npm run test:debug

# Run tests in a specific browser
npx playwright test --project=chromium

# Run on mobile viewport
npx playwright test --project="Mobile Chrome"
```

## Test Data

Tests rely on the database migration data:

- **Anonymous user** (id=1): `anonymous@standard.garden`
- **Test user** (id=2): `test@example.com` / `testuser`
- **Sample notes**: Welcome note, test notes, private notes, featured content

Run `npm run db:reset:local` before tests to ensure fresh data.

## CI/CD Integration

Tests run automatically in GitHub Actions on push/PR to `main`.

**CI Environment:**
- Uses Node adapter with mock Cloudflare bindings
- Only runs basic UI tests (anonymous-user.spec.js)
- API and auth tests disabled (require full Cloudflare environment)

**For complete details**, see [TESTING.md](./TESTING.md).

## Writing New Tests

1. Create new `.spec.js` files in the `tests/` directory
2. Use descriptive test names and organize with `test.describe()`
3. Follow the existing patterns for page navigation and assertions
4. Test both happy paths and error conditions

## Debugging

- Use `npm run test:ui` for visual debugging
- Add `await page.pause()` in tests for manual inspection
- Check browser console logs with `page.on('console', msg => console.log(msg.text()))`

## Database Dependencies

Tests assume the following data exists (from migration):

```sql
-- Users
INSERT INTO users VALUES (1, 'anonymous@standard.garden', 'anonymous', 'anonymous', ...);
INSERT INTO users VALUES (2, 'test@example.com', 'testuser', 'free', ...);

-- Notes
INSERT INTO notes VALUES ('W3lc0m1', NULL, 1, 'Welcome to Standard Garden', ...);
INSERT INTO notes VALUES ('X9tH7cL', 'my-test-note', 2, 'My Test Note', ...);
INSERT INTO notes VALUES ('Q4mN2zP', 'private-note', 2, 'Private Test Note', ...);
-- Featured note: ('Z8rK3Vo', 'featured-note', 2, 'Today's Featured Note', ...);
```
