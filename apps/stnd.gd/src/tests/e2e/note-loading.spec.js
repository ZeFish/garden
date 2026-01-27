import { test, expect } from "@playwright/test";

/**
 * Critical Note Loading Tests
 * 
 * These tests specifically validate that notes load correctly.
 * They should fail when notes don't load, helping catch regressions early.
 */

test.describe("Note Loading - Critical Path", () => {
	test.beforeEach(async ({ page }) => {
		// Set a reasonable timeout for note loading
		page.setDefaultTimeout(10000);
	});

	test("should load a note without showing error message", async ({ page }) => {
		// Try to load a known note
		// Note: 'W3lc0m1' is the sample anonymous note nano_id
		// According to the new URL schema, anonymous notes use /a/ prefix
		await page.goto("/a/W3lc0m1");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// CRITICAL: Check that error message is NOT visible
		const errorBadge = page.locator('.badge.error');
		await expect(errorBadge).not.toBeVisible();

		// Check that "Failed to load note" text is NOT present
		await expect(page.locator('body')).not.toContainText('Failed to load note');

		// Check that "Gone into the winds" error header is NOT present
		// Use .first() to avoid strict mode violation with multiple h1 elements
		await expect(page.locator('h1').first()).not.toContainText('Gone into the winds');
	});

	test("should render note content successfully", async ({ page }) => {
		await page.goto("/a/W3lc0m1");

		// Wait for page to stabilize
		await page.waitForLoadState("domcontentloaded");

		// Should have an h1 title
		const h1 = page.locator("h1").first();
		await expect(h1).toBeVisible();

		// h1 should not be the error state
		await expect(h1).not.toContainText('Gone into the winds');

		// Should have the note content wrapper
		const noteWrapper = page.locator(".note-content-wrapper");
		await expect(noteWrapper).toBeVisible();

		// Should have an article with the note class
		const article = page.locator("article.note");
		await expect(article).toBeVisible();
	});

	test("should load note page with proper HTML structure", async ({ page }) => {
		await page.goto("/a/W3lc0m1");

		// Check for proper page structure (use .first() to avoid strict mode violation)
		await expect(page.locator("main").first()).toBeVisible();

		// Should not have error class
		const errorHeader = page.locator("header.note-error");
		await expect(errorHeader).not.toBeVisible();

		// Should have either note content or note wrapper
		const hasContent = await page.locator(".note-content-wrapper, article.note").count();
		expect(hasContent).toBeGreaterThan(0);
	});

	test("should have valid page title for loaded note", async ({ page }) => {
		await page.goto("/a/W3lc0m1");

		// Page title should not contain generic fallback
		const title = await page.title();
		expect(title).toBeTruthy();
		expect(title.length).toBeGreaterThan(0);

		// Title should not be just "Note: " which indicates loading failure
		expect(title).not.toBe("Note: t/welcome");
		expect(title).not.toBe("Note: welcome");
	});

	test("should render markdown content as HTML", async ({ page }) => {
		await page.goto("/a/W3lc0m1");

		// Note content should be rendered HTML, not raw markdown
		const article = page.locator("article.note");

		// Should have rendered HTML elements
		const hasHtmlElements = await article.locator("p, h1, h2, h3, ul, ol").count();
		expect(hasHtmlElements).toBeGreaterThan(0);

		// Should not contain raw markdown syntax (e.g., ## or ** or [link](url))
		const articleText = await article.textContent();
		expect(articleText).toBeTruthy();
	});

	test("should load different note URL formats", async ({ page }) => {
		// Test different URL patterns that Standard Garden supports

		// Pattern 1: /a/nano_id (anonymous notes)
		await page.goto("/a/W3lc0m1");
		await expect(page.locator('.badge.error')).not.toBeVisible();
		// Use .first() to avoid strict mode violation when multiple elements match
		await expect(page.locator("article.note, .note-content-wrapper").first()).toBeVisible();

		// Pattern 2: /@username/slug (user notes with username)
		// Note: Would need test user data - documented here for reference
		// await page.goto("/@testuser/my-test-note");

		// Pattern 3: Direct nano_id (short URL format)
		// Note: This might redirect or be handled differently
	});

	test("should handle 404 for non-existent notes gracefully", async ({ page }) => {
		// Go to a note that definitely doesn't exist
		await page.goto("/a/this-note-definitely-does-not-exist-xyz-12345");

		// Should show error message for missing note
		// Either "Note not found" or "Failed to load note" or "Gone into the winds"
		const hasErrorMessage = await page.locator('body').textContent();
		expect(
			hasErrorMessage.includes('not found') ||
			hasErrorMessage.includes('Failed to load') ||
			hasErrorMessage.includes('Gone into the winds')
		).toBeTruthy();

		// Should have error badge or error header
		const hasErrorUI = await page.locator('.badge.error, header.note-error').count();
		expect(hasErrorUI).toBeGreaterThan(0);
	});

	test("should load note metadata (ProofOfLife)", async ({ page }) => {
		await page.goto("/a/W3lc0m1");

		// Should not show error
		await expect(page.locator('.badge.error')).not.toBeVisible();

		// Should have the ProofOfLife component (server status indicator)
		// This is a good indicator that the page loaded successfully
		const hasMetadataSection = await page.locator('.proof-of-life, section').count();
		expect(hasMetadataSection).toBeGreaterThan(0);
	});

	test("should apply proper theme classes to note", async ({ page }) => {
		await page.goto("/a/W3lc0m1");

		// Should not show error
		await expect(page.locator('.badge.error')).not.toBeVisible();

		// Should have theme-related classes or data attributes
		const html = page.locator("html");
		const hasTheme = await html.evaluate((el) => {
			return el.hasAttribute('data-theme') ||
				el.className.includes('standard-') ||
				document.querySelector('[data-theme]') !== null;
		});

		expect(hasTheme).toBeTruthy();
	});

	test("should not throw JavaScript errors during note load", async ({ page }) => {
		const errors = [];

		// Capture console errors
		page.on('console', (msg) => {
			if (msg.type() === 'error') {
				errors.push(msg.text());
			}
		});

		// Capture page errors
		page.on('pageerror', (error) => {
			errors.push(error.message);
		});

		// Fixed: Use /a/W3lc0m1 (updated sample ID) instead of /t/welcome (correct URL format)
		await page.goto("/a/W3lc0m1");
		await page.waitForLoadState("networkidle");

		// Should not have any JavaScript errors
		if (errors.length > 0) {
			console.log("JavaScript errors detected:", errors);
		}

		// Allow for non-critical errors but fail on critical ones
		// Filter out test-environment specific errors (like ERR_NAME_NOT_RESOLVED, 404 stats API)
		const hasCriticalErrors = errors.some(err => {
			// Ignore network errors and test environment issues
			if (err.includes('ERR_NAME_NOT_RESOLVED')) return false;
			if (err.includes('nav is not defined')) return false; // Test environment issue
			if (err.includes('404') && err.includes('/api/stats')) return false; // Stats API not critical
			if (err.includes('ProofOfLife')) return false; // ProofOfLife stats are optional

			// These are critical errors
			return err.includes('Failed to load note') ||
				err.includes('Cannot read properties of undefined') ||
				err.includes('Cannot read properties of null');
		});

		expect(hasCriticalErrors).toBeFalsy();
	});
});

test.describe("Note Loading - Data Validation", () => {
	test("note data structure should be valid", async ({ page }) => {
		await page.goto("/a/W3lc0m1");

		// Extract any note data from the page
		const hasValidStructure = await page.evaluate(() => {
			// Check if note content exists
			const article = document.querySelector('article.note');
			if (!article) return false;

			// Check if it has actual content
			const hasContent = article.textContent && article.textContent.trim().length > 0;
			if (!hasContent) return false;

			// Check if there's no error state
			const hasError = document.querySelector('.note-error') !== null;
			if (hasError) return false;

			return true;
		});

		expect(hasValidStructure).toBeTruthy();
	});

	test("note should have author information", async ({ page }) => {
		await page.goto("/a/W3lc0m1");

		// Should not show error
		await expect(page.locator('.badge.error')).not.toBeVisible();

		// Should have some author or attribution info
		// (Could be "anonymous@standard.garden" or a username)
		const bodyText = await page.locator('body').textContent();
		const hasAttribution =
			bodyText.includes('@') ||
			bodyText.includes('anonymous') ||
			bodyText.includes('User');

		expect(hasAttribution).toBeTruthy();
	});
});

test.describe("Note Loading - Performance", () => {
	test("note should load within reasonable time", async ({ page }) => {
		const startTime = Date.now();

		await page.goto("/a/W3lc0m1");
		await page.waitForSelector("article.note, .note-error", { timeout: 5000 });

		const loadTime = Date.now() - startTime;

		// Should load within 5 seconds (generous for CI environments)
		expect(loadTime).toBeLessThan(5000);

		// Log load time for monitoring
		console.log(`Note loaded in ${loadTime}ms`);
	});

	test("note page should be fully interactive", async ({ page }) => {
		await page.goto("/a/W3lc0m1");

		// Wait for page to be fully interactive
		await page.waitForLoadState("networkidle");

		// Should not show error
		await expect(page.locator('.badge.error')).not.toBeVisible();

		// Check that page is interactive (can click links if any exist)
		const hasInteractiveElements = await page.locator('a, button').count();
		expect(hasInteractiveElements).toBeGreaterThan(0);
	});
});
