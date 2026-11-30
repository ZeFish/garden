import { describe, it, expect } from "vitest";
import resolveGalleryType from "../server/gallery-hook";

describe("Gallery & Download note:render Hook", () => {
  const baseDescriptor = {
    override: false,
    Component: null,
    props: {},
  };

  it("passes through if another module already claimed override (e.g. password gate)", async () => {
    const lockedDescriptor = {
      override: true,
      Component: () => null,
      props: { locked: true },
    };
    const ctx = {
      note: {
        raw: {
          frontmatter: {
            type: "gallery",
            download: true,
          },
        },
      } as any,
      isOwner: false,
    };

    const result = await resolveGalleryType(lockedDescriptor, ctx);
    expect(result.override).toBe(true);
    expect(result.className).toBeUndefined();
    expect(result.props.isDownloadAllowed).toBeUndefined();
  });

  it("enables gallery mode and download by default for type: gallery notes", async () => {
    const ctx = {
      note: {
        raw: {
          frontmatter: {
            type: "gallery",
          },
        },
      } as any,
      isOwner: false,
    };

    const result = await resolveGalleryType({ ...baseDescriptor }, ctx);
    expect(result.props.isGallery).toBe(true);
    expect(result.props.isDownloadAllowed).toBe(true);
    expect(result.props.downloadQuality).toBe("original");
    expect(result.className).toContain("stnd-gallery-mode");
    expect(result.className).toContain("stnd-download-allowed");
    expect(result.className).not.toContain("stnd-download-disabled");
  });

  it("enables download on standard notes when download: true is specified", async () => {
    const ctx = {
      note: {
        raw: {
          frontmatter: {
            title: "Photo Essay",
            download: true,
          },
        },
      } as any,
      isOwner: false,
    };

    const result = await resolveGalleryType({ ...baseDescriptor }, ctx);
    expect(result.props.isGallery).toBe(false);
    expect(result.props.isDownloadAllowed).toBe(true);
    expect(result.props.downloadQuality).toBe("original");
    expect(result.className).toContain("stnd-download-allowed");
    expect(result.className).not.toContain("stnd-gallery-mode");
  });

  it("honors download: false even on a type: gallery note", async () => {
    const ctx = {
      note: {
        raw: {
          frontmatter: {
            type: "gallery",
            download: false,
          },
        },
      } as any,
      isOwner: false,
    };

    const result = await resolveGalleryType({ ...baseDescriptor }, ctx);
    expect(result.props.isGallery).toBe(true);
    expect(result.props.isDownloadAllowed).toBe(false);
    expect(result.className).toContain("stnd-gallery-mode");
    expect(result.className).toContain("stnd-download-disabled");
    expect(result.className).not.toContain("stnd-download-allowed");
  });

  it("supports download: medium / web quality mode", async () => {
    const ctx = {
      note: {
        raw: {
          frontmatter: {
            type: "gallery",
            download: "medium",
          },
        },
      } as any,
      isOwner: false,
    };

    const result = await resolveGalleryType({ ...baseDescriptor }, ctx);
    expect(result.props.isDownloadAllowed).toBe(true);
    expect(result.props.downloadQuality).toBe("medium");
    expect(result.className).toContain("stnd-download-medium");
  });

  it("respects cascaded garden-download: false account kill-switch", async () => {
    const ctx = {
      note: {
        raw: {
          frontmatter: {
            type: "gallery",
            download: true,
          },
        },
        cascadedFrontmatter: {
          "garden-download": false,
        },
      } as any,
      isOwner: false,
    };

    const result = await resolveGalleryType({ ...baseDescriptor }, ctx);
    expect(result.props.isDownloadAllowed).toBe(false);
    expect(result.className).toContain("stnd-download-disabled");
    expect(result.className).not.toContain("stnd-download-allowed");
  });

  it("leaves standard notes without download frontmatter neutral so authored ::download still works", async () => {
    const ctx = {
      note: {
        raw: {
          frontmatter: {
            title: "Regular Note",
          },
        },
      } as any,
      isOwner: false,
    };

    const result = await resolveGalleryType({ ...baseDescriptor }, ctx);
    expect(result.props.isDownloadAllowed).toBe(false);
    expect(result.className).not.toContain("stnd-download-disabled");
    expect(result.className).not.toContain("stnd-download-allowed");
  });
});
