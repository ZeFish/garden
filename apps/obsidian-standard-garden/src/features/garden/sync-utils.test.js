"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const {
  PASSWORD_SENTINEL,
  restorePassword,
  canonicalForSync,
  slugify,
  vaultDate,
  stampOnlineMeta,
  slugPath,
  LocalNoteIndex,
  IdentityIndex,
  frontmatterSlug,
  resolveNoteSlug,
  countOnlineNotes,
  isTwoWay,
} = require("./sync-utils");

describe("sync-utils: slugify & slugPath", () => {
  it("transliterates French accents and ligatures before filtering", () => {
    assert.equal(slugify("Épistémologie sociale"), "epistemologie-sociale");
    assert.equal(slugify("L'œuvre & æther"), "l-oeuvre-aether");
    assert.equal(slugify("---Hello   World!---"), "hello-world");
  });

  it("encodes each segment of a hierarchical slug path without encoding slashes", () => {
    assert.equal(slugPath("5-reference/My Note"), "5-reference/My%20Note");
    assert.equal(slugPath("simple-slug"), "simple-slug");
  });
});

describe("sync-utils: restorePassword", () => {
  it("keeps the local password when remote holds the sentinel", () => {
    const local = "---\ntitle: Secret\npassword: my-secret-pass\n---\nBody";
    const remote = `---\ntitle: Secret\npassword: ${PASSWORD_SENTINEL}\n---\nRemote body`;
    const result = restorePassword(local, remote);
    assert.match(result, /^password: my-secret-pass$/m);
  });

  it("handles quoted sentinels and quoted local passwords", () => {
    const local = '---\npassword: "letmein"\n---\nBody';
    const remote = `---\npassword: "${PASSWORD_SENTINEL}"\n---\nBody`;
    assert.match(restorePassword(local, remote), /^password: "letmein"$/m);
  });

  it("leaves remote unchanged when remote has no sentinel or local lacks a real password", () => {
    const remoteReal = "---\npassword: other\n---\nBody";
    const local = "---\npassword: local\n---\nBody";
    assert.equal(restorePassword(local, remoteReal), remoteReal);

    const localSentinel = `---\npassword: ${PASSWORD_SENTINEL}\n---\nBody`;
    const remoteSentinel = `---\npassword: ${PASSWORD_SENTINEL}\n---\nBody`;
    assert.equal(restorePassword(localSentinel, remoteSentinel), remoteSentinel);
  });
});

describe("sync-utils: canonicalForSync", () => {
  it("strips plugin-managed keys, matching permalink, and normalizes image syntax", () => {
    const local = [
      "---",
      "title: Hello",
      "permalink: /notes/hello/",
      "garden-url: https://example.com/notes/hello",
      "garden-short: https://stnd.gd/abc",
      "modified: 2026-01-01 10:00",
      "password: secret",
      "tags:",
      "  - philosophy",
      "---",
      "",
      "Look: ![[photo.png|My Caption]] and ![[diagram.png]]",
    ].join("\r\n");

    const remote = [
      "---",
      "title: Hello",
      "permalink: notes/hello",
      "garden-url: https://example.com/other",
      "password: __protected__",
      "tags:",
      "  - philosophy",
      "---",
      "",
      "Look: ![My Caption](https://cdn.stnd.gd/photo.png) and ![](https://cdn.stnd.gd/diagram.png)",
    ].join("\n");

    assert.equal(
      canonicalForSync(local, "notes/hello"),
      canonicalForSync(remote, "notes/hello")
    );
  });

  it("keeps permalink as a real diff when it differs from the online slug", () => {
    const a = "---\npermalink: new-slug\n---\nBody";
    const b = "---\npermalink: old-slug\n---\nBody";
    assert.notEqual(canonicalForSync(a, "old-slug"), canonicalForSync(b, "old-slug"));
  });
});

describe("sync-utils: vaultDate & stampOnlineMeta", () => {
  it("formats dates in YYYY-MM-DD HH:mm", () => {
    const d = new Date(2026, 2, 5, 8, 7);
    assert.equal(vaultDate(d), "2026-03-05 08:07");
  });

  it("stamps missing publish/created/modified/visibility and skips when complete", () => {
    const fm = {};
    const changed = stampOnlineMeta(fm, {
      created: new Date(2026, 0, 1, 9, 0).getTime(),
      modified: new Date(2026, 0, 2, 10, 30).getTime(),
      visibility: "unlisted",
    });
    assert.equal(changed, true);
    assert.equal(fm.publish, true);
    assert.equal(fm.created, "2026-01-01 09:00");
    assert.equal(fm.modified, "2026-01-02 10:30");
    assert.equal(fm.visibility, "unlisted");

    assert.equal(stampOnlineMeta(fm), false);
  });
});

describe("sync-utils: LocalNoteIndex", () => {
  it("matches remote notes across nano_id, pendingMoves, permalink, title, and basename tiers", () => {
    const fNano = { path: "a/One.md", basename: "One" };
    const fMove = { path: "b/Moved.md", basename: "Moved" };
    const fSlug = { path: "c/Custom.md", basename: "Custom" };
    const fBase = { path: "d/Café Crème.md", basename: "Café Crème" };

    const fmByPath = new Map([
      ["a/One.md", { "garden-short": "https://stnd.gd/xyz123" }],
      ["b/Moved.md", {}],
      ["c/Custom.md", { permalink: "/notes/custom-path/" }],
      ["d/Café Crème.md", { title: "Café Crème" }],
    ]);

    const idx = new LocalNoteIndex(
      null,
      [fNano, fMove, fSlug, fBase],
      { "b/Moved.md": "old-location" },
      (_app, file) => fmByPath.get(file.path) || {}
    );

    assert.equal(idx.findMatchForRemote({ nano_id: "xyz123", slug: "anything" }), fNano);
    assert.equal(idx.findMatchForRemote({ slug: "old-location" }), fMove);
    assert.equal(idx.findMatchForRemote({ slug: "notes/custom-path" }), fSlug);
    assert.equal(idx.findMatchForRemote({ slug: "cafe-creme" }), fBase);
    assert.equal(idx.findMatchForRemote({ slug: "nope", title: "Café Crème" }), fBase);
    assert.equal(idx.findMatchForRemote({ slug: "missing" }), null);
  });
});

describe("sync-utils: one slug rule (frontmatterSlug / resolveNoteSlug)", () => {
  it("permalink wins over slug, slashes dropped", () => {
    assert.equal(frontmatterSlug({ permalink: "/a/b/", slug: "x" }), "a/b");
    assert.equal(frontmatterSlug({ slug: "/x/" }), "x");
  });

  it("a blank permalink is no permalink, never the root note", () => {
    assert.equal(frontmatterSlug({ permalink: "" }), undefined);
    assert.equal(frontmatterSlug({ permalink: "   " }), undefined);
    assert.equal(frontmatterSlug({ permalink: "", slug: "s" }), "s");
    assert.equal(resolveNoteSlug({ permalink: "" }, "My Note"), "my-note");
  });

  it("only slashes mean the root note", () => {
    assert.equal(frontmatterSlug({ permalink: "/" }), "");
    assert.equal(resolveNoteSlug({ permalink: "/" }, "index"), "");
    assert.equal(resolveNoteSlug({ permalink: "/" }, "index", { wire: true }), "~root");
  });

  it("falls back to the slugified file name", () => {
    assert.equal(resolveNoteSlug({}, "Épistémologie sociale"), "epistemologie-sociale");
    assert.equal(resolveNoteSlug(undefined, "Plain"), "plain");
  });

  it("does not read a numeric permalink as nothing", () => {
    assert.equal(frontmatterSlug({ permalink: 2024 }), "2024");
  });
});

describe("sync-utils: IdentityIndex (one file per online note)", () => {
  const file = (path) => ({ path, basename: path.replace(/^.*\//, "").replace(/\.md$/, "") });
  const index = (entries) => {
    const fms = new Map(entries.map(([f, fm]) => [f, fm]));
    return new IdentityIndex(entries.map(([f]) => f), (f) => fms.get(f));
  };

  it("flags a copy that carries the original's garden-short", () => {
    const a = file("Note.md");
    const b = file("Note (1).md");
    const idx = index([
      [a, { publish: true, "garden-short": "https://stnd.gd/abc123" }],
      [b, { publish: true, "garden-short": "https://stnd.gd/abc123" }],
    ]);
    assert.equal(idx.conflictFor(a).kind, "garden-short");
    assert.deepEqual(idx.conflictFor(b).others, ["Note.md"]);
  });

  it("flags a DRAFT copy too: the sync would unpublish the original through it", () => {
    const a = file("Note.md");
    const b = file("Note (1).md");
    const idx = index([
      [a, { publish: true, "garden-short": "https://stnd.gd/abc123" }],
      [b, { publish: false, "garden-short": "https://stnd.gd/abc123" }],
    ]);
    assert.ok(idx.conflictFor(b));
  });

  it("flags two publishing notes that resolve to one address", () => {
    const a = file("A/Overview.md");
    const b = file("B/Overview.md");
    const idx = index([[a, { publish: true }], [b, { publish: true }]]);
    const c = idx.conflictFor(a);
    assert.equal(c.kind, "address");
    assert.equal(c.value, "overview");
    assert.deepEqual(c.others, ["B/Overview.md"]);
  });

  it("an explicit permalink resolves the clash", () => {
    const a = file("A/Overview.md");
    const b = file("B/Overview.md");
    const idx = index([[a, { publish: true }], [b, { publish: true, permalink: "b-overview" }]]);
    assert.equal(idx.conflictFor(a), null);
    assert.equal(idx.conflictFor(b), null);
  });

  it("a draft sharing a file name with a published note is not a conflict", () => {
    const a = file("A/Overview.md");
    const b = file("B/Overview.md");
    const idx = index([[a, { publish: true }], [b, { publish: false }]]);
    assert.equal(idx.conflictFor(a), null);
  });

  it("a lone note has no conflict and a message names the other file", () => {
    const a = file("Solo.md");
    assert.equal(index([[a, { publish: true, "garden-short": "https://stnd.gd/zzz999" }]]).conflictFor(a), null);
    const msg = IdentityIndex.describe({ kind: "garden-short", value: "x", others: ["Other.md"] });
    assert.match(msg, /Other\.md/);
  });
});

describe("countOnlineNotes", () => {
  it("counts what the server lists, nothing more", () => {
    // 119 online after a run of 47 pushes (16 new): the report said 149.
    assert.equal(countOnlineNotes({ notes: new Array(119).fill({}) }), 119);
    assert.equal(countOnlineNotes({ notes: [] }), 0);
  });

  it("answers null (unknown) rather than a guess when the body is not a list", () => {
    assert.equal(countOnlineNotes(null), null);
    assert.equal(countOnlineNotes({}), null);
    assert.equal(countOnlineNotes({ notes: "nope" }), null);
    assert.equal(countOnlineNotes({ error: "x" }), null);
  });
});

describe("isTwoWay", () => {
  it("is off by default and for anything that is not exactly '2way'", () => {
    assert.equal(isTwoWay({ syncDirection: "2way" }), true);
    for (const v of ["1way", "", undefined, null, "twoway", "2WAY", 2]) {
      assert.equal(isTwoWay({ syncDirection: v }), false, String(v));
    }
    assert.equal(isTwoWay({}), false);
    assert.equal(isTwoWay(undefined), false);
  });
});
