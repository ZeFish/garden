import type { Note as NoteType } from "@modules/core/models/Note";
import PasswordGate from "@modules/password-gate/PasswordGate.astro";
import { gateCookieName, gateSecret, verifyGateToken } from "@modules/core/models/notePassword";

export interface NoteRenderDescriptor {
  override: boolean;
  Component: any;
  props: Record<string, any>;
}

/**
 * `note:render` pipeline handler (server-only — see index.module.js `server: true`).
 *
 * The owner and anyone who has unlocked the note (a signed cookie, bound to
 * this one note) see it as usual. Everyone else gets the gate wall INSTEAD of
 * the note: the route does not render the note at all for them, so its text is
 * not in the page, not in a template, not in the meta tags.
 *
 * Convention for any `note:render` handler (this one included): check
 * `descriptor.override` first and pass through unchanged if it's already
 * true. `runPipeline` has no built-in "first claim wins" arbitration — two
 * handlers that both blindly set `override: true` would have the later one
 * (by module load order) silently clobber the earlier one's wall. Checking
 * first makes load order the deterministic, visible tie-breaker instead of
 * a silent stomp.
 */
export default async function resolveNoteGate(
  descriptor: NoteRenderDescriptor,
  ctx: {
    note: NoteType | null | undefined;
    isOwner: boolean;
    cookieValue?: string | null;
    env?: any;
  },
): Promise<NoteRenderDescriptor> {
  if (descriptor.override) return descriptor; // another module already claimed this note

  if (!ctx.note?.isPasswordProtected || ctx.isOwner) return descriptor;

  const noteId = String(ctx.note.raw?.nano_id ?? "");
  if (await verifyGateToken(gateSecret(ctx.env), noteId, ctx.cookieValue)) return descriptor;

  return {
    ...descriptor,
    override: true,
    Component: PasswordGate,
    props: {
      noteTitle: ctx.note.raw?.title || "",
      noteId,
    },
  };
}

export { gateCookieName };
