import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

// `garden login` — sign in through the browser, no copy and paste.
//
// The CLI starts a listener on this machine only (127.0.0.1, a free port), opens
// the Standard Garden connect page with a one-time state and that port, and
// waits. After the person authorizes, the page sends the key to the listener.
// The key is saved to a per-user file readable only by that user, and printed
// nowhere. Nothing here depends on Obsidian.

const LOGIN_TIMEOUT_MS = 5 * 60 * 1000;

export function credentialsPath() {
  const base = process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
  return join(base, "garden", "credentials.json");
}

/** The saved login, or null. */
export function readCredentials() {
  const path = credentialsPath();
  if (!existsSync(path)) return null;
  try {
    const data = JSON.parse(readFileSync(path, "utf8"));
    return typeof data.apiKey === "string" && data.apiKey ? data : null;
  } catch {
    return null;
  }
}

function writeCredentials(data) {
  const path = credentialsPath();
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n", { encoding: "utf8", mode: 0o600 });
  chmodSync(path, 0o600);
}

function openBrowser(url) {
  if (process.env.GARDEN_NO_BROWSER) return false;
  const cmd = process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  try {
    const child = spawn(cmd, args, { stdio: "ignore", detached: true });
    child.on("error", () => {});
    child.unref();
    return true;
  } catch {
    return false;
  }
}

const PAGE = (title, text) =>
  `<!doctype html><meta charset="utf-8"><title>${title}</title><body style="font-family:system-ui;max-width:32rem;margin:4rem auto;padding:0 1rem"><h1>${title}</h1><p>${text}</p></body>`;

/**
 * garden login [--url site] — authorize this machine in the browser and save
 * the key. Resolves with the username.
 */
export async function runLogin(args = []) {
  const urlIdx = args.indexOf("--url");
  const apiBase = urlIdx >= 0 && args[urlIdx + 1] ? args[urlIdx + 1] : "https://standard.garden/api";
  const site = apiBase.replace(/\/api\/?$/, "").replace(/\/+$/, "");

  const state = randomBytes(16).toString("hex");
  const device = randomBytes(9).toString("base64url").slice(0, 12);

  return new Promise((resolvePromise, rejectPromise) => {
    let settled = false;
    const server = createServer((req, res) => {
      const u = new URL(req.url || "/", "http://127.0.0.1");
      if (u.pathname !== "/callback") {
        res.writeHead(404).end();
        return;
      }
      if (settled) {
        res.writeHead(410, { "Content-Type": "text/html" }).end(PAGE("Already connected", "You can close this tab."));
        return;
      }
      if (u.searchParams.get("state") !== state || !u.searchParams.get("key")) {
        res.writeHead(400, { "Content-Type": "text/html" }).end(PAGE("Not connected", "This link does not match the login you started. Run garden login again."));
        return;
      }
      settled = true;
      const username = u.searchParams.get("username") || "";
      writeCredentials({ apiKey: u.searchParams.get("key"), username, apiUrl: apiBase.replace(/\/+$/, ""), device, savedAt: new Date().toISOString() });
      res.writeHead(200, { "Content-Type": "text/html" }).end(PAGE("Connected", "Garden is connected to this computer. You can close this tab."));
      clearTimeout(timer);
      server.close();
      resolvePromise(username);
    });

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      server.close();
      rejectPromise(new Error("Login timed out after 5 minutes. Nothing was saved. Run garden login again."));
    }, LOGIN_TIMEOUT_MS);

    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      const connectUrl = `${site}/connect/garden?state=${state}&port=${port}&device=${device}`;
      console.log("Opening your browser to connect this computer to Garden.");
      console.log("If nothing opens, paste this link into your browser:");
      console.log(connectUrl);
      openBrowser(connectUrl);
    });
  });
}

/** garden logout — forget the saved key on this computer. */
export function runLogout() {
  const path = credentialsPath();
  if (!existsSync(path)) {
    console.log("No saved login on this computer.");
    return;
  }
  rmSync(path);
  console.log("Logged out. The saved key was removed from this computer.");
}
