import { Client } from '@notionhq/client';
import { NotionToMarkdown } from 'notion-to-md';
import * as dotenv from 'dotenv';
dotenv.config({ path: '../apps/ade/.env' });

const notion = new Client({ auth: process.env.NOTION_TOKEN });
const n2m = new NotionToMarkdown({ notionClient: notion });

async function run() {
  const pageId = "6538c6c2-5521-461e-9e9e-daebe01b4d1b";
  const mdBlocks = await n2m.pageToMarkdown(pageId);
  console.log(n2m.toMarkdownString(mdBlocks).parent);
}

run();
