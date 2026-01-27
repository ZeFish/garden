/**
 * STANDARD GARDEN ICON SYSTEM
 * Powered by Phosphor Icons (ph) via Iconify.
 *
 * Philosophy:
 * - Use 'Regular' weight for standard UI.
 * - Use 'Bold' for heavy tools/actions.
 * - Use 'Light' for metadata/subtle elements.
 */

export const ICONS = {
  // --- UI CONTROLS ---
  ui: {
    close: "ph:x",
    menu: "ph:list",
    search: "ph:magnifying-glass",
    back: "ph:arrow-left",
    settings: "ph:sliders",
    more: "ph:dots-three-vertical",
    check: "ph:check",
    loading: "ph:spinner",
    warning: "ph:warning",
    error: "ph:warning-circle",
    success: "ph:check-circle",
    plus: "ph:plus",
    minus: "ph:minus",
  },

  // --- ACTIONS ---
  action: {
    save: "ph:floppy-disk",
    saving: "ph:spinner-gap", // Animated state
    edit: "ph:pencil-simple",
    create: "ph:plus-circle",
    delete: "ph:trash",
    copy: "ph:copy",
    share: "ph:share-network",
    download: "ph:download-simple",
    pin: "ph:push-pin",
    plant: "ph:plant",
    login: "ph:sign-in",
    logout: "ph:sign-out",
  },

  // --- CONTENT TYPES ---
  type: {
    note: "ph:file-text",
    image: "ph:image",
    link: "ph:link",
    folder: "ph:folder",
    tag: "ph:hash",
    command: "ph:terminal-window",
    key: "ph:key",
  },

  // --- METADATA ---
  meta: {
    time: "ph:clock",
    author: "ph:user",
    view: "ph:eye",
    viewOff: "ph:eye-slash",
    link: "ph:git-branch",
    stats: "ph:chart-bar",
    words: "ph:text-t",
    lines: "ph:list-numbers",
  },
};

/**
 * Helper to get icon name from a flexible input.
 * Supports direct names ("ph:user") or token lookups ("user", "save").
 * Used by legacy components migrating to the system.
 */
export function getIconName(key) {
  if (!key) return "";
  if (key.includes(":")) return key; // Pass through existing names

  // Custom token mappings for command palette
  const customMappings = {
    home: "ph:house",
    daily: "ph:calendar",
    mycelium: "ph:graph",
    standard: "ph:sparkle",
    share: "ph:share-network",
    key: "ph:key",
  };

  if (customMappings[key]) return customMappings[key];

  // Flatten lookup (simple search)
  for (const category in ICONS) {
    if (ICONS[category][key]) return ICONS[category][key];
  }

  return "";
}

// SVG Paths for Standard Emojis (Phosphor)
// Extracted from @iconify-json/ph
export const EMOJI_TO_SVG = {
  "🌱": '<path fill="currentColor" d="M247.63 47.89a8 8 0 0 0-7.52-7.52c-51.76-3-93.32 12.74-111.18 42.22c-11.8 19.49-11.78 43.16-.16 65.74a71.3 71.3 0 0 0-14.17 27L98.33 159c7.82-16.33 7.52-33.35-1-47.49c-13.2-21.79-43.67-33.47-81.5-31.25a8 8 0 0 0-7.52 7.52c-2.23 37.83 9.46 68.3 31.25 81.5A45.8 45.8 0 0 0 63.44 176A54.6 54.6 0 0 0 87 170.33l25 25V224a8 8 0 0 0 16 0v-29.49a55.6 55.6 0 0 1 12.27-35a73.9 73.9 0 0 0 33.31 8.4a60.9 60.9 0 0 0 31.83-8.86c29.48-17.84 45.26-59.4 42.22-111.16M47.81 155.6C32.47 146.31 23.79 124.32 24 96c28.32-.24 50.31 8.47 59.6 23.81c4.85 8 5.64 17.33 2.46 26.94l-24.41-24.41a8 8 0 0 0-11.31 11.31l24.41 24.41c-9.61 3.18-18.93 2.39-26.94-2.46m149.31-10.22c-13.4 8.11-29.15 8.73-45.15 2l53.69-53.7a8 8 0 0 0-11.31-11.31L140.65 136c-6.76-16-6.15-31.76 2-45.15c13.94-23 47-35.82 89.33-34.83c.96 42.32-11.84 75.42-34.86 89.36"/>',
  "🔒": '<path fill="currentColor" d="M128 112a28 28 0 0 0-8 54.83V184a8 8 0 0 0 16 0v-17.17a28 28 0 0 0-8-54.83m0 40a12 12 0 1 1 12-12a12 12 0 0 1-12 12m80-72h-32V56a48 48 0 0 0-96 0v24H48a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V96a16 16 0 0 0-16-16M96 56a32 32 0 0 1 64 0v24H96Zm112 152H48V96h160z"/>',
  "📝": '<path fill="currentColor" d="m229.66 58.34l-32-32a8 8 0 0 0-11.32 0l-96 96A8 8 0 0 0 88 128v32a8 8 0 0 0 8 8h32a8 8 0 0 0 5.66-2.34l96-96a8 8 0 0 0 0-11.32M124.69 152H104v-20.69l64-64L188.69 88ZM200 76.69L179.31 56L192 43.31L212.69 64ZM224 128v80a16 16 0 0 1-16 16H48a16 16 0 0 1-16-16V48a16 16 0 0 1 16-16h80a8 8 0 0 1 0 16H48v160h160v-80a8 8 0 0 1 16 0"/>',
  "🗑️": '<path fill="currentColor" d="M216 48h-40v-8a24 24 0 0 0-24-24h-48a24 24 0 0 0-24 24v8H40a8 8 0 0 0 0 16h8v144a16 16 0 0 0 16 16h128a16 16 0 0 0 16-16V64h8a8 8 0 0 0 0-16M96 40a8 8 0 0 1 8-8h48a8 8 0 0 1 8 8v8H96Zm96 168H64V64h128Zm-80-104v64a8 8 0 0 1-16 0v-64a8 8 0 0 1 16 0m48 0v64a8 8 0 0 1-16 0v-64a8 8 0 0 1 16 0"/>',
  "🌐": '<path fill="currentColor" d="M128 24a104 104 0 1 0 104 104A104.12 104.12 0 0 0 128 24m88 104a87.6 87.6 0 0 1-3.33 24h-38.51a157.4 157.4 0 0 0 0-48h38.51a87.6 87.6 0 0 1 3.33 24m-114 40h52a115.1 115.1 0 0 1-26 45a115.3 115.3 0 0 1-26-45m-3.9-16a140.8 140.8 0 0 1 0-48h59.88a140.8 140.8 0 0 1 0 48ZM40 128a87.6 87.6 0 0 1 3.33-24h38.51a157.4 157.4 0 0 0 0 48H43.33A87.6 87.6 0 0 1 40 128m114-40h-52a115.1 115.1 0 0 1 26-45a115.3 115.3 0 0 1 26 45m52.33 0h-35.62a135.3 135.3 0 0 0-22.3-45.6A88.29 88.29 0 0 1 206.37 88Zm-98.74-45.6A135.3 135.3 0 0 0 85.29 88H49.63a88.29 88.29 0 0 1 57.96-45.6M49.63 168h35.66a135.3 135.3 0 0 0 22.3 45.6A88.29 88.29 0 0 1 49.63 168m98.78 45.6a135.3 135.3 0 0 0 22.3-45.6h35.66a88.29 88.29 0 0 1-57.96 45.6"/>',
  "🔗": '<path fill="currentColor" d="M240 88.23a54.43 54.43 0 0 1-16 37L189.25 160a54.27 54.27 0 0 1-38.63 16h-.05A54.63 54.63 0 0 1 96 119.84a8 8 0 0 1 16 .45A38.62 38.62 0 0 0 150.58 160a38.4 38.4 0 0 0 27.31-11.31l34.75-34.75a38.63 38.63 0 0 0-54.63-54.63l-11 11A8 8 0 0 1 135.7 59l11-11a54.65 54.65 0 0 1 77.3 0a54.86 54.86 0 0 1 16 40.23m-131 97.43l-11 11A38.4 38.4 0 0 1 70.6 208a38.63 38.63 0 0 1-27.29-65.94L78 107.31a38.63 38.63 0 0 1 66 28.4a8 8 0 0 0 16 .45A54.86 54.86 0 0 0 144 96a54.65 54.65 0 0 0-77.27 0L32 130.75A54.62 54.62 0 0 0 70.56 224a54.28 54.28 0 0 0 38.64-16l11-11a8 8 0 0 0-11.2-11.34"/>',
  "👀": '<path fill="currentColor" d="M247.31 124.76c-.35-.79-8.82-19.58-27.65-38.41C194.57 61.26 162.88 48 128 48S61.43 61.26 36.34 86.35C17.51 105.18 9 124 8.69 124.76a8 8 0 0 0 0 6.5c.35.79 8.82 19.57 27.65 38.4C61.43 194.74 93.12 208 128 208s66.57-13.26 91.66-38.34c18.83-18.83 27.3-37.61 27.65-38.4a8 8 0 0 0 0-6.5M128 192c-30.78 0-57.67-11.19-79.93-33.25A133.5 133.5 0 0 1 25 128a133.3 133.3 0 0 1 23.07-30.75C70.33 75.19 97.22 64 128 64s57.67 11.19 79.93 33.25A133.5 133.5 0 0 1 231.05 128c-7.21 13.46-38.62 64-103.05 64m0-112a48 48 0 1 0 48 48a48.05 48.05 0 0 0-48-48m0 80a32 32 0 1 1 32-32a32 32 0 0 1-32 32"/>',
  "✨": '<path fill="currentColor" d="M197.58 129.06L146 110l-19-51.62a15.92 15.92 0 0 0-29.88 0L78 110l-51.62 19a15.92 15.92 0 0 0 0 29.88L78 178l19 51.62a15.92 15.92 0 0 0 29.88 0L146 178l51.62-19a15.92 15.92 0 0 0 0-29.88ZM137 164.22a8 8 0 0 0-4.74 4.74L112 223.85L91.78 169a8 8 0 0 0-4.78-4.78L32.15 144L87 123.78a8 8 0 0 0 4.78-4.78L112 64.15L132.22 119a8 8 0 0 0 4.74 4.74L191.85 144ZM144 40a8 8 0 0 1 8-8h16V16a8 8 0 0 1 16 0v16h16a8 8 0 0 1 0 16h-16v16a8 8 0 0 1-16 0V48h-16a8 8 0 0 1-8-8m104 48a8 8 0 0 1-8 8h-8v8a8 8 0 0 1-16 0v-8h-8a8 8 0 0 1 0-16h8v-8a8 8 0 0 1 16 0v8h8a8 8 0 0 1 8 8"/>',
  "⚠️": '<path fill="currentColor" d="M236.8 188.09L149.35 36.22a24.76 24.76 0 0 0-42.7 0L19.2 188.09a23.51 23.51 0 0 0 0 23.72A24.35 24.35 0 0 0 40.55 224h174.9a24.35 24.35 0 0 0 21.33-12.19a23.51 23.51 0 0 0 .02-23.72m-13.87 15.71a8.5 8.5 0 0 1-7.48 4.2H40.55a8.5 8.5 0 0 1-7.48-4.2a7.59 7.59 0 0 1 0-7.72l87.45-151.87a8.75 8.75 0 0 1 15 0l87.45 151.87a7.59 7.59 0 0 1-.04 7.72M120 144v-40a8 8 0 0 1 16 0v40a8 8 0 0 1-16 0m20 36a12 12 0 1 1-12-12a12 12 0 0 1 12 12"/>',
  "✅": '<path fill="currentColor" d="M173.66 98.34a8 8 0 0 1 0 11.32l-56 56a8 8 0 0 1-11.32 0l-24-24a8 8 0 0 1 11.32-11.32L112 148.69l50.34-50.35a8 8 0 0 1 11.32 0M232 128A104 104 0 1 1 128 24a104.11 104.11 0 0 1 104 104m-16 0a88 88 0 1 0-88 88a88.1 88.1 0 0 0 88-88"/>',
  "→": '<path fill="currentColor" d="m221.66 133.66l-72 72a8 8 0 0 1-11.32-11.32L196.69 136H40a8 8 0 0 1 0-16h156.69l-58.35-58.34a8 8 0 0 1 11.32-11.32l72 72a8 8 0 0 1 0 11.32"/>',
  "📅": '<path fill="currentColor" d="M208 32h-24v-8a8 8 0 0 0-16 0v8H88v-8a8 8 0 0 0-16 0v8H48a16 16 0 0 0-16 16v160a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16M72 48v8a8 8 0 0 0 16 0v-8h80v8a8 8 0 0 0 16 0v-8h24v32H48V48Zm136 160H48V96h160z"/>',
  // Editor toolbar icons (Bold weight)
  "text-b-bold":
    '<path fill="currentColor" d="M178.48,115.7A44,44,0,0,0,148,36H72A12,12,0,0,0,60,48V200a12,12,0,0,0,12,12h84a48,48,0,0,0,22.48-90.3ZM84,60h64a20,20,0,0,1,0,40H84Zm72,128H84V124h72a24,24,0,0,1,0,48Z"/>',
  "text-italic-bold":
    '<path fill="currentColor" d="M200,48a12,12,0,0,1-12,12H157.83l-41.71,136H144a12,12,0,0,1,0,24H64a12,12,0,0,1,0-24H98.17l41.71-136H112a12,12,0,0,1,0-24h76A12,12,0,0,1,200,48Z"/>',
  "link-bold":
    '<path fill="currentColor" d="M208.49,152.49l-50,50a12,12,0,0,1-17-17L188,139a12,12,0,0,0,0-17L171,105a12,12,0,0,0-17,0l-46.49,46.49a12,12,0,0,1-17-17l50-50a36,36,0,0,1,50.92,50.91ZM105,151.51a12,12,0,0,0-17,0L68,171a12,12,0,0,1-17,0L34,154a12,12,0,0,1,0-17l46.49-46.49a12,12,0,0,0,0-17,12,12,0,0,0-17,0l-50,50a36,36,0,0,0,50.92,50.91L105,134.48A12,12,0,0,0,105,151.51Z"/>',
  "code-bold":
    '<path fill="currentColor" d="M71.68,97.22,34.74,128l36.94,30.78a12,12,0,1,1-15.36,18.44l-48-40a12,12,0,0,1,0-18.44l48-40A12,12,0,0,1,71.68,97.22Zm176,21.56-48-40a12,12,0,1,0-15.36,18.44L221.26,128l-36.94,30.78a12,12,0,1,0,15.36,18.44l48-40a12,12,0,0,0,0-18.44ZM164.1,28.72a12,12,0,0,0-15.38,7.18l-64,176a12,12,0,0,0,7.18,15.37A11.79,11.79,0,0,0,96,228a12,12,0,0,0,11.28-7.9l64-176A12,12,0,0,0,164.1,28.72Z"/>',
};

/**
 * Generate a complete SVG element from an icon path.
 * Used for dynamically creating DOM elements where Icon.svelte cannot be used.
 *
 * @param {string} iconKey - Key from EMOJI_TO_SVG
 * @returns {string} Complete SVG markup
 */
export function getSvgMarkup(iconKey) {
  const path = EMOJI_TO_SVG[iconKey];
  if (!path) return "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1rlh" height="1rlh" viewBox="0 0 256 256" fill="currentColor">${path}</svg>`;
}
