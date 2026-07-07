interface GuidePageLike {
  slug: string;
}

const SECTION_PREFIX_MAP: Record<string, string> = {
  "getting-started": "1-getting-started",
  philosophy: "2-philosophy",
  protocols: "3-protocols",
};

const LEGACY_ALIAS_MAP: Record<string, string> = {
  "api-reference/api": "3-protocols/api-reference",
  "api-reference/cli": "3-protocols/cli-reference",
  "general/deep-linking": "3-protocols/deep-linking",
  "philosophy/respect-for-user": "2-philosophy/respect-for-reader",
};

function trimSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, "");
}

function stripDocsPrefix(value: string): string {
  return value.startsWith("docs/") ? value.slice("docs/".length) : value;
}

function normalizeSectionPrefix(value: string): string {
  const [section, ...rest] = value.split("/");
  const mappedSection = SECTION_PREFIX_MAP[section] ?? section;
  return [mappedSection, ...rest].join("/");
}

export function resolveGuideSlug(
  rawSlug: string,
  pages: GuidePageLike[],
): string | null {
  const pageSlugs = new Set(pages.map((page) => trimSlashes(page.slug)));
  const input = trimSlashes(rawSlug);
  if (!input) return null;

  if (pageSlugs.has(input)) return input;

  const withoutDocs = stripDocsPrefix(input);
  if (pageSlugs.has(withoutDocs)) return withoutDocs;

  const directAlias = LEGACY_ALIAS_MAP[withoutDocs];
  if (directAlias && pageSlugs.has(directAlias)) return directAlias;

  const sectionNormalized = normalizeSectionPrefix(withoutDocs);
  if (pageSlugs.has(sectionNormalized)) return sectionNormalized;

  const userToReader = sectionNormalized.replace(
    "/respect-for-user",
    "/respect-for-reader",
  );
  if (pageSlugs.has(userToReader)) return userToReader;

  return null;
}
