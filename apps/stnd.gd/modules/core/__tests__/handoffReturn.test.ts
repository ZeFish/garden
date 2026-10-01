import { describe, it, expect } from "vitest";
import { isHandoffPath } from "../client/handoff-return.js";

describe("handoff return path", () => {
  it("accepts only a /handoff?… path on the commons", () => {
    expect(isHandoffPath("/handoff?to=francisfontaine.com&next=%2Fabout")).toBe(true);
  });

  it("refuses anything else, so a crafted ?then= can't steer the browser", () => {
    for (const bad of [
      "https://evil.example/handoff?to=x",
      "//evil.example/handoff?to=x",
      "/handoff",
      "/handoff/receive?token=abc",
      "/handoff?to=x#frag",
      "/other?x=1",
      "/handoff?next=//evil.example",
      "",
      null,
      undefined,
      42,
    ]) {
      expect(isHandoffPath(bad as any), String(bad)).toBe(false);
    }
  });
});
