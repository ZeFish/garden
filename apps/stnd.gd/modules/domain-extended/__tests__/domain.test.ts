import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { actions } from "../actions";
import { createMockGarden } from "@modules/core/models/database.js";
import User from "@modules/core/models/User";
import Author from "@modules/core/models/Author";

describe("domain-extended actions tests", () => {
  let mockRoot: any;
  let mockFetch: any;

  beforeEach(() => {
    vi.restoreAllMocks();
    
    // Create a mock database that tracks queries or runs successfully
    const mockDb = {
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnValue({
          run: vi.fn().mockResolvedValue({ success: true }),
          first: vi.fn().mockResolvedValue(null),
        }),
        run: vi.fn().mockResolvedValue({ success: true }),
        first: vi.fn().mockResolvedValue(null),
      }),
    };

    const garden = createMockGarden({ db: mockDb });
    mockRoot = garden;
    mockRoot.root = mockRoot;
    
    // Define environment secrets
    mockRoot.env = {
      CLOUDFLARE_API_TOKEN: "mock-api-token",
      CLOUDFLARE_ZONE_ID: "mock-zone-id",
    };

    mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("getCustomDomain", () => {
    it("should require authentication", async () => {
      const context = { locals: { root: { user: null } } };
      await expect(
        // @ts-ignore
        actions.getCustomDomain.handler(undefined, context)
      ).rejects.toThrow("Auth required");
    });

    it("should return custom domain info for authenticated user", async () => {
      const user = new User({
        id: "1",
        username: "alice",
        custom_domain: "alice.com",
        custom_domain_verified: 0,
        custom_domain_verification_token: "REMOVED-SECRET",
      });
      mockRoot.user = user;

      const context = { locals: { root: mockRoot } };
      // @ts-ignore
      const result = await actions.getCustomDomain.handler(undefined, context);

      expect(result.success).toBe(true);
      expect(result.data.domain).toBe("alice.com");
      expect(result.data.verified).toBe(false);
      expect(result.data.verificationToken).toBe("REMOVED-SECRET");
    });
  });

  describe("setCustomDomain", () => {
    it("should require paying tier", async () => {
      const user = new User({ id: "1", username: "alice", tier: "free" });
      mockRoot.user = user;
      const context = { locals: { root: mockRoot } };

      await expect(
        // @ts-ignore
        actions.setCustomDomain.handler({ domain: "alice.com" }, context)
      ).rejects.toThrow("Paid feature only");
    });

    it("should register domain in DB and Cloudflare Custom Hostnames", async () => {
      const user = new User({ id: "1", username: "alice", tier: "paid" });
      mockRoot.user = user;
      const context = { locals: { root: mockRoot } };

      // Mock successful Cloudflare API response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, result: { id: "cf-hostname-id" } }),
      });

      // @ts-ignore
      const result = await actions.setCustomDomain.handler({ domain: "alice.com" }, context);

      expect(result.success).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        "https://api.cloudflare.com/client/v4/zones/mock-zone-id/custom_hostnames",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "Authorization": "Bearer mock-api-token",
          }),
          body: expect.stringContaining('"hostname":"alice.com"'),
        })
      );
    });

    it("should roll back database change if Cloudflare call fails", async () => {
      const user = new User({ id: "1", username: "alice", tier: "paid" });
      mockRoot.user = user;
      const context = { locals: { root: mockRoot } };

      // Mock failed Cloudflare API response
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ success: false, errors: [{ message: "Invalid domain" }] }),
      });

      const spyRemove = vi.spyOn(Author.prototype, "removeCustomDomain").mockResolvedValue();

      await expect(
        // @ts-ignore
        actions.setCustomDomain.handler({ domain: "alice.com" }, context)
      ).rejects.toThrow("Cloudflare provisioning failed: Cloudflare API error: Invalid domain");

      expect(spyRemove).toHaveBeenCalled();
    });
  });

  describe("verifyCustomDomain", () => {
    it("should skip DNS check in development mode and verify", async () => {
      const user = new User({
        id: "1",
        username: "alice",
        custom_domain: "alice.com",
        custom_domain_verification_token: "REMOVED-SECRET",
        custom_domain_verified: 0,
      });
      mockRoot.user = user;
      const context = { locals: { root: mockRoot } };

      // Disable Cloudflare token to trigger dev mode skip
      mockRoot.env.CLOUDFLARE_API_TOKEN = undefined;

      const spyVerify = vi.spyOn(Author.prototype, "verifyCustomDomain").mockResolvedValue(true);

      // @ts-ignore
      const result = await actions.verifyCustomDomain.handler(undefined, context);

      expect(result.success).toBe(true);
      expect(result.data.verified).toBe(true);
      expect(spyVerify).toHaveBeenCalled();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("should query DoH and throw error if TXT record is missing or incorrect in production", async () => {
      const user = new User({
        id: "1",
        username: "alice",
        custom_domain: "alice.com",
        custom_domain_verification_token: "REMOVED-SECRET",
        custom_domain_verified: 0,
      });
      mockRoot.user = user;
      const context = { locals: { root: mockRoot } };

      // Set environment to production (or simulate via API token present)
      process.env.NODE_ENV = "production";

      // Mock DNS query returning wrong token
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          Answer: [{ type: 16, data: '"wrong_token"' }],
        }),
      });

      await expect(
        // @ts-ignore
        actions.verifyCustomDomain.handler(undefined, context)
      ).rejects.toThrow("DNS verification failed: TXT record at stnd-verify.alice.com not found or incorrect.");

      expect(mockFetch).toHaveBeenCalledWith(
        "https://cloudflare-dns.com/dns-query?name=stnd-verify.alice.com&type=TXT",
        expect.any(Object)
      );

      // Restore env
      process.env.NODE_ENV = "test";
    });

    it("should query DoH and verify if TXT record matches in production", async () => {
      const user = new User({
        id: "1",
        username: "alice",
        custom_domain: "alice.com",
        custom_domain_verification_token: "REMOVED-SECRET",
        custom_domain_verified: 0,
      });
      mockRoot.user = user;
      const context = { locals: { root: mockRoot } };

      process.env.NODE_ENV = "production";

      // Mock DNS query returning correct token
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          Answer: [{ type: 16, data: '"REMOVED-SECRET"' }],
        }),
      });

      const spyVerify = vi.spyOn(Author.prototype, "verifyCustomDomain").mockResolvedValue(true);

      // @ts-ignore
      const result = await actions.verifyCustomDomain.handler(undefined, context);

      expect(result.success).toBe(true);
      expect(result.data.verified).toBe(true);
      expect(spyVerify).toHaveBeenCalled();

      process.env.NODE_ENV = "test";
    });
  });

  describe("removeCustomDomain", () => {
    it("should remove custom domain from database and delete from Cloudflare", async () => {
      const user = new User({
        id: "1",
        username: "alice",
        custom_domain: "alice.com",
      });
      mockRoot.user = user;
      const context = { locals: { root: mockRoot } };

      // Mock list custom hostnames (find hostname ID)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          result: [{ id: "cf-hostname-id-123" }],
        }),
      });

      // Mock delete custom hostname
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });

      const spyRemove = vi.spyOn(Author.prototype, "removeCustomDomain").mockResolvedValue();

      // @ts-ignore
      const result = await actions.removeCustomDomain.handler(undefined, context);

      expect(result.success).toBe(true);
      expect(mockFetch).toHaveBeenNthCalledWith(
        1,
        "https://api.cloudflare.com/client/v4/zones/mock-zone-id/custom_hostnames?hostname=alice.com",
        expect.any(Object)
      );
      expect(mockFetch).toHaveBeenNthCalledWith(
        2,
        "https://api.cloudflare.com/client/v4/zones/mock-zone-id/custom_hostnames/cf-hostname-id-123",
        expect.objectContaining({ method: "DELETE" })
      );
      expect(spyRemove).toHaveBeenCalled();
    });
  });
});
