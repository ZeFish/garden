
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import Garden from "../Garden";
import Root from "../Root";
import Author from "../Author";
import type { APIContext } from "astro";

describe("Garden.resolve", () => {
  let mockRoot: any;
  let mockDb: any;

  beforeEach(() => {
    mockDb = {};
    mockRoot = {
      db: mockDb,
      visitor: { canView: vi.fn() },
      url: new URL("https://standard.garden"),
    } as any;

    // Reset spies
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should return commons garden for standard domain", async () => {
    mockRoot.url = new URL("https://standard.garden");

    const garden = await Garden.resolve(mockRoot);

    expect(garden.type).toBe("commons");
    expect(garden.owner).toBeNull();
  });

  it("should return commons garden for standard domain alias (stdn.gd)", async () => {
    mockRoot.url = new URL("https://stdn.gd");

    const garden = await Garden.resolve(mockRoot);

    expect(garden.type).toBe("commons");
    expect(garden.owner).toBeNull();
  });

  it("should return commons garden for localhost", async () => {
    mockRoot.url = new URL("http://localhost:4321");

    const garden = await Garden.resolve(mockRoot);

    expect(garden.type).toBe("commons");
    expect(garden.owner).toBeNull();
  });

  it("should return user garden for custom domain if author found", async () => {
    mockRoot.url = new URL("https://custom.com");

    const mockAuthor = new Author(mockRoot, { id: 123, username: "customUser" } as any);
    vi.spyOn(Author, "findByCustomDomain").mockResolvedValue(mockAuthor);

    const garden = await Garden.resolve(mockRoot);

    expect(garden.type).toBe("user");
    expect(garden.owner).toBe(mockAuthor);
    expect(Author.findByCustomDomain).toHaveBeenCalledWith(mockRoot, "custom.com");
  });

  it("should return commons garden for custom domain if author NOT found", async () => {
    mockRoot.url = new URL("https://unknown.com");

    vi.spyOn(Author, "findByCustomDomain").mockResolvedValue(null);

    const garden = await Garden.resolve(mockRoot);

    expect(garden.type).toBe("commons");
    expect(garden.owner).toBeNull();
    expect(Author.findByCustomDomain).toHaveBeenCalledWith(mockRoot, "unknown.com");
  });

  it("should return user garden for subdomain on standard domain (alice.standard.garden)", async () => {
    mockRoot.url = new URL("https://alice.standard.garden");

    const mockAuthor = new Author(mockRoot, { id: 456, username: "alice" } as any);
    vi.spyOn(Author, "findByUsername").mockResolvedValue(mockAuthor);

    const garden = await Garden.resolve(mockRoot);

    expect(garden.type).toBe("user");
    expect(garden.owner).toBe(mockAuthor);
    expect(Author.findByUsername).toHaveBeenCalledWith(mockRoot, "alice");
  });

  it("should return commons garden for 'www' subdomain on standard domain", async () => {
    mockRoot.url = new URL("https://www.standard.garden");

    vi.spyOn(Author, "findByUsername");

    const garden = await Garden.resolve(mockRoot);

    expect(garden.type).toBe("commons");
    expect(garden.owner).toBeNull();
  });

  it("should return commons garden if subdomain user not found", async () => {
    mockRoot.url = new URL("https://bob.standard.garden");

    vi.spyOn(Author, "findByUsername").mockResolvedValue(null);

    const garden = await Garden.resolve(mockRoot);

    expect(garden.type).toBe("commons");
    expect(garden.owner).toBeNull();
    expect(Author.findByUsername).toHaveBeenCalledWith(mockRoot, "bob");
  });

  it("should handle subdomain on alternate standard domain (alice.stdn.gd)", async () => {
    mockRoot.url = new URL("https://alice.stdn.gd");

    const mockAuthor = new Author(mockRoot, { id: 456, username: "alice" } as any);
    vi.spyOn(Author, "findByUsername").mockResolvedValue(mockAuthor);

    const garden = await Garden.resolve(mockRoot);

    expect(garden.type).toBe("user");
    expect(garden.owner).toBe(mockAuthor);
    expect(Author.findByUsername).toHaveBeenCalledWith(mockRoot, "alice");
  });
});
