import { describe, it, expect, vi, beforeEach } from "vitest";
import { Note } from "../Note";
import User from "../User";
import ThemeResolver, { clearProfileCache } from "../ThemeResolver";
import { createMockGarden } from "../database.js";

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
  });

  describe("Read/Write Permission Cascades (User)", () => {
    const alice = new User({ id: "1", username: "alice" });
    const bob = new User({ id: "2", username: "bob" });
    const anonymous = new User({ id: "anonymous-system-user" });
    const admin = new User({ id: "3", role: "admin" });

    describe("canView", () => {
      it("should allow public note to anyone", () => {
        const publicNote = { visibility: "public" };
        expect(alice.canView(publicNote).allowed).toBe(true);
        expect(bob.canView(publicNote).allowed).toBe(true);
        expect(anonymous.canView(publicNote).allowed).toBe(true);
      });

      it("should allow unlisted note to anyone", () => {
        const unlistedNote = { visibility: "unlisted" };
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
        const publicNote = { visibility: "public" };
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
});
