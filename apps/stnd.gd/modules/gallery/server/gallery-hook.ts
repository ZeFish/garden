import type { Note as NoteType } from "@modules/core/models/Note";

export interface NoteRenderDescriptor {
  override: boolean;
  Component: any;
  props: Record<string, any>;
  className?: string;
  hideLayout?: boolean;
}

/**
 * `note:render` pipeline handler for `type: gallery` / `type: photo` and `download: true`.
 *
 * Inspects frontmatter for gallery document types and download settings.
 * Enriches props with `isGallery` and `isDownloadAllowed`, and adds classes to body.
 */
export default async function resolveGalleryType(
  descriptor: NoteRenderDescriptor,
  ctx: { note: NoteType | null | undefined; isOwner: boolean },
): Promise<NoteRenderDescriptor> {
  // If another module already claimed the note (e.g. password gate locked it), pass through
  if (descriptor.override) return descriptor;

  const note = ctx.note;
  if (!note) return descriptor;

  const fm = note.raw?.frontmatter || {};
  const rawType = String(fm.type || "").toLowerCase().trim();
  const isGalleryType = rawType === "gallery" || rawType === "photo";

  // Account-level kill switch: garden-download: false in root note or cascaded frontmatter
  const gardenDownloadAccount = note.cascadedFrontmatter?.["garden-download"];
  const isAccountKilled = gardenDownloadAccount === false || gardenDownloadAccount === "false";

  // Note-level download setting
  const downloadFm = fm.download;
  const isExplicitlyDisabled = downloadFm === false || downloadFm === "false" || isAccountKilled;
  const isExplicitlyEnabled =
    !isAccountKilled &&
    (downloadFm === true ||
      downloadFm === "true" ||
      (typeof downloadFm === "string" && ["original", "medium", "web"].includes(downloadFm.toLowerCase().trim())));

  // Gallery notes default to allowed unless explicitly disabled.
  // Standard notes require explicit opt-in (download: true, original, etc.).
  const isDownloadAllowed = !isExplicitlyDisabled && (isExplicitlyEnabled || isGalleryType);

  const downloadQuality =
    typeof downloadFm === "string" && ["medium", "web"].includes(downloadFm.toLowerCase().trim())
      ? "medium"
      : "original";

  descriptor.props = {
    ...descriptor.props,
    isGallery: isGalleryType,
    isDownloadAllowed,
    downloadQuality,
  };

  const classes: string[] = descriptor.className ? descriptor.className.split(" ").filter(Boolean) : [];

  if (isGalleryType && !classes.includes("stnd-gallery-mode")) {
    classes.push("stnd-gallery-mode");
  }

  if (isDownloadAllowed) {
    if (!classes.includes("stnd-download-allowed")) {
      classes.push("stnd-download-allowed");
    }
    if (downloadQuality === "medium" && !classes.includes("stnd-download-medium")) {
      classes.push("stnd-download-medium");
    }
  } else if (isExplicitlyDisabled) {
    if (!classes.includes("stnd-download-disabled")) {
      classes.push("stnd-download-disabled");
    }
  }

  descriptor.className = classes.join(" ");

  return descriptor;
}
