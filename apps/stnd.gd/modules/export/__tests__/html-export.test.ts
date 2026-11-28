import { describe, it, expect, vi, afterEach } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { buildNoteStandaloneHtml, buildGardenOfflineZip } from "../html-builder.js";
import { GET as getNoteHtml } from "../routes/html-endpoint.js";
import { GET as getGardenHtml } from "../routes/garden-html-endpoint.js";
import { Note } from "@modules/core/models/Note";
import * as noteAccess from "@modules/core/models/noteAccess";

describe("Standard Garden offline HTML builder", () => {
  it("builds standalone offline HTML with Standard styles, theme, and frontmatter overrides", async () => {
    const { html, filename } = await buildNoteStandaloneHtml({
      title: "Field Notes",
      slug: "field-notes",
      content: `---
title: Field Notes
theme: editorial
reading-width: 40rem
---

# Field Notes

## Observation

Calm offline typography.

## Conclusion

Works anywhere without a server.
`,
    });

    expect(filename).toBe("field-notes.html");
    expect(html).toMatch(/^<!doctype html>/i);
    expect(html).toContain('data-theme="editorial"');
    expect(html).toContain("--color-light-accent: #1f4f82;");
    expect(html).toContain("--reading-width: 40rem;");
    expect(html).toContain('data-stnd="styles"');
    expect(html).toContain("On this page (2)");
    expect(html).toContain("Calm offline typography.");
  });

  it("packages a full garden into a portable offline HTML ZIP", async () => {
    const zipBytes = await buildGardenOfflineZip(
      [
        {
          nano_id: "n1",
          slug: "first-seed",
          title: "First Seed",
          content: "---\ntitle: First Seed\n---\n\n# First Seed\n\nSee [Second Seed](/second-seed).\n",
        },
        {
          nano_id: "n2",
          slug: "second-seed",
          title: "Second Seed",
          content: "---\ntitle: Second Seed\n---\n\n# Second Seed\n\nRooted.\n",
        },
      ],
      { username: "alice", defaultTheme: "editorial" },
    );

    const files = unzipSync(zipBytes);
    expect(files["index.html"]).toBeDefined();
    expect(files["assets/standard.css"]).toBeDefined();
    expect(files["assets/manual.css"]).toBeDefined();
    expect(files["first-seed.html"]).toBeDefined();
    expect(files["second-seed.html"]).toBeDefined();
    expect(files["search-index.json"]).toBeDefined();

    const firstHtml = strFromU8(files["first-seed.html"]);
    expect(firstHtml).toContain('href="assets/standard.css"');
    expect(firstHtml).toContain('href="second-seed.html"');
    expect(firstHtml).toContain("Back to alice&#39;s Garden");

    const searchIndex = JSON.parse(strFromU8(files["search-index.json"]));
    expect(searchIndex).toHaveLength(2);
  });
});

describe("HTML export endpoints", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 404 when note is missing or access is denied", async () => {
    vi.spyOn(Note, "load").mockResolvedValue(null);
    const missing = await getNoteHtml({
      request: new Request("https://standard.garden/@alice/missing.html"),
      locals: { root: {} },
      params: { slug: "@alice/missing" },
    });
    expect(missing.status).toBe(404);

    vi.spyOn(Note, "load").mockResolvedValue({
      raw: { title: "Locked", content: "Secret", visibility: "private" },
      isPasswordProtected: false,
    } as any);
    vi.spyOn(noteAccess, "mayReadNote").mockResolvedValue(false);

    const denied = await getNoteHtml({
      request: new Request("https://standard.garden/@alice/locked.html"),
      locals: { root: {} },
      params: { slug: "@alice/locked" },
    });
    expect(denied.status).toBe(404);
  });

  it("serves standalone HTML attachment with private cache headers for private notes", async () => {
    vi.spyOn(Note, "load").mockResolvedValue({
      raw: {
        title: "Private Note",
        slug: "private-note",
        visibility: "private",
        content: "---\ntitle: Private Note\n---\n\n# Private Note\n\nSafe.\n",
      },
      isPasswordProtected: false,
    } as any);
    vi.spyOn(noteAccess, "mayReadNote").mockResolvedValue(true);

    const res = await getNoteHtml({
      request: new Request("https://standard.garden/@alice/private-note.html"),
      locals: { root: {} },
      params: { slug: "@alice/private-note" },
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/html");
    expect(res.headers.get("Content-Disposition")).toContain('attachment; filename="private-note.html"');
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await res.text();
    expect(body).toContain("<p>Safe.</p>");
  });

  it("requires authentication for /api/export/garden-html and streams a valid ZIP", async () => {
    const unauth = await getGardenHtml({
      locals: { root: { user: { raw: { isAuthenticated: false } } } },
    });
    expect(unauth.status).toBe(401);

    const browseSpy = vi.spyOn(Note, "browse").mockResolvedValue({
      notes: [
        {
          raw: {
            nano_id: "n1",
            slug: "hello",
            title: "Hello",
            content: "---\ntitle: Hello\n---\n\n# Hello\n\nWorld.\n",
          },
        } as any,
      ],
      total: 1,
      hasMore: false,
    });

    const res = await getGardenHtml({
      locals: {
        root: {
          user: {
            raw: {
              id: "u1",
              username: "alice",
              isAuthenticated: true,
              preferences: { theme: "editorial" },
            },
          },
        },
      },
    });

    expect(browseSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ ownerId: "u1", visibility: "all" }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/zip");
    expect(res.headers.get("Content-Disposition")).toContain("alice-garden-html-");

    const bytes = new Uint8Array(await res.arrayBuffer());
    const unpacked = unzipSync(bytes);
    expect(unpacked["index.html"]).toBeDefined();
    expect(unpacked["hello.html"]).toBeDefined();
  });
});
