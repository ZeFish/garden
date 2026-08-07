/**
 * A garden note's display date can be a scheduled `publish:` date in the
 * future (deliberate release scheduling, see the `publish:` convention).
 * `timeAgo` used to clamp the negative diff to 0 and report "just now" for
 * any such note, however far out its actual schedule — this is what showed
 * on francisfontaine.com for notes scheduled months ahead.
 */

import { describe, it, expect } from "vitest";
import { timeAgo } from "../utils.js";

describe("timeAgo", () => {
  it("still reports the past as before", () => {
    expect(timeAgo(new Date(Date.now() - 30_000))).toBe("just now");
    expect(timeAgo(new Date(Date.now() - 5 * 60_000))).toBe("5m ago");
    expect(timeAgo(new Date(Date.now() - 3 * 3_600_000))).toBe("3h ago");
    expect(timeAgo(new Date(Date.now() - 10 * 86_400_000))).toBe("10d ago");
  });

  it("mirrors the same granularity for a future timestamp", () => {
    expect(timeAgo(new Date(Date.now() + 30_000))).toBe("just now");
    expect(timeAgo(new Date(Date.now() + 5 * 60_000))).toBe("in 5m");
    expect(timeAgo(new Date(Date.now() + 3 * 3_600_000))).toBe("in 3h");
    expect(timeAgo(new Date(Date.now() + 10 * 86_400_000))).toBe("in 10d");
  });

  it("falls back to a plain date beyond maxDays, past or future", () => {
    const past = new Date(Date.now() - 40 * 86_400_000);
    const future = new Date(Date.now() + 40 * 86_400_000);
    expect(timeAgo(past)).toBe(past.toLocaleDateString());
    expect(timeAgo(future)).toBe(future.toLocaleDateString());
  });

  it("never reports a months-out scheduled date as just now", () => {
    const twoMonthsOut = new Date(Date.now() + 60 * 86_400_000);
    expect(timeAgo(twoMonthsOut)).not.toBe("just now");
  });
});
