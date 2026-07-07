import type { Note as NoteType } from "@modules/core/models/Note";

export interface NoteGateState {
  isLocked: boolean;
  passwordHash: string | null;
}

/**
 * Resolve password-gate state for a note page.
 * Owners bypass the gate; visitors must provide the note password.
 */
export async function resolveNoteGateState(
  note: NoteType | null | undefined,
  isOwner: boolean,
): Promise<NoteGateState> {
  const isLocked = Boolean(note?.isPasswordProtected && !isOwner);
  const passwordHash = isLocked ? await note?.getPasswordHash() : null;
  return { isLocked, passwordHash: passwordHash ?? null };
}
