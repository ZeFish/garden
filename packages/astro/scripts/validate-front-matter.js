
import fs from 'fs';
import path from 'path';
import { globSync } from 'glob';
import matter from 'gray-matter';
import Log from "@stnd/log";

const log = Log({ scope: 'front-matter-validator' });

const docsDir = path.join(process.cwd(), 'content/docs');
const files = globSync('**/*.md', { cwd: docsDir });

let hasErrors = false;

for (const file of files) {
  const filePath = path.join(docsDir, file);
  const content = fs.readFileSync(filePath, 'utf-8');

  try {
    const { data } = matter(content);

    if (data) {
      for (const key in data) {
        if (typeof key !== 'string') {
          log.error(`Invalid front matter in ${filePath}`);
          log.error(`Invalid key: ${key}`);
          hasErrors = true;
        }
      }
    }
  } catch (e) {
    if (e.name === 'YAMLException') {
      log.error(`Error parsing YAML front matter in ${filePath}:`);
      log.error(e.message);
      hasErrors = true;
    } else {
      throw e;
    }
  }
}

if (hasErrors) {
  process.exit(1);
}
