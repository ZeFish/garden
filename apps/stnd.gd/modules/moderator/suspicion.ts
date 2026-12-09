/**
 * Spam signals for a recently created account.
 *
 * Pure functions, no database: the moderator action feeds them rows and shows
 * the reasons. A signal only flags an account for a human to look at; nothing
 * here bans or removes anything.
 */

export interface SuspectNote {
  content: string | null;
  lang: string | null;
  visibility: string;
}

export interface SuspectAccount {
  ageDays: number;
  notes: SuspectNote[];
  hasApiKey: boolean;
}

const RECENT_DAYS = 14;
const MANY_LINKS = 4;

/** Count outgoing http(s) links in a note's body. */
export function countLinks(content: string | null): number {
  return (content || "").match(/https?:\/\//g)?.length ?? 0;
}

/**
 * Non-Latin script in a note declared as English (or Latin-script languages
 * generally): a common sign of machine-spun text pasted under a wrong `lang`.
 */
export function scriptMismatch(content: string | null, lang: string | null): boolean {
  const text = content || "";
  const nonLatin = (text.match(/[Ѐ-ӿ؀-ۿऀ-ॿ぀-ヿ㐀-鿿가-힯]/g) || []).length;
  const letters = (text.match(/\p{L}/gu) || []).length;
  if (letters < 20) return false;
  const declaredLatin = !lang || lang.startsWith("en") || lang.startsWith("fr") || lang.startsWith("es") || lang.startsWith("de") || lang.startsWith("nl");
  return declaredLatin && nonLatin / letters > 0.3;
}

/** Reasons this account is worth a look. Empty means nothing stands out. */
export function suspicionReasons(account: SuspectAccount): string[] {
  const reasons: string[] = [];
  if (account.ageDays > RECENT_DAYS) return reasons;

  const publicNotes = account.notes.filter((n) => n.visibility === "public");
  if (publicNotes.some((n) => countLinks(n.content) >= MANY_LINKS)) {
    reasons.push(`a public note has ${MANY_LINKS}+ links`);
  }
  if (publicNotes.some((n) => scriptMismatch(n.content, n.lang))) {
    reasons.push("text script does not match its declared language");
  }
  if (account.hasApiKey && publicNotes.length >= 1 && account.ageDays <= 3) {
    reasons.push("has an API key and published publicly within 3 days");
  }
  if (publicNotes.length >= 1 && account.ageDays <= 3) {
    reasons.push("public note within 3 days of signing up");
  }
  return reasons;
}
