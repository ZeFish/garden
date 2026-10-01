/**
 * Remembers an interrupted owner handoff across the commons login.
 *
 * A gardener who runs ::login on their personal domain but isn't signed in on
 * the commons lands there with the login prompt open. Once signed in they
 * should be sent straight back to the page they left, not asked to repeat the
 * command. /handoff hands us the path to resume (`?then=/handoff?to=…&next=…`);
 * we keep it for this tab only, and resume it as soon as the login completes —
 * whichever way it completes (OTP closes the gate, passkey likewise, Google
 * reloads the page, so boot.js checks on load too).
 *
 * Only a `/handoff?…` path on the commons is ever stored or followed, and
 * /handoff itself re-validates the target host and the `next` path.
 */
const KEY = "stnd:handoff-return";

export const isHandoffPath = (p) =>
  typeof p === "string" && /^\/handoff\?[^#]*$/.test(p) && !p.includes("//");

export function rememberHandoff(path) {
  if (!isHandoffPath(path)) return;
  try {
    sessionStorage.setItem(KEY, path);
  } catch {
    /* storage blocked: the owner just runs ::login again */
  }
}

/** Resume a remembered handoff. Returns true if it navigated away. */
export function continueHandoff() {
  let path = null;
  try {
    path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    return false;
  }
  if (!isHandoffPath(path)) return false;
  window.location.href = path;
  return true;
}
