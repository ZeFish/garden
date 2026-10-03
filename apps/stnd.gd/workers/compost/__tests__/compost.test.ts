import { describe, it, expect, vi, beforeEach } from "vitest";
import worker, { runMaintenance, exportD1Backup } from "../compost.js";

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
        const queryHandler = {
          all: vi.fn().mockImplementation(async () => {
            if (sql.includes("FROM sqlite_master")) {
              return {
                results: [
                  { name: "user", sql: "CREATE TABLE user (id TEXT PRIMARY KEY)" },
                  { name: "notes", sql: "CREATE TABLE notes (nano_id TEXT PRIMARY KEY)" },
                ],
              };
            }
            if (sql.includes('FROM "user"')) {
              return { results: [{ id: "u1", name: "Alice" }] };
            }
            if (sql.includes('FROM "notes"')) {
              return { results: [{ nano_id: "n1", title: "Note 1" }] };
            }
            if (sql.includes("FROM notes") && sql.includes("expires_at")) {
              return { results: [] };
            }
            if (sql.includes("SELECT DISTINCT content_r2_key FROM notes")) {
              return { results: [{ content_r2_key: "active-note-1.md" }] };
            }
            if (sql.includes("SELECT DISTINCT id FROM attachments")) {
              return { results: [{ id: "active-attachment-1.png" }] };
            }
            if (sql.includes("SELECT nano_id FROM notes WHERE instr(content")) {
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
        };

        return {
          bind: vi.fn().mockReturnValue(queryHandler),
          all: queryHandler.all,
          first: queryHandler.first,
          run: queryHandler.run,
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
    it("composts expired and moderated notes, executes D1 backup, and cascades deletions", async () => {
      const expiredNotes = [
        { nano_id: "exp1", content_r2_key: "exp1.md" },
        { nano_id: "mod1", content_r2_key: "mod1.md" },
      ];

      mockDb.prepare = vi.fn().mockImplementation((sql: string) => {
        const queryHandler = {
          all: vi.fn().mockImplementation(async () => {
            if (sql.includes("FROM sqlite_master")) {
              return {
                results: [
                  { name: "user", sql: "CREATE TABLE user (id TEXT PRIMARY KEY)" },
                  { name: "notes", sql: "CREATE TABLE notes (nano_id TEXT PRIMARY KEY)" },
                ],
              };
            }
            if (sql.includes('FROM "user"')) return { results: [{ id: "u1" }] };
            if (sql.includes('FROM "notes"')) return { results: [{ nano_id: "n1" }] };
            if (sql.includes("expires_at IS NOT NULL") || sql.includes("composted = 1")) {
              return { results: expiredNotes };
            }
            if (sql.includes("SELECT id FROM attachments WHERE nano_id = ?")) {
              return { results: [{ id: "att1.png" }] };
            }
            if (sql.includes("SELECT DISTINCT content_r2_key FROM notes")) {
              return { results: [] };
            }
            if (sql.includes("SELECT DISTINCT id FROM attachments")) {
              return { results: [] };
            }
            if (sql.includes("SELECT nano_id FROM notes WHERE instr(content")) {
              return { results: [] };
            }
            return { results: [] };
          }),
          first: vi.fn().mockImplementation(async () => {
            if (sql.includes("COUNT(*) as count FROM notes")) return { count: 10 };
            if (sql.includes("COUNT(*) as count FROM user")) return { count: 2 };
            return null;
          }),
          run: vi.fn().mockResolvedValue({ success: true }),
        };

        return {
          bind: vi.fn().mockReturnValue(queryHandler),
          all: queryHandler.all,
          first: queryHandler.first,
          run: queryHandler.run,
        };
      });

      const report = await runMaintenance(env, { dryRun: false });

      expect(report.status).toBe("success");
      expect(report.metrics.notesComposted).toBe(2);
      expect(mockBucket.delete).toHaveBeenCalledWith("exp1.md");
      expect(mockBucket.delete).toHaveBeenCalledWith("mod1.md");
      expect(mockBucket.delete).toHaveBeenCalledWith("att1.png");
      expect(mockDb.batch).toHaveBeenCalledTimes(2);

      // Verify D1 backup was generated and uploaded
      expect(report.metrics.d1Backup.success).toBe(true);
      expect(report.metrics.d1Backup.tablesExported).toBe(2);
      expect(mockBucket.put).toHaveBeenCalledWith(
        "system/backups/d1/backup-latest.json",
        expect.any(String),
        expect.any(Object)
      );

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

    it("respects dry-run mode and does not delete or write to R2 or DB", async () => {
      const expiredNotes = [{ nano_id: "exp1", content_r2_key: "exp1.md" }];

      mockDb.prepare = vi.fn().mockImplementation((sql: string) => {
        const queryHandler = {
          all: vi.fn().mockImplementation(async () => {
            if (sql.includes("expires_at IS NOT NULL")) {
              return { results: expiredNotes };
            }
            if (sql.includes("FROM sqlite_master")) {
              return { results: [{ name: "user", sql: "CREATE TABLE user (id TEXT)" }] };
            }
            if (sql.includes('FROM "user"')) return { results: [{ id: "u1" }] };
            return { results: [] };
          }),
          first: vi.fn().mockResolvedValue({ count: 5 }),
          run: vi.fn().mockResolvedValue({ success: true }),
        };
        return {
          bind: vi.fn().mockReturnValue(queryHandler),
          all: queryHandler.all,
          first: queryHandler.first,
          run: queryHandler.run,
        };
      });

      const report = await runMaintenance(env, { dryRun: true });

      expect(report.dryRun).toBe(true);
      expect(report.metrics.notesComposted).toBe(1);
      expect(mockBucket.delete).not.toHaveBeenCalled();
      expect(mockDb.batch).not.toHaveBeenCalled();
      expect(mockBucket.put).not.toHaveBeenCalled();
    });

    it("purges orphaned R2 objects older than 24 hours while respecting safety guards", async () => {
      const now = Date.now();
      const oldTime = new Date(now - 48 * 60 * 60 * 1000);
      const freshTime = new Date(now - 2 * 60 * 60 * 1000);

      mockBucket.list = vi.fn().mockResolvedValue({
        objects: [
          { key: "system/config.json", uploaded: oldTime, size: 500 },
          { key: "_temp/file.txt", uploaded: oldTime, size: 300 },
          { key: "recent-upload.png", uploaded: freshTime, size: 2048 },
          { key: "active-note-1.md", uploaded: oldTime, size: 1024 },
          { key: "active-attachment-1.png", uploaded: oldTime, size: 2048 },
          { key: "embedded-in-body.png", uploaded: oldTime, size: 1024 },
          { key: "true-orphan.png", uploaded: oldTime, size: 4096 },
        ],
        truncated: false,
      });

      mockDb.prepare = vi.fn().mockImplementation((sql: string) => {
        const createQueryHandler = (params: any[] = []) => ({
          all: vi.fn().mockImplementation(async () => {
            if (sql.includes("expires_at IS NOT NULL")) return { results: [] };
            if (sql.includes("SELECT nano_id FROM notes WHERE instr(content")) {
              const pattern = params[0] || "";
              if (pattern.includes("embedded-in-body.png")) {
                return { results: [{ nano_id: "some-note" }] };
              }
              return { results: [] };
            }
            if (sql.includes("SELECT DISTINCT content_r2_key FROM notes")) {
              return { results: [{ content_r2_key: "active-note-1.md" }] };
            }
            if (sql.includes("SELECT DISTINCT id FROM attachments")) {
              return { results: [{ id: "active-attachment-1.png" }] };
            }
            if (sql.includes("FROM sqlite_master")) {
              return { results: [] };
            }
            return { results: [] };
          }),
          first: vi.fn().mockResolvedValue({ count: 10 }),
          run: vi.fn().mockResolvedValue({ success: true }),
        });

        return {
          bind: vi.fn().mockImplementation((...params: any[]) => createQueryHandler(params)),
          all: createQueryHandler().all,
          first: createQueryHandler().first,
          run: createQueryHandler().run,
        };
      });

      const report = await runMaintenance(env, { dryRun: false });

      expect(report.metrics.r2ObjectsPurged).toBe(1);
      expect(report.metrics.bytesReclaimed).toBe(4096);
      expect(mockBucket.delete).toHaveBeenCalledWith("true-orphan.png");
    });
  });

  describe("exportD1Backup", () => {
    it("exports all tables to R2 and purges backups older than 30 days", async () => {
      const now = Date.now();
      const oldBackupDate = new Date(now - 35 * 24 * 60 * 60 * 1000); // 35 days old
      const freshBackupDate = new Date(now - 5 * 24 * 60 * 60 * 1000); // 5 days old

      mockBucket.list = vi.fn().mockResolvedValue({
        objects: [
          { key: "system/backups/d1/backup-latest.json", uploaded: freshBackupDate },
          { key: "system/backups/d1/backup-2026-08-10.json", uploaded: oldBackupDate },
          { key: "system/backups/d1/backup-2026-09-15.json", uploaded: freshBackupDate },
        ],
        truncated: false,
      });

      const result = await exportD1Backup(mockDb, mockBucket, { dryRun: false });

      expect(result.success).toBe(true);
      expect(result.tablesExported).toBe(2);
      expect(result.totalRows).toBe(2);

      // Verify uploads
      expect(mockBucket.put).toHaveBeenCalledWith(
        expect.stringMatching(/^system\/backups\/d1\/backup-\d{4}-\d{2}-\d{2}\.json$/),
        expect.any(String),
        expect.any(Object)
      );
      expect(mockBucket.put).toHaveBeenCalledWith(
        "system/backups/d1/backup-latest.json",
        expect.any(String),
        expect.any(Object)
      );

      // Verify 30-day retention deleted the 35-day-old backup but kept the fresh one
      expect(mockBucket.delete).toHaveBeenCalledWith("system/backups/d1/backup-2026-08-10.json");
      expect(mockBucket.delete).not.toHaveBeenCalledWith("system/backups/d1/backup-2026-09-15.json");
      expect(mockBucket.delete).not.toHaveBeenCalledWith("system/backups/d1/backup-latest.json");
    });

    it("respects dryRun and does not write or delete files", async () => {
      const result = await exportD1Backup(mockDb, mockBucket, { dryRun: true });

      expect(result.success).toBe(true);
      expect(mockBucket.put).not.toHaveBeenCalled();
      expect(mockBucket.delete).not.toHaveBeenCalled();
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
