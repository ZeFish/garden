import { Client } from '@notionhq/client';
import { NotionToMarkdown } from 'notion-to-md';
import * as dotenv from 'dotenv';
dotenv.config({ path: '../apps/ade/.env' });

const notion = new Client({ auth: process.env.NOTION_TOKEN });
const n2m = new NotionToMarkdown({ notionClient: notion });

async function renderChildrenMd(n2m, blockId) {
  const childBlocks = await n2m.pageToMarkdown(blockId);
  const fixToggles = (blocks) => {
    for (const b of blocks) {
      if (b.type === "toggle") b.type = "custom_toggle";
      if (b.children) fixToggles(b.children);
    }
  };
  fixToggles(childBlocks);
  const childStr = n2m.toMarkdownString(childBlocks);
  return (childStr.parent || "").trim();
}

function normalizeRichText(richTextArray) {
  if (!richTextArray || richTextArray.length === 0) return "";
  return richTextArray.map(text => text.plain_text).join("");
}

const toggleTransformer = async (block) => {
  const type = block.type;
  const toggleObj = block[type];

  const isHeading = type.startsWith("heading_");
  const isToggleable = toggleObj.is_toggleable;

  if (isHeading && !isToggleable) return false;

  const title = normalizeRichText(toggleObj.rich_text) || "DÃ©tails";
  let childContent = "";

  if (block.has_children) {
    childContent = await renderChildrenMd(n2m, block.id);
  }

  const toggleType = isHeading ? `toggle ${title}` : `toggle ${title}`;

  return `\n::${toggleType}\n${childContent}\n::end\n`;
};

n2m.setCustomTransformer("toggle", toggleTransformer);
n2m.setCustomTransformer("heading_3", toggleTransformer);

async function run() {
  const pageId = "6538c6c2-5521-461e-9e9e-daebe01b4d1b";
  const mdBlocks = await n2m.pageToMarkdown(pageId);
  
  const fixToggles = (blocks) => {
    for (const b of blocks) {
      if (b.type === "toggle") b.type = "custom_toggle";
      if (b.children) fixToggles(b.children);
    }
  };
  fixToggles(mdBlocks);

  const mdStr = n2m.toMarkdownString(mdBlocks);
  console.log(mdStr.parent.substring(mdStr.parent.indexOf('### Toggle')));
}

run();
