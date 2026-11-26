import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const MIGRATIONS = resolve(__dirname, "../../../../src/migrations");

/** A real SQLite with the real schema, behind the slice of the D1 API the worker uses. */
export function makeDb(opts: { migrations?: string[] } = {}) {
  const sqlite = new DatabaseSync(":memory:");
  const files = readdirSync(MIGRATIONS).filter((f) => /^\d+_.*\.sql$/.test(f)).sort();
  for (const f of files) sqlite.exec(readFileSync(join(MIGRATIONS, f), "utf8"));
  sqlite.exec("CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY, name TEXT, applied_at TEXT)");
  for (const name of opts.migrations ?? files) sqlite.prepare("INSERT INTO d1_migrations (name) VALUES (?)").run(name);

  const stmt = (sql: string, args: any[] = []): any => ({
    sql,
    args,
    bind: (...a: any[]) => stmt(sql, a),
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    run: async () => {
      const r = sqlite.prepare(sql).run(...args);
      return { meta: { changes: r.changes } };
    },
  });
  const db = {
    prepare: (sql: string) => stmt(sql),
    batch: async (list: any[]) => {
      for (const s of list) sqlite.prepare(s.sql).run(...s.args);
      return [];
    },
  };
  return { db, sqlite };
}

/** A bucket in memory. `uploaded` is settable so a test can age a file. */
export function makeBucket() {
  const objects = new Map<string, { body: string; size: number; uploaded: Date }>();
  const deleted: string[] = [];
  const bucket = {
    objects,
    deleted,
    put: async (key: string, body: any, _o?: any) => {
      const text = typeof body === "string" ? body : String(body);
      objects.set(key, { body: text, size: text.length, uploaded: new Date() });
    },
    head: async (key: string) => (objects.has(key) ? { size: objects.get(key)!.size } : null),
    delete: async (keys: string | string[]) => {
      for (const k of Array.isArray(keys) ? keys : [keys]) {
        deleted.push(k);
        objects.delete(k);
      }
    },
    list: async ({ prefix = "", cursor, limit = 1000 }: any = {}) => {
      const all = [...objects.entries()].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => a.localeCompare(b));
      const start = cursor ? Number(cursor) : 0;
      const page = all.slice(start, start + limit);
      const truncated = start + limit < all.length;
      return {
        objects: page.map(([key, o]) => ({ key, size: o.size, uploaded: o.uploaded })),
        truncated,
        cursor: truncated ? String(start + limit) : undefined,
      };
    },
    /** put a file of a given size and age relative to `now` */
    seed(key: string, size: number, ageMs = 0, now = Date.now()) {
      objects.set(key, { body: "x".repeat(size), size, uploaded: new Date(now - ageMs) });
    },
  };
  return bucket;
}

export const DAY = 24 * 60 * 60 * 1000;
