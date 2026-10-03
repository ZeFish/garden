import { describe, it, expect, vi, afterEach } from "vitest";
import { Note } from "../Note";
import { createMockGarden } from "../database.js";
import { PASSWORD_SENTINEL, verifyPassword } from "../notePassword";

/** A root that records every statement, and a stored note to update. */
function setup(stored: { password_hash?: string | null; frontmatter?: any } = {}) {
  const statements: { sql: string; args: any[] }[] = [];
  const db = {
    prepare: (sql: string) => ({
      bind: (...args: any[]) => {
        statements.push({ sql, args });
        return { run: async () => ({}), first: async () => null, all: async () => ({ results: [] }) };
      },
    }),
  };
  const garden: any = createMockGarden();
  const root: any = { ...garden, db, bucket: undefined, ai: undefined, vectorize: undefined, waitUntil: () => {}, user: { raw: { id: "owner", isAuthenticated: true } } };
  const note = new Note(root, {
    nano_id: "n1",
    slug: "s",
    owner_id: "owner",
    title: "T",
    visibility: "public",
    content: "old",
    frontmatter: stored.frontmatter ?? {},
    password_hash: stored.password_hash ?? null,
  } as any);
  vi.spyOn(Note, "load").mockResolvedValue(note);
  return { root, statements };
}

/** The UPDATE of the note, as a {column → bound value} map, checking placeholders and arguments line up. */
function updateOf(statements: { sql: string; args: any[] }[]) {
  const st = statements.find((s) => /^\s*UPDATE notes SET/.test(s.sql) && /WHERE nano_id/.test(s.sql) && !/views/.test(s.sql));
  expect(st).toBeTruthy();
  const sets = st!.sql.match(/UPDATE notes SET (.*) WHERE nano_id = \?/s)![1].split(/,\s*/);
  const placeholders = sets.filter((x) => x.includes("?")).length + 1; // + the WHERE
  expect(st!.args.length).toBe(placeholders);
  const map: Record<string, any> = {};
  let i = 0;
  for (const set of sets) {
    const col = set.split("=")[0].trim();
    map[col] = set.includes("?") ? st!.args[i++] : null;
  }
  return map;
}

const note = (fm: string, body = "Body") => `---\ntitle: T\n${fm}\n---\n\n${body}\n`;

afterEach(() => vi.restoreAllMocks());

describe("Note.update and the password", () => {
  it("binds every value to its own column when a new password is set", async () => {
    const { root, statements } = setup();
    await Note.update(root, "n1", { content: note("password: tulipe", "Secret body") });
    const u = updateOf(statements);
    expect(await verifyPassword("tulipe", u.password_hash)).toBe(true);
    expect(u.content).toContain(`password: ${PASSWORD_SENTINEL}`);
    expect(u.content).not.toContain("tulipe");
    expect(u.content).toContain("Secret body");
    expect(u.excerpt).toBe("");
    expect(typeof u.content_score).toBe("number");
    expect(JSON.stringify(u.frontmatter)).not.toContain("tulipe");
  });

  it("keeps the stored hash when the sentinel comes back, and does not touch the column", async () => {
    const { root, statements } = setup({ password_hash: "pbkdf2$1$a$b", frontmatter: { password: PASSWORD_SENTINEL } });
    await Note.update(root, "n1", { content: note(`password: ${PASSWORD_SENTINEL}`) });
    const u = updateOf(statements);
    expect("password_hash" in u).toBe(false);
    expect(u.visibility).toBe("unlisted"); // a protected note that said "public" is not listed
  });

  it("removes the hash when the key is gone", async () => {
    const { root, statements } = setup({ password_hash: "pbkdf2$1$a$b", frontmatter: { password: PASSWORD_SENTINEL } });
    await Note.update(root, "n1", { content: note("publish: true") });
    const u = updateOf(statements);
    expect(u.password_hash).toBeNull();
    expect("password_hash" in u).toBe(true);
    expect(u.visibility).toBe("public");
  });

  it("a note that never had a password never touches the column", async () => {
    const { root, statements } = setup();
    await Note.update(root, "n1", { content: note("tags: [a]") });
    expect("password_hash" in updateOf(statements)).toBe(false);
  });
});
