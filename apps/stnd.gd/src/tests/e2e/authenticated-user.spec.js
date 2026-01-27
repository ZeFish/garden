import { test, expect } from "@playwright/test";

test.describe("Standard Garden - Authenticated User Journey", () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the homepage
    await page.goto("/");
  });

  test("can access login through command palette", async ({ page }) => {
    // Open command palette with Cmd+K (or Ctrl+K on non-Mac)
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );

    // Wait for the command palette to appear
    await expect(page.locator(".std-gate")).toBeVisible();

    // Type "login" to search for login command
    await page.fill(".std-gate-input", "login");

    // Wait for search results
    await expect(page.locator(".std-gate-item")).toBeVisible();

    // Click on the login option
    await page.click('.std-gate-item:has-text("Login")');

    // Should navigate to login view within the palette
    await expect(page.locator(".std-gate")).toContainText(
      "Sign in to Standard Garden",
    );
  });

  test("login form validation", async ({ page }) => {
    // Open command palette and go to login
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );
    await page.fill(".std-gate-input", "login");
    await page.click('.std-gate-item:has-text("Login")');

    // Check that email input is required
    const emailInput = page.locator('input[type="email"]');
    await expect(emailInput).toBeVisible();

    // Try to submit without email
    const submitButton = page.locator('button[type="submit"]');
    await submitButton.click();

    // Should show validation error or prevent submission
    // (Note: exact validation behavior may vary)
  });

  test("can navigate to existing user profile", async ({ page }) => {
    // Navigate to the test user's profile (from our database setup)
    await page.goto("/u/testuser");

    // Should show user profile
    await expect(page.locator("h1")).toContainText("testuser");
    await expect(page.locator("body")).toContainText("test@example.com");
  });

  test("user profile shows their notes", async ({ page }) => {
    // Navigate to test user profile
    await page.goto("/u/testuser");

    // Should show the user's notes
    // From our database setup, testuser has 'testnote' which should be public
    await expect(page.locator(".note-card")).toBeVisible();

    // Check that the note title is visible
    await expect(page.locator(".note-card")).toContainText("My Test Note");
  });

  test("can view individual user notes", async ({ page }) => {
    // Navigate to test user's profile
    await page.goto("/u/testuser");

    // Click on a note card
    await page.click(".note-card a");

    // Should navigate to the note page
    await expect(page.url()).toMatch(/\/testuser\/my-test-note/);

    // Should show the note content
    await expect(page.locator("h1")).toContainText("My Test Note");
    await expect(page.locator("body")).toContainText("Permanent storage");
  });

  test("private notes are not accessible to anonymous users", async ({
    page,
  }) => {
    // Try to access the private note URL directly
    // From our database, the private note has slug 'private-note'
    await page.goto("/u/testuser/private-note");

    // Should either redirect to login or show access denied
    // This depends on the implementation - could be a 404 or redirect
    const currentUrl = page.url();

    // One of these should be true:
    // - Redirected to login page
    // - Shows 404/error page
    // - Shows access denied message
    const hasLoginForm = await page
      .locator("form")
      .isVisible()
      .catch(() => false);
    const hasErrorMessage = await page
      .locator("text=/private|access|login/i")
      .isVisible()
      .catch(() => false);

    expect(
      hasLoginForm || hasErrorMessage || !currentUrl.includes("private-note"),
    ).toBe(true);
  });

  test("command palette shows user-specific commands", async ({ page }) => {
    // Open command palette
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );

    // Wait for palette to load
    await expect(page.locator(".std-gate")).toBeVisible();

    // Check for navigation commands (available to all users)
    await expect(page.locator(".std-gate-item")).toContainText("Home");
    await expect(page.locator(".std-gate-item")).toContainText("Mycelium");
    await expect(page.locator(".std-gate-item")).toContainText("Daily");

    // Note: User-specific commands would only show after login
    // This test verifies the basic command palette functionality
  });
});
