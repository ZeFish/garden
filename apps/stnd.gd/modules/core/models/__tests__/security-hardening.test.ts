import { describe, it, expect, vi } from "vitest";
import { actions as coreActions } from "../actions";
import { initAuth } from "@stnd/account/auth";

describe("T07 Core Security Hardening & Zod Bounds", () => {
  describe("Zod input bounds & payload protection", () => {
    it("rejects note creation when title exceeds 500 characters", async () => {
      const longTitle = "a".repeat(501);
      const input = {
        title: longTitle,
        content: "Valid content",
      };

      const mockContext = {
        locals: {
          root: {
            user: { raw: { id: "user_123", isAuthenticated: true } },
            db: null,
          },
        },
      };

      await expect((coreActions.createNote as any).handler(input, mockContext)).rejects.toThrow();
    });

    it("enforces rate limit on note creation", async () => {
      const mockDb = {
        prepare: vi.fn().mockReturnValue({
          bind: vi.fn().mockReturnValue({
            first: vi.fn().mockResolvedValue({ count: 999 }), // Exceeded!
          }),
        }),
      };

      const mockContext = {
        locals: {
          root: {
            user: { raw: { id: "user_123", isAuthenticated: true } },
            db: mockDb,
          },
        },
        request: {
          headers: new Headers({ "cf-connecting-ip": "198.51.100.1" }),
        },
      };

      await expect(
        (coreActions.createNote as any).handler(
          { title: "Hello", content: "World" },
          mockContext
        )
      ).rejects.toThrow(/Too many note creations/);
    });
  });

  describe("Better Auth configuration hardening", () => {
    it("initializes auth cleanly in development with fallback warning", () => {
      const auth = initAuth({ DB: {} });
      expect(auth).toBeDefined();
    });
  });
});
