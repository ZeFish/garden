import { describe, it, expect } from "vitest";
import { Note } from "../Note";
import { createMockGarden } from "../database.js";
import { hashPassword, PASSWORD_SENTINEL } from "../notePassword";
import { mayReadNote } from "../noteAccess";
import { gateCookieName, gateSecret, signGateToken } from "../notePassword";

const mk = (raw: any) => new Note(createMockGarden() as any, { nano_id: "n1", slug: "s", owner_id: "owner", visibility: "unlisted", ...raw } as any);

describe("Note: the password never travels with the note", () => {
  it("takes the hash out of raw, so components and API responses never carry it", async () => {
    const hash = await hashPassword("tulipe");
    const note = mk({ password_hash: hash, frontmatter: { password: PASSWORD_SENTINEL } });
    expect((note.raw as any).password_hash).toBeUndefined();
    expect(JSON.stringify(note.raw)).not.toContain("pbkdf2");
    expect(note.isPasswordProtected).toBe(true);
    expect(note.hasStoredPassword).toBe(true);
    expect(await note.checkPassword("tulipe")).toBe(true);
    expect(await note.checkPassword("nope")).toBe(false);
    expect(await note.checkPassword("")).toBe(false);
  });

  it("a note published before hashes existed is protected by its stored word, until it is saved again", async () => {
    const note = mk({ frontmatter: { password: "legacy" } });
    expect(note.isPasswordProtected).toBe(true);
    expect(await note.checkPassword("legacy")).toBe(true);
    expect(await note.checkPassword("other")).toBe(false);
  });

  it("a sentinel with no hash fails closed: protected, and nobody can open it", async () => {
    const note = mk({ frontmatter: { password: PASSWORD_SENTINEL } });
    expect(note.isPasswordProtected).toBe(true);
    expect(await note.checkPassword(PASSWORD_SENTINEL)).toBe(false);
  });

  it("an ordinary note is not protected", () => {
    expect(mk({ frontmatter: {} }).isPasswordProtected).toBe(false);
  });
});

describe("mayReadNote", () => {
  const req = (cookie?: string) => new Request("https://x.test/n", { headers: cookie ? { cookie } : {} });
  const env = { BETTER_AUTH_SECRET: "s3cret" };

  it("lets anyone read an ordinary note", async () => {
    expect(await mayReadNote({ env }, mk({ frontmatter: {} }), req())).toBe(true);
  });

  it("keeps a protected note from a visitor, and lets in its owner", async () => {
    const hash = await hashPassword("tulipe");
    const note = mk({ password_hash: hash, frontmatter: { password: PASSWORD_SENTINEL } });
    expect(await mayReadNote({ env, user: { raw: {} } }, note, req())).toBe(false);
    expect(await mayReadNote({ env, user: { raw: { isAuthenticated: true, id: "owner" } } }, note, req())).toBe(true);
    expect(await mayReadNote({ env, user: { raw: { isAuthenticated: true, id: "someone-else" } } }, note, req())).toBe(false);
  });

  it("lets in a visitor who unlocked this very note, not another one", async () => {
    const hash = await hashPassword("tulipe");
    const note = mk({ password_hash: hash, frontmatter: { password: PASSWORD_SENTINEL } });
    const token = await signGateToken(gateSecret(env)!, "n1");
    const other = await signGateToken(gateSecret(env)!, "n2");
    expect(await mayReadNote({ env }, note, req(`${gateCookieName("n1")}=${encodeURIComponent(token)}`))).toBe(true);
    expect(await mayReadNote({ env }, note, req(`${gateCookieName("n1")}=${encodeURIComponent(other)}`))).toBe(false);
  });
});
