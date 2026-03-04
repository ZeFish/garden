/**
 * Standard Auth Utilities
 * JWT management and Session handling
 */

/**
 * Sign a JWT token (Web Crypto API)
 */
export async function signJWT(payload, secret) {
  const header = { alg: "HS256", typ: "JWT" };
  const encodedHeader = btoa(JSON.stringify(header)).replace(/=/g, "");
  const encodedPayload = btoa(JSON.stringify(payload)).replace(/=/g, "");

  const data = `${encodedHeader}.${encodedPayload}`;
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    encoder.encode(data),
  );
  const encodedSignature = btoa(
    String.fromCharCode(...new Uint8Array(signature)),
  )
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");

  return `${data}.${encodedSignature}`;
}

/**
 * Verify a JWT token (Web Crypto API)
 */
export async function verifyJWT(token, secret) {
  if (!token) return null;
  try {
    const [header, payload, signature] = token.split(".");
    const data = `${header}.${payload}`;

    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );

    const sigBytes = new Uint8Array(
      atob(signature.replace(/-/g, "+").replace(/_/g, "/"))
        .split("")
        .map((c) => c.charCodeAt(0)),
    );
    const isValid = await crypto.subtle.verify(
      "HMAC",
      cryptoKey,
      sigBytes,
      encoder.encode(data),
    );

    if (!isValid) return null;
    return JSON.parse(atob(payload));
  } catch (e) {
    return null;
  }
}

/**
 * HIGH-LEVEL: Get session data from a Request
 * @param {Request} request
 * @param {string} secret
 * @param {string} cookieName
 */
export async function getSession(
  request,
  secret,
  cookieName = "standard-session",
) {
  const cookieHeader = request.headers.get("cookie") || "";
  const cookies = Object.fromEntries(
    cookieHeader.split("; ").map((c) => {
      const [key, ...valueParts] = c.split("=");
      const value = valueParts.join("="); // Handle values with = in them
      return [key, decodeURIComponent(value)];
    }),
  );
  const token = cookies[cookieName];

  if (!token) return null;
  return await verifyJWT(token, secret);
}

/**
 * HIGH-LEVEL: Create a session cookie string
 * @param {object} payload
 * @param {string} secret
 * @param {object} options
 */
export async function createSession(payload, secret, options = {}) {
  const token = await signJWT(payload, secret);
  const name = options.name || "standard-session";
  const maxAge = options.maxAge || 60 * 60 * 24 * 30; // 30 days

  return `${name}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax; ${options.secure !== false ? "Secure" : ""}`;
}

/**
 * HIGH-LEVEL: Clear a session cookie string
 */
export function destroySession(name = "standard-session") {
  return `${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure`;
}

export default {
  signJWT,
  verifyJWT,
  getSession,
  createSession,
  destroySession,
};
