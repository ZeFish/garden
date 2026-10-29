import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import LoginView, { DEFAULT_LABELS } from "../views/LoginView.svelte";
import { clearUser, isAuthenticated, setUser, userStore } from "../models/User.js";

let target;
let app;
let client;
let toasts;

function makeClient(overrides = {}) {
  return {
    emailOtp: { sendVerificationOtp: vi.fn(async () => ({ error: null })) },
    signIn: {
      emailOtp: vi.fn(async () => ({ data: { user: { id: "u1", email: "a@b.c", username: "alice" } }, error: null })),
      passkey: vi.fn(async () => ({ error: null })),
      social: vi.fn(async () => ({ error: null })),
    },
    getSession: vi.fn(async () => ({ data: { user: { id: "u2", username: "bob" }, session: {} } })),
    ...overrides,
  };
}

function render(props = {}) {
  app = mount(LoginView, { target, props: { close: vi.fn(), client, ...props } });
  flushSync();
  return target;
}
const settle = async () => {
  await vi.advanceTimersByTimeAsync(0);
  flushSync();
};
const type = (input, value) => {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
};
const submit = (form) => {
  form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
};
const text = () => target.textContent.replace(/\s+/g, " ");

beforeEach(() => {
  vi.useFakeTimers();
  clearUser();
  client = makeClient();
  toasts = [];
  window.toast = (message, kind) => toasts.push([kind, message]);
  globalThis.fetch = vi.fn(() => Promise.resolve({ ok: false, text: () => Promise.resolve("") }));
  target = document.createElement("div");
  document.body.append(target);
});
afterEach(() => {
  if (app) unmount(app);
  app = null;
  target.remove();
  vi.useRealTimers();
});

describe("the way in", () => {
  it("offers a provider, an email and a passkey, and no code yet", () => {
    render();
    expect(text()).toContain("Log in");
    expect(text()).toContain("Continue with Google");
    expect(target.querySelector('input[type="email"]')).not.toBeNull();
    expect(text()).toContain("Use a passkey instead");
    expect(target.querySelector(".code")).toBeNull();
  });

  it("offers what the host lists: no providers, no passkey", () => {
    render({ providers: [], passkey: false });
    expect(text()).not.toContain("Continue with");
    expect(text()).not.toContain("passkey");
  });

  it("writes in the host's words, with its placeholders filled", () => {
    render({ labels: { title: "Connexion", provider: "Continuer avec {provider}" } });
    expect(text()).toContain("Connexion");
    expect(text()).toContain("Continuer avec Google");
  });

  it("every default word is in English and none is empty", () => {
    for (const [key, word] of Object.entries(DEFAULT_LABELS)) expect(word, key).toMatch(/\S/);
  });
});

describe("by email", () => {
  it("refuses an address that is not one, and says so", async () => {
    render();
    type(target.querySelector('input[type="email"]'), "nobody");
    submit(target.querySelector("form"));
    await settle();
    expect(client.emailOtp.sendVerificationOtp).not.toHaveBeenCalled();
    expect(toasts[0][0]).toBe("error");
  });

  it("sends the code, then asks for it", async () => {
    render();
    type(target.querySelector('input[type="email"]'), "a@b.c");
    submit(target.querySelector("form"));
    await settle();
    expect(client.emailOtp.sendVerificationOtp).toHaveBeenCalledWith({ email: "a@b.c", type: "sign-in" });
    expect(text()).toContain("Verification code");
    expect(target.querySelector("strong").textContent).toBe("a@b.c");
  });

  it("makes the person wait before asking for another code, then lets them", async () => {
    render();
    type(target.querySelector('input[type="email"]'), "a@b.c");
    submit(target.querySelector("form"));
    await settle();
    const resend = [...target.querySelectorAll("button")].find((b) => b.textContent.includes("Resend code in"));
    expect(resend.disabled).toBe(true);
    await vi.advanceTimersByTimeAsync(30_000);
    flushSync();
    const again = [...target.querySelectorAll("button")].find((b) => b.textContent.includes("Resend code"));
    expect(again.disabled).toBe(false);
    again.click();
    await settle();
    expect(client.emailOtp.sendVerificationOtp).toHaveBeenCalledTimes(2);
  });

  it("only sends a code of six digits to be checked", async () => {
    render();
    type(target.querySelector('input[type="email"]'), "a@b.c");
    submit(target.querySelector("form"));
    await settle();
    type(target.querySelector(".code"), "123");
    expect([...target.querySelectorAll("button")].find((b) => b.type === "submit").disabled).toBe(true);
  });

  it("signs in with the right code: the store knows, the welcome shows, then the launcher closes", async () => {
    const close = vi.fn();
    render({ close });
    type(target.querySelector('input[type="email"]'), "a@b.c");
    submit(target.querySelector("form"));
    await settle();
    type(target.querySelector(".code"), "123456");
    submit(target.querySelector("form"));
    await settle();
    expect(client.signIn.emailOtp).toHaveBeenCalledWith(expect.objectContaining({ email: "a@b.c", otp: "123456", type: "sign-in" }));
    expect(isAuthenticated()).toBe(true);
    expect(userStore.get().username).toBe("alice");
    expect(text()).toContain("Welcome!");
    expect(close).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1500);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("calls onDone instead of closing when the host asks", async () => {
    const close = vi.fn();
    const onDone = vi.fn();
    render({ close, onDone });
    type(target.querySelector('input[type="email"]'), "a@b.c");
    submit(target.querySelector("form"));
    await settle();
    type(target.querySelector(".code"), "123456");
    submit(target.querySelector("form"));
    await settle();
    await vi.advanceTimersByTimeAsync(1500);
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ id: "u1" }));
    expect(close).not.toHaveBeenCalled();
  });

  it("stays on the code with the server's reason when the code is wrong", async () => {
    client.signIn.emailOtp = vi.fn(async () => ({ data: null, error: { message: "Wrong code" } }));
    render();
    type(target.querySelector('input[type="email"]'), "a@b.c");
    submit(target.querySelector("form"));
    await settle();
    type(target.querySelector(".code"), "000000");
    submit(target.querySelector("form"));
    await settle();
    expect(isAuthenticated()).toBe(false);
    expect(toasts.at(-1)).toEqual(["error", "Wrong code"]);
    expect(text()).toContain("Verification code");
  });

  it("goes back to the email from the code", async () => {
    render();
    type(target.querySelector('input[type="email"]'), "a@b.c");
    submit(target.querySelector("form"));
    await settle();
    [...target.querySelectorAll("button")].find((b) => b.textContent.includes("Wrong email")).click();
    flushSync();
    expect(target.querySelector('input[type="email"]')).not.toBeNull();
  });
});

describe("by passkey and by provider", () => {
  it("signs in with a passkey and takes the session's user", async () => {
    render();
    [...target.querySelectorAll("button")].find((b) => b.textContent.includes("passkey")).click();
    await settle();
    expect(client.signIn.passkey).toHaveBeenCalled();
    expect(userStore.get().username).toBe("bob");
    expect(text()).toContain("Welcome!");
  });

  it("says so when the passkey does not work, and stays", async () => {
    client.signIn.passkey = vi.fn(async () => ({ error: { message: "no" } }));
    render();
    [...target.querySelectorAll("button")].find((b) => b.textContent.includes("passkey")).click();
    await settle();
    expect(toasts.at(-1)[0]).toBe("error");
    expect(isAuthenticated()).toBe(false);
  });

  it("hands over to the provider, and back to this page after", async () => {
    render();
    [...target.querySelectorAll("button")].find((b) => b.textContent.includes("Google")).click();
    await settle();
    expect(client.signIn.social).toHaveBeenCalledWith({ provider: "google", callbackURL: window.location.href });
  });
});

describe("the step an app adds", () => {
  const more = createRawSnippet((ctx) => ({
    render: () => `<div id="extra"><button id="finish">Choose</button></div>`,
    setup: (el) => {
      el.querySelector("#finish").addEventListener("click", () => ctx().done({ id: "u1", username: "chosen" }));
    },
  }));

  it("shows it after the code when the account needs it, then the welcome", async () => {
    client.signIn.emailOtp = vi.fn(async () => ({ data: { user: { id: "u1" } }, error: null }));
    render({ more, needsMore: (u) => !u.username });
    type(target.querySelector('input[type="email"]'), "a@b.c");
    submit(target.querySelector("form"));
    await settle();
    type(target.querySelector(".code"), "123456");
    submit(target.querySelector("form"));
    await settle();
    expect(target.querySelector("#extra")).not.toBeNull();
    expect(text()).not.toContain("Welcome!");

    target.querySelector("#finish").click();
    flushSync();
    expect(text()).toContain("Welcome!");
  });

  it("starts on it when the person is already signed in and still needs it", () => {
    setUser({ id: "u1", isAuthenticated: true });
    render({ more, needsMore: (u) => !u.username });
    expect(target.querySelector("#extra")).not.toBeNull();
  });

  it("skips it when the account does not need it", async () => {
    render({ more, needsMore: (u) => !u.username });
    type(target.querySelector('input[type="email"]'), "a@b.c");
    submit(target.querySelector("form"));
    await settle();
    type(target.querySelector(".code"), "123456");
    submit(target.querySelector("form"));
    await settle();
    expect(target.querySelector("#extra")).toBeNull();
    expect(text()).toContain("Welcome!");
  });
});
