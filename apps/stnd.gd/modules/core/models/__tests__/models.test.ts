import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Note } from "../Note";
import User from "../User";
import ThemeResolver, { clearProfileCache } from "../ThemeResolver";
import { createMockGarden } from "../database.js";
import { actions } from "../actions";
import { STRUCTURAL_KEYS } from "@stnd/utils/profile-schema";

describe("stnd.gd core models tests", () => {
  describe("Slug Resolution (Note.resolveFrontmatterSlug)", () => {
    it("should resolve slug from permalink with stripped slashes", () => {
      const result = Note.resolveFrontmatterSlug({ permalink: "/my-permalink/" });
      expect(result).toBe("my-permalink");
    });

    it("should resolve slug from slug frontmatter with stripped slashes", () => {
      const result = Note.resolveFrontmatterSlug({ slug: "/my-slug/" });
      expect(result).toBe("my-slug");
    });

    it("should prioritize permalink over slug", () => {
      const result = Note.resolveFrontmatterSlug({
        permalink: "/my-permalink/",
        slug: "my-slug",
      });
      expect(result).toBe("my-permalink");
    });

    it("should resolve empty slug for root permalink", () => {
      const result = Note.resolveFrontmatterSlug({ permalink: "/" });
      expect(result).toBe("");
    });

    it("should return fallback when neither is present", () => {
      const result = Note.resolveFrontmatterSlug({}, "fallback-slug");
      expect(result).toBe("fallback-slug");
    });

    it("should return undefined if neither present and no fallback", () => {
      const result = Note.resolveFrontmatterSlug({});
      expect(result).toBeUndefined();
    });

    it("never reads a blank permalink as the root note", () => {
      // `permalink: ""` is a template left unfilled, not "/" (the root note).
      expect(Note.resolveFrontmatterSlug({ permalink: "" }, "fallback")).toBe("fallback");
      expect(Note.resolveFrontmatterSlug({ permalink: "   " }, "fallback")).toBe("fallback");
      expect(Note.resolveFrontmatterSlug({ permalink: "" })).toBeUndefined();
    });

    it("lets a real slug stand in for a blank permalink", () => {
      expect(Note.resolveFrontmatterSlug({ permalink: "", slug: "my-slug" })).toBe("my-slug");
    });

    it("reaches the root note only through slashes", () => {
      expect(Note.resolveFrontmatterSlug({ permalink: "/" })).toBe("");
      expect(Note.resolveFrontmatterSlug({ permalink: "//" })).toBe("");
    });
  });

  describe("Read/Write Permission Cascades (User)", () => {
    const alice = new User({ id: "1", username: "alice" });
    const bob = new User({ id: "2", username: "bob" });
    const anonymous = new User({ id: "anonymous-system-user" });
    const admin = new User({ id: "3", role: "admin" });

    describe("canView", () => {
      it("should allow public note to anyone", () => {
        const publicNote = {
          visibility: "public",
          frontmatter: { publish: true },
        };
        expect(alice.canView(publicNote).allowed).toBe(true);
        expect(bob.canView(publicNote).allowed).toBe(true);
        expect(anonymous.canView(publicNote).allowed).toBe(true);
      });

      it("should allow unlisted note to anyone", () => {
        const unlistedNote = {
          visibility: "unlisted",
          frontmatter: { publish: true },
        };
        expect(alice.canView(unlistedNote).allowed).toBe(true);
        expect(bob.canView(unlistedNote).allowed).toBe(true);
        expect(anonymous.canView(unlistedNote).allowed).toBe(true);
      });

      it("should allow private note only to owner", () => {
        const privateNote = { visibility: "private", owner_id: "1" };
        expect(alice.canView(privateNote).allowed).toBe(true);
        expect(bob.canView(privateNote).allowed).toBe(false);
        expect(anonymous.canView(privateNote).allowed).toBe(false);
      });

      it("should allow special anonymous-system-user notes", () => {
        const specialNote = { id: "anonymous-system-user" };
        expect(alice.canView(specialNote).allowed).toBe(true);
      });

      it("should hide a public note with no publish field from anyone but the owner", () => {
        const undated = { visibility: "public", owner_id: "1" };
        expect(bob.canView(undated).allowed).toBe(false);
        expect(anonymous.canView(undated).allowed).toBe(false);
        expect(alice.canView(undated).allowed).toBe(true); // owner previews via direct URL
      });

      it("should hide a public note with publish: false from anyone but the owner", () => {
        const draft = {
          visibility: "public",
          owner_id: "1",
          frontmatter: { publish: false },
        };
        expect(bob.canView(draft).allowed).toBe(false);
        expect(alice.canView(draft).allowed).toBe(true);
      });

      it("should hide a scheduled (future publish) public note from anyone but the owner", () => {
        const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 10);
        const scheduled = {
          visibility: "public",
          owner_id: "1",
          frontmatter: { publish: tomorrow },
        };
        expect(bob.canView(scheduled).allowed).toBe(false);
        expect(anonymous.canView(scheduled).allowed).toBe(false);
        expect(alice.canView(scheduled).allowed).toBe(true); // owner can preview/manage it
      });

      it("should allow a public note with a past publish date to anyone", () => {
        const past = {
          visibility: "public",
          owner_id: "1",
          frontmatter: { publish: "2020-01-01" },
        };
        expect(bob.canView(past).allowed).toBe(true);
        expect(anonymous.canView(past).allowed).toBe(true);
      });
    });

    describe("canEdit", () => {
      it("should allow editing only to owner", () => {
        const note = { owner_id: "1" };
        expect(alice.canEdit(note).allowed).toBe(true);
        expect(bob.canEdit(note).allowed).toBe(false);
        expect(anonymous.canEdit(note).allowed).toBe(false);
      });
    });

    describe("canDelete", () => {
      it("should allow deleting to owner or admin", () => {
        const note = { owner_id: "1" };
        expect(alice.canDelete(note).allowed).toBe(true);
        expect(bob.canDelete(note).allowed).toBe(false);
        expect(admin.canDelete(note).allowed).toBe(true);
        expect(anonymous.canDelete(note).allowed).toBe(false);
      });
    });

    describe("assert method", () => {
      it("should not throw when permission is allowed", () => {
        const publicNote = {
          visibility: "public",
          frontmatter: { publish: true },
        };
        expect(() => alice.assert("view", publicNote)).not.toThrow();
      });

      it("should throw standard Veil Error when permission is denied", () => {
        const privateNote = { visibility: "private", owner_id: "2" };
        expect(() => alice.assert("view", privateNote)).toThrow("Veil Error: Access denied");
      });
    });
  });

  describe("Cascaded Design Token Themes Logic (ThemeResolver)", () => {
    beforeEach(() => {
      clearProfileCache();
      vi.restoreAllMocks();
    });

    it("should load profile defaults and merge them correctly", async () => {
      const garden = createMockGarden({
        user: { id: "1", username: "alice" },
      });
      (garden as any).root = garden;
      
      const aliceUser = new User({ id: "1", username: "alice" });
      (garden as any).user = aliceUser;

      // Target note owned by alice
      const targetNote = new Note(garden as any, {
        id: "note-1",
        slug: "my-note",
        owner_id: "1",
        username: "alice",
        visibility: "public",
        frontmatter: {
          title: "My Note",
          theme: "note-specific-theme", // Target note wins
        },
      });

      const profileContent = `---
theme: "profile-theme"
accent: "#ff0000"
---
\`\`\`css
--color-accent: #00ff00;
--color-background: #111111;
--custom-property: 10px;
\`\`\`
`;

      const mockProfileNote = new Note(garden as any, {
        id: "profile-id",
        slug: "profile.standard",
        owner_id: "1",
        username: "alice",
        visibility: "public",
        content: profileContent,
        frontmatter: {
          theme: "profile-theme",
          accent: "#ff0000",
        },
      });

      // Spy on Note.load
      const loadSpy = vi.spyOn(Note, "load").mockResolvedValue(mockProfileNote);

      await ThemeResolver.applyDefaults(garden as any, targetNote);

      expect(loadSpy).toHaveBeenCalledWith(garden, "@alice/profile.standard", {
        incrementViews: false,
        applyThemeDefaults: false,
      });

      // Verify frontmatter merging:
      // 1. targetNote frontmatter has theme "note-specific-theme" -> targetNote wins
      // 2. targetNote lacks "accent" -> inherits "#ff0000" from profile
      // 3. targetNote inherits CSS variables mapped to frontmatter keys
      expect(targetNote.raw.frontmatter?.theme).toBe("note-specific-theme");
      expect(targetNote.raw.frontmatter?.accent).toBe("#ff0000");
      expect(targetNote.raw.frontmatter?.background).toBe("#111111");
      expect(targetNote.raw.frontmatter?.["custom-property"]).toBe("10px");

      // Verify authorDefaults object populated
      expect(targetNote.raw.authorDefaults).toBeDefined();
      expect(targetNote.raw.authorDefaults?.css).toContain("--color-accent: #00ff00;");
      expect(targetNote.raw.authorDefaults?.frontmatter?.accent).toBe("#ff0000");
    });
  });

  describe("Note.browse", () => {
    // Tracks every prepare()/bind() call so tests can assert on the SQL/params
    // without a real D1 database.
    function createTrackingDb({ total = 0, rows = [] } = {}) {
      const calls: Array<{ sql: string; params?: any[] }> = [];
      return {
        calls,
        prepare(sql: string) {
          const call: { sql: string; params?: any[] } = { sql };
          calls.push(call);
          return {
            bind: (...params: any[]) => {
              call.params = params;
              const isCount = /SELECT COUNT/i.test(sql);
              return {
                first: async () => (isCount ? { count: total } : null),
                all: async () => (isCount ? { results: [] } : { results: rows }),
              };
            },
          };
        },
      };
    }

    it("appends a title LIKE clause when search is provided", async () => {
      const db = createTrackingDb({
        total: 1,
        rows: [{ nano_id: "n1", slug: "hello", title: "Hello World", owner_id: "1", visibility: "public", frontmatter: {} }],
      });
      const root = createMockGarden({ db });

      const result = await Note.browse(root, {
        ownerId: "1",
        visibility: "all",
        search: "hello",
        limit: 20,
        offset: 0,
      });

      expect(db.calls).toHaveLength(2);
      for (const call of db.calls) {
        expect(call.sql).toContain("n.title LIKE ?");
        expect(call.params).toContain("%hello%");
      }
      expect(result.notes).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it("does not add a LIKE clause when search is omitted", async () => {
      const db = createTrackingDb({ total: 0, rows: [] });
      const root = createMockGarden({ db });

      await Note.browse(root, { ownerId: "1", visibility: "all" });

      for (const call of db.calls) {
        expect(call.sql).not.toContain("LIKE");
      }
    });

    it("shares the same WHERE clause between the count and paginated queries", async () => {
      const db = createTrackingDb({ total: 5, rows: [] });
      const root = createMockGarden({ db });

      await Note.browse(root, {
        ownerId: "42",
        visibility: "public",
        search: "x",
        limit: 10,
        offset: 0,
      });

      const [countCall, selectCall] = db.calls;
      const extractWhere = (sql: string) =>
        sql.match(/WHERE([\s\S]*?)(ORDER BY|$)/i)?.[1]?.trim();
      expect(extractWhere(countCall.sql)).toBe(extractWhere(selectCall.sql));
    });

    it("computes hasMore from offset + limit vs total", async () => {
      const db = createTrackingDb({ total: 25, rows: [] });
      const root = createMockGarden({ db });

      const first = await Note.browse(root, {
        ownerId: "1",
        visibility: "all",
        limit: 20,
        offset: 0,
      });
      expect(first.hasMore).toBe(true);

      const second = await Note.browse(root, {
        ownerId: "1",
        visibility: "all",
        limit: 20,
        offset: 20,
      });
      expect(second.hasMore).toBe(false);
    });
  });

  describe("Note.feed", () => {
    function createTrackingDb({ total = 0, rows = [] } = {}) {
      const calls: Array<{ sql: string; params?: any[] }> = [];
      return {
        calls,
        prepare(sql: string) {
          const call: { sql: string; params?: any[] } = { sql };
          calls.push(call);
          return {
            bind: (...params: any[]) => {
              call.params = params;
              const isCount = /SELECT COUNT/i.test(sql);
              return {
                first: async () => (isCount ? { count: total } : null),
                all: async () => (isCount ? { results: [] } : { results: rows }),
              };
            },
          };
        },
      };
    }

    it("executes feed queries without error and includes live expression in count and select", async () => {
      const db = createTrackingDb({
        total: 1,
        rows: [
          {
            nano_id: "n1",
            slug: "hello",
            title: "Hello World",
            owner_id: "1",
            visibility: "public",
            frontmatter: {},
          },
        ],
      });
      const root = createMockGarden({ db });

      const result = await Note.feed(root, { limit: 10, offset: 0 });

      expect(db.calls).toHaveLength(2);
      const [countCall, selectCall] = db.calls;
      expect(countCall.sql).toContain("FROM notes n");
      expect(countCall.sql).toContain("n.visibility = 'public'");
      expect(selectCall.sql).toContain("FROM notes n");
      expect(selectCall.sql).toContain("n.visibility = 'public'");
      expect(result.notes).toHaveLength(1);
      expect(result.total).toBe(1);
    });
  });

  describe("actions.listMyNotes", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("requires authentication", async () => {
      const context = { locals: { root: { user: null } } };
      await expect(
        // @ts-ignore
        actions.listMyNotes.handler(
          { visibility: "all", limit: 20, offset: 0 },
          context,
        ),
      ).rejects.toThrow("Authentication required");
    });

    it("always scopes ownerId to the caller's own id, never from input", async () => {
      const garden = createMockGarden() as any;
      garden.user = new User({ id: "alice-id", username: "alice" });
      const context = { locals: { root: garden } };

      const browseSpy = vi
        .spyOn(Note, "browse")
        .mockResolvedValue({ notes: [], total: 0, hasMore: false });

      // Even though the zod schema has no `ownerId` field, prove the handler
      // never reads one off input even if a looser client sent it.
      await actions.listMyNotes.handler(
        // @ts-ignore
        { visibility: "all", limit: 20, offset: 0, ownerId: "someone-else" },
        context,
      );

      expect(browseSpy).toHaveBeenCalledWith(
        garden,
        expect.objectContaining({ ownerId: "alice-id" }),
      );
    });

    it("returns the expected shape on the happy path", async () => {
      const garden = createMockGarden() as any;
      garden.user = new User({ id: "1", username: "alice" });
      const context = { locals: { root: garden } };

      const note = new Note(garden, {
        nano_id: "n1",
        slug: "hello",
        title: "Hello",
        owner_id: "1",
        visibility: "public",
        frontmatter: {},
      } as any);
      vi.spyOn(Note, "browse").mockResolvedValue({
        notes: [note],
        total: 1,
        hasMore: false,
      });

      const result = await actions.listMyNotes.handler(
        // @ts-ignore
        { visibility: "all", limit: 20, offset: 0 },
        context,
      );

      expect(result.success).toBe(true);
      expect(result.total).toBe(1);
      expect(result.hasMore).toBe(false);
      expect(result.notes).toHaveLength(1);
      expect(result.notes[0].slug).toBe("hello");
    });
  });

  // Locks the contract that STRUCTURAL_KEYS exists to guarantee. Its failure
  // mode is the reason this test is worth its weight: a structural key honored
  // in some readers but not others still works on plain notes and vanishes only
  // on themed ones — a partial failure that hides far better than a total one.
  // Iterating the exported list means a key added tomorrow is covered for free.
  describe("Profile cascade — structural keys survive a note's own theme", () => {
    const makeNote = (
      defaults: Record<string, unknown>,
      frontmatter: Record<string, unknown>,
    ) => {
      const garden = createMockGarden() as any;
      return new Note(garden, {
        nano_id: "n1",
        slug: "themed",
        owner_id: "1",
        frontmatter,
        _designDefaults: defaults,
      } as any);
    };

    it.each(STRUCTURAL_KEYS)(
      "keeps author's `%s` when the note declares its own theme",
      (key) => {
        const note = makeNote({ [key]: "author-value" }, { theme: "apex" });
        expect(note.cascadedFrontmatter[key]).toBe("author-value");
      },
    );

    it.each(STRUCTURAL_KEYS)(
      "still lets the note override `%s` itself",
      (key) => {
        const note = makeNote(
          { [key]: "author-value" },
          { theme: "apex", [key]: "note-value" },
        );
        expect(note.cascadedFrontmatter[key]).toBe("note-value");
      },
    );

    it("drops non-structural design defaults when the note picks a theme", () => {
      const note = makeNote(
        { "color-light-background": "#fff", "garden-brand": "/logo.svg" },
        { theme: "apex" },
      );
      expect(note.cascadedFrontmatter["color-light-background"]).toBeUndefined();
      expect(note.cascadedFrontmatter["garden-brand"]).toBe("/logo.svg");
    });

    it("keeps every default when the note declares no theme", () => {
      const note = makeNote(
        { "color-light-background": "#fff", "garden-brand": "/logo.svg" },
        {},
      );
      expect(note.cascadedFrontmatter["color-light-background"]).toBe("#fff");
      expect(note.cascadedFrontmatter["garden-brand"]).toBe("/logo.svg");
    });

    it("preserves structural defaults like garden-launcher when the note picks a theme", () => {
      const note = makeNote(
        { "garden-launcher": false },
        { theme: "apex" },
      );
      expect(note.cascadedFrontmatter["garden-launcher"]).toBe(false);
    });
  });

  describe("syncRootNoteFrontmatter (Profile Note / Index sync)", () => {
    it("updates existing root note frontmatter without losing content", async () => {
      const { syncRootNoteFrontmatter } = await import("../actions");
      const { parseFrontmatter } = await import("@stnd/press/helpers");

      let updatedContent = "";
      const mockDb = {
        prepare: (query: string) => ({
          bind: (...args: any[]) => ({
            first: async () => ({
              nano_id: "root-note-1",
              owner_id: "user-1",
              slug: "",
              content: "---\ntitle: Alice Garden\npermalink: /\ngarden-mycelium: true\n---\n\n# Welcome\n\nThis is my sanctuary.",
            }),
            run: async () => {},
          }),
        }),
      };

      const mockRoot = {
        db: mockDb,
        user: { raw: { id: "user-1", username: "alice" } },
        waitUntil: (p: any) => {},
      };

      // Spy on Note.update
      const updateSpy = vi.spyOn(Note, "update").mockImplementation(async (r: any, id: string, data: any) => {
        updatedContent = data.content;
        return {} as any;
      });

      await syncRootNoteFrontmatter(mockRoot, "user-1", {
        "garden-mycelium": false,
        "garden-domain": "alice.notes",
      });

      expect(updateSpy).toHaveBeenCalledWith(
        mockRoot,
        "root-note-1",
        expect.objectContaining({
          content: expect.stringContaining("permalink: /"),
        }),
      );

      const parsed = parseFrontmatter(updatedContent);
      expect(parsed.frontmatter["garden-mycelium"]).toBe(false);
      expect(parsed.frontmatter["garden-domain"]).toBe("alice.notes");
      expect(parsed.frontmatter.permalink).toBe("/");
      expect(parsed.body).toBe("# Welcome\n\nThis is my sanctuary.");

      updateSpy.mockRestore();
    });

    it("removes frontmatter keys when null is passed", async () => {
      const { syncRootNoteFrontmatter } = await import("../actions");
      const { parseFrontmatter } = await import("@stnd/press/helpers");

      let updatedContent = "";
      const mockDb = {
        prepare: (query: string) => ({
          bind: (...args: any[]) => ({
            first: async () => ({
              nano_id: "root-note-1",
              owner_id: "user-1",
              slug: "",
              content: "---\ntitle: Alice\npermalink: /\ngarden-domain: old.domain.com\n---\n\nBody content",
            }),
            run: async () => {},
          }),
        }),
      };

      const mockRoot = {
        db: mockDb,
        user: { raw: { id: "user-1", username: "alice" } },
        waitUntil: (p: any) => {},
      };

      const updateSpy = vi.spyOn(Note, "update").mockImplementation(async (r: any, id: string, data: any) => {
        updatedContent = data.content;
        return {} as any;
      });

      await syncRootNoteFrontmatter(mockRoot, "user-1", {
        "garden-domain": null,
      });

      const parsed = parseFrontmatter(updatedContent);
      expect(parsed.frontmatter["garden-domain"]).toBeUndefined();
      expect(parsed.frontmatter.permalink).toBe("/");
      expect(parsed.body).toBe("Body content");

      updateSpy.mockRestore();
    });
  });
});
