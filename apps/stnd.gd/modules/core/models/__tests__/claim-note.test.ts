import { describe, it, expect, vi } from "vitest";
import { actions } from "../actions";

describe("T16 Anonymous Note Adoption & Claiming (actions.claimNote)", () => {
  it("rejects claiming when user is not authenticated", async () => {
    const mockContext = {
      locals: {
        root: {
          user: null,
          db: {},
        },
      },
    };

    await expect(
      (actions.claimNote as any).handler({ nanoId: "abc1234" }, mockContext)
    ).rejects.toThrow(/Authentication required/);
  });

  it("successfully transfers ownership and clears expires_at for authenticated user", async () => {
    const runMock = vi.fn().mockResolvedValue({ success: true });
    const mockDb = {
      prepare: vi.fn((sql: string) => {
        if (sql.includes("SELECT nano_id")) {
          return {
            bind: vi.fn(() => ({
              first: vi.fn().mockResolvedValue({
                nano_id: "abc1234",
                slug: "my-first-thought",
                owner_id: "anon_user_xyz",
                expires_at: "2026-10-01T00:00:00Z",
                title: "My First Thought",
              }),
            })),
          };
        }
        if (sql.includes("UPDATE notes SET")) {
          return {
            bind: vi.fn(() => ({
              run: runMock,
            })),
          };
        }
        return {
          bind: vi.fn(() => ({
            first: vi.fn().mockResolvedValue(null),
            run: vi.fn().mockResolvedValue({ success: true }),
          })),
        };
      }),
    };

    const mockContext = {
      locals: {
        root: {
          user: {
            raw: {
              id: "user_gardener_1",
              username: "francis",
              isAuthenticated: true,
            },
          },
          db: mockDb,
        },
      },
    };

    const result = await (actions.claimNote as any).handler(
      { nanoId: "abc1234" },
      mockContext
    );

    expect(result.success).toBe(true);
    expect(result.url).toBe("/@francis/my-first-thought");
    expect(result.nanoId).toBe("abc1234");
    expect(runMock).toHaveBeenCalled();

    // Verify SQL query cleared expiration
    const updateCall = mockDb.prepare.mock.calls.find((call: any) =>
      call[0].includes("UPDATE notes SET")
    );
    expect(updateCall[0]).toContain("owner_id = ?");
    expect(updateCall[0]).toContain("expires_at = NULL");
  });
});
