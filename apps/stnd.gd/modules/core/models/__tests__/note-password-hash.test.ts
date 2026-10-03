import { describe, it, expect } from "vitest";
import {
  PASSWORD_SENTINEL,
  hashPassword,
  verifyPassword,
  splitPassword,
  signGateToken,
  verifyGateToken,
} from "../notePassword";

const note = (fm: string, body = "Secret body.") => `---\ntitle: T\n${fm}\n---\n\n${body}\n`;

describe("hashing", () => {
  it("verifies the right word and refuses another, salted each time", async () => {
    const a = await hashPassword("tulipe");
    const b = await hashPassword("tulipe");
    expect(a).not.toBe(b);
    expect(await verifyPassword("tulipe", a)).toBe(true);
    expect(await verifyPassword("tulipes", a)).toBe(false);
    expect(await verifyPassword("tulipe", "garbage")).toBe(false);
  });
});

describe("splitPassword: the word never reaches what is stored", () => {
  it("replaces a new word with the sentinel and returns a hash", async () => {
    for (const written of ["password: tulipe", 'password: "tulipe"', "password: 'tulipe'", "password:tulipe", "password: tulipe # for the client"]) {
      const r = await splitPassword(note(written), false);
      expect(r.content).toContain(`password: ${PASSWORD_SENTINEL}`);
      expect(r.content).not.toContain("tulipe");
      expect(r.content).toContain("Secret body.");
      expect(r.protected).toBe(true);
      expect(r.action.kind).toBe("set");
      if (r.action.kind === "set") expect(await verifyPassword("tulipe", r.action.hash)).toBe(true);
    }
  });

  it("a number is a word too", async () => {
    const r = await splitPassword(note("password: 2026"), false);
    expect(r.action.kind).toBe("set");
    expect(r.content).not.toMatch(/2026/);
  });

  it("the sentinel keeps the stored hash (a web edit that did not touch it)", async () => {
    const r = await splitPassword(note(`password: ${PASSWORD_SENTINEL}`), true);
    expect(r.action.kind).toBe("keep");
    expect(r.protected).toBe(true);
    expect(r.content).toContain(PASSWORD_SENTINEL);
  });

  it("a sentinel with nothing stored protects nothing and is dropped", async () => {
    const r = await splitPassword(note(`password: ${PASSWORD_SENTINEL}`), false);
    expect(r.action.kind).toBe("none");
    expect(r.protected).toBe(false);
    expect(r.content).not.toContain("password");
  });

  it("removing the key removes the protection; an empty value too", async () => {
    expect((await splitPassword(note(""), true)).action.kind).toBe("clear");
    expect((await splitPassword(note('password: ""'), true)).action.kind).toBe("clear");
    expect((await splitPassword(note('password: ""'), false)).action.kind).toBe("none");
    expect((await splitPassword(note("tags: [a]"), false)).action.kind).toBe("none");
  });

  it("does not touch a password-looking line in the body, nor a nested key", async () => {
    const body = "password: not-a-key\n";
    const r = await splitPassword(note("tags: [a]", body), false);
    expect(r.action.kind).toBe("none");
    expect(r.content).toContain("password: not-a-key");
    const nested = await splitPassword(note("auth:\n  password: nested"), false);
    expect(nested.action.kind).toBe("none");
  });

  it("handles CRLF and a BOM", async () => {
    const r = await splitPassword("﻿---\r\ntitle: T\r\npassword: tulipe\r\n---\r\n\r\nBody", false);
    expect(r.action.kind).toBe("set");
    expect(r.content).not.toContain("tulipe");
    expect(r.content.startsWith("﻿---")).toBe(true);
  });
});

describe("unlock cookie", () => {
  it("opens one note only, and expires", async () => {
    const token = await signGateToken("s", "note1", 60);
    expect(await verifyGateToken("s", "note1", token)).toBe(true);
    expect(await verifyGateToken("s", "note2", token)).toBe(false);
    expect(await verifyGateToken("other", "note1", token)).toBe(false);
    expect(await verifyGateToken(null, "note1", token)).toBe(false);
    const expired = await signGateToken("s", "note1", -5);
    expect(await verifyGateToken("s", "note1", expired)).toBe(false);
    expect(await verifyGateToken("s", "note1", "1.xxx")).toBe(false);
  });
});
