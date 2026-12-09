import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runLogin, readCredentials, runLogout, credentialsPath } from "../src/login.js";
import { resolveCredentials } from "../src/publish.js";

// The browser step is simulated: the test reads the link the CLI prints, then
// calls the listener the way the connect page would.

function setup() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "garden-login-"));
  const env = { ...process.env };
  process.env.XDG_CONFIG_HOME = home;
  process.env.GARDEN_NO_BROWSER = "1";
  delete process.env.STANDARD_GARDEN_API_KEY;
  delete process.env.STND_API_KEY;
  return () => {
    process.env = env;
  };
}

async function startLogin() {
  const lines = [];
  const log = console.log;
  console.log = (...a) => lines.push(a.join(" "));
  const promise = runLogin(["--url", "https://example.test/api"]);
  await new Promise((r) => setTimeout(r, 50));
  console.log = log;
  const link = lines.find((l) => l.includes("/connect/garden?"));
  const u = new URL(link);
  return { promise, state: u.searchParams.get("state"), port: u.searchParams.get("port"), link };
}

test("login: a matching callback saves the key for this user and nothing else", async () => {
  const restore = setup();
  try {
    const { promise, state, port } = await startLogin();
    const bad = await fetch(`http://127.0.0.1:${port}/callback?state=wrong&key=k`);
    assert.equal(bad.status, 400);
    const good = await fetch(`http://127.0.0.1:${port}/callback?state=${state}&key=the-key&username=francis`);
    assert.equal(good.status, 200);
    assert.equal(await promise, "francis");
    assert.equal(readCredentials().apiKey, "the-key");
    assert.equal(fs.statSync(credentialsPath()).mode & 0o777, 0o600);
  } finally {
    restore();
  }
});

test("login: a saved key is used when no flag or environment key is given", async () => {
  const restore = setup();
  try {
    const { promise, state, port } = await startLogin();
    await fetch(`http://127.0.0.1:${port}/callback?state=${state}&key=saved-key&username=francis`);
    await promise;
    assert.equal(resolveCredentials({}).apiKey, "saved-key");
    process.env.STANDARD_GARDEN_API_KEY = "env-key";
    assert.equal(resolveCredentials({}).apiKey, "env-key");
  } finally {
    restore();
  }
});

test("logout removes the saved key", async () => {
  const restore = setup();
  try {
    const { promise, state, port } = await startLogin();
    await fetch(`http://127.0.0.1:${port}/callback?state=${state}&key=k&username=u`);
    await promise;
    runLogout();
    assert.equal(readCredentials(), null);
  } finally {
    restore();
  }
});

test("an explicit key wins over a saved browser login", async () => {
  const restore = setup();
  try {
    const { promise, state, port } = await startLogin();
    await fetch(`http://127.0.0.1:${port}/callback?state=${state}&key=saved-key&username=francis`);
    await promise;
    const creds = resolveCredentials({ key: "flag-key" });
    assert.equal(creds.apiKey, "flag-key");
    assert.equal(creds.source, "api-key");
    assert.equal(resolveCredentials({}).source, "browser-login");
  } finally {
    restore();
  }
});
