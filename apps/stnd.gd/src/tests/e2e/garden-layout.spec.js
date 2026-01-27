import { test, expect } from "@playwright/test";

/**
 * Garden Layout Frontmatter Tests
 * 
 * These tests validate that the `garden-layout: false` frontmatter property
 * correctly hides the Canopy (header) and Trail (footer) components.
 */

test.describe("Garden Layout Frontmatter", () => {
	test.beforeEach(async ({ page }) => {
		page.setDefaultTimeout(10000);
	});

	test("should hide header and footer when garden-layout is false", async ({ page }) => {
		// Navigate to test note with garden-layout: false
		await page.goto("/test-hide-layout");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// Check that the main content is visible
		const main = page.locator("main");
		await expect(main).toBeVisible();

		// Verify the header title is present in content
		const h1 = page.locator("h1").first();
		await expect(h1).toBeVisible();
		await expect(h1).toHaveText("Test Note Without Header and Footer");

		// Check that Canopy (header navigation) is NOT visible
		const header = page.locator("nav.std-nav");
		await expect(header).not.toBeVisible();

		// Check that Trail (footer) is NOT visible
		const footer = page.locator("footer");
		await expect(footer).not.toBeVisible();

		// Verify that the content is still properly rendered
		await expect(page.locator('body')).toContainText('Expected Behavior');
		await expect(page.locator('body')).toContainText('Test Content');
	});

	test("should show header and footer when garden-layout is not set (default behavior)", async ({ page }) => {
		// Navigate to test note without garden-layout frontmatter
		await page.goto("/test-with-layout");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// Check that the main content is visible
		const main = page.locator("main");
		await expect(main).toBeVisible();

		// Check that Canopy (header navigation) IS visible
		const header = page.locator("nav.std-nav");
		await expect(header).toBeVisible();

		// Check that Trail (footer) IS visible
		const footer = page.locator("footer");
		await expect(footer).toBeVisible();

		// Verify footer contains expected navigation links
		await expect(footer).toContainText("Manual");
		await expect(footer).toContainText("Pricing");
	});

	test("should show header and footer on regular static content without garden-layout", async ({ page }) => {
		// Navigate to /standard which should have normal layout
		await page.goto("/standard");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// Check that Canopy (header navigation) IS visible
		const header = page.locator("nav.std-nav");
		await expect(header).toBeVisible();

		// Check that Trail (footer) IS visible
		const footer = page.locator("footer");
		await expect(footer).toBeVisible();
	});

	test("hidden layout should still allow interaction with main content", async ({ page }) => {
		// Navigate to test note with garden-layout: false
		await page.goto("/test-hide-layout");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// Verify content is readable and interactive elements work
		const main = page.locator("main");
		await expect(main).toBeVisible();

		// Check that headings are visible
		const subheading = page.locator("h2").first();
		await expect(subheading).toBeVisible();

		// Check that lists are rendered
		const listItems = page.locator("li");
		await expect(listItems.first()).toBeVisible();

		// Check that code blocks are rendered
		const codeBlock = page.locator("pre code");
		await expect(codeBlock).toBeVisible();
	});

	test("garden-layout false should work with different themes", async ({ page }) => {
		// The test note uses "technical" theme
		await page.goto("/test-hide-layout");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// Verify theme is applied (data-theme attribute on html element)
		const html = page.locator("html");
		await expect(html).toHaveAttribute("data-theme", "technical");

		// Header should still be hidden despite theme being applied
		const header = page.locator("nav.std-nav");
		await expect(header).not.toBeVisible();

		// Footer should still be hidden despite theme being applied
		const footer = page.locator("footer");
		await expect(footer).not.toBeVisible();
	});

	test("Backpack should still be present when layout is hidden", async ({ page }) => {
		// The Backpack component should remain even when Canopy and Trail are hidden
		// as it contains system functionality (toasts, command palette, etc.)
		await page.goto("/test-hide-layout");

		// Wait for page to fully load
		await page.waitForLoadState("networkidle");

		// Header and footer should be hidden
		const header = page.locator("nav.std-nav");
		await expect(header).not.toBeVisible();
		const footer = page.locator("footer");
		await expect(footer).not.toBeVisible();

		// System layer (Backpack) should still exist in the DOM for functionality
		// Note: Backpack may not be immediately visible but should be present
		const standardOS = page.locator("#standard-os");
		// We just check that it exists in the DOM, not necessarily visible
		await expect(standardOS).toBeAttached();
	});
});
