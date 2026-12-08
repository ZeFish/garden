import { describe, it, expect, vi } from "vitest";
import {
  MAX_FILE_SIZE_BYTES,
  STORAGE_QUOTAS_BYTES,
  getUserStorageUsage,
  getNoteStorageUsage,
  assertStorageQuota,
  formatBytes,
} from "../StorageQuota";

function createMockDb(totalSizeResult: number = 0) {
  return {
    prepare: vi.fn().mockReturnValue({
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ total_size: totalSizeResult }),
      }),
    }),
  };
}

describe("StorageQuota", () => {
  it("defines standard maximum file size of 100 MB", () => {
    expect(MAX_FILE_SIZE_BYTES).toBe(100 * 1024 * 1024);
  });

  it("defines quotas for anonymous, free, and paid tiers", () => {
    expect(STORAGE_QUOTAS_BYTES.anonymous).toBe(100 * 1024 * 1024);
    expect(STORAGE_QUOTAS_BYTES.free).toBe(1024 * 1024 * 1024); // 1 GB
    expect(STORAGE_QUOTAS_BYTES.paid).toBe(25 * 1024 * 1024 * 1024); // 25 GB
  });

  describe("assertStorageQuota - file size limit", () => {
    it("rejects files strictly greater than 100 MB", async () => {
      const db = createMockDb(0);
      const oversized = 100 * 1024 * 1024 + 1; // 100 MB + 1 byte

      await expect(
        assertStorageQuota(db, {
          userId: "user-123",
          userTier: "paid",
          fileSizeBytes: oversized,
        }),
      ).rejects.toThrow(/File too large/);
    });

    it("accepts files within 100 MB limit", async () => {
      const db = createMockDb(0);
      const validSize = 50 * 1024 * 1024; // 50 MB

      await expect(
        assertStorageQuota(db, {
          userId: "user-123",
          userTier: "paid",
          fileSizeBytes: validSize,
        }),
      ).resolves.not.toThrow();
    });
  });

  describe("assertStorageQuota - tier quotas", () => {
    it("rejects upload when free user exceeds 1 GB quota", async () => {
      // User has already used 950 MB
      const db = createMockDb(950 * 1024 * 1024);
      // New file is 80 MB (total 1030 MB > 1024 MB)
      const newFile = 80 * 1024 * 1024;

      await expect(
        assertStorageQuota(db, {
          userId: "user-free",
          userTier: "free",
          fileSizeBytes: newFile,
        }),
      ).rejects.toThrow(/Storage quota exceeded/);
    });

    it("allows upload for paid user within 25 GB quota", async () => {
      // Paid user has already used 2 GB
      const db = createMockDb(2 * 1024 * 1024 * 1024);
      // New file is 90 MB
      const newFile = 90 * 1024 * 1024;

      await expect(
        assertStorageQuota(db, {
          userId: "user-paid",
          userTier: "paid",
          fileSizeBytes: newFile,
        }),
      ).resolves.not.toThrow();
    });

    it("rejects anonymous upload exceeding 100 MB note quota", async () => {
      // Anonymous note already has 60 MB attachments
      const db = createMockDb(60 * 1024 * 1024);
      // Trying to add 50 MB (total 110 MB > 100 MB)
      const newFile = 50 * 1024 * 1024;

      await expect(
        assertStorageQuota(db, {
          userId: null,
          nanoId: "temp-note-1",
          fileSizeBytes: newFile,
        }),
      ).rejects.toThrow(/Anonymous note attachment limit exceeded/);
    });
  });

  describe("getUserStorageUsage", () => {
    it("returns correct usage and remaining quota for free tier", async () => {
      const db = createMockDb(200 * 1024 * 1024);
      const usage = await getUserStorageUsage(db, "user-1", "free");

      expect(usage.usedBytes).toBe(200 * 1024 * 1024);
      expect(usage.quotaBytes).toBe(1024 * 1024 * 1024);
      expect(usage.remainingBytes).toBe(824 * 1024 * 1024);
      expect(usage.percentUsed).toBe(19.5);
      expect(usage.isExceeded).toBe(false);
      expect(usage.tier).toBe("free");
      expect(usage.formattedUsed).toBe("200 MB");
      expect(usage.formattedQuota).toBe("1 GB");
    });

    it("excludes orphaned assets pending nightly sweep from quota calculation", async () => {
      let capturedSql = "";
      const db = {
        prepare(sql: string) {
          if (sql.includes("FROM assets")) capturedSql = sql;
          return {
            bind() {
              return {
                first: async () => ({ total_size: 128, notes_count: 1 }),
              };
            },
          };
        },
      };

      await getUserStorageUsage(db as any, "user-1", "free");
      expect(capturedSql).toContain("orphaned_at IS NULL");
    });

    it("returns correct formatted string for paid tier and counts notes", async () => {
      const db = {
        prepare: vi.fn((sql: string) => ({
          bind: vi.fn(() => ({
            first: vi.fn().mockImplementation(async () => {
              if (sql.includes("COUNT")) return { notes_count: 42 };
              return { total_size: 2.5 * 1024 * 1024 * 1024 }; // 2.5 GB
            }),
          })),
        })),
      };

      const usage = await getUserStorageUsage(db, "user-pro", "paid");
      expect(usage.usedBytes).toBe(2.5 * 1024 * 1024 * 1024);
      expect(usage.quotaBytes).toBe(25 * 1024 * 1024 * 1024);
      expect(usage.percentUsed).toBe(10);
      expect(usage.notesCount).toBe(42);
      expect(usage.formattedUsed).toBe("2.5 GB");
      expect(usage.formattedQuota).toBe("25 GB");
    });
  });

  describe("formatBytes utility", () => {
    it("formats bytes into human readable representations", () => {
      expect(formatBytes(0)).toBe("0 B");
      expect(formatBytes(1024)).toBe("1 KB");
      expect(formatBytes(500 * 1024)).toBe("500 KB");
      expect(formatBytes(2.4 * 1024 * 1024)).toBe("2.4 MB");
      expect(formatBytes(1024 * 1024 * 1024)).toBe("1 GB");
      expect(formatBytes(25 * 1024 * 1024 * 1024)).toBe("25 GB");
    });
  });

  describe("actions.getUserQuota", () => {
    it("returns quota usage for authenticated user", async () => {
      const { actions } = await import("../actions");
      const db = createMockDb(150 * 1024 * 1024);
      const mockContext = {
        locals: {
          root: {
            db,
            user: {
              raw: {
                id: "user-test",
                tier: "free",
                isAuthenticated: true,
              },
            },
          },
        },
      };

      const result = await (actions.getUserQuota as any).handler(undefined, mockContext);
      expect(result.usedBytes).toBe(150 * 1024 * 1024);
      expect(result.formattedUsed).toBe("150 MB");
      expect(result.formattedQuota).toBe("1 GB");
      expect(result.tier).toBe("free");
    });

    it("throws unauthorized when no user is present", async () => {
      const { actions } = await import("../actions");
      const mockContext = {
        locals: {
          root: {
            user: null,
          },
        },
      };

      await expect(
        (actions.getUserQuota as any).handler(undefined, mockContext),
      ).rejects.toThrow(/Unauthorized/);
    });
  });
});
