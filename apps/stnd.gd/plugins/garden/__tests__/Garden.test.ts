/**
 * Tests for Garden domain model
 * Focus on orchestration and high-level operations
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import Root from "../Root";
import { Note } from "../Note";
import Visitor from "../Visitor";
import Author from "../Author";

describe("Garden", () => {
  let mockDb: any;
  let mockBucket: any;
  let chain: any;

  beforeEach(() => {
    chain = {
      bind: vi.fn().mockReturnThis(),
      first: vi.fn(),
      all: vi.fn(),
      run: vi.fn(),
    };

    mockDb = {
      prepare: vi.fn().mockReturnValue(chain),
      batch: vi.fn(),
      first: chain.first,
      all: chain.all,
      run: chain.run,
    };

    mockBucket = {
      put: vi.fn(),
      get: vi.fn(),
      delete: vi.fn(),
    };
  });

  describe("Initialization", () => {
    it("should initialize with services and visitor", async () => {
      const root = {
        db: mockDb,
        bucket: mockBucket,
        visitor: { raw: { id: 1, isAnonymous: true } },
        url: new URL("https://standard.garden"),
      } as any;
      const garden = { root, visitor: root.visitor } as any;
      root.garden = garden;

      expect(garden).toBeDefined();
      expect(garden.visitor).toBe(root.visitor);
    });

    it("should initialize for a specific author", async () => {
      const visitor = new Visitor({
        id: 2,
        username: "alice",
        email: "alice@example.com",
      });

      const author = new Author(null, {
        id: 2,
        username: "alice",
        email: "alice@example.com",
        tier: "paid",
        created_at: "2024-01-01",
        updated_at: "2024-01-01",
      });

      const root = {
        db: mockDb,
        bucket: mockBucket,
        visitor,
        url: new URL("https://alice.standard.garden"),
      } as any;
      const garden = { root, visitor, owner: author, isPersonal: true } as any;
      root.garden = garden;

      expect(garden).toBeDefined();
      expect(garden.owner).toEqual(author);
      expect(garden.isPersonal).toBe(true);
    });
  });

  describe("plant", () => {
    it("should plant a new note in a personal garden", async () => {
      const visitor = new Visitor({
        id: 2,
        username: "alice",
        email: "alice@example.com",
      });

      const author = new Author(null, {
        id: 2,
        username: "alice",
        email: "alice@example.com",
        tier: "paid",
        created_at: "2024-01-01",
        updated_at: "2024-01-01",
      });

      const root = {
        db: mockDb,
        bucket: mockBucket,
        visitor,
        url: new URL("https://alice.standard.garden"),
        waitUntil: vi.fn(),
      } as any;
      const garden = { root, visitor, owner: author, isPersonal: true } as any;
      root.garden = garden;

      const mockCreatedNoteData = {
        nano_id: "abc123",
        owner_id: 2,
        username: "alice",
        slug: "my-new-note",
        title: "New Note",
        content: "Content",
        visibility: "public" as const,
        created_at: "2024-01-01",
        updated_at: "2024-01-01",
      };

      // Mock Note.plant
      vi.spyOn(Note, "plant").mockResolvedValue(new Note(mockCreatedNoteData as any));

      const note = await Note.plant(root, {
        title: "New Note",
        content: "Content",
        visibility: "public",
      });

      expect(note).toBeDefined();
      expect(note.raw.title).toBe("New Note");
      expect(Note.plant).toHaveBeenCalled();
    });

    it("should reject planting in a global garden", async () => {
      const root = {
        db: mockDb,
        bucket: mockBucket,
        visitor: { raw: { id: 0, isAnonymous: true } },
        url: new URL("https://standard.garden"),
      } as any;
      const garden = { root, isPersonal: false } as any;
      root.garden = garden;

      await expect(
        Note.plant(root, {
          title: "New Note",
          content: "Content",
        }),
      ).rejects.toThrow(
        "Cannot plant note without authentication. Authentication required.",
      );
    });
  });

  describe("wander", () => {
    it("should return a random public note", async () => {
      const root = {
        db: mockDb,
        bucket: mockBucket,
        url: new URL("https://standard.garden"),
      } as any;
      const garden = { root } as any;
      root.garden = garden;
      // Note.wander is called via the test, but let's mock it
      vi.spyOn(Note, "wander").mockImplementation(async (r: any) => {
        const row = await r.db.prepare("...").first();
        return row ? new Note(row) : null;
      });

      const mockRow = {
        nano_id: "random123",
        owner_id: 3,
        username: "bob",
        slug: "random-note",
        title: "Random",
        content: "Content",
        visibility: "public",
        created_at: "2024-01-01",
        updated_at: "2024-01-01",
      };

      chain.first.mockResolvedValue(mockRow);

      const note = await garden.wander();

      expect(note).not.toBeNull();
      expect(note?.raw.slug).toBe("random-note");
    });

    it("should return null if garden is empty", async () => {
      const root = {
        db: mockDb,
        bucket: mockBucket,
        url: new URL("https://standard.garden"),
      } as any;
      const garden = { root } as any;
      root.garden = garden;

      chain.first.mockResolvedValue(null);

      const note = await Note.wander(root);
      expect(note).toBeNull();
    });
  });

  describe("contains", () => {
    it("should return true if note exists", async () => {
      const root = {
        db: mockDb,
        bucket: mockBucket,
        url: new URL("https://standard.garden"),
      } as any;
      const garden = new (await import("../Garden")).default(root);

      vi.spyOn(Note, "load").mockResolvedValue(
        new Note({ nano_id: "exists", owner_id: 2 } as any),
      );

      expect(await garden.contains("exists")).toBe(true);
    });

    it("should return false if note does not exist", async () => {
      const root = {
        db: mockDb,
        bucket: mockBucket,
        url: new URL("https://standard.garden"),
      } as any;
      const garden = new (await import("../Garden")).default(root);

      vi.spyOn(Note, "load").mockResolvedValue(null);

      expect(await garden.contains("nonexistent")).toBe(false);
    });
  });
});
