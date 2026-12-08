/**
 * llms.txt format — pure builder, no Astro, testable alone.
 *
 * Follows https://llmstxt.org: an H1 title, a blockquote summary, optional
 * free text, then H2 sections of `- [title](url): description` links. A
 * section titled "Optional" is, by the spec, the part an agent may skip.
 *
 * Sections are derived from the agent providers (../agents/contract.js): one
 * per provider `section`, listing its resources that have a `url` and naming
 * its tools (they are called over MCP, so they have no link of their own).
 */

const oneLine = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

/**
 * Providers (already collected and ordered) → llms.txt sections. Providers
 * sharing a `section` name merge, in order; providers without one land in
 * `fallbackSection`. Sections with nothing to show are dropped.
 */
export function sectionsFromProviders(providers, { fallbackSection = "Resources" } = {}) {
  const sections = new Map();
  for (const provider of providers || []) {
    const title = provider.section || fallbackSection;
    const section = sections.get(title) || { title, text: provider.text, links: [], tools: [] };
    if (!section.text && provider.text) section.text = provider.text;
    for (const resource of provider.resources || []) {
      if (resource.url) section.links.push({ title: resource.title, url: resource.url, description: resource.description });
    }
    for (const tool of provider.tools || []) section.tools.push(tool);
    sections.set(title, section);
  }
  return [...sections.values()].filter((s) => s.links.length || s.tools.length);
}

/**
 * Build the llms.txt body.
 * @param {{ title: string, summary?: string, details?: string, sections?: Array }} input
 */
export function buildLlmsTxt({ title, summary, details, sections = [] }) {
  const lines = [`# ${oneLine(title)}`, ""];
  if (summary) lines.push(`> ${oneLine(summary)}`, "");
  if (details) lines.push(String(details).trim(), "");

  for (const section of sections) {
    lines.push(`## ${oneLine(section.title)}`, "");
    if (section.text) lines.push(oneLine(section.text), "");
    for (const link of section.links || []) {
      const label = oneLine(link.title || link.url);
      const description = oneLine(link.description);
      lines.push(description ? `- [${label}](${link.url}): ${description}` : `- [${label}](${link.url})`);
    }
    if (section.tools?.length) {
      if (section.links?.length) lines.push("");
      lines.push("MCP tools:", "");
      for (const tool of section.tools) {
        const description = oneLine(tool.description);
        lines.push(description ? `- \`${tool.name}\`: ${description}` : `- \`${tool.name}\``);
      }
    }
    if (section.links?.length || section.tools?.length) lines.push("");
  }

  return lines.join("\n");
}
