/**
 * Is the whole server healthy? Each check returns
 *   { id, status: "ok" | "warn" | "fail", detail, ...metrics }
 * and never throws: a check that cannot run says so, it does not stop the others.
 * Everything here reads, except the two clean-ups noted below (child rows of
 * notes that no longer exist, and old rate-limit windows), both small and safe.
 */
import { chunk, isNoteCopy, isSystemKey, isUpload, ownerOf, placeholders } from "./refs.js";

/** Applied in this order; a missing one means the code is ahead of the database. */
export const EXPECTED_MIGRATIONS = [
  "0000_complete_schema.sql",
  "0001_note_password_hash.sql",
  "0002_assets_ledger.sql",
  "0003_csp_reports.sql",
];

const HOUR = 60 * 60 * 1000;
const check = (id, status, detail, extra = {}) => ({ id, status, detail, ...extra });

async function safe(id, fn) {
  try {
    return await fn();
  } catch (err) {
    return check(id, "warn", `could not run: ${err.message}`);
  }
}

// ── Database ────────────────────────────────────────────────────────────────

export const checkDatabase = (db) =>
  safe("database", async () => {
    await db.prepare("SELECT 1 AS ok").first();
    let integrity = "not run";
    try {
      const row = await db.prepare("PRAGMA quick_check").first();
      integrity = String(Object.values(row || {})[0] ?? "ok");
    } catch {
      /* D1 may not allow the pragma */
    }
    if (integrity !== "ok" && integrity !== "not run") return check("database", "fail", `quick_check: ${integrity}`);
    return check("database", "ok", `reachable, integrity ${integrity}`);
  });

export const checkMigrations = (db) =>
  safe("migrations", async () => {
    const { results } = await db.prepare("SELECT name FROM d1_migrations").all();
    const applied = new Set((results || []).map((r) => r.name));
    const missing = EXPECTED_MIGRATIONS.filter((m) => !applied.has(m));
    return missing.length
      ? check("migrations", "fail", `not applied: ${missing.join(", ")}`, { missing })
      : check("migrations", "ok", `${applied.size} applied`);
  });

// ── Storage ─────────────────────────────────────────────────────────────────

export function checkStorage({ objects, scan, reconcile, sweep, noteCopies }) {
  const out = [];
  const bytes = objects.reduce((n, o) => n + o.size, 0);
  const uploads = objects.filter((o) => isUpload(o.key));
  out.push(check("bucket", "ok", `${objects.length} objects, ${(bytes / 1e6).toFixed(1)} MB`, { objects: objects.length, bytes }));

  if (reconcile.missingFiles.length) {
    out.push(
      check("broken-images", "fail", `${reconcile.missingFiles.length} file(s) named by a note are not in the bucket`, {
        sample: reconcile.missingFiles.slice(0, 20),
      }),
    );
  } else {
    out.push(check("broken-images", "ok", "every file a note names exists"));
  }

  const untracked = reconcile.registered;
  out.push(
    check("ledger", untracked > 50 ? "warn" : "ok", `${reconcile.ledgerRows} rows; ${untracked} registered, ${reconcile.resized} resized, ${reconcile.gone} gone`, {
      registered: untracked,
      resized: reconcile.resized,
      gone: reconcile.gone,
    }),
  );

  const orphanBytes = uploads.filter((o) => !scan.referenced.has(o.key)).reduce((n, o) => n + o.size, 0);
  const orphanCount = uploads.filter((o) => !scan.referenced.has(o.key)).length;
  const share = bytes ? orphanBytes / bytes : 0;
  out.push(
    check("ghost-files", share > 0.25 ? "warn" : "ok", `${orphanCount} unused file(s), ${(orphanBytes / 1e6).toFixed(1)} MB (${Math.round(share * 100)} % of the bucket); swept ${sweep.removed} tonight (${(sweep.bytes / 1e6).toFixed(1)} MB)`, {
      unused: orphanCount,
      unusedBytes: orphanBytes,
      sweptNow: sweep.removed,
      sweptBytes: sweep.bytes,
    }),
  );

  const missingCopies = [...scan.contentKeys].filter((k) => k && !objects.some((o) => o.key === k));
  out.push(
    missingCopies.length
      ? check("note-copies", "warn", `${missingCopies.length} note(s) have no markdown copy in the bucket`, { sample: missingCopies.slice(0, 10) })
      : check("note-copies", "ok", `${scan.contentKeys.size} copies present; ${noteCopies.removed} stray copy(ies) swept`),
  );
  return out;
}

// ── Notes, children, protection ─────────────────────────────────────────────

const CHILD_TABLES = [
  ["edges", "source_id"],
  ["mycelial_grafts", "source_id"],
  ["note_views", "nano_id"],
  ["referrers", "nano_id"],
  ["reports", "nano_id"],
  ["attachments", "nano_id"],
  ["note_assets", "nano_id"],
];

/** Rows that belong to a note that no longer exists. Counted, and removed (they are only leftovers). */
export const checkChildRows = (db, { dryRun = false } = {}) =>
  safe("orphan-rows", async () => {
    const found = {};
    let total = 0;
    for (const [table, column] of CHILD_TABLES) {
      const row = await db
        .prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${column} NOT IN (SELECT nano_id FROM notes)`)
        .first();
      const n = Number(row?.n || 0);
      if (n) {
        found[table] = n;
        total += n;
        if (!dryRun) await db.prepare(`DELETE FROM ${table} WHERE ${column} NOT IN (SELECT nano_id FROM notes)`).run();
      }
    }
    return check("orphan-rows", total ? "warn" : "ok", total ? `removed ${total} leftover row(s): ${JSON.stringify(found)}` : "none", { found });
  });

export const checkRateLimits = (db, { dryRun = false, now = Date.now() } = {}) =>
  safe("rate-limits", async () => {
    const cutoff = Math.floor(now / 1000) - 24 * 3600;
    const row = await db.prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE window_start < ?").bind(cutoff).first();
    const n = Number(row?.n || 0);
    if (n && !dryRun) await db.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(cutoff).run();
    return check("rate-limits", "ok", `${n} old window(s) cleared`);
  });

/** The promises about password-protected notes, checked against the data. */
export const checkProtectedNotes = (scan, vectors) =>
  safe("protected-notes", async () => {
    const problems = [];
    for (const n of scan.protectedNotes) {
      if (n.plaintext) problems.push(`${n.nano_id}: the password is still stored in the text`);
      if (n.visibility === "public") problems.push(`${n.nano_id}: listed as public`);
    }
    if (vectors && scan.protectedNotes.length) {
      for (const part of chunk(scan.protectedNotes.map((n) => n.nano_id), 20)) {
        const found = await vectors.getByIds(part);
        for (const v of found || []) problems.push(`${v.id}: has a vector (it must never reach the AI)`);
      }
    }
    return problems.length
      ? check("protected-notes", "fail", `${problems.length} problem(s)`, { problems: problems.slice(0, 20) })
      : check("protected-notes", "ok", `${scan.protectedNotes.length} protected note(s), none leaking`);
  });

/** The promise that private notes of a free account never reach the AI (a sample of 50). */
export const checkPrivateVectors = (db, vectors) =>
  safe("private-vectors", async () => {
    if (!vectors) return check("private-vectors", "ok", "no vector index bound");
    const { results } = await db
      .prepare(
        `SELECT n.nano_id FROM notes n JOIN "user" u ON u.id = n.owner_id
         WHERE n.visibility = 'private' AND n.composted = 0
           AND (u.tier IS NULL OR u.tier != 'paid')
         ORDER BY n.updated_at DESC LIMIT 50`,
      )
      .all();
    const ids = (results || []).map((r) => r.nano_id);
    const leaked = [];
    for (const part of chunk(ids, 20)) for (const v of (await vectors.getByIds(part)) || []) leaked.push(v.id);
    return leaked.length
      ? check("private-vectors", "fail", `${leaked.length} private note(s) of free accounts have a vector`, { sample: leaked.slice(0, 10) })
      : check("private-vectors", "ok", `${ids.length} sampled, none vectorised`);
  });

export const checkAccounts = (db) =>
  safe("accounts", async () => {
    const users = await db.prepare('SELECT COUNT(*) AS n FROM "user"').first();
    const nameless = await db
      .prepare(`SELECT COUNT(*) AS n FROM "user" WHERE (username IS NULL OR username = '') AND createdAt < ?`)
      .bind(Date.now() - 30 * 24 * HOUR)
      .first();
    return check("accounts", "ok", `${users?.n ?? 0} account(s); ${nameless?.n ?? 0} signed in but never chose a username (over 30 days)`, {
      users: Number(users?.n || 0),
      nameless: Number(nameless?.n || 0),
    });
  });

// ── The site, seen from outside ─────────────────────────────────────────────

const WANTED_HEADERS = ["strict-transport-security", "content-security-policy", "x-content-type-options"];

export const checkSite = (db, fetchImpl = fetch) =>
  safe("site", async () => {
    const problems = [];
    const notes = [];
    const hit = async (url, init) => {
      const t = Date.now();
      const res = await fetchImpl(url, { redirect: "manual", ...init, headers: { "user-agent": "standard-garden-compost/1.2", ...(init?.headers || {}) } });
      return { res, ms: Date.now() - t };
    };

    const home = await hit("https://standard.garden/");
    if (home.res.status !== 200) problems.push(`/ answers ${home.res.status}`);
    if (home.ms > 3000) notes.push(`/ took ${home.ms} ms`);
    const missing = WANTED_HEADERS.filter((h) => !home.res.headers.get(h));
    if (missing.length) notes.push(`pages lack ${missing.join(", ")}`);

    const me = await hit("https://standard.garden/api/me");
    if (me.res.status !== 401) problems.push(`/api/me without a key answers ${me.res.status}, expected 401`);

    const unlock = await hit("https://standard.garden/gate/unlock", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ noteId: "health-check", password: "x" }),
    });
    if (unlock.res.status !== 401) problems.push(`/gate/unlock answers ${unlock.res.status}, expected 401`);

    const { results } = await db
      .prepare("SELECT custom_domain FROM \"user\" WHERE custom_domain IS NOT NULL AND custom_domain != '' AND custom_domain_verified = 1 LIMIT 10")
      .all();
    for (const row of results || []) {
      const d = await hit(`https://${row.custom_domain}/`);
      if (d.res.status !== 200 && d.res.status !== 301 && d.res.status !== 302) problems.push(`${row.custom_domain} answers ${d.res.status}`);
    }
    const status = problems.length ? "fail" : notes.length ? "warn" : "ok";
    return check("site", status, [...problems, ...notes].join("; ") || `home ${home.ms} ms, domains ${(results || []).length} ok`, { problems, notes });
  });

/**
 * What the browsers say the content security policy blocked (or would block),
 * in the last week. In report-only mode these are things that would break the
 * day the policy is enforced; once enforced, they are things already broken.
 */
export const checkCsp = (db, now = Date.now()) =>
  safe("csp", async () => {
    const since = new Date(now - 7 * 24 * HOUR).toISOString().replace("T", " ").slice(0, 19);
    const { results } = await db
      .prepare(
        `SELECT directive, blocked, disposition, count, last_seen FROM csp_reports
         WHERE last_seen >= ? ORDER BY count DESC LIMIT 15`,
      )
      .bind(since)
      .all();
    const rows = results || [];
    if (!rows.length) return check("csp", "ok", "no violation reported this week");
    const total = rows.reduce((n, r) => n + Number(r.count), 0);
    const enforced = rows.some((r) => r.disposition === "enforce");
    return check(
      "csp",
      "warn",
      `${rows.length} kind(s) of violation this week (${total} reports)${enforced ? ", some ENFORCED: something is broken" : ", report-only"}: ` +
        rows.slice(0, 5).map((r) => `${r.directive} ← ${r.blocked} (${r.count})`).join("; "),
      { violations: rows },
    );
  });

// ── The nightly job itself ──────────────────────────────────────────────────

export const checkPreviousRun = (db, now = Date.now()) =>
  safe("previous-run", async () => {
    const row = await db.prepare("SELECT executed_at, status FROM maintenance_logs ORDER BY executed_at DESC LIMIT 1").first();
    if (!row) return check("previous-run", "ok", "no earlier run on record (this is the first)");
    const age = now - Date.parse(String(row.executed_at).replace(" ", "T") + (String(row.executed_at).endsWith("Z") ? "" : "Z"));
    return age > 36 * HOUR
      ? check("previous-run", "warn", `the last run was ${Math.round(age / HOUR)} h ago`)
      : check("previous-run", "ok", `last run ${Math.round(age / HOUR)} h ago (${row.status})`);
  });

export function checkBackup(backup) {
  if (!backup) return check("backup", "warn", "no backup attempted");
  if (!backup.success) return check("backup", "fail", `failed: ${backup.error || "unknown"}`);
  return check("backup", "ok", `${backup.tablesExported} tables, ${(backup.backupSizeBytes / 1e6).toFixed(1)} MB → ${backup.key}`);
}

/** Worst status wins. */
export function overall(checks) {
  if (checks.some((c) => c.status === "fail")) return "error";
  if (checks.some((c) => c.status === "warn")) return "warning";
  return "success";
}
