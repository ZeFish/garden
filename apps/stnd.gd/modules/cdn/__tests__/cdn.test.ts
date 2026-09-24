import { describe, it, expect, vi } from "vitest";
import { GET } from "../routes/[...path].js";

describe("CDN Security and Asset Delivery Route (/cdn/*)", () => {
  it("blocks access to system/ paths (internal backups, health logs)", async () => {
    const mockBucket = {
      get: vi.fn(),
    };
    const response = await GET({
      params: { path: "system/backups/d1/backup-latest.json" },
      locals: { env: { GARDEN_BUCKET: mockBucket } },
      request: new Request("https://standard.garden/cdn/system/backups/d1/backup-latest.json"),
    });

    expect(response.status).toBe(404);
    expect(mockBucket.get).not.toHaveBeenCalled();
  });

  it("blocks path traversal and hidden prefixes", async () => {
    const mockBucket = { get: vi.fn() };

    const paths = [
      "_internal/secret.txt",
      ".env",
      "user_123/../../etc/passwd",
      "user_123/.hidden",
    ];

    for (const path of paths) {
      const response = await GET({
        params: { path },
        locals: { env: { GARDEN_BUCKET: mockBucket } },
        request: new Request(`https://standard.garden/cdn/${path}`),
      });
      expect(response.status).toBe(404);
    }

    expect(mockBucket.get).not.toHaveBeenCalled();
  });

  it("serves allowed inline images with 1-year cache and nosniff header", async () => {
    const mockBucket = {
      get: vi.fn().mockResolvedValue({
        body: new Uint8Array([1, 2, 3]),
        httpMetadata: { contentType: "image/jpeg" },
      }),
    };

    const response = await GET({
      params: { path: "user_123/attachments/photo.jpg" },
      locals: { env: { GARDEN_BUCKET: mockBucket } },
      request: new Request("https://standard.garden/cdn/user_123/attachments/photo.jpg"),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=31536000");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Content-Disposition")).toBeNull();
  });

  it("applies Content-Security-Policy sandbox for SVG files", async () => {
    const mockBucket = {
      get: vi.fn().mockResolvedValue({
        body: "<svg></svg>",
        httpMetadata: { contentType: "image/svg+xml" },
      }),
    };

    const response = await GET({
      params: { path: "user_123/attachments/diagram.svg" },
      locals: { env: { GARDEN_BUCKET: mockBucket } },
      request: new Request("https://standard.garden/cdn/user_123/attachments/diagram.svg"),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Security-Policy")).toBe("sandbox");
  });

  it("forces Content-Disposition attachment for non-inline types", async () => {
    const mockBucket = {
      get: vi.fn().mockResolvedValue({
        body: "raw binary",
        httpMetadata: { contentType: "application/zip" },
      }),
    };

    const response = await GET({
      params: { path: "user_123/attachments/archive.zip" },
      locals: { env: { GARDEN_BUCKET: mockBucket } },
      request: new Request("https://standard.garden/cdn/user_123/attachments/archive.zip?download=bundle.zip"),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="bundle.zip"');
  });
});
