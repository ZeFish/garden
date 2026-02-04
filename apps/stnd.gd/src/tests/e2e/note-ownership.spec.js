/**
 * Integration tests for note ownership verification
 * Tests that users can only edit and delete their own notes
 */

import { test, expect } from "@playwright/test";
import { authenticateUser } from "./utils/auth.js";

const FRANCIS = { id: 2, email: "francisfontaine@gmail.com" };
// Note: The ATTACKER user (id: 999) is seeded via migration 0004_add_test_users.sql
const ATTACKER = { id: 999, email: "attacker@example.com" };

test.describe("Note Ownership Verification", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto("/");
	});

	test.describe("Anonymous users", () => {
		test("cannot edit other users' notes", async ({ page }) => {
			// Navigate to testuser's public note
			await page.goto("/@testuser/my-test-note");

			// Wait for page to load - use first h1 in the main content
			await expect(page.locator("h1").first()).toContainText("Test Note", { ignoreCase: true });

			// Try to open command palette and search for edit
			await page.keyboard.press(
				process.platform === "darwin" ? "Meta+k" : "Control+k"
			);

			// Wait for command palette with longer timeout for client:load hydration
			await expect(page.locator(".std-gate")).toBeVisible({ timeout: 10000 });

			// Search for edit command
			await page.fill(".std-gate-input", "edit");

			// Wait for gate items to appear or stabilize
			const gateItems = page.locator(".std-gate-item");
			await expect(gateItems).toHaveCount(await gateItems.count(), { timeout: 2000 }).catch(() => { });

			// For anonymous users, edit commands for notes they don't own should not be present
			const itemCount = await gateItems.count();
			if (itemCount > 0) {
				// Verify none of the visible commands offer "edit this note"
				for (let i = 0; i < itemCount; i++) {
					const itemText = await gateItems.nth(i).textContent();
					expect(itemText?.toLowerCase()).not.toContain("edit this note");
				}
			}
		});

		test("cannot delete other users' notes", async ({ page }) => {
			// Navigate to testuser's public note
			await page.goto("/@testuser/my-test-note");

			// Wait for page to load - use first h1
			await expect(page.locator("h1").first()).toContainText("Test Note", { ignoreCase: true });

			// Try to open command palette and search for delete
			await page.keyboard.press(
				process.platform === "darwin" ? "Meta+k" : "Control+k"
			);

			// Wait for command palette with longer timeout for client:load hydration
			await expect(page.locator(".std-gate")).toBeVisible({ timeout: 10000 });

			// Search for delete command
			await page.fill(".std-gate-input", "delete");

			// Wait for gate items to appear or stabilize
			const gateItems = page.locator(".std-gate-item");
			await expect(gateItems).toHaveCount(await gateItems.count(), { timeout: 2000 }).catch(() => { });

			// Ensure none of the visible gate items contains a delete action for this note
			const itemCount = await gateItems.count();
			if (itemCount > 0) {
				for (let i = 0; i < itemCount; i++) {
					const itemText = await gateItems.nth(i).textContent();
					expect(itemText?.toLowerCase()).not.toContain("delete this note");
				}
			}
		});

		test("cannot access edit API endpoint for other users' notes", async ({
			request,
		}) => {
			// Try to update testuser's note directly via API
			// This should fail because we're not authenticated
			const response = await request.put("/api/notes/my-test-note", {
				data: {
					title: "Hacked Title",
					content: "Hacked content",
				},
			});

			// Should return 401 Unauthorized or 404 Not Found
			expect(response.ok()).toBe(false);
			expect([401, 404, 405]).toContain(response.status());
		});

		test("cannot access delete API endpoint for other users' notes", async ({
			request,
		}) => {
			// Try to delete testuser's note directly via API
			const response = await request.delete("/api/notes/my-test-note");

			// Should return 401 Unauthorized or 404 Not Found
			expect(response.ok()).toBe(false);
			expect([401, 404, 405]).toContain(response.status());
		});
	});

	test.describe("Authenticated users", () => {
		test("cannot edit other users' notes", async ({ page }) => {
			// Authenticate as Attacker
			await authenticateUser(page, ATTACKER);

			// Navigate to Francis's note
			await page.goto("/@francis/my-test-note");

			// Wait for page to load
			await expect(page.locator("h1").first()).toContainText("Test Note", {
				ignoreCase: true,
			});

			// Open command palette
			await page.keyboard.press(
				process.platform === "darwin" ? "Meta+k" : "Control+k",
			);
			await expect(page.locator(".std-gate")).toBeVisible({ timeout: 10000 });

			// Search for edit
			await page.fill(".std-gate-input", "edit");

			// Verify edit command is NOT present
			await expect
				.poll(
					async () => {
						const gateItems = page.locator(".std-gate-item");
						const itemCount = await gateItems.count();
						if (itemCount > 0) {
							for (let i = 0; i < itemCount; i++) {
								const itemText = await gateItems.nth(i).textContent();
								if (itemText?.toLowerCase().includes("edit this note")) {
									return true;
								}
							}
						}
						return false;
					},
					{ timeout: 2000 },
				)
				.toBe(false);
		});

		test("cannot delete other users' notes", async ({ page }) => {
			// Authenticate as Attacker
			await authenticateUser(page, ATTACKER);

			// Navigate to Francis's note
			await page.goto("/@francis/my-test-note");

			// Open command palette
			await page.keyboard.press(
				process.platform === "darwin" ? "Meta+k" : "Control+k",
			);
			await expect(page.locator(".std-gate")).toBeVisible({ timeout: 10000 });

			// Search for delete
			await page.fill(".std-gate-input", "delete");

			// Verify delete command is NOT present
			await expect
				.poll(
					async () => {
						const gateItems = page.locator(".std-gate-item");
						const itemCount = await gateItems.count();
						if (itemCount > 0) {
							for (let i = 0; i < itemCount; i++) {
								const itemText = await gateItems.nth(i).textContent();
								if (itemText?.toLowerCase().includes("delete this note")) {
									return true;
								}
							}
						}
						return false;
					},
					{ timeout: 2000 },
				)
				.toBe(false);
		});

		test("API returns 403 for unauthorized edit attempts", async ({
			request,
			page,
		}) => {
			// Authenticate as Attacker via page first to get the cookie
			// (or manually set cookie on request context, but helper uses page)
			// Playwright request context shares storage state if using same context
			// But here request is a separate fixture unless we use page.request

			// For simplicity, we can manually sign token and use in request header or cookie
			// But since we have authenticateUser helper for page...
			// Let's use page.request which shares context with page
			await authenticateUser(page, ATTACKER);

			const response = await page.request.post("/_actions/updateNote", {
				data: {
					slug: "my-test-note",
					title: "Hacked Title",
				},
				headers: {
					"Content-Type": "application/json",
				},
			});

			// Should be 403 Forbidden (or 401 if auth failed, but we expect auth to work)
			// The description says "API should return 403 Forbidden"
			expect(response.status()).toBe(403);
		});

		test("API returns 403 for unauthorized delete attempts", async ({
			page,
		}) => {
			await authenticateUser(page, ATTACKER);

			const response = await page.request.post("/_actions/deleteNote", {
				data: {
					slug: "my-test-note",
				},
				headers: {
					"Content-Type": "application/json",
				},
			});

			expect(response.status()).toBe(403);
		});

		test("Owners can edit their own notes", async ({ page }) => {
			// Authenticate as Owner (Francis)
			await authenticateUser(page, FRANCIS);

			// Navigate to own note
			await page.goto("/@francis/my-test-note");

			// Open command palette
			await page.keyboard.press(
				process.platform === "darwin" ? "Meta+k" : "Control+k",
			);
			await expect(page.locator(".std-gate")).toBeVisible({ timeout: 10000 });

			// Search for edit
			await page.fill(".std-gate-input", "edit");

			// Verify edit command IS present
			await expect
				.poll(
					async () => {
						const gateItems = page.locator(".std-gate-item");
						const itemCount = await gateItems.count();
						for (let i = 0; i < itemCount; i++) {
							const itemText = await gateItems.nth(i).textContent();
							if (itemText?.toLowerCase().includes("edit this note")) {
								return true;
							}
						}
						return false;
					},
					{ timeout: 5000 },
				)
				.toBe(true);
		});
	});

	test.describe("Direct API access attempts", () => {
		test("API returns proper error for unauthorized edit attempts", async ({
			request,
		}) => {
			// Try to edit a note via Astro actions endpoint
			// Note: Astro actions use POST to /_actions/updateNote
			const response = await request.post("/_actions/updateNote", {
				data: {
					slug: "my-test-note",
					title: "Hacked Title",
				},
				headers: {
					"Content-Type": "application/json",
				},
			});

			// Should fail - either 401 (not authenticated) or 403 (not authorized)
			expect(response.ok()).toBe(false);
		});

		test("API returns proper error for unauthorized delete attempts", async ({
			request,
		}) => {
			// Try to delete a note via Astro actions endpoint
			const response = await request.post("/_actions/deleteNote", {
				data: {
					slug: "my-test-note",
				},
				headers: {
					"Content-Type": "application/json",
				},
			});

			// Should fail - either 401 (not authenticated) or 403 (not authorized)
			expect(response.ok()).toBe(false);
		});
	});

	test.describe("Owner verification edge cases", () => {
		test("anonymous notes cannot be edited by regular users", async ({
			page,
		}) => {
			// Navigate to an anonymous note
			await page.goto("/a/W3lc0m1");

			// Wait for page to load - use first h1
			await expect(page.locator("h1").first()).toContainText(
				"Welcome to Standard Garden"
			);

			// Open command palette
			await page.keyboard.press(
				process.platform === "darwin" ? "Meta+k" : "Control+k"
			);

			// Wait for command palette with longer timeout for client:load hydration
			await expect(page.locator(".std-gate")).toBeVisible({ timeout: 10000 });

			// Search for edit
			await page.fill(".std-gate-input", "edit");

			// Use Playwright's auto-retrying expect to check for edit commands
			// Edit command should not appear for anonymous notes
			await expect
				.poll(async () => {
					const gateItems = page.locator(".std-gate-item");
					const itemCount = await gateItems.count();

					if (itemCount > 0) {
						const firstItemText = await gateItems.first().textContent();
						return firstItemText?.toLowerCase().includes("edit this note");
					}

					// No items means the edit command definitely isn't shown
					return false;
				}, { timeout: 2000 })
				.toBe(false);
		});

		test("private notes are not accessible without authentication", async ({
			page,
		}) => {
			// Try to access testuser's private note
			await page.goto("/@testuser/private-note");

			// Should either redirect or show access denied
			// The exact behavior depends on implementation
			const currentUrl = page.url();

			// Should not successfully show the private note content
			// Either shows 404, redirects, or shows access denied message
			const hasErrorMessage = await page
				.locator("text=/private|access|not found|404|login/i")
				.isVisible()
				.catch(() => false);

			const isOnDifferentPage = !currentUrl.includes("private-note");

			expect(hasErrorMessage || isOnDifferentPage).toBe(true);
		});
	});
});
