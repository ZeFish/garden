export interface GuideDoc {
  slug: string;
  chapter: string;
  title: string;
  description: string | null;
  tags: string[];
  order: number;
  content: string;
  url: string;
}

function parseDocFrontmatter(raw: string): {
  meta: Record<string, string | string[] | number | boolean>;
  body: string;
} {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw };

  const meta: Record<string, string | string[] | number | boolean> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    let val = kv[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (val === "true") meta[key] = true;
    else if (val === "false") meta[key] = false;
    else if (val !== "" && !Number.isNaN(Number(val))) meta[key] = Number(val);
    else meta[key] = val;
  }
  return { meta, body: match[2] || "" };
}

const rawGuideGlob = import.meta.glob("../../guide/content/*/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

let cachedDocs: GuideDoc[] | null = null;

/**
 * Load all published Standard Garden guide documents bundled at build time.
 */
export function getOfficialGuideDocs(origin = "https://standard.garden"): GuideDoc[] {
  if (!cachedDocs) {
    const docs: GuideDoc[] = [];
    for (const [filePath, raw] of Object.entries(rawGuideGlob)) {
      const parsed = parseDocFrontmatter(String(raw || ""));
      if (parsed.meta.publish === false) continue;

      const rel = filePath.replace(/^.*\/guide\/content\//, "").replace(/\.md$/, "");
      const [chapter = "guide", fileSlug = "index"] = rel.split("/");
      const permalink =
        typeof parsed.meta.permalink === "string" && parsed.meta.permalink.trim()
          ? parsed.meta.permalink.trim().replace(/^\/+|\/+$/g, "")
          : `${chapter}/${fileSlug}`;

      docs.push({
        slug: permalink,
        chapter,
        title:
          typeof parsed.meta.title === "string" && parsed.meta.title.trim()
            ? parsed.meta.title.trim()
            : fileSlug,
        description:
          typeof parsed.meta.description === "string" && parsed.meta.description.trim()
            ? parsed.meta.description.trim()
            : null,
        tags: [chapter, "guide"],
        order: typeof parsed.meta.order === "number" ? parsed.meta.order : 999,
        content: parsed.body,
        url: `/guide/${permalink}`,
      });
    }
    docs.sort((a, b) => a.chapter.localeCompare(b.chapter) || a.order - b.order);
    cachedDocs = docs;
  }

  return cachedDocs.map((d) => ({
    ...d,
    url: `${origin}${d.url}`,
  }));
}
