import config from "virtual:stnd/config";

export async function GET() {
  const humans = config.humans || {};
  if (humans.enabled === false) {
    return new Response(null, { status: 404 });
  }

  const site = config.site || "";
  const title = config.title || "A Standard Framework Site";
  const language = config.language || "en";
  const author = config.author || {};

  let content = `/* TEAM */
`;

  if (author.name) {
    content += `  Chef: ${author.name}\n`;
  }
  if (author.url) {
    content += `  Site: ${author.url}\n`;
  }
  if (author.location) {
    content += `  Location: ${author.location}\n`;
  }
  if (author.contact) {
    content += `  Contact: ${author.contact}\n`;
  }

  // Additional team members from config
  if (Array.isArray(humans.team)) {
    for (const member of humans.team) {
      content += `\n`;
      if (member.role) content += `  ${member.role}: ${member.name || ""}\n`;
      else if (member.name) content += `  Name: ${member.name}\n`;
      if (member.site) content += `  Site: ${member.site}\n`;
      if (member.location) content += `  Location: ${member.location}\n`;
      if (member.contact) content += `  Contact: ${member.contact}\n`;
    }
  }

  content += `
/* THANKS */
  Astro — https://astro.build
  Standard Framework — https://stnd.build
`;

  if (Array.isArray(humans.thanks)) {
    for (const thanks of humans.thanks) {
      if (typeof thanks === "string") {
        content += `  ${thanks}\n`;
      } else if (thanks.name) {
        content += `  ${thanks.name}${thanks.url ? ` — ${thanks.url}` : ""}\n`;
      }
    }
  }

  content += `
/* SITE */
  Name: ${title}
  Language: ${language}
  Standards: HTML5, CSS3
  Software: Astro, Standard Framework
`;

  if (site) {
    content += `  URL: ${site}\n`;
  }

  if (humans.components) {
    content += `  Components: ${humans.components}\n`;
  }

  return new Response(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
