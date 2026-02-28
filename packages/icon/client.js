/**
 * @stnd/icon — Client stub
 *
 * Icons are now served as static SVG files from /icons/{prefix}/{name}.svg.
 * No runtime Iconify library is needed. These functions are kept as no-ops
 * for backwards compatibility with any boot scripts that import them.
 */

/**
 * No-op. Icons are static files — no runtime configuration needed.
 * @param {object} [_options]
 */
export async function initIconify(_options = {}) {
  // Static file icons need no initialization
}

/**
 * No-op. Icons are loaded by the browser as regular <img> requests.
 * @param {string[]} [_iconList]
 */
export async function preloadIcons(_iconList = []) {
  // Optionally, this could hint the browser to prefetch the SVG files.
  // For now it is a no-op to keep the API compatible.
}
