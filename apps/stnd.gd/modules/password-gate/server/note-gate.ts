import type { Note as NoteType } from "@modules/core/models/Note";
import PasswordGate from "@modules/password-gate/PasswordGate.astro";

export interface NoteRenderDescriptor {
  override: boolean;
  Component: any;
  props: Record<string, any>;
}

/**
 * `note:render` pipeline handler (server-only — see index.module.js `server: true`).
 * Owners bypass the gate; visitors to a password-protected note get the
 * descriptor overridden with the gate wall component. Any other note
 * passes the descriptor through unchanged so other `note:render` handlers
 * (present or future) can still act on it.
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
  ctx: { note: NoteType | null | undefined; isOwner: boolean },
): Promise<NoteRenderDescriptor> {
  if (descriptor.override) return descriptor; // another module already claimed this note

  const isLocked = Boolean(ctx.note?.isPasswordProtected && !ctx.isOwner);
  if (!isLocked) return descriptor;

  const passwordHash = (await ctx.note?.getPasswordHash()) ?? null;
  return {
    ...descriptor,
    override: true,
    Component: PasswordGate,
    props: {
      passwordHash,
      noteTitle: ctx.note?.title || ctx.note?.raw?.title || "",
      noteId: String(ctx.note?.raw?.id ?? ""),
    },
  };
}
