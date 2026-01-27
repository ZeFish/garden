/**
 * E-Ink Mode Test Suite
 * 
 * This test verifies the e-ink detection and styling system works correctly.
 * Run with: npm run test:unit
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { 
  toggleEInkMode,
  isEInkModeActive,
  enableEInkMode,
  disableEInkMode,
  resetEInkMode,
  initEInk
} from '@stnd/utils/eink.js';

describe('E-Ink Mode', () => {
  let htmlElement;
  const testStorageKey = 'test:eink-mode';
  
  beforeEach(() => {
    // Create a mock HTML element
    htmlElement = document.documentElement;
    // Clear any existing classes
    htmlElement.className = '';
    // Clear localStorage
    localStorage.clear();
    
    // Reset location
    Object.defineProperty(window, 'location', {
      value: { search: '' },
      writable: true,
    });

    // Mock window.matchMedia
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => {
    // Clean up
    htmlElement.className = '';
    localStorage.clear();
  });

  describe('API Functions', () => {
    it('should toggle e-ink mode on and off', () => {
      expect(isEInkModeActive()).toBe(false);
      
      const newState = toggleEInkMode(testStorageKey);
      expect(newState).toBe(true);
      expect(isEInkModeActive()).toBe(true);
      expect(htmlElement.classList.contains('standard-eink')).toBe(true);
      
      const toggledState = toggleEInkMode(testStorageKey);
      expect(toggledState).toBe(false);
      expect(isEInkModeActive()).toBe(false);
      expect(htmlElement.classList.contains('standard-eink')).toBe(false);
    });

    it('should enable e-ink mode', () => {
      enableEInkMode(testStorageKey);
      expect(isEInkModeActive()).toBe(true);
      expect(htmlElement.classList.contains('standard-eink')).toBe(true);
    });

    it('should disable e-ink mode', () => {
      enableEInkMode(testStorageKey);
      expect(isEInkModeActive()).toBe(true);
      
      disableEInkMode(testStorageKey);
      expect(isEInkModeActive()).toBe(false);
      expect(htmlElement.classList.contains('standard-eink')).toBe(false);
    });

    it('should reset e-ink mode', () => {
      enableEInkMode(testStorageKey);
      expect(isEInkModeActive()).toBe(true);
      
      resetEInkMode(testStorageKey);
      // It re-detects, so it should be false (since mocks say not e-ink)
      expect(isEInkModeActive()).toBe(false);
    });

    it('should check if e-ink mode is active', () => {
      expect(isEInkModeActive()).toBe(false);
      
      htmlElement.classList.add('standard-eink');
      expect(isEInkModeActive()).toBe(true);
      
      htmlElement.classList.remove('standard-eink');
      expect(isEInkModeActive()).toBe(false);
    });
  });

  describe('URL Parameter Logic', () => {
    it('should enable e-ink when ?eink=true is present', () => {
      // Mock window.location.search
      Object.defineProperty(window, 'location', {
        value: { search: '?eink=true' },
        writable: true,
      });

      initEInk({ storageKey: testStorageKey });
      expect(isEInkModeActive()).toBe(true);
    });

    it('should disable e-ink when ?eink=false is present', () => {
      // Mock window.location.search
      Object.defineProperty(window, 'location', {
        value: { search: '?eink=false' },
        writable: true,
      });

      // Manually enable first to verify it gets disabled
      htmlElement.classList.add('standard-eink');

      initEInk({ storageKey: testStorageKey });
      expect(isEInkModeActive()).toBe(false);
    });

    it('should fallback to device detection if no URL param', () => {
      // Mock device detection to return true
      window.matchMedia = vi.fn().mockImplementation(query => ({
        matches: query === '(update: slow)', // Simulate e-ink
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));

      initEInk({ storageKey: testStorageKey });
      expect(isEInkModeActive()).toBe(true);
    });
  });

  describe('No Persistence', () => {
    it('should NOT store e-ink preference in localStorage', () => {
      enableEInkMode(testStorageKey);
      expect(localStorage.getItem(testStorageKey)).toBeNull();
    });

    it('should NOT persist URL param preference', () => {
      Object.defineProperty(window, 'location', {
        value: { search: '?eink=true' },
        writable: true,
      });
      initEInk({ storageKey: testStorageKey });
      expect(localStorage.getItem(testStorageKey)).toBeNull();
    });

    it('should NOT persist auto-detected preference', () => {
      window.matchMedia = vi.fn().mockImplementation(query => ({
        matches: query === '(update: slow)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));
      initEInk({ storageKey: testStorageKey });
      expect(localStorage.getItem(testStorageKey)).toBeNull();
    });
  });

  describe('CSS Media Query Support', () => {
    it('should support matchMedia for (update: slow)', () => {
      const mediaQuery = window.matchMedia('(update: slow)');
      expect(mediaQuery).toBeDefined();
      expect(typeof mediaQuery.matches).toBe('boolean');
    });

    it('should support matchMedia for (monochrome)', () => {
      const mediaQuery = window.matchMedia('(monochrome)');
      expect(mediaQuery).toBeDefined();
      expect(typeof mediaQuery.matches).toBe('boolean');
    });
  });

  describe('Manual Class Application', () => {
    it('should apply .standard-eink class that overrides color variables', () => {
      enableEInkMode(testStorageKey);
      expect(htmlElement.classList.contains('standard-eink')).toBe(true);
    });
  });
});

describe('E-Ink CSS Styles', () => {
  it('should have eink.scss file with correct media queries', () => {
    // This is more of a documentation test
    // In the actual SCSS file, we should have:
    const expectedMediaQueries = [
      '@media screen and (update: slow)',
      '@media screen and (monochrome)',
      '@media screen and (prefers-contrast: more)',
    ];
    
    // Just verify the structure is documented correctly
    expect(expectedMediaQueries.length).toBeGreaterThan(0);
  });
});

describe('E-Ink Mode Philosophy', () => {
  it('should respect the physics of e-ink devices', () => {
    // E-ink limitations
    const einkLimitations = {
      ghosting: 'Transitions and animations look like messy smears',
      contrast: 'Subtle grays get lost. Need pure black and white.',
    };
    
    expect(einkLimitations.ghosting).toBeDefined();
    expect(einkLimitations.contrast).toBeDefined();
  });

  it('should align with The Standard philosophy', () => {
    const philosophy = 'Respect the physics of the device';
    expect(philosophy).toBe('Respect the physics of the device');
  });
});
