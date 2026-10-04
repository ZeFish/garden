/**
 * Which files in the bucket does nothing point to any more?
 *
 * Pure analysis (no I/O) so it can be tested: the route feeds it the bucket's
 * listing and the text of the notes, and gets back counts and a list of
 * candidates. It never deletes anything.
 *
 * What it looks at: uploads, stored as `<ownerId>/attachments/<hash>.<ext>`.
 * A file counts as in use when its `<hash>.<ext>` appears in any note's text
 * or frontmatter, or in an `attachments` row — the safe side: a file is only
 * a candidate when nothing at all mentions it.
 */

/** `<owner>/attachments/<file>` */
export const ATTACHMENT_KEY = /^([^/]+)\/attachments\/([^/]+)$/;

/** `/attachments/<file>` inside a note's text or frontmatter. */
const FILE_IN_TEXT = /\/attachments\/([^\s"'<>?#)\]\\]+)/g;

/** `/cdn/<key>` inside text: the full key, for files not stored as `attachments/<hash>`. */
const CDN_URL = /\/cdn\/([^\s"'<>?#)\]\\]+)/g;

/** Full object keys mentioned as `/cdn/<key>` (percent-encoding undone), for any storage layout. */
export function referencedKeys(texts: Array<string | null | undefined>): Set<string> {
  const keys = new Set<string>();
  for (const text of texts) {
    if (!text) continue;
    for (const m of String(text).matchAll(CDN_URL)) {
      keys.add(m[1]);
      try {
        keys.add(decodeURIComponent(m[1]));
      } catch {
        /* a stray % : the raw form is already in */
      }
    }
  }
  return keys;
}

export function referencedFileNames(texts: Array<string | null | undefined>): Set<string> {
  const names = new Set<string>();
  for (const text of texts) {
    if (!text) continue;
    for (const m of String(text).matchAll(FILE_IN_TEXT)) names.add(m[1]);
  }
  return names;
}

export interface BucketObject {
  key: string;
  size: number;
  uploaded?: Date | number | string | null;
}

interface Tally {
  count: number;
  bytes: number;
}
const tally = (): Tally => ({ count: 0, bytes: 0 });
const add = (t: Tally, size: number) => {
  t.count += 1;
  t.bytes += size || 0;
};

export interface AssetReport {
  bucket: Tally;
  uploads: { total: Tally; inUse: Tally; tooYoungToJudge: Tally; orphans: Tally };
  noteCopies: { total: Tally; withoutNote: Tally };
  other: {
    total: Tally;
    inUse: Tally;
    unreferenced: Tally;
    /** Where the unreferenced ones sit (two path levels). */
    unreferencedPrefixes: Array<{ prefix: string; count: number; bytes: number }>;
  };
  unreferencedSample: Array<{ key: string; bytes: number; uploaded: string | null }>;
  /** Oldest first, capped: what a clean-up would remove. */
  orphanSample: Array<{ key: string; bytes: number; uploaded: string | null }>;
}

const toMs = (v: BucketObject["uploaded"]): number => {
  if (v == null) return 0;
  if (v instanceof Date) return v.getTime();
  const n = typeof v === "number" ? v : Date.parse(String(v));
  return Number.isFinite(n) ? n : 0;
};

export function analyzeAssets(args: {
  objects: BucketObject[];
  /** `<hash>.<ext>` names found in notes and attachment rows. */
  referenced: Set<string>;
  /** Full keys named as `/cdn/<key>` in notes, for the other storage layouts. */
  referencedKeys?: Set<string>;
  /** nano ids of every note that exists, to spot `<nano>.md` copies of deleted notes. */
  noteIds: Set<string>;
  now?: number;
  /** A file younger than this is never judged: the plugin uploads before it publishes. */
  graceMs?: number;
  sample?: number;
}): AssetReport {
  const now = args.now ?? Date.now();
  const grace = args.graceMs ?? 24 * 60 * 60 * 1000;
  const report: AssetReport = {
    bucket: tally(),
    uploads: { total: tally(), inUse: tally(), tooYoungToJudge: tally(), orphans: tally() },
    noteCopies: { total: tally(), withoutNote: tally() },
    other: { total: tally(), inUse: tally(), unreferenced: tally(), unreferencedPrefixes: [] },
    unreferencedSample: [],
    orphanSample: [],
  };
  const prefixes = new Map<string, Tally>();
  const loose: Array<{ key: string; bytes: number; at: number }> = [];
  const orphans: Array<{ key: string; bytes: number; at: number }> = [];

  for (const obj of args.objects) {
    add(report.bucket, obj.size);
    const upload = obj.key.match(ATTACHMENT_KEY);
    if (upload) {
      add(report.uploads.total, obj.size);
      if (args.referenced.has(upload[2])) add(report.uploads.inUse, obj.size);
      else if (now - toMs(obj.uploaded) < grace) add(report.uploads.tooYoungToJudge, obj.size);
      else {
        add(report.uploads.orphans, obj.size);
        orphans.push({ key: obj.key, bytes: obj.size || 0, at: toMs(obj.uploaded) });
      }
      continue;
    }
    const copy = obj.key.match(/^([A-Za-z0-9_-]+)\.md$/);
    if (copy) {
      add(report.noteCopies.total, obj.size);
      if (!args.noteIds.has(copy[1])) add(report.noteCopies.withoutNote, obj.size);
      continue;
    }
    add(report.other.total, obj.size);
    if (obj.key.startsWith("system/") || obj.key.startsWith("_")) {
      add(report.other.inUse, obj.size); // the system's own files are never ghosts
      continue;
    }
    if (args.referencedKeys?.has(obj.key)) {
      add(report.other.inUse, obj.size);
    } else if (now - toMs(obj.uploaded) < grace) {
      add(report.other.inUse, obj.size); // too young to judge
    } else {
      add(report.other.unreferenced, obj.size);
      const parts = obj.key.split("/");
      const prefix = parts.length > 2 ? `${parts[0]}/${parts[1]}/` : parts.length > 1 ? `${parts[0]}/` : "(root)";
      if (!prefixes.has(prefix)) prefixes.set(prefix, tally());
      add(prefixes.get(prefix)!, obj.size);
      loose.push({ key: obj.key, bytes: obj.size || 0, at: toMs(obj.uploaded) });
    }
  }

  report.other.unreferencedPrefixes = [...prefixes.entries()]
    .map(([prefix, t]) => ({ prefix, ...t }))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 8);
  report.unreferencedSample = loose
    .sort((a, b) => a.at - b.at)
    .slice(0, args.sample ?? 15)
    .map((o) => ({ key: o.key, bytes: o.bytes, uploaded: o.at ? new Date(o.at).toISOString() : null }));
  report.orphanSample = orphans
    .sort((a, b) => a.at - b.at)
    .slice(0, args.sample ?? 15)
    .map((o) => ({ key: o.key, bytes: o.bytes, uploaded: o.at ? new Date(o.at).toISOString() : null }));
  return report;
}
