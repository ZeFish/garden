import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";

// The store reacts to the page, so give it one: a window that records what is dispatched.
const events = [];
globalThis.window = Object.assign(new EventTarget(), {});
for (const type of ["user-login", "visitor-login", "user-logout", "visitor-logout"]) {
  window.addEventListener(type, (e) => events.push({ type, detail: e.detail }));
}

let mod;
before(async () => {
  mod = await import("./User.js");
});
beforeEach(() => {
  events.length = 0;
  mod.clearUser();
  events.length = 0;
});

test("nobody is signed in to begin with", () => {
  assert.equal(mod.userStore.get(), null);
  assert.equal(mod.isAuthenticated(), false);
});

test("setUser stores the user and the session, and a user without the flag is authenticated", () => {
  mod.setUser({ id: "u1", email: "a@b.c" }, { token: "t" });
  assert.equal(mod.userStore.get().email, "a@b.c");
  assert.equal(mod.userStore.get().isAuthenticated, true);
  assert.deepEqual(mod.sessionStore.get(), { token: "t" });
  assert.equal(mod.isAuthenticated(), true);
});

test("setUser leaves an explicit isAuthenticated alone", () => {
  mod.setUser({ id: "anon", isAuthenticated: false });
  assert.equal(mod.isAuthenticated(), false);
});

test("setUser tells the page, under the current and the legacy event names", () => {
  mod.setUser({ id: "u1" });
  assert.deepEqual(events.map((e) => e.type), ["user-login", "visitor-login"]);
  assert.equal(events[0].detail.id, "u1");
});

test("clearUser signs out, empties both stores and tells the page", () => {
  mod.setUser({ id: "u1" }, { token: "t" });
  events.length = 0;
  mod.clearUser();
  assert.equal(mod.userStore.get(), null);
  assert.equal(mod.sessionStore.get(), null);
  assert.equal(mod.isAuthenticated(), false);
  assert.deepEqual(events.map((e) => e.type), ["user-logout", "visitor-logout"]);
});

test("the old global helpers still work", () => {
  window.setVisitor({ id: "v1" });
  assert.equal(mod.isAuthenticated(), true);
  window.clearVisitor();
  assert.equal(mod.isAuthenticated(), false);
});
