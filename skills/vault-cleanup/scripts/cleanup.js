#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

function cleanFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let original = content;

  // 1. Remove emojis from headers
  // This regex matches standard markdown headers and strips emojis.
  // We use a general emoji regex pattern.
  const emojiRegex = /[\u{1F300}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1FA70}-\u{1FAFF}\u{1F1E0}-\u{1F1FF}\u{2300}-\u{23FF}\u{2500}-\u{257F}\u{2000}-\u{206F}]/gu;

  // Replace emojis in headers (lines starting with 1 to 6 #)
  content = content.replace(/^(#{1,6})\s+(.*)$/gm, (match, hashes, title) => {
    let cleanTitle = title.replace(emojiRegex, '').trim();
    return `${hashes} ${cleanTitle}`;
  });

  // 2. Standardize tags (e.g. #tag -> #tag)
  // This is a placeholder for tag cleanup if needed. For now we just trim trailing spaces on lines.
  content = content.replace(/[ \t]+$/gm, '');

  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Cleaned: ${path.basename(filePath)}`);
  }
}

function processPath(targetPath) {
  const stat = fs.statSync(targetPath);
  if (stat.isFile() && targetPath.endsWith('.md')) {
    cleanFile(targetPath);
  } else if (stat.isDirectory()) {
    const files = fs.readdirSync(targetPath);
    for (const file of files) {
      // skip hidden dirs and node_modules
      if (file.startsWith('.') || file === 'node_modules') continue;
      processPath(path.join(targetPath, file));
    }
  }
}

const target = process.argv[2];
if (!target) {
  console.error("Please provide a file or directory path to clean.");
  process.exit(1);
}

const resolvedPath = path.resolve(process.cwd(), target);
if (!fs.existsSync(resolvedPath)) {
  console.error(`Path not found: ${resolvedPath}`);
  process.exit(1);
}

processPath(resolvedPath);
console.log("Cleanup complete.");
