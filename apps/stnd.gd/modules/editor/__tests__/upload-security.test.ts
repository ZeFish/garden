import { describe, it, expect, vi } from "vitest";
import { actions as uploadActions } from "../actions";

describe("Editor uploadImage — Security & Protections", () => {
  it("rejects SVG files containing executable script tags", async () => {
    const maliciousSvg = '<svg><script>alert("XSS")</script></svg>';
    const file = new File([maliciousSvg], "attack.svg", { type: "image/svg+xml" });

    const mockContext = {
      locals: {
        root: {
          db: {
            prepare: vi.fn().mockReturnValue({
              bind: vi.fn().mockReturnValue({
                first: vi.fn().mockResolvedValue({ count: 1 }),
              }),
            }),
          },
          bucket: { head: vi.fn().mockResolvedValue(null) },
          user: { raw: { id: "user_123" } },
        },
      },
      request: {
        headers: new Headers({ "cf-connecting-ip": "198.51.100.1" }),
      },
    };

    await expect(
      (uploadActions.uploadImage as any).handler(
        { file, noteId: "note_123" },
        mockContext
      )
    ).rejects.toThrow(/potentially dangerous script content/);
  });

  it("rejects SVG files containing event handlers like onload", async () => {
    const maliciousSvg = '<svg onload="alert(1)"></svg>';
    const file = new File([maliciousSvg], "attack.svg", { type: "image/svg+xml" });

    const mockContext = {
      locals: {
        root: {
          db: {
            prepare: vi.fn().mockReturnValue({
              bind: vi.fn().mockReturnValue({
                first: vi.fn().mockResolvedValue({ count: 1 }),
              }),
            }),
          },
          bucket: { head: vi.fn().mockResolvedValue(null) },
          user: { raw: { id: "user_123" } },
        },
      },
      request: {
        headers: new Headers({ "cf-connecting-ip": "198.51.100.1" }),
      },
    };

    await expect(
      (uploadActions.uploadImage as any).handler(
        { file, noteId: "note_123" },
        mockContext
      )
    ).rejects.toThrow(/potentially dangerous script content/);
  });

  it("enforces upload rate limit", async () => {
    const file = new File(["valid image"], "photo.png", { type: "image/png" });

    const mockContext = {
      locals: {
        root: {
          db: {
            prepare: vi.fn().mockReturnValue({
              bind: vi.fn().mockReturnValue({
                first: vi.fn().mockResolvedValue({ count: 100 }), // Exceeded limit of 30
              }),
            }),
          },
          bucket: { head: vi.fn().mockResolvedValue(null) },
          user: { raw: { id: "user_123" } },
        },
      },
      request: {
        headers: new Headers({ "cf-connecting-ip": "198.51.100.1" }),
      },
    };

    await expect(
      (uploadActions.uploadImage as any).handler(
        { file, noteId: "note_123" },
        mockContext
      )
    ).rejects.toThrow(/Upload rate limit exceeded/);
  });
});
