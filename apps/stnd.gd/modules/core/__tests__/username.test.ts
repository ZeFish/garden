import { describe, it, expect } from "vitest";
import Author from "../models/Author";

describe("Author.validateUsername", () => {
  it("stores and compares one lowercase form", () => {
    expect(Author.validateUsername("Francis")).toBe("francis");
    expect(Author.validateUsername("  Ma_Rie-2 ")).toBe("ma_rie-2");
  });
  it("refuses the reserved names whatever their case", () => {
    for (const n of ["admin", "Admin", "STANDARD", "garden", "connect"]) {
      expect(() => Author.validateUsername(n)).toThrow(/reserved/);
    }
  });
  it("keeps the length and charset rules", () => {
    expect(() => Author.validateUsername("ab")).toThrow();
    expect(() => Author.validateUsername("a b c")).toThrow();
    expect(() => Author.validateUsername("é-é-é")).toThrow();
  });
});
