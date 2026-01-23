import { atom, map } from 'nanostores';

/**
 * STANDARD STORES
 * Universal UI state for any Standard Framework website.
 */

// 1. Toast System
export const toastStore = atom(null);

/**
 * Show a toast notification
 */
export function showToast(message, type = 'info', duration = 3000) {
  const id = Date.now();
  toastStore.set({ message, type, id });
  
  setTimeout(() => {
    if (toastStore.get()?.id === id) {
      toastStore.set(null);
    }
  }, duration);
}

// 2. Theme System
export const themeStore = map({
  active: 'standard',
  mode: 'auto' // light | dark | auto
});

/**
 * Initialize persistence for theme
 */
export function initThemeStore(defaultTheme = 'standard') {
  if (typeof window === 'undefined') return;

  const savedTheme = localStorage.getItem('standard-theme');
  const savedMode = localStorage.getItem('standard-color-mode');

  if (savedTheme) themeStore.setKey('active', savedTheme);
  if (savedMode) themeStore.setKey('mode', savedMode);

  themeStore.listen((value, changed) => {
    if (changed === 'active') {
      localStorage.setItem('standard-theme', value.active);
      document.documentElement.dataset.theme = value.active;
      document.cookie = `standard-theme=${value.active}; path=/; max-age=31536000; SameSite=Lax`;
    }
    if (changed === 'mode') {
      localStorage.setItem('standard-color-mode', value.mode);
      if (value.mode === 'auto') {
        document.documentElement.removeAttribute('data-color-mode');
      } else {
        document.documentElement.dataset.colorMode = value.mode;
      }
      document.cookie = `standard-color-mode=${value.mode}; path=/; max-age=31536000; SameSite=Lax`;
    }
  });
}
