import { signJWT } from "@stnd/utils/auth.js";

// Default dev secret
const JWT_SECRET = "dev-secret-key-change-me";

/**
 * Authenticate a user in the Playwright context
 * @param {import('@playwright/test').Page} page
 * @param {object} user - User object with id and email
 */
export async function authenticateUser(page, user) {
  const payload = {
    id: user.id,
    email: user.email,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60, // 30 days
  };

  const token = await signJWT(payload, JWT_SECRET);

  await page.context().addCookies([
    {
      name: "std_session",
      value: token,
      domain: "localhost",
      path: "/",
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    },
  ]);

  // Reload page to apply cookies if we are already on a page
  if (page.url() !== 'about:blank') {
    await page.reload();
  }
}
