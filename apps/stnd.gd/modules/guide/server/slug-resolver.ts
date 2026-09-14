interface GuidePageLike {
  slug: string;
  canonicalSlug?: string;
  legacySlug?: string;
}

const SECTION_PREFIX_MAP: Record<string, string> = {
  "1-getting-started": "getting-started",
  "2-getting-started": "getting-started",
  "getting-started": "getting-started",
  "1-philosophy": "philosophy",
  "2-philosophy": "philosophy",
  philosophy: "philosophy",
  "3-protocols": "protocols",
  protocols: "protocols",
};

const LEGACY_ALIAS_MAP: Record<string, string> = {
  "api-reference/api": "protocols/api-reference",
  "api-reference/cli": "protocols/cli-reference",
  "general/deep-linking": "protocols/deep-linking",
  "philosophy/respect-for-user": "philosophy/respect-for-reader",
  "getting-started/planting": "getting-started/planting",
  "getting-started/writer": "getting-started/writer",
  "getting-started/account": "getting-started/account",
  "getting-started/obsidian": "getting-started/obsidian",
  "getting-started/customization": "getting-started/customization",
  "getting-started/power-user": "getting-started/power-user",
  "getting-started/reading": "getting-started/reading",
  "getting-started/welcome": "getting-started/welcome",
  "philosophy/three-pillars": "philosophy/three-pillars",
  "philosophy/respect-for-author": "philosophy/respect-for-author",
  "philosophy/respect-for-reader": "philosophy/respect-for-reader",
  "philosophy/respect-for-world": "philosophy/respect-for-world",
  "philosophy/atlas": "philosophy/atlas",
  "philosophy/security-and-scale": "philosophy/security-and-scale",
  "protocols/commands": "protocols/commands",
  "protocols/mycelium": "protocols/mycelium",
  "protocols/compost": "protocols/compost",
  "protocols/annuals-and-perennials": "protocols/annuals-and-perennials",
  "protocols/api-reference": "protocols/api-reference",
  "protocols/cli-reference": "protocols/cli-reference",
  "protocols/deep-linking": "protocols/deep-linking",
};

function trimSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, "");
}

function cleanRawInput(value: string): string {
  let cleaned = trimSlashes(value);
  // Strip any leading docs/ or guide/
  if (cleaned.startsWith("docs/")) cleaned = cleaned.slice("docs/".length);
  if (cleaned.startsWith("guide/")) cleaned = cleaned.slice("guide/".length);
  // Strip any obsidian relative climb paths like ../../../Idéee Articles/docs/
  cleaned = cleaned.replace(/^.*(?:docs|guide)\//, "");
  // Strip .md extension if present
  cleaned = cleaned.replace(/\.md$/, "");
  return cleaned;
}

export function resolveGuideSlug(
  rawSlug: string,
  pages?: GuidePageLike[],
): string | null {
  if (!rawSlug) return null;
  const input = cleanRawInput(rawSlug);
  if (!input) return null;

  // Direct alias check
  if (LEGACY_ALIAS_MAP[input]) {
    return LEGACY_ALIAS_MAP[input];
  }

  // Section normalization
  const [section, ...rest] = input.split("/");
  const mappedSection = SECTION_PREFIX_MAP[section];
  if (mappedSection && rest.length > 0) {
    const normalized = `${mappedSection}/${rest.join("/")}`;
    if (LEGACY_ALIAS_MAP[normalized]) {
      return LEGACY_ALIAS_MAP[normalized];
    }
    return normalized;
  }

  // Check against available pages if provided
  if (pages && pages.length > 0) {
    for (const page of pages) {
      const cSlug = page.canonicalSlug ?? page.slug;
      if (cSlug === input || cSlug.endsWith(`/${input}`)) {
        return cSlug;
      }
      if (page.legacySlug === input) {
        return cSlug;
      }
    }
  }

  return input;
}
