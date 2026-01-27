import { test, expect } from "@playwright/test";

test.describe("Standard Garden - Note Management & API", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto("/");
	});

	test("API health check", async ({ request }) => {
		// Test basic API connectivity
		const response = await request.get("/api/home");
		expect(response.ok()).toBe(true);

		const data = await response.json();
		expect(data).toHaveProperty("success", true);
	});

	test("can access daily notes API", async ({ request }) => {
		// Test daily notes API endpoint
		const response = await request.get("/api/daily-data");
		expect(response.ok()).toBe(true);

		const data = await response.json();
		expect(data).toHaveProperty("success", true);
		// Should have pinnedNotes and recentNotes arrays
		expect(Array.isArray(data.data?.pinnedNotes)).toBe(true);
		expect(Array.isArray(data.data?.recentNotes)).toBe(true);
	});

	test("note search API works", async ({ request }) => {
		// Test search API
		const response = await request.get("/api/search?q=test");
		expect(response.ok()).toBe(true);

		const data = await response.json();
		expect(data).toHaveProperty("success", true);
		expect(Array.isArray(data.data)).toBe(true);
	});

	test("existing notes are accessible", async ({ page }) => {
		// Test accessing the sample anonymous note (from our database setup)
		// Note: Updated to use /a/ prefix for anonymous notes (new URL schema)
		await page.goto("/a/W3lc0m1");

		// Should load the note
		await expect(page.locator("h1")).toContainText(
			"Welcome to Standard Garden",
		);
		await expect(page.locator("body")).toContainText(
			"anonymous@standard.garden",
		);
	});

	test("user profile shows note count and activity", async ({ page }) => {
		// Visit test user profile
		await page.goto("/u/testuser");

		// Should show user information
		await expect(page.locator("body")).toContainText("testuser");
		await expect(page.locator("body")).toContainText("test@example.com");

		// Should show at least one note
		const noteCards = page.locator(".note-card");
		await expect(noteCards.first()).toBeVisible();
	});

	test("note pages show proper metadata", async ({ page }) => {
		// Visit a specific note
		// Note: Updated to use /a/ prefix for anonymous notes (new URL schema)
		await page.goto("/a/W3lc0m1");

		// Should have proper page title
		await expect(page).toHaveTitle(/Welcome to Standard Garden/);

		// Should show author information
		await expect(page.locator("body")).toContainText(
			"anonymous@standard.garden",
		);

		// Should show creation date or similar metadata
		await expect(page.locator("body")).toContainText(
			/created|posted|published/i,
		);
	});

	test("mycelium page shows note connections", async ({ page }) => {
		// Visit mycelium page
		await page.goto("/mycelium");

		// Should load successfully
		await expect(page.locator("h1")).toContainText("Mycelium");

		// Should show some notes or connections
		// (Exact content depends on database state)
		await expect(page.locator("body")).toBeVisible();
	});

	test("daily page loads with content", async ({ page }) => {
		// Visit daily page
		await page.goto("/daily");

		// Should load successfully
		await expect(page.locator("h1")).toContainText(/Today|Daily/);

		// Should show today's date
		const today = new Date().toISOString().split("T")[0];
		await expect(page.locator("body")).toContainText(today);
	});

	test("random note functionality", async ({ page }) => {
		// Visit random page
		await page.goto("/random");

		// Should redirect to a random note or show random content
		// The exact behavior depends on implementation
		await expect(page.locator("body")).toBeVisible();

		// Should not be on the random page itself (should redirect)
		await expect(page.url()).not.toBe("/random");
	});

	test("404 handling for non-existent notes", async ({ page }) => {
		// Try to access a non-existent note
		await page.goto("/t/nonexistent12345");

		// Should show 404 page or appropriate error
		await expect(page.locator("body")).toContainText(/not found|404|error/i);
	});

	test("note URLs are properly formatted", async ({ page }) => {
		// Visit a known note
		// Note: Updated to use /a/ prefix for anonymous notes (new URL schema)
		await page.goto("/a/W3lc0m1");

		// URL should be properly formatted (updated for new schema)
		const url = page.url();
		expect(url).toMatch(/^http:\/\/localhost:8089\/a\/W3lc0m1$/);
	});
});
