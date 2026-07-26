import type { Note as NoteType } from "@modules/core/models/Note";

export interface NoteRenderDescriptor {
  override: boolean;
  Component: any;
  props: Record<string, any>;
}

/**
 * `note:render` pipeline handler for `type: gallery` / `type: photo`.
 *
 * Inspects frontmatter for gallery document types without `press` needing
 * to know anything about specific types. Enriches props with `isGallery: true`.
 */
export default async function resolveGalleryType(
  descriptor: NoteRenderDescriptor,
  ctx: { note: NoteType | null | undefined; isOwner: boolean },
): Promise<NoteRenderDescriptor> {
  const note = ctx.note;
  const rawType = String(note?.raw?.frontmatter?.type || "").toLowerCase();
  
  if (rawType === "gallery" || rawType === "photo") {
    descriptor.props = {
      ...descriptor.props,
      isGallery: true,
    };
  }

  return descriptor;
}
