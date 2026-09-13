import { describe, it, expect } from "vitest";
import { isPublishLive } from "../publish";

describe("isPublishLive", () => {
  const fixedNow = new Date("2026-09-13T12:00:00Z");

  it("treats `false` as not live", () => {
    expect(isPublishLive(false, fixedNow)).toBe(false);
  });

  it("treats missing/undefined as not live", () => {
    expect(isPublishLive(undefined, fixedNow)).toBe(false);
  });

  it("treats null as not live", () => {
    expect(isPublishLive(null, fixedNow)).toBe(false);
  });

  it("treats an empty string as not live", () => {
    expect(isPublishLive("", fixedNow)).toBe(false);
  });

  it("treats `true` as live", () => {
    expect(isPublishLive(true, fixedNow)).toBe(true);
  });

  it("treats a past date as live", () => {
    expect(isPublishLive("2026-08-06", fixedNow)).toBe(true);
  });

  it("treats today's date as live", () => {
    expect(isPublishLive("2026-09-13", fixedNow)).toBe(true);
  });

  it("treats a future date as not live", () => {
    expect(isPublishLive("2026-09-14", fixedNow)).toBe(false);
  });

  it("compares by calendar date only, ignoring time-of-day", () => {
    // "now" is noon UTC on the 13th — a publish date of the 13th with a
    // later clock time is still "today", not "later today, not yet".
    expect(isPublishLive("2026-09-13T23:00:00Z", fixedNow)).toBe(true);
  });

  it("treats an unparseable string as not live and does not throw", () => {
    expect(() => isPublishLive("not-a-date", fixedNow)).not.toThrow();
    expect(isPublishLive("not-a-date", fixedNow)).toBe(false);
  });

  it("treats an unrecognized type (e.g. a number) as not live and does not throw", () => {
    expect(() => isPublishLive(42, fixedNow)).not.toThrow();
    expect(isPublishLive(42, fixedNow)).toBe(false);
  });
});
