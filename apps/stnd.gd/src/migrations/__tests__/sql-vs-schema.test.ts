/**
 * Every SQL statement in the server code must compile against the schema.
 *
 * D1 only reports a bad column or table when the query runs, and most of these
 * queries sit inside a `try { … } catch { return empty }`. A typo then becomes a
 * silent feature outage: `n.id` (the column is `nano_id`) broke every Hyphe
 * question, and `bm25(si, …)` (an FTS5 function wants the table name, not its
 * alias) made site search always return nothing. Both shipped unnoticed.
 *
 * Two checks, both against `0000_complete_schema.sql` loaded into an in-memory
 * SQLite:
 *   1. Compile: each SQL string is prepared (never run). Interpolated `${…}`
 *      fragments are tried as several neutral substitutions; only "no such
 *      column / table / function" errors count, never a syntax error caused by
 *      the substitution itself.
 *   2. Fragments: SQL assembled at runtime can't be compiled whole, so every
 *      `alias.column` written in a SQL-looking string is checked against the
 *      table that alias conventionally (or visibly, via FROM/JOIN) stands for.
 */

import { describe, it, expect } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const APP = resolve(__dirname, "../../..");
const ROOTS = ["modules", "workers", "src", "../../packages"].map((r) => resolve(APP, r));
const EXT = /\.(ts|js|mjs|astro)$/;
const SKIP_DIR = /(^|\/)(node_modules|dist|\.astro|\.turbo|\.output|__tests__|__archives__)(\/|$)/;
const HOLE = "\u0000"; // stands for a `${…}` interpolation

function schemaDb() {
  const db = new DatabaseSync(":memory:");
  // The baseline, then every later numbered migration in order — the same
  // sequence D1 applies, so a column added after v1 is part of "the schema".
  const dir = resolve(APP, "src/migrations");
  for (const file of readdirSync(dir).filter((f) => /^\d+_.*\.sql$/.test(f)).sort()) {
    db.exec(readFileSync(join(dir, file), "utf8"));
  }
  // Wrangler keeps its own record of applied migrations in this table; the
  // nightly health check reads it, so it belongs to "the schema" here too.
  db.exec("CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)");
  return db;
}

function* sourceFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (SKIP_DIR.test(path)) continue;
    if (entry.isDirectory()) yield* sourceFiles(path);
    else if (EXT.test(entry.name) && !/\.(test|spec)\./.test(entry.name)) yield path;
  }
}

/** String and template literals of a source file, with `${…}` replaced by HOLE. */
export function stringLiterals(src: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  const n = src.length;
  let i = 0;
  let line = 1;
  while (i < n) {
    const c = src[i];
    if (c === "\n") line++;
    if (c === "/" && src[i + 1] === "/") {
      while (i < n && src[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      const stop = end < 0 ? n : end + 2;
      line += src.slice(i, stop).split("\n").length - 1;
      i = stop;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      const startLine = line;
      const buf: string[] = [];
      let j = i + 1;
      while (j < n) {
        const d = src[j];
        if (d === "\\") {
          buf.push(src[j + 1] === "n" ? "\n" : src[j + 1] === "t" ? " " : src[j + 1]);
          j += 2;
          continue;
        }
        if (c === "`" && d === "$" && src[j + 1] === "{") {
          let depth = 1;
          let k = j + 2;
          while (k < n && depth) {
            if (src[k] === "{") depth++;
            else if (src[k] === "}") depth--;
            if (src[k] === "\n") line++;
            k++;
          }
          buf.push(HOLE);
          j = k;
          continue;
        }
        if (d === c) break;
        if (d === "\n") {
          if (c !== "`") break;
          line++;
        }
        buf.push(d);
        j++;
      }
      out.push({ line: startLine, text: buf.join("") });
      i = j + 1;
      continue;
    }
    i++;
  }
  return out;
}

const STATEMENT = /^\s*(SELECT|INSERT|UPDATE|DELETE|WITH|REPLACE)\b/i;
const HAS_CLAUSE = /\b(FROM|INTO|SET|JOIN)\b/i;
const DYNAMIC_TABLE = new RegExp(`\\b(FROM|INTO|UPDATE|JOIN)\\s+"?${HOLE}`, "i");
const MISSING = /no such (column|table|function)|has no column named/;

interface Found {
  file: string;
  line: number;
  text: string;
}

function collect(pick: (text: string) => boolean): Found[] {
  const found: Found[] = [];
  for (const root of ROOTS) {
    for (const file of sourceFiles(root)) {
      const src = readFileSync(file, "utf8");
      if (!/SELECT|INSERT|UPDATE|DELETE|WITH|REPLACE|FROM/i.test(src)) continue;
      for (const { line, text } of stringLiterals(src)) {
        if (text.length > 15 && pick(text)) found.push({ file: relative(APP, file), line, text });
      }
    }
  }
  return found;
}

/** Returns the missing-column/table error of a statement, or null if it compiles. */
export function schemaError(db: DatabaseSync, text: string): string | null {
  let sawMissing: string | null = null;
  for (const hole of ["1", "", "1=1", "x"]) {
    try {
      db.prepare(text.split(HOLE).join(hole));
      return null; // compiles under at least one substitution
    } catch (e) {
      const message = (e as Error).message;
      if (MISSING.test(message)) sawMissing = sawMissing ?? message;
    }
  }
  return sawMissing;
}

const CONVENTIONAL_ALIAS: Record<string, string> = {
  n: "notes",
  u: "user",
  e: "edges",
  a: "attachments",
  r: "reports",
  nv: "note_views",
  g: "mycelial_grafts",
  k: "api_keys",
  rf: "referrers",
};
const NOT_AN_ALIAS = /^(ON|WHERE|LEFT|RIGHT|INNER|OUTER|CROSS|JOIN|ORDER|GROUP|LIMIT|SET|USING|AS|AND|OR)$/i;

/** `alias.column` references that name a column the table doesn't have. */
export function badColumnRefs(db: DatabaseSync, text: string): string[] {
  const columns = new Map<string, Set<string>>();
  const columnsOf = (table: string) => {
    if (!columns.has(table)) {
      const rows = db.prepare(`pragma table_info("${table.replace(/"/g, "")}")`).all() as { name: string }[];
      columns.set(table, new Set(rows.map((r) => r.name)));
    }
    return columns.get(table)!;
  };
  const alias = { ...CONVENTIONAL_ALIAS };
  for (const [, table, name] of text.matchAll(/\b(?:FROM|JOIN)\s+"?(\w+)"?\s+(?:AS\s+)?(\w+)\b/gi)) {
    if (!NOT_AN_ALIAS.test(name) && columnsOf(table).size) alias[name] = table;
  }
  const bad: string[] = [];
  for (const [, name, column] of text.matchAll(/(?<![\w.$])(\w+)\.(\w+)\b/g)) {
    const table = alias[name];
    if (!table || /^\d+$/.test(column)) continue;
    const known = columnsOf(table);
    if (known.size && !known.has(column)) bad.push(`${name}.${column} (table "${table}" has no "${column}")`);
  }
  return bad;
}

const SQL_WORDS = /\b(SELECT|FROM|WHERE|JOIN|ORDER BY|SET|ON)\b/;

describe("SQL in the server code matches the schema", () => {
  const db = schemaDb();

  it("detects the bugs it exists to prevent (the guard must not go blind)", () => {
    expect(schemaError(db, "SELECT n.id FROM notes n")).toMatch(/no such column/);
    expect(
      schemaError(
        db,
        "SELECT n.nano_id FROM search_index si JOIN notes n ON si.nano_id = n.nano_id WHERE search_index MATCH ? ORDER BY bm25(si, 10.0, 1.0)",
      ),
    ).toMatch(/no such column/);
    expect(badColumnRefs(db, "WHERE n.id = ? AND n.slug = ?")).toEqual(['n.id (table "notes" has no "id")']);
    expect(schemaError(db, "SELECT n.nano_id FROM notes n WHERE n.visibility = 'public'")).toBeNull();
  });

  it("every SQL statement compiles", () => {
    const statements = collect((t) => STATEMENT.test(t) && HAS_CLAUSE.test(t) && !DYNAMIC_TABLE.test(t));
    expect(statements.length).toBeGreaterThan(100); // the extractor still finds the queries
    const failures = statements
      .map((s) => ({ s, error: schemaError(db, s.text) }))
      .filter((f) => f.error)
      .map(({ s, error }) => `${s.file}:${s.line}  ${error}\n    ${s.text.replace(/\s+/g, " ").slice(0, 140)}`);
    expect(failures).toEqual([]);
  });

  it("no SQL fragment names a column its table doesn't have", () => {
    const fragments = collect((t) => SQL_WORDS.test(t));
    const failures = fragments.flatMap((f) =>
      badColumnRefs(db, f.text).map((ref) => `${f.file}:${f.line}  ${ref}\n    ${f.text.replace(/\s+/g, " ").slice(0, 140)}`),
    );
    expect(failures).toEqual([]);
  });
});
