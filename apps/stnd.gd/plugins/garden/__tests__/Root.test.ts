/**
 * Tests for Root - The Factory of Worlds
 *
 * "Every request creates a world."
 */

import { describe, it, expect, beforeEach, vi } from "vitest";

const cfEnvHolder = vi.hoisted(() => ({ env: undefined as any }));
vi.mock("cloudflare:workers", () => ({
  get env() {
    return cfEnvHolder.env;
  },
}));

import Root from "../Root";
import Garden from "../Garden";
import Visitor from "../Visitor";
import Author from "../Author";

describe("Root - The Factory", () => {
  let mockContext: any;
  let mockDb: any;
  let mockBucket: any;
  let mockEnv: any;

  beforeEach(() => {
    // Mock D1 database chain
    const chain = {
      bind: vi.fn().mockReturnThis(),
      first: vi.fn(),
      all: vi.fn(),
      run: vi.fn(),
    };

    mockDb = {
      prepare: vi.fn().mockReturnValue(chain),
      batch: vi.fn(),
    };

    mockBucket = {
      put: vi.fn(),
      get: vi.fn(),
      delete: vi.fn(),
    };

    mockEnv = {
      DB: mockDb,
      GARDEN_BUCKET: mockBucket,
      AI: undefined,
      VECTORIZE: undefined,
      JWT_SECRET: "test-secret-key",
    };

    cfEnvHolder.env = mockEnv;

    // Mock Astro context
    mockContext = {
      request: new Request("https://standard.garden/test"),
      cookies: {
        get: vi.fn(() => ({ value: undefined })),
        set: vi.fn(),
      },
      locals: {},
      url: new URL("https://standard.garden/test"),
    };
  });

  describe("Root.create()", () => {
    it("should create a complete world state", async () => {
      // Mock visitor resolution
      vi.spyOn(Visitor, "fromUrl").mockResolvedValue(
        new Visitor({
          id: 1,
          username: "anonymous",
          tier: "anonymous",
          isAnonymous: true,
        }),
      );

      const world = await Root.enter(mockContext);

      expect(world).toBeDefined();
      expect(world.garden).toBeInstanceOf(Garden);
      expect(world.visitor).toBeInstanceOf(Visitor);
      expect(world.author).toBeNull(); // No custom domain
    });

    it("should create anonymous visitor by default", async () => {
      vi.spyOn(Visitor, "fromUrl").mockResolvedValue(Visitor.anonymous());

      const world = await Root.enter(mockContext);

      expect(world.visitor.raw.isAnonymous).toBe(true);
      expect(world.visitor.raw.id).toBe(1); // ANONYMOUS_ID
    });

    it("should resolve author on custom domain", async () => {
      // Update context to custom domain
      mockContext.request = new Request("https://alice.com/test");
      mockContext.url = new URL("https://alice.com/test");

      const mockAuthor = new Author(null as any, {
        id: 2,
        username: "alice",
        email: "alice@example.com",
        tier: "paid",
        created_at: "2024-01-01",
        updated_at: "2024-01-01",
      });

      vi.spyOn(Visitor, "fromUrl").mockResolvedValue(Visitor.anonymous());
      vi.spyOn(Author, "findByCustomDomain").mockResolvedValue(mockAuthor);

      const world = await Root.enter(mockContext);

      expect(world.author).toBeDefined();
      expect(world.author?.raw.username).toBe("alice");
      expect(world.garden.author).toBe(world.author);
    });

    it("should throw if environment not available", async () => {
      cfEnvHolder.env = undefined;

      await expect(Root.enter(mockContext)).rejects.toThrow(
        "Runtime environment not available",
      );
    });

    it("should propagate custom domain resolution errors", async () => {
      mockContext.request = new Request("https://alice.com/test");
      mockContext.url = new URL("https://alice.com/test");

      vi.spyOn(Visitor, "fromUrl").mockResolvedValue(Visitor.anonymous());
      vi.spyOn(Author, "findByCustomDomain").mockRejectedValue(
        new Error("DB error"),
      );

      // Should propagate the error up
      await expect(Root.enter(mockContext)).rejects.toThrow("DB error");
    });
  });

  describe("Root.global()", () => {
    it("should create a global garden without owner", async () => {
      const services = {
        db: mockDb,
        bucket: mockBucket,
        ai: undefined,
        vectorize: undefined,
        env: mockEnv,
      };

      const world = await Root.global(services);

      expect(world.garden).toBeInstanceOf(Garden);
      expect(world.visitor.raw.isAnonymous).toBe(true);
      expect(world.author).toBeNull();
    });
  });

  describe("Root.personal()", () => {
    it("should create a personal garden for specific user", async () => {
      const visitor = new Visitor({
        id: 2,
        username: "alice",
        email: "alice@example.com",
      });

      const author = new Author(null as any, {
        id: 2,
        username: "alice",
        email: "alice@example.com",
        tier: "paid",
        created_at: "2024-01-01",
        updated_at: "2024-01-01",
      });

      const services = {
        db: mockDb,
        bucket: mockBucket,
      };

      const world = await Root.personal(services, visitor, author);

      expect(world.garden).toBeInstanceOf(Garden);
      expect(world.visitor).toBe(visitor);
      expect(world.author).toBe(author);
      expect(world.garden.author).toBe(author);
    });
  });

  describe("World State", () => {
    it("should provide consistent world state", async () => {
      vi.spyOn(Visitor, "fromUrl").mockResolvedValue(
        new Visitor({
          id: 2,
          username: "bob",
          email: "bob@example.com",
        }),
      );

      const world = await Root.enter(mockContext);

      // Visitor should be accessible through garden
      expect(world.garden.visitor).toBe(world.visitor);

      // Both should reference the same visitor
      expect(world.garden.visitor.raw.id).toBe(world.visitor.raw.id);
    });

    it("should distinguish visitor from author", async () => {
      // Alice (authenticated visitor) viewing Bob's garden
      mockContext.request = new Request("https://bob.com/note");
      mockContext.url = new URL("https://bob.com/note");

      const aliceVisitor = new Visitor({
        id: 2,
        username: "alice",
        email: "alice@example.com",
      });

      const bobAuthor = new Author(null as any, {
        id: 3,
        username: "bob",
        email: "bob@example.com",
        tier: "paid",
        created_at: "2024-01-01",
        updated_at: "2024-01-01",
      });

      vi.spyOn(Visitor, "fromUrl").mockResolvedValue(aliceVisitor);
      vi.spyOn(Author, "findByCustomDomain").mockResolvedValue(bobAuthor);

      const world = await Root.enter(mockContext);

      // Visitor and Author should be different people
      expect(world.visitor.raw.id).toBe(2); // Alice
      expect(world.author?.raw.id).toBe(3); // Bob
      expect(world.visitor).not.toBe(world.author);
    });
  });
});
