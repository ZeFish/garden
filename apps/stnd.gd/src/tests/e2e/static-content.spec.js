import { test, expect } from "@playwright/test";

/**
 * Static Content Loading Tests
 * 
 * These tests validate that static content files from /content directory
 * are loaded before database notes.
 */

test.describe("Static Content Loading", () => {
	test.beforeEach(async ({ page }) => {
		page.setDefaultTimeout(10000);
	});

	test("should load static content from /content/standard.md at /standard", async ({ page }) => {
		// Navigate to /standard which should load static content
		const response = await page.goto("/standard");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// Check that the page loaded successfully (no 404)
		expect(response?.status()).not.toBe(404);

		// Check that content is visible
		const main = page.locator("main");
		await expect(main).toBeVisible();

		// Static content should have "The Standard" title
		const h1 = page.locator("h1").first();
		await expect(h1).toBeVisible();
		await expect(h1).toHaveText("The Standard");

		// Should contain expected content from standard.md
		await expect(page.locator('body')).toContainText('Why we build differently');
	});

	test("should still load database notes when no static content exists", async ({ page }) => {
		// Try to load a known database note
		// Note: 'W3lc0m1' is the sample anonymous note nano_id from seed data
		// This test depends on the database being seeded with this note
		await page.goto("/a/W3lc0m1");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// CRITICAL: Check that error message is NOT visible
		const errorBadge = page.locator('.badge.error');
		await expect(errorBadge).not.toBeVisible();

		// Check that "Failed to load note" text is NOT present
		await expect(page.locator('body')).not.toContainText('Failed to load note');
	});

	test("static content should not show edit/delete buttons", async ({ page }) => {
		// Navigate to static content
		await page.goto("/standard");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// Static content should not have edit button
		const editButton = page.locator('button:has-text("Edit")');
		await expect(editButton).not.toBeVisible();

		// Static content should not have delete button
		const deleteButton = page.locator('button:has-text("Delete")');
		await expect(deleteButton).not.toBeVisible();
	});

	test("static content should not show metadata footer", async ({ page }) => {
		// Navigate to static content
		await page.goto("/standard");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// Static content should not have metadata component
		const metadata = page.locator('.note-metadata');
		await expect(metadata).not.toBeVisible();
	});

	test("static content should not show backlinks or related notes", async ({ page }) => {
		// Navigate to static content
		await page.goto("/standard");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// Static content should not have backlinks section
		// Check for both the component class and loading fallback
		const backlinks = page.locator('[slot="footer-col-2"]').locator('.backlinks-loading, .note-backlinks');
		await expect(backlinks).not.toBeVisible();

		// Static content should not have related notes section
		const relatedNotes = page.locator('[slot="footer-col-3"]').locator('.related-loading, .related-notes');
		await expect(relatedNotes).not.toBeVisible();
	});

	test("static content takes priority over database notes with same slug", async ({ page }) => {
		// This test verifies that when both a static content file AND a database note
		// exist with the same slug, the static content is rendered (not the database note)
		
		// Navigate to /standard (which has both a static file and could have a db note)
		await page.goto("/standard");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// Verify it's the static content by checking for expected static content
		const h1 = page.locator("h1").first();
		await expect(h1).toHaveText("The Standard");
		await expect(page.locator('body')).toContainText('Why we build differently');

		// Verify it's NOT showing database note features
		// (edit button would only appear for database notes if user owns them)
		const metadata = page.locator('.note-metadata');
		await expect(metadata).not.toBeVisible();
	});
});
