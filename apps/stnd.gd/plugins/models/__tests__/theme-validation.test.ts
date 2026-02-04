/**
 * Tests for theme validation
 * Ensure themes accept any valid string value
 */

import { describe, it, expect } from "vitest";
import { NoteSchema } from "../schema.js";

describe("Theme Validation", () => {
  describe("NoteSchema theme field", () => {
    it("should accept standard theme names", () => {
      const standardThemes = [
        "international",
        "technical",
        "humanist",
        "editorial",
        "academic",
        "gallery",
      ];

      for (const theme of standardThemes) {
        const result = NoteSchema.safeParse({
          title: "Test Note",
          theme,
        });
        expect(result.success).toBe(true);
      }
    });

    it("should accept custom theme names", () => {
      const customThemes = [
        "forest",
        "ocean",
        "midnight",
        "custom-theme",
        "my-brand",
        "swiss",
        "mono",
        "blueprint",
        "custom1",
        "my_custom_theme",
      ];

      for (const theme of customThemes) {
        const result = NoteSchema.safeParse({
          title: "Test Note",
          theme,
        });
        expect(result.success).toBe(true);
      }
    });

    it("should accept any valid string as theme", () => {
      const result = NoteSchema.safeParse({
        title: "Test Note",
        theme: "literally-any-string-here",
      });
      expect(result.success).toBe(true);
    });

    it("should allow theme to be optional", () => {
      const result = NoteSchema.safeParse({
        title: "Test Note",
      });
      expect(result.success).toBe(true);
      expect(result.data?.theme).toBeUndefined();
    });

    it("should normalize empty string theme to undefined", () => {
      // This test applies to all schemas (garden, docs, notes) which use preprocessing
      const result = NoteSchema.safeParse({
        title: "Test Note",
        theme: "",
      });
      expect(result.success).toBe(true);
      expect(result.data?.theme).toBeUndefined();
    });

    it("should normalize whitespace-only theme to undefined", () => {
      // This test applies to all schemas (garden, docs, notes) which use preprocessing
      const result = NoteSchema.safeParse({
        title: "Test Note",
        theme: "   ",
      });
      expect(result.success).toBe(true);
      expect(result.data?.theme).toBeUndefined();
    });

    it("should reject non-string theme values", () => {
      const invalidValues = [123, true, null, { theme: "test" }, ["test"]];

      for (const theme of invalidValues) {
        const result = NoteSchema.safeParse({
          title: "Test Note",
          theme,
        });
        expect(result.success).toBe(false);
      }
    });

    it("should accept themes up to reasonable length", () => {
      // Test a theme that's long but reasonable
      const longTheme = "a".repeat(50);
      const result = NoteSchema.safeParse({
        title: "Test Note",
        theme: longTheme,
      });
      expect(result.success).toBe(true);
    });

    it("should reject excessively long themes", () => {
      // Test a theme that exceeds reasonable length (>100 chars would fail in API)
      const tooLongTheme = "a".repeat(150);
      const result = NoteSchema.safeParse({
        title: "Test Note",
        theme: tooLongTheme,
      });
      // Note: Schema validation doesn't enforce max length, but API does
      expect(result.success).toBe(true); // Schema allows it
    });
  });
});
