# Auth State Fix Verification Guide

## Issue Fixed
**Problem**: User could upload notes via drag-and-drop but couldn't edit them with `Cmd+E`
**Root Cause**: `cleanupStaleSession()` was clearing the `userStore` after it was hydrated from server
**Fix**: Removed the incorrect `clearUser()` call from `cleanupStaleSession()`

## Files Changed
1. **apps/web/src/lib/os/auth.js**
   - Modified `cleanupStaleSession()` to only clean localStorage
   - Removed `clearUser()` call that was wiping freshly hydrated state
   
2. **apps/web/src/lib/os/boot.js**
   - Added verification logging after `cleanupStaleSession()`
   - Ensures userStore is still populated after cleanup
   
3. **apps/web/src/lib/features/gate/modules/notes.js**
   - Enhanced `::edit` command with diagnostic logging
   - Detects when server session exists but client store is empty

## How to Verify the Fix

### Prerequisites
1. Start the dev server: `npm run dev`
2. Open browser to `http://localhost:8089`
3. Open browser console (F12)

### Test Steps

#### 1. Log in
- Open command palette: `Cmd+K` (Mac) or `Ctrl+K` (Windows/Linux)
- Type "login" and select it
- Enter your email and get the OTP code
- Complete login

**Expected Console Output:**
```
⚡️ Session hydrated from server for: your@email.com
✅ User store verified after cleanup: your@email.com
```

#### 2. Upload a Note via Drag-and-Drop
- Create a test markdown file:
  ```bash
  echo "# Test Note\n\nThis is a test." > test-note.md
  ```
- Drag and drop `test-note.md` onto the browser window
- You should be redirected to `/@username/test-note`

**Expected Console Output:**
```
🌱 Standard Garden OS: Booting...
⚡️ Session hydrated from server for: your@email.com
✅ User store verified after cleanup: your@email.com
✅ Standard Garden OS Ready
```

#### 3. Try to Edit the Note
- Press `Cmd+E` (Mac) or `Ctrl+E` (Windows/Linux)
- **BEFORE FIX**: Would show "Please log in to edit notes" error
- **AFTER FIX**: Should navigate to `/press/@username/test-note` editor

**Expected Console Output (DEV mode only):**
```
🔍 [::edit] Current user: { email: "your@email.com", id: 123 }
🔍 [::edit] Server session exists: true
```

Then the app navigates to the editor without any additional logging.

### What Was Happening Before

**Before the fix**, the boot sequence was:
```javascript
// 1. Hydrate from server ✅
hydrateAuthFromServer(); // Sets userStore from window.__INITIAL_USER__

// 2. Clean up stale state ❌
cleanupStaleSession(); // Called clearUser(), wiping the store!

// Result: userStore is empty even though server knows user is logged in
```

**After the fix**, the boot sequence is:
```javascript
// 1. Hydrate from server ✅
hydrateAuthFromServer(); // Sets userStore from window.__INITIAL_USER__

// 2. Clean up stale localStorage only ✅
cleanupStaleSession(); // Only removes localStorage.std_session

// 3. Verify state is still good ✅
console.log("✅ User store verified after cleanup:", user.email);

// Result: userStore remains populated with server session data
```

## Debug Scenarios

### Scenario A: Bug Still Occurs
If you still see "Please log in to edit notes" after the fix, check console for:
```
❌ BUG DETECTED: Server session exists but client store is empty!
This suggests the boot sequence failed to hydrate the store.
```

This would indicate a different issue (possibly a timing/race condition).

### Scenario B: No Server Session
If you see:
```
🌱 Standard Garden OS: Booting...
🔍 Checking client-side session fallback...
```

This means `window.__INITIAL_USER__` was not injected by the server. Check:
- Is the session cookie being sent with requests?
- Is middleware properly verifying the session?
- Is `Base.astro` properly injecting the user?

### Scenario C: Fix Works
Expected happy path:
```
🌱 Standard Garden OS: Booting...
⚡️ Session hydrated from server for: your@email.com
✅ User store verified after cleanup: your@email.com
📋 Gate system initialized
⌨️ Keyboard shortcuts initialized
✅ Standard Garden OS Ready
```

Then when you press `Cmd+E` (DEV mode only):
```
🔍 [::edit] Current user: { email: "your@email.com", id: 123 }
🔍 [::edit] Server session exists: true
```

Then the app navigates to `/press/@username/note-slug` without further console output.

## Technical Details

### Why This Bug Existed
The `cleanupStaleSession()` function was designed to clean up old localStorage tokens when users switched to httpOnly cookie authentication. However, it was incorrectly also clearing the user store, which had just been populated from the server session.

### The Fix Philosophy
Following the "Trust the Server" principle in the comments:
- Server middleware validates JWT from httpOnly cookie
- Server injects `window.__INITIAL_USER__` into page
- Client hydrates store from server data
- Client should NOT clear this freshly hydrated state

The fix aligns the implementation with the documented intent.

### Future Improvements
Consider removing `cleanupStaleSession()` entirely once all users have migrated to httpOnly cookies, as localStorage sessions are deprecated.
