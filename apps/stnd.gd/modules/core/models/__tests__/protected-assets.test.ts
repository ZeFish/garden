import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  assetExpiry,
  parseSignedAssetPath,
  signAssetPath,
  verifyAssetSignature,
} from "../notePassword";
import {
  clearProtectedAssetCache,
  decideAssetAccess,
  protectedFileNames,
  signProtectedAssets,
} from "../protectedAssets";

const env = { BETTER_AUTH_SECRET: "s3cret" };
const SECRET = "s3cret:note-gate";

/** A database whose protected notes of user u1 mention one file. */
function dbWith(contents: string[]) {
  const all = vi.fn().mockResolvedValue({ results: contents.map((content) => ({ content })) });
  return { prepare: vi.fn().mockReturnValue({ bind: vi.fn().mockReturnValue({ all }) }), all };
}
const PROTECTED = "![gallery](https://standard.garden/cdn/u1/attachments/aaa111.jpg)\n\n![](/cdn/u1/attachments/bbb222.png)";

beforeEach(() => clearProtectedAssetCache());

describe("signed asset paths", () => {
  it("round-trips, binds to the file, and expires", async () => {
    const path = await signAssetPath(SECRET, "u1/attachments/aaa111.jpg");
    expect(path.startsWith("/cdn/_s/")).toBe(true);
    const parsed = parseSignedAssetPath(path.replace("/cdn/", ""))!;
    expect(parsed.key).toBe("u1/attachments/aaa111.jpg");
    expect(await verifyAssetSignature(SECRET, parsed.key, parsed.exp, parsed.sig)).toBe(true);
    expect(await verifyAssetSignature(SECRET, "u1/attachments/other.jpg", parsed.exp, parsed.sig)).toBe(false);
    expect(await verifyAssetSignature("other", parsed.key, parsed.exp, parsed.sig)).toBe(false);
    expect(await verifyAssetSignature(null, parsed.key, parsed.exp, parsed.sig)).toBe(false);
    expect(await verifyAssetSignature(SECRET, parsed.key, parsed.exp, parsed.sig, (parsed.exp + 1) * 1000)).toBe(false);
  });

  it("lives 12 to 18 hours, so the same URL is reused within a window", () => {
    const t = Date.UTC(2026, 9, 5, 10, 0, 0);
    const life = assetExpiry(t) - t / 1000;
    expect(life).toBeGreaterThanOrEqual(12 * 3600);
    expect(life).toBeLessThanOrEqual(18 * 3600);
    expect(assetExpiry(t)).toBe(assetExpiry(t + 60_000));
  });

  it("signatures are URL-safe: no slash, plus or equals, whatever the key (it travels in a path)", async () => {
    for (let i = 0; i < 200; i++) {
      const path = await signAssetPath(SECRET, `user-${i}/attachments/file-${i}.jpg`);
      const parsed = parseSignedAssetPath(path.replace("/cdn/", ""));
      expect(parsed, path).not.toBeNull();
      expect(parsed!.sig).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(parsed!.key).toBe(`user-${i}/attachments/file-${i}.jpg`);
    }
  });

  it("does not parse an ordinary path", () => {
    expect(parseSignedAssetPath("u1/attachments/aaa111.jpg")).toBeNull();
  });
});

describe("which files are protected", () => {
  it("collects the files a protected note refers to, absolute or relative", async () => {
    const names = await protectedFileNames(dbWith([PROTECTED]), "u1");
    expect([...names].sort()).toEqual(["aaa111.jpg", "bbb222.png"]);
  });

  it("fails open when the database errors, rather than taking every image down", async () => {
    const db = { prepare: () => ({ bind: () => ({ all: () => Promise.reject(new Error("D1 down")) }) }) };
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await protectedFileNames(db, "u1")).size).toBe(0);
  });
});

describe("signing the pictures of an authorised page", () => {
  it("signs only the protected files, inside the resizing URLs too", async () => {
    const html =
      '<img src="/cdn-cgi/image/format=auto,width=800/https://standard.garden/cdn/u1/attachments/aaa111.jpg" srcset="/cdn-cgi/image/width=400/https://standard.garden/cdn/u1/attachments/aaa111.jpg 400w, /cdn-cgi/image/width=800/https://standard.garden/cdn/u1/attachments/aaa111.jpg 800w">' +
      '<img src="/cdn/u1/attachments/public999.jpg">';
    const out = await signProtectedAssets(html, { db: dbWith([PROTECTED]), env });
    expect(out).not.toContain("/cdn/u1/attachments/aaa111.jpg");
    expect(out.match(/\/cdn\/_s\/\d+\.[^/]+\/u1\/attachments\/aaa111\.jpg/g)?.length).toBe(3);
    expect(out).toContain('src="/cdn/u1/attachments/public999.jpg"');
  });

  it("leaves a page alone when its owner has no protected note", async () => {
    const html = '<img src="/cdn/u1/attachments/aaa111.jpg">';
    expect(await signProtectedAssets(html, { db: dbWith([]), env })).toBe(html);
  });
});

describe("serving a file", () => {
  it("refuses a protected file without a signature, serves it with a valid one", async () => {
    const db = dbWith([PROTECTED]);
    expect(await decideAssetAccess(db, env, "u1/attachments/aaa111.jpg")).toEqual({ allow: false });

    const signed = (await signAssetPath(SECRET, "u1/attachments/aaa111.jpg")).replace("/cdn/", "");
    expect(await decideAssetAccess(db, env, signed)).toEqual({ allow: true, key: "u1/attachments/aaa111.jpg", signed: true });

    const tampered = signed.replace("aaa111", "bbb222");
    expect(await decideAssetAccess(db, env, tampered)).toEqual({ allow: false });
  });

  it("serves ordinary files and one reference from a different owner untouched", async () => {
    const db = dbWith([PROTECTED]);
    expect(await decideAssetAccess(db, env, "u1/attachments/public999.jpg")).toEqual({ allow: true, key: "u1/attachments/public999.jpg", signed: false });
  });

  it("passes underscore and empty paths on, for the route's own guard to refuse", async () => {
    expect((await decideAssetAccess(dbWith([]), env, "_private/x")).allow).toBe(true);
  });
});
