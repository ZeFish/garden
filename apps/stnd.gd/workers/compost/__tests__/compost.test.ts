import { describe, it, expect, vi, beforeEach } from "vitest";
import worker, { runMaintenance } from "../compost.js";

describe("Nightly Maintenance & Compost Worker", () => {
  let mockDb: any;
  let mockBucket: any;
  let env: any;

  beforeEach(() => {
    mockBucket = {
      head: vi.fn().mockImplementation(async (key: string) => {
        return { size: 1024 };
      }),
      delete: vi.fn().mockResolvedValue(undefined),
      put: vi.fn().mockResolvedValue(undefined),
      list: vi.fn().mockResolvedValue({
        objects: [],
        truncated: false,
      }),
    };

    mockDb = {
      prepare: vi.fn().mockImplementation((sql: string) => {
        return {
          bind: vi.fn().mockImplementation((...params: any[]) => ({
            all: vi.fn().mockImplementation(async () => {
              if (sql.includes("FROM notes") && sql.includes("expires_at")) {
                return { results: [] };
              }
              if (sql.includes("SELECT DISTINCT content_r2_key FROM notes")) {
                return { results: [{ content_r2_key: "active-note-1.md" }] };
              }
              if (sql.includes("SELECT DISTINCT id FROM attachments")) {
                return { results: [{ id: "active-attachment-1.png" }] };
              }
              if (sql.includes("SELECT nano_id FROM notes WHERE content LIKE")) {
                return { results: [] };
              }
              if (sql.includes("SELECT * FROM maintenance_logs")) {
                return { results: [{ id: 1, status: "success", executed_at: "2026-09-20T04:00:00Z" }] };
              }
              return { results: [] };
            }),
            first: vi.fn().mockImplementation(async () => {
              if (sql.includes("COUNT(*) as count FROM notes")) {
                return { count: 42 };
              }
              if (sql.includes("COUNT(*) as count FROM user")) {
                return { count: 7 };
              }
              return null;
            }),
            run: vi.fn().mockResolvedValue({ success: true }),
          })),
          first: vi.fn().mockImplementation(async () => {
            if (sql.includes("COUNT(*) as count FROM notes")) {
              return { count: 42 };
            }
            if (sql.includes("COUNT(*) as count FROM user")) {
              return { count: 7 };
            }
            return null;
          }),
          all: vi.fn().mockImplementation(async () => {
            if (sql.includes("SELECT DISTINCT content_r2_key FROM notes")) {
              return { results: [{ content_r2_key: "active-note-1.md" }] };
            }
            if (sql.includes("SELECT DISTINCT id FROM attachments")) {
              return { results: [{ id: "active-attachment-1.png" }] };
            }
            if (sql.includes("SELECT * FROM maintenance_logs")) {
              return { results: [{ id: 1, status: "success", executed_at: "2026-09-20T04:00:00Z" }] };
            }
            return { results: [] };
          }),
        };
      }),
      batch: vi.fn().mockResolvedValue([]),
    };

    env = {
      DB: mockDb,
      GARDEN_BUCKET: mockBucket,
      MAINTENANCE_KEY: "secret-maint-key",
    };
  });

  describe("runMaintenance", () => {
    it("composts expired and moderated notes and cascades deletions", async () => {
      const expiredNotes = [
        { nano_id: "exp1", content_r2_key: "exp1.md" },
        { nano_id: "mod1", content_r2_key: "mod1.md" },
      ];

      // Custom DB implementation for this test
      mockDb.prepare = vi.fn().mockImplementation((sql: string) => {
        return {
          bind: vi.fn().mockImplementation((...params: any[]) => ({
            all: vi.fn().mockImplementation(async () => {
              if (sql.includes("expires_at IS NOT NULL") || sql.includes("composted = 1")) {
                return { results: expiredNotes };
              }
              if (sql.includes("SELECT id FROM attachments WHERE nano_id = ?")) {
                const nanoId = params[0];
                return { results: nanoId === "exp1" ? [{ id: "att1.png" }] : [] };
              }
              if (sql.includes("SELECT DISTINCT content_r2_key FROM notes")) {
                return { results: [] };
              }
              if (sql.includes("SELECT DISTINCT id FROM attachments")) {
                return { results: [] };
              }
              if (sql.includes("SELECT nano_id FROM notes WHERE content LIKE")) {
                return { results: [] };
              }
              return { results: [] };
            }),
            first: vi.fn().mockResolvedValue(null),
            run: vi.fn().mockResolvedValue({ success: true }),
          })),
          first: vi.fn().mockImplementation(async () => {
            if (sql.includes("COUNT(*) as count FROM notes")) return { count: 10 };
            if (sql.includes("COUNT(*) as count FROM user")) return { count: 2 };
            return null;
          }),
          all: vi.fn().mockImplementation(async () => {
            return { results: [] };
          }),
        };
      });

      const report = await runMaintenance(env, { dryRun: false });

      expect(report.status).toBe("success");
      expect(report.metrics.notesComposted).toBe(2);
      expect(mockBucket.delete).toHaveBeenCalledWith("exp1.md");
      expect(mockBucket.delete).toHaveBeenCalledWith("mod1.md");
      expect(mockBucket.delete).toHaveBeenCalledWith("att1.png");
      expect(mockDb.batch).toHaveBeenCalledTimes(2);

      // Verify log written to D1
      expect(mockDb.prepare).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO maintenance_logs")
      );

      // Verify reports written to R2
      expect(mockBucket.put).toHaveBeenCalledWith(
        "system/maintenance-latest.json",
        expect.any(String),
        expect.any(Object)
      );
    });

    it("respects dry-run mode and does not delete from R2 or DB", async () => {
      const expiredNotes = [{ nano_id: "exp1", content_r2_key: "exp1.md" }];

      mockDb.prepare = vi.fn().mockImplementation((sql: string) => ({
        bind: vi.fn().mockImplementation(() => ({
          all: vi.fn().mockImplementation(async () => {
            if (sql.includes("expires_at IS NOT NULL")) {
              return { results: expiredNotes };
            }
            return { results: [] };
          }),
          first: vi.fn().mockResolvedValue(null),
          run: vi.fn().mockResolvedValue({ success: true }),
        })),
        first: vi.fn().mockResolvedValue({ count: 5 }),
        all: vi.fn().mockResolvedValue({ results: [] }),
      }));

      const report = await runMaintenance(env, { dryRun: true });

      expect(report.dryRun).toBe(true);
      expect(report.metrics.notesComposted).toBe(1);
      expect(mockBucket.delete).not.toHaveBeenCalled();
      expect(mockDb.batch).not.toHaveBeenCalled();
      // In dry run, should not write log to D1 or put report to R2
      expect(mockBucket.put).not.toHaveBeenCalled();
    });

    it("purges orphaned R2 objects older than 24 hours while respecting safety guards", async () => {
      const now = Date.now();
      const oldTime = new Date(now - 48 * 60 * 60 * 1000); // 48h old
      const freshTime = new Date(now - 2 * 60 * 60 * 1000); // 2h old

      mockBucket.list = vi.fn().mockResolvedValue({
        objects: [
          { key: "system/config.json", uploaded: oldTime, size: 500 }, // system prefix -> skip
          { key: "_temp/file.txt", uploaded: oldTime, size: 300 }, // _ prefix -> skip
          { key: "recent-upload.png", uploaded: freshTime, size: 2048 }, // < 24h old -> skip
          { key: "active-note-1.md", uploaded: oldTime, size: 1024 }, // active in notes -> skip
          { key: "active-attachment-1.png", uploaded: oldTime, size: 2048 }, // active in attachments -> skip
          { key: "embedded-in-body.png", uploaded: oldTime, size: 1024 }, // embedded in body -> skip
          { key: "true-orphan.png", uploaded: oldTime, size: 4096 }, // TRUE ORPHAN -> delete!
        ],
        truncated: false,
      });

      mockDb.prepare = vi.fn().mockImplementation((sql: string) => ({
        bind: vi.fn().mockImplementation((...params: any[]) => ({
          all: vi.fn().mockImplementation(async () => {
            if (sql.includes("expires_at IS NOT NULL")) {
              return { results: [] };
            }
            if (sql.includes("SELECT nano_id FROM notes WHERE content LIKE")) {
              const pattern = params[0];
              if (pattern.includes("embedded-in-body.png")) {
                return { results: [{ nano_id: "some-note" }] };
              }
              return { results: [] };
            }
            return { results: [] };
          }),
          first: vi.fn().mockResolvedValue(null),
          run: vi.fn().mockResolvedValue({ success: true }),
        })),
        first: vi.fn().mockResolvedValue({ count: 10 }),
        all: vi.fn().mockImplementation(async () => {
          if (sql.includes("SELECT DISTINCT content_r2_key FROM notes")) {
            return { results: [{ content_r2_key: "active-note-1.md" }] };
          }
          if (sql.includes("SELECT DISTINCT id FROM attachments")) {
            return { results: [{ id: "active-attachment-1.png" }] };
          }
          return { results: [] };
        }),
      }));

      const report = await runMaintenance(env, { dryRun: false });

      expect(report.metrics.r2ObjectsPurged).toBe(1);
      expect(report.metrics.bytesReclaimed).toBe(4096);
      expect(mockBucket.delete).toHaveBeenCalledTimes(1);
      expect(mockBucket.delete).toHaveBeenCalledWith("true-orphan.png");
    });
  });

  describe("Worker fetch handler", () => {
    it("returns 401 when unauthorized if MAINTENANCE_KEY is configured", async () => {
      const request = new Request("http://localhost/status");
      const ctx = { waitUntil: vi.fn() };

      const res = await worker.fetch(request, env, ctx);
      expect(res.status).toBe(401);
    });

    it("handles GET /status when authenticated", async () => {
      const request = new Request("http://localhost/status", {
        headers: { "x-maintenance-key": "secret-maint-key" },
      });
      const ctx = { waitUntil: vi.fn() };

      const res = await worker.fetch(request, env, ctx);
      expect(res.status).toBe(200);
      const json = await res.json() as any;
      expect(json.status).toBe("ok");
      expect(json.recentLogs.length).toBe(1);
    });

    it("handles POST /run?dry_run=true", async () => {
      const request = new Request("http://localhost/run?dry_run=true", {
        method: "POST",
        headers: { "x-maintenance-key": "secret-maint-key" },
      });
      const ctx = { waitUntil: vi.fn() };

      const res = await worker.fetch(request, env, ctx);
      expect(res.status).toBe(200);
      const json = await res.json() as any;
      expect(json.dryRun).toBe(true);
      expect(json.trigger).toBe("http");
    });
  });

  describe("Worker scheduled handler", () => {
    it("triggers runMaintenance via ctx.waitUntil", async () => {
      const ctx = { waitUntil: vi.fn() };
      await worker.scheduled({}, env, ctx);
      expect(ctx.waitUntil).toHaveBeenCalled();
    });
  });
});
