import { describe, it, expect, vi } from "vitest";
import { actions } from "../actions";

describe("Editor uploadImage — Deduplication & Deterministic Keys", () => {
  it("skips R2 put and quota consumption if file already exists in bucket", async () => {
    const putMock = vi.fn();
    const mockBucket = {
      head: vi.fn().mockResolvedValue({ size: 1024 }), // file exists
      put: putMock,
    };

    const runMock = vi.fn().mockResolvedValue({ success: true });
    const mockDb = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({
          run: runMock,
          first: vi.fn().mockResolvedValue(null),
        })),
      })),
    };

    const mockContext = {
      locals: {
        root: {
          db: mockDb,
          bucket: mockBucket,
          user: {
            raw: { id: "user-123", tier: "free" },
          },
        },
      },
    };

    const fakeContent = new Uint8Array([1, 2, 3, 4, 5]);
    const file = new File([fakeContent], "photo.jpg", { type: "image/jpeg" });

    const result = await (actions.uploadImage as any).handler(
      { file, noteId: "note-abc" },
      mockContext,
    );

    expect(result.success).toBe(true);
    expect(result.url).toContain("user-123/attachments/");
    // bucket.put should NOT have been called because bucket.head returned an existing object
    expect(putMock).not.toHaveBeenCalled();
    // attachment should still be linked to the note
    expect(mockDb.prepare).toHaveBeenCalledWith(expect.stringContaining("INSERT OR IGNORE INTO attachments"));
  });

  it("uploads to R2 when file does not exist in bucket", async () => {
    const putMock = vi.fn().mockResolvedValue({});
    const mockBucket = {
      head: vi.fn().mockResolvedValue(null), // file does not exist
      put: putMock,
    };

    const runMock = vi.fn().mockResolvedValue({ success: true });
    const mockDb = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({
          run: runMock,
          first: vi.fn().mockResolvedValue({ total: 0 }),
        })),
      })),
    };

    const mockContext = {
      locals: {
        root: {
          db: mockDb,
          bucket: mockBucket,
          user: {
            raw: { id: "user-123", tier: "free" },
          },
        },
      },
    };

    const fakeContent = new Uint8Array([10, 20, 30, 40]);
    const file = new File([fakeContent], "new-photo.png", { type: "image/png" });

    const result = await (actions.uploadImage as any).handler(
      { file, noteId: "note-abc" },
      mockContext,
    );

    expect(result.success).toBe(true);
    expect(putMock).toHaveBeenCalled();
  });
});
