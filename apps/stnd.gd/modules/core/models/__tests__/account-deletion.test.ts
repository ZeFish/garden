import { describe, it, expect, vi } from "vitest";
import { actions } from "../actions";

describe("T15 Account Deletion & Right to be Forgotten (actions.deleteAccount)", () => {
  it("rejects deletion when user is not authenticated", async () => {
    const mockContext = {
      locals: {
        root: {
          user: null,
          db: {},
          bucket: {},
        },
      },
      cookies: { delete: vi.fn() },
    };

    await expect(
      (actions.deleteAccount as any).handler(
        { confirmation: "SUPPRIMER" },
        mockContext
      )
    ).rejects.toThrow(/Authentication required/);
  });

  it("rejects deletion when confirmation keyword is invalid", async () => {
    const mockContext = {
      locals: {
        root: {
          user: { raw: { id: "user_victim_123", isAuthenticated: true } },
          db: {},
          bucket: {},
        },
      },
      cookies: { delete: vi.fn() },
    };

    await expect(
      (actions.deleteAccount as any).handler(
        { confirmation: "wrong_word" },
        mockContext
      )
    ).rejects.toThrow(/Invalid confirmation/);
  });

  it("successfully cascades D1 deletions and purges R2 files for authenticated user", async () => {
    const mockBucket = {
      list: vi.fn().mockResolvedValue({
        objects: [
          { key: "user_123/attachments/photo1.png" },
          { key: "user_123/attachments/photo2.png" },
        ],
        truncated: false,
      }),
      delete: vi.fn().mockResolvedValue(undefined),
    };

    const batchMock = vi.fn().mockResolvedValue([]);
    const mockDb = {
      prepare: vi.fn((sql: string) => ({
        bind: vi.fn((...params: any[]) => ({
          all: vi.fn().mockResolvedValue({
            results: [{ content_r2_key: "note-content-1.md" }],
          }),
          run: vi.fn().mockResolvedValue({ success: true }),
        })),
      })),
      batch: batchMock,
    };

    const mockCookies = {
      delete: vi.fn(),
    };

    const mockContext = {
      locals: {
        root: {
          user: { raw: { id: "user_123", isAuthenticated: true } },
          db: mockDb,
          bucket: mockBucket,
        },
      },
      cookies: mockCookies,
    };

    const result = await (actions.deleteAccount as any).handler(
      { confirmation: "SUPPRIMER" },
      mockContext
    );

    expect(result.success).toBe(true);

    // Verify R2 files purged
    expect(mockBucket.delete).toHaveBeenCalledWith("user_123/attachments/photo1.png");
    expect(mockBucket.delete).toHaveBeenCalledWith("user_123/attachments/photo2.png");
    expect(mockBucket.delete).toHaveBeenCalledWith("note-content-1.md");

    // Verify D1 batch deletion executed
    expect(batchMock).toHaveBeenCalledTimes(1);
    const preparedQueries = mockDb.prepare.mock.calls.map((c: any) => c[0]);
    expect(preparedQueries.some((q: string) => q.includes("DELETE FROM search_index"))).toBe(true);
    expect(preparedQueries.some((q: string) => q.includes("DELETE FROM notes WHERE owner_id"))).toBe(true);
    expect(preparedQueries.some((q: string) => q.includes('DELETE FROM "user" WHERE id'))).toBe(true);

    // Verify auth cookie deleted
    expect(mockCookies.delete).toHaveBeenCalledWith("better-auth.session_token", { path: "/" });
  });

  it("accepts DELETE in English as valid confirmation keyword", async () => {
    const mockBucket = {
      list: vi.fn().mockResolvedValue({ objects: [], truncated: false }),
      delete: vi.fn().mockResolvedValue(undefined),
    };

    const mockDb = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({
          all: vi.fn().mockResolvedValue({ results: [] }),
          run: vi.fn().mockResolvedValue({ success: true }),
        })),
      })),
      batch: vi.fn().mockResolvedValue([]),
    };

    const mockContext = {
      locals: {
        root: {
          user: { raw: { id: "user_456", isAuthenticated: true } },
          db: mockDb,
          bucket: mockBucket,
        },
      },
      cookies: { delete: vi.fn() },
    };

    const result = await (actions.deleteAccount as any).handler(
      { confirmation: "  delete  " },
      mockContext
    );

    expect(result.success).toBe(true);
  });
});
