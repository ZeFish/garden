import { describe, it, expect } from "vitest";
import Author from "../Author";

// A ban must close the API too: the key is how automated publishers post.
const dbFor = (appRow: any, legacyRow: any) => ({
  prepare: (sql: string) => ({
    bind: () => ({
      first: async () => (sql.includes("api_keys k") ? appRow : legacyRow),
      run: async () => ({}),
    }),
  }),
});

const user = (banned: number | null) => ({ id: "u1", username: "someone", tier: "free", role: "user", banned });

describe("Author.resolveApiKey and bans", () => {
  it("resolves the owner of a per-app key", async () => {
    expect((await Author.resolveApiKey(dbFor(user(null), null), "k"))?.id).toBe("u1");
  });
  it("resolves the owner of a legacy key", async () => {
    expect((await Author.resolveApiKey(dbFor(null, user(0)), "k"))?.id).toBe("u1");
  });
  it("refuses the key of a banned account, per-app or legacy", async () => {
    expect(await Author.resolveApiKey(dbFor(user(1), null), "k")).toBeNull();
    expect(await Author.resolveApiKey(dbFor(null, user(1)), "k")).toBeNull();
  });
});
