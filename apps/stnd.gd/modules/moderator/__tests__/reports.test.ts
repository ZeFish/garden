import { describe, it, expect, vi } from "vitest";
import { actions } from "../actions";

describe("Content Moderation & Reports System", () => {
  it("submits a report successfully for an existing note", async () => {
    const mockDb = {
      prepare: vi.fn((query: string) => {
        if (query.includes("SELECT nano_id, title FROM notes")) {
          return {
            bind: vi.fn(() => ({
              first: vi.fn().mockResolvedValue({ nano_id: "test1234", title: "Suspicious Note" }),
            })),
          };
        }
        if (query.includes("INSERT INTO rate_limits")) {
          return {
            bind: vi.fn(() => ({
              first: vi.fn().mockResolvedValue({ count: 1 }),
            })),
          };
        }
        if (query.includes("INSERT INTO reports")) {
          return {
            bind: vi.fn(() => ({
              run: vi.fn().mockResolvedValue({ success: true }),
            })),
          };
        }
        return {
          bind: vi.fn(() => ({
            first: vi.fn().mockResolvedValue(null),
            run: vi.fn().mockResolvedValue({}),
          })),
        };
      }),
    };

    const mockContext = {
      locals: {
        root: {
          db: mockDb,
          user: null,
        },
      },
      request: {
        headers: new Headers({
          "cf-connecting-ip": "192.0.2.1",
        }),
      },
    };

    const result = await (actions.reportNote as any).handler(
      { noteId: "test1234", reason: "Copyright infringement" },
      mockContext,
    );

    expect(result.success).toBe(true);
    expect(result.message).toBe("Report submitted successfully");
    expect(mockDb.prepare).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO reports"));
  });

  it("rejects report when note does not exist", async () => {
    const mockDb = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({
          first: vi.fn().mockResolvedValue(null),
        })),
      })),
    };

    const mockContext = {
      locals: {
        root: { db: mockDb },
      },
      request: {
        headers: new Headers(),
      },
    };

    await expect(
      (actions.reportNote as any).handler({ noteId: "nonexistent" }, mockContext),
    ).rejects.toThrow("Note not found or already removed");
  });

  it("retrieves reports for moderators and admins", async () => {
    const mockReports = [
      { id: 1, nano_id: "abc", reason: "Spam", status: "pending" },
    ];
    const mockDb = {
      prepare: vi.fn((query: string) => {
        if (query.includes("SELECT COUNT(*)")) {
          return {
            bind: vi.fn(() => ({
              first: vi.fn().mockResolvedValue({ count: 1 }),
            })),
          };
        }
        return {
          bind: vi.fn(() => ({
            all: vi.fn().mockResolvedValue({ results: mockReports }),
          })),
        };
      }),
    };

    const mockContext = {
      locals: {
        root: {
          db: mockDb,
          user: {
            raw: {
              isAuthenticated: true,
              role: "moderator",
            },
          },
        },
      },
    };

    const result = await (actions.getModeratorReports as any).handler(
      { status: "pending", limit: 10, offset: 0 },
      mockContext,
    );

    expect(result.success).toBe(true);
    expect(result.data.reports).toHaveLength(1);
    expect(result.data.total).toBe(1);
  });

  it("resolves a report and optionally composts the reported note", async () => {
    const runMock = vi.fn().mockResolvedValue({ success: true });
    const mockDb = {
      prepare: vi.fn((query: string) => {
        if (query.includes("SELECT nano_id FROM reports")) {
          return {
            bind: vi.fn(() => ({
              first: vi.fn().mockResolvedValue({ nano_id: "badNoteId" }),
            })),
          };
        }
        return {
          bind: vi.fn(() => ({
            run: runMock,
          })),
        };
      }),
    };

    const mockContext = {
      locals: {
        root: {
          db: mockDb,
          user: {
            raw: {
              isAuthenticated: true,
              role: "admin",
            },
          },
        },
      },
    };

    const result = await (actions.resolveReport as any).handler(
      { reportId: 42, status: "reviewed", compostNote: true },
      mockContext,
    );

    expect(result.success).toBe(true);
    expect(mockDb.prepare).toHaveBeenCalledWith(expect.stringContaining("UPDATE notes SET composted = 1"));
  });
});
