/**
 * Registry of native apps that can link to a Standard Garden account via the
 * `/connect/[app]` browser flow. The callback is fixed per app here — never
 * taken from a caller-supplied query string — so a crafted link can't
 * redirect a freshly-minted key anywhere else.
 */
export const KNOWN_APPS: Record<string, { label: string; callback: string }> = {
  reveal: { label: "Reveal", callback: "reveal://garden-callback" },
  obsidian: { label: "Obsidian", callback: "obsidian://standard-connect" },
};
