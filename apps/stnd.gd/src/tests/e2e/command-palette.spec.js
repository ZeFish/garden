import { test, expect } from "@playwright/test";

test.describe("Standard Garden - Command Palette & Search", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("command palette opens with keyboard shortcut", async ({ page }) => {
    // Press Cmd+K (Mac) or Ctrl+K (other platforms)
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );

    // Command palette should appear
    await expect(page.locator(".std-gate")).toBeVisible();

    // Should have input field focused
    const input = page.locator(".std-gate-input");
    await expect(input).toBeFocused();

    // Should show default welcome view
    await expect(page.locator(".std-gate")).toContainText(
      "Welcome to Standard Garden",
    );
  });

  test("command palette shows navigation commands", async ({ page }) => {
    // Open command palette
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );

    // Type something to trigger search mode
    await page.fill(".std-gate-input", "home");

    // Should show Home command
    await expect(page.locator(".std-gate-item")).toContainText("Home");
    await expect(page.locator(".std-gate-item")).toContainText(
      "Return to the root",
    );
  });

  test("can navigate using command palette", async ({ page }) => {
    // Open command palette
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );

    // Search for mycelium
    await page.fill(".std-gate-input", "mycelium");

    // Click on mycelium command
    await page.click('.std-gate-item:has-text("Mycelium")');

    // Should navigate to mycelium page
    await expect(page).toHaveURL("/mycelium");
    await expect(page.locator("h1")).toContainText("Mycelium");
  });

  test("command palette keyboard navigation", async ({ page }) => {
    // Open command palette
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );

    // Type to get search results
    await page.fill(".std-gate-input", "home");

    // Wait for results
    await expect(page.locator(".std-gate-item")).toBeVisible();

    // First item should be active by default
    await expect(page.locator(".std-gate-item").first()).toHaveClass(/active/);

    // Press down arrow
    await page.keyboard.press("ArrowDown");

    // Second item should now be active
    await expect(page.locator(".std-gate-item").nth(1)).toHaveClass(/active/);

    // Press up arrow
    await page.keyboard.press("ArrowUp");

    // First item should be active again
    await expect(page.locator(".std-gate-item").first()).toHaveClass(/active/);
  });

  test("command palette closes with escape", async ({ page }) => {
    // Open command palette
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );

    // Verify it's open
    await expect(page.locator(".std-gate")).toBeVisible();

    // Press escape
    await page.keyboard.press("Escape");

    // Should close
    await expect(page.locator(".std-gate")).not.toBeVisible();
  });

  test("search functionality works", async ({ page }) => {
    // Open command palette
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );

    // Type a search term
    await page.fill(".std-gate-input", "test note");

    // Should show search results (this will depend on our database having searchable content)
    // At minimum, should not crash and should show some results or "no signals found"
    await expect(page.locator(".std-gate-body")).toBeVisible();

    // Either shows results or empty state
    const hasResults = (await page.locator(".std-gate-item").count()) > 0;
    const hasEmptyState = await page
      .locator("text=/no signals|no results/i")
      .isVisible();

    expect(hasResults || hasEmptyState).toBe(true);
  });

  test("command palette supports strict command mode", async ({ page }) => {
    // Open command palette
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );

    // Type "::" to enter command mode
    await page.fill(".std-gate-input", "::");

    // Should show command mode indicator or filtered results
    // The exact behavior depends on implementation, but should not crash
    await expect(page.locator(".std-gate")).toBeVisible();

    // Try a specific command
    await page.fill(".std-gate-input", "::home");

    // Should show home command
    await expect(page.locator(".std-gate-item")).toContainText("Home");
  });

  test("can access help through command palette", async ({ page }) => {
    // Open command palette
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );

    // Search for help
    await page.fill(".std-gate-input", "help");

    // Click on help command
    await page.click('.std-gate-item:has-text("Help")');

    // Should show help view within the palette
    await expect(page.locator(".std-gate")).toContainText("Keyboard Shortcuts");
  });

  test("command palette mouse interaction", async ({ page }) => {
    // Open command palette
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );

    // Get some results
    await page.fill(".std-launcher-input", "home");

    // Hover over second item
    await page.locator(".std-launcher-item").nth(1).hover();

    // Second item should become active
    await expect(page.locator(".std-launcher-item").nth(1)).toHaveClass(
      /active/,
    );

    // Click on it
    await page.locator(".std-launcher-item").nth(1).click();

    // Should navigate (depending on what the second item is)
    // At minimum, should close the launcher or navigate
    await expect(page.locator(".std-launcher")).not.toBeVisible();
  });
});

test.describe("Standard Garden - Type to Search", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("typing a letter opens compass with that letter", async ({ page }) => {
    // Type a letter (not in an input field)
    await page.keyboard.press("h");

    // Command launcher should appear
    await expect(page.locator(".std-launcher")).toBeVisible();

    // Should have the letter "h" in the search field
    const input = page.locator(".std-launcher-input");
    await expect(input).toHaveValue("h");

    // Should show search results for "h"
    await expect(page.locator(".std-launcher-body")).toBeVisible();
  });

  test("typing a number opens compass with that number", async ({ page }) => {
    // Type a number
    await page.keyboard.press("5");

    // Command launcher should appear
    await expect(page.locator(".std-launcher")).toBeVisible();

    // Should have "5" in the search field
    const input = page.locator(".std-launcher-input");
    await expect(input).toHaveValue("5");
  });

  test("typing capital letter opens compass with capital letter", async ({
    page,
  }) => {
    // Type Shift+T for capital T
    await page.keyboard.press("T");

    // Command launcher should appear
    await expect(page.locator(".std-launcher")).toBeVisible();

    // Should have "T" in the search field
    const input = page.locator(".std-launcher-input");
    await expect(input).toHaveValue("T");
  });

  test("space bar does NOT open compass (preserves scrolling)", async ({
    page,
  }) => {
    // Press space bar
    await page.keyboard.press("Space");

    // Command launcher should NOT appear
    await expect(page.locator(".std-launcher")).not.toBeVisible();
  });

  test("slash key does NOT open compass (preserves browser find)", async ({
    page,
  }) => {
    // Press slash
    await page.keyboard.press("/");

    // Command launcher should NOT appear
    await expect(page.locator(".std-launcher")).not.toBeVisible();
  });

  test("arrow keys do NOT open compass", async ({ page }) => {
    // Press arrow keys
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowRight");

    // Command launcher should NOT appear
    await expect(page.locator(".std-launcher")).not.toBeVisible();
  });

  test("modifier key combinations do NOT open compass", async ({ page }) => {
    // Press Ctrl+A (or Cmd+A on Mac)
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+a" : "Control+a",
    );

    // Command launcher should NOT appear
    await expect(page.locator(".std-launcher")).not.toBeVisible();
  });

  test("typing in input field does NOT open compass", async ({ page }) => {
    // Create a test input field
    await page.evaluate(() => {
      const input = document.createElement("input");
      input.id = "test-input";
      input.type = "text";
      document.body.appendChild(input);
    });

    // Focus the input field
    await page.focus("#test-input");

    // Type in the input field
    await page.keyboard.type("hello");

    // Command launcher should NOT appear
    await expect(page.locator(".std-launcher")).not.toBeVisible();

    // Input should contain the text
    await expect(page.locator("#test-input")).toHaveValue("hello");
  });

  test("Cmd+K still works after type-to-search", async ({ page }) => {
    // First, type a letter to open the launcher
    await page.keyboard.press("h");
    await expect(page.locator(".std-launcher")).toBeVisible();

    // Close it with Escape
    await page.keyboard.press("Escape");
    await expect(page.locator(".std-launcher")).not.toBeVisible();

    // Now open with Cmd+K
    await page.keyboard.press(
      process.platform === "darwin" ? "Meta+k" : "Control+k",
    );

    // Should open with empty search (not "h")
    await expect(page.locator(".std-launcher")).toBeVisible();
    const input = page.locator(".std-launcher-input");
    await expect(input).toHaveValue("");
  });

  test("Shift+: still opens command mode", async ({ page }) => {
    // Press Shift+: (colon)
    await page.keyboard.press(":");

    // Command launcher should appear
    await expect(page.locator(".std-launcher")).toBeVisible();

    // Should have "::" in the search field (command mode)
    const input = page.locator(".std-launcher-input");
    await expect(input).toHaveValue("::");
  });
});
