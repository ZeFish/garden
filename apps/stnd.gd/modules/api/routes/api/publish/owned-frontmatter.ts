import Author from "@modules/core/models/Author";

/**
 * The front matter keys the garden owns, with their current values. The one
 * place that decides them: the index and every publish response return this,
 * and every sync client writes it into the local note as it is. A new
 * server-owned key is added here and reaches all of them.
 */
export function ownedFrontmatter(
  user: any,
  note: { slug: string; nano_id?: string | null },
): Record<string, string> {
  const fields: Record<string, string> = {
    // Follows the account: a verified custom domain changes it.
    "garden-url": Author.getNoteUrl(user, note.slug || "", {
      isPersonal: Author.isNotePersonalToOwnDomain(user),
    }),
  };
  // The note's identity, so a renamed file still finds its online note.
  if (note.nano_id) fields["garden-short"] = `https://stnd.gd/${note.nano_id}`;
  return fields;
}
