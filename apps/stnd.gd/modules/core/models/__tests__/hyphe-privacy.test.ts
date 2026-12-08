import { describe, it, expect, vi } from "vitest";
import { Note } from "../Note";

// A stand-in for the bindings: one user row, a Vectorize index and Workers AI.
function makeRoot(user: { tier: string; settings: unknown } | null) {
  const upsert = vi.fn().mockResolvedValue({});
  const deleteByIds = vi.fn().mockResolvedValue({});
  const run = vi.fn().mockResolvedValue({ data: [[0.1, 0.2]] });
  const root: any = {
    db: {
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue(
            user ? { tier: user.tier, settings: JSON.stringify(user.settings) } : null,
          ),
        }),
      }),
    },
    vectorize: { upsert, deleteByIds },
    ai: { run },
  };
  return { root, upsert, deleteByIds, run };
}

describe("Hyphe and private notes", () => {
  it("never indexes a private note of a free account, and removes any vector it had", async () => {
    const { root, upsert, deleteByIds, run } = makeRoot({ tier: "free", settings: {} });
    const v = await Note._syncEmbedding(root, "n1", "u1", "private", "secret thoughts");
    expect(v).toBeNull();
    expect(run).not.toHaveBeenCalled(); // the text never reaches the AI
    expect(upsert).not.toHaveBeenCalled();
    expect(deleteByIds).toHaveBeenCalledWith(["n1"]);
  });

  it("a Pro account that has not switched it on is treated the same way", async () => {
    const { root, upsert } = makeRoot({ tier: "paid", settings: { profileDefaults: {} } });
    expect(await Note._syncEmbedding(root, "n1", "u1", "private", "x")).toBeNull();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("indexes a private note only for a Pro account that allowed it", async () => {
    const { root, upsert } = makeRoot({
      tier: "paid",
      settings: { profileDefaults: { "garden-hyphe-private": true } },
    });
    expect(await Note._syncEmbedding(root, "n1", "u1", "private", "mine alone")).toEqual([0.1, 0.2]);
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it("the switch means nothing on a free account", async () => {
    const { root, upsert } = makeRoot({
      tier: "free",
      settings: { profileDefaults: { "garden-hyphe-private": true } },
    });
    expect(await Note._syncEmbedding(root, "n1", "u1", "private", "x")).toBeNull();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("indexes public and unlisted notes whatever the account", async () => {
    for (const visibility of ["public", "unlisted"]) {
      const { root, upsert } = makeRoot({ tier: "free", settings: {} });
      expect(await Note._syncEmbedding(root, "n1", "u1", visibility, "hello")).toEqual([0.1, 0.2]);
      expect(upsert).toHaveBeenCalledTimes(1);
    }
  });

  it("never indexes a password-protected note, even for a Pro account with private Hyphe enabled", async () => {
    const { root, upsert, deleteByIds, run } = makeRoot({
      tier: "paid",
      settings: { profileDefaults: { "garden-hyphe-private": true } },
    });
    const v = await Note._syncEmbedding(root, "n1", "u1", "public", "locked secret", true);
    expect(v).toBeNull();
    expect(run).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
    expect(deleteByIds).toHaveBeenCalledWith(["n1"]);
  });

  it("never indexes any note when garden-hyphe is turned off for the account", async () => {
    for (const visibility of ["public", "unlisted", "private"]) {
      const { root, upsert, deleteByIds, run } = makeRoot({
        tier: "paid",
        settings: { profileDefaults: { "garden-hyphe": false, "garden-hyphe-private": true } },
      });
      const v = await Note._syncEmbedding(root, "n1", "u1", visibility, "opt-out note");
      expect(v).toBeNull();
      expect(run).not.toHaveBeenCalled();
      expect(upsert).not.toHaveBeenCalled();
      expect(deleteByIds).toHaveBeenCalledWith(["n1"]);
    }
  });
});
