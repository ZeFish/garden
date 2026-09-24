interface GuidePageLike {
  slug: string;
  canonicalSlug?: string;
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

const EXPLICIT_ALIASES: Record<string, string> = {
  obsidian: "getting-started/obsidian",
  "obsidian-atelier": "getting-started/obsidian",
  tokens: "getting-started/tokens",
  "design-tokens": "getting-started/tokens",
  "obsidian-design-tokens": "getting-started/tokens",
  "css-hooks": "getting-started/css-hooks",
  "rendering-hooks": "getting-started/css-hooks",
  customization: "getting-started/customization",
  "styling-the-soil": "getting-started/customization",
  "system/obsidian-plugin": "getting-started/obsidian",
  "system/obsidian-design-tokens": "getting-started/tokens",
  "system/css-and-rendering-hooks": "getting-started/css-hooks",
  "system/css-hooks": "getting-started/css-hooks",
  "standard/typography": "getting-started/customization",
  "standard/frontmatter": "getting-started/customization",
  "standard/syntax": "getting-started/customization",
};

function trimSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, "");
}

function cleanRawInput(value: string): string {
  let cleaned = trimSlashes(value);
  if (cleaned.startsWith("guide/")) cleaned = cleaned.slice("guide/".length);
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

  // Direct alias match first
  const aliased = EXPLICIT_ALIASES[input];
  if (aliased) {
    if (pages && pages.length > 0) {
      for (const page of pages) {
        const cSlug = page.canonicalSlug ?? page.slug;
        if (cSlug === aliased) {
          return cSlug;
        }
      }
    }
    return aliased;
  }

  // Section normalization: e.g. 1-philosophy/manifesto -> philosophy/manifesto
  const [section, ...rest] = input.split("/");
  const mappedSection = SECTION_PREFIX_MAP[section];
  const normalized = mappedSection && rest.length > 0 ? `${mappedSection}/${rest.join("/")}` : input;

  // Direct page match if provided
  if (pages && pages.length > 0) {
    for (const page of pages) {
      const cSlug = page.canonicalSlug ?? page.slug;
      if (cSlug === normalized || cSlug === input) {
        return cSlug;
      }
    }
  }

  return normalized;
}
