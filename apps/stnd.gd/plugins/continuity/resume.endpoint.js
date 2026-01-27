/**
 * /resume Endpoint
 * 
 * Redirects the user to their last visited page.
 * Reads from the continuity:last-page cookie set by tracker.js
 * 
 * Behavior:
 * - If cookie exists: Redirect to that path (302)
 * - If no cookie: Redirect to homepage (302)
 */

import Log from "@stnd/log";

const log = Log({ scope: "Continuity" });

/**
 * Validates and sanitizes redirect path to prevent open redirect vulnerabilities
 * @param {string} path - The path to validate
 * @returns {string} - Safe redirect path or "/" if invalid
 */
function getSafeRedirectPath(path) {
  if (typeof path !== "string") {
    return "/";
  }

  const trimmed = path.trim();

  // Require a single leading "/" and forbid protocol-relative URLs ("//example.com")
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/";
  }

  // Disallow explicit URL schemes like "http:", "https:", "javascript:", etc.
  const schemeMatch = trimmed.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (schemeMatch) {
    return "/";
  }

  return trimmed;
}

export async function GET({ cookies, redirect }) {
  // Read the continuity cookie
  const lastPage = cookies.get("continuity:last-page");

  // Determine where to redirect (sanitize to prevent open redirects)
  const rawTargetPath = lastPage?.value || "/";
  const targetPath = getSafeRedirectPath(rawTargetPath);

  // Don't redirect to /resume itself (prevent loop)
  if (targetPath === "/resume") {
    return redirect("/", 302);
  }

  log.info(`Resuming to: ${targetPath}`);

  // Redirect to the last page
  return redirect(targetPath, 302);
}
