import type { Note as NoteType } from "@modules/core/models/Note";
import SlideDeck from "@modules/slides/layouts/SlideDeck.astro";

export interface NoteRenderDescriptor {
  override: boolean;
  Component: any;
  props: Record<string, any>;
  hideLayout?: boolean;
  className?: string;
}

/**
 * `note:render` pipeline handler for `type: slide` / `type: presentation`.
 *
 * Inspects frontmatter: if the note is a slide/presentation deck and the visitor
 * has not explicitly requested the article view (`?view=article`), it overrides
 * note rendering to display the interactive SlideDeck component.
 */
export default async function resolveSlidesType(
  descriptor: NoteRenderDescriptor,
  ctx: {
    note: NoteType | null | undefined;
    isOwner: boolean;
    url?: URL;
  },
): Promise<NoteRenderDescriptor> {
  // If another module already claimed the note (e.g. password gate locked it), pass through
  if (descriptor.override) return descriptor;

  const note = ctx.note;
  if (!note) return descriptor;

  const rawType = String(note.raw?.frontmatter?.type || "").toLowerCase().trim();
  const isSlide = rawType === "slide" || rawType === "slides" || rawType === "presentation";

  if (!isSlide) return descriptor;

  // Allow switching to continuous article reading view with ?view=article
  if (ctx.url && ctx.url.searchParams.get("view") === "article") {
    return descriptor;
  }

  return {
    ...descriptor,
    override: true,
    hideLayout: true,
    className: "stnd-slides-mode",
    Component: SlideDeck,
    props: {
      note: ctx.note,
    },
  };
}
