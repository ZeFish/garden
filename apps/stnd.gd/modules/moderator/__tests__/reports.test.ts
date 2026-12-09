import { describe, it, expect, vi } from "vitest";
import { actions } from "../actions";

describe("Content Moderation & Reports System", () => {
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
