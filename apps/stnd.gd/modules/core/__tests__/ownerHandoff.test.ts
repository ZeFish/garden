import { describe, it, expect, vi, afterEach } from "vitest";
import {
  handoffSecret,
  safeNextPath,
  signClaim,
  verifyClaim,
} from "../models/ownerHandoff";

const secret = "test-secret:owner-handoff";
const expected = { purpose: "handoff" as const, aud: "francisfontaine.com", sub: "user-1" };
const mint = (over: Partial<typeof expected> = {}, ttl = 60, s = secret) =>
  signClaim({ ...expected, ...over }, ttl, s);

afterEach(() => vi.useRealTimers());

describe("owner handoff claims", () => {
  it("accepts a fresh claim for the right host, owner and purpose", async () => {
    expect(await verifyClaim(await mint(), secret, expected)).toBe(true);
  });

  it("rejects a claim bound to another host", async () => {
    const token = await mint({ aud: "evil.example" });
    expect(await verifyClaim(token, secret, expected)).toBe(false);
  });

  it("rejects a claim for another owner", async () => {
    expect(await verifyClaim(await mint({ sub: "user-2" }), secret, expected)).toBe(false);
  });

  it("does not let an owner cookie stand in for a handoff token (purpose)", async () => {
    expect(await verifyClaim(await mint({ purpose: "owner" }), secret, expected)).toBe(false);
  });

  it("rejects an expired claim", async () => {
    vi.useFakeTimers();
    const token = await mint({}, 60);
    vi.setSystemTime(Date.now() + 61_000);
    expect(await verifyClaim(token, secret, expected)).toBe(false);
  });

  it("rejects a token signed with another secret", async () => {
    expect(await verifyClaim(await mint({}, 60, "other:owner-handoff"), secret, expected)).toBe(false);
  });

  it("rejects a tampered payload and malformed tokens", async () => {
    const [body, sig] = (await mint()).split(".");
    const forged = btoa(JSON.stringify({ ...expected, sub: "user-2", exp: 9e9 }))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect(await verifyClaim(`${forged}.${sig}`, secret, expected)).toBe(false);
    for (const bad of [undefined, null, "", "abc", `${body}`, `${body}.${sig}.x`, "!!.!!"]) {
      expect(await verifyClaim(bad as any, secret, expected)).toBe(false);
    }
  });
});

describe("safeNextPath", () => {
  it("keeps same-origin paths", () => {
    expect(safeNextPath("/")).toBe("/");
    expect(safeNextPath("/about?x=1#y")).toBe("/about?x=1#y");
  });

  it("refuses anything that could leave the origin", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "evil", "", null, undefined, "/a\nb"]) {
      expect(safeNextPath(bad as any), String(bad)).toBe("/");
    }
  });
});

describe("handoffSecret", () => {
  it("is derived from the account secret with a context suffix", () => {
    expect(handoffSecret({ BETTER_AUTH_SECRET: "s" })).toBe("s:owner-handoff");
    expect(handoffSecret({ JWT_SECRET: "j" })).toBe("j:owner-handoff");
  });
});
