/**
 * OG Image Generation Tests
 * 
 * Tests the OG image endpoint to ensure it handles requests gracefully
 * and provides fallback responses when workers-og is unavailable.
 */

import { test, expect } from '@playwright/test';

test.describe('OG Image Generation', () => {
  test('endpoint should return a valid response', async ({ page }) => {
    const response = await page.goto('/api/og.png?title=Test+Note&theme=technical');
    
    // Should return 200 regardless of whether workers-og loads
    expect(response.status()).toBe(200);
    
    // Should return either PNG or SVG (fallback)
    const contentType = response.headers()['content-type'];
    expect(['image/png', 'image/svg+xml']).toContain(contentType);
  });

  test('endpoint should handle query parameters', async ({ page }) => {
    const response = await page.goto(
      '/api/og.png?title=My+Beautiful+Note&theme=humanist&author=testuser&date=2025-01-20'
    );
    
    expect(response.status()).toBe(200);
    
    const contentType = response.headers()['content-type'];
    expect(['image/png', 'image/svg+xml']).toContain(contentType);
  });

  test('endpoint should work with all theme variations', async ({ page }) => {
    // Test the 6 standard themes
    const standardThemes = ['international', 'technical', 'humanist', 'editorial', 'academic', 'gallery'];
    
    for (const theme of standardThemes) {
      const response = await page.goto(`/api/og.png?title=Test&theme=${theme}`);
      expect(response.status()).toBe(200);
    }
    
    // Test custom themes (should also work gracefully)
    const customThemes = ['forest', 'ocean', 'midnight'];
    for (const theme of customThemes) {
      const response = await page.goto(`/api/og.png?title=Test&theme=${theme}`);
      expect(response.status()).toBe(200);
    }
  });

  test('endpoint should handle missing parameters gracefully', async ({ page }) => {
    // No query params at all
    const response = await page.goto('/api/og.png');
    expect(response.status()).toBe(200);
    
    const contentType = response.headers()['content-type'];
    expect(['image/png', 'image/svg+xml']).toContain(contentType);
  });

  test('endpoint should handle special characters in title', async ({ page }) => {
    const title = encodeURIComponent('Test & "Special" <Characters>');
    const response = await page.goto(`/api/og.png?title=${title}`);
    
    expect(response.status()).toBe(200);
  });
});
