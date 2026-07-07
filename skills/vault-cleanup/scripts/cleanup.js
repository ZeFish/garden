#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const targetArg = args.find((arg) => !arg.startsWith('--'));
const dryRun = args.includes('--dry-run');
const includeArchive = args.includes('--include-archive');

if (!targetArg) {
  console.error(
    'Usage: node cleanup.js <file-or-directory> [--dry-run] [--include-archive]',
  );
  process.exit(1);
}

const targetPath = path.resolve(process.cwd(), targetArg);
if (!fs.existsSync(targetPath)) {
  console.error(`Path not found: ${targetPath}`);
  process.exit(1);
}

function hasSegment(filePath, segment) {
  return filePath.split(path.sep).includes(segment);
}

function shouldSkipByPolicy(filePath) {
  if (hasSegment(filePath, 'Quarantine')) {
    return { skip: true, reason: 'Quarantine policy' };
  }
  if (!includeArchive && hasSegment(filePath, 'Archive')) {
    return { skip: true, reason: 'Archive policy (use --include-archive)' };
  }
  return { skip: false, reason: '' };
}

function normalizeHeaderTitle(rawTitle) {
  return rawTitle
    .replace(/(?:\p{Extended_Pictographic}|\uFE0F|\u20E3)/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanFile(filePath, stats) {
  const policy = shouldSkipByPolicy(filePath);
  if (policy.skip) {
    stats.skipped += 1;
    stats.skipReasons[policy.reason] = (stats.skipReasons[policy.reason] || 0) + 1;
    return;
  }

  const original = fs.readFileSync(filePath, 'utf8');
  const newline = original.includes('\r\n') ? '\r\n' : '\n';
  const hadFinalNewline = /(?:\r\n|\n)$/.test(original);

  const lines = original.split(/\r?\n/);
  const cleaned = [];
  let inFence = false;
  let headersCleanedInFile = 0;
  let trailingTrimInFile = 0;

  for (const line of lines) {
    if (/^\s{0,3}(```|~~~)/.test(line)) {
      inFence = !inFence;
    }

    let nextLine = line.replace(/[ \t]+$/g, '');
    if (nextLine !== line) {
      trailingTrimInFile += 1;
    }

    if (!inFence) {
      nextLine = nextLine.replace(/^(#{1,6})[ \t]+(.+)$/u, (match, hashes, title) => {
        const cleanedTitle = normalizeHeaderTitle(title);
        if (cleanedTitle === title.trim()) {
          return match;
        }
        headersCleanedInFile += 1;
        return cleanedTitle ? `${hashes} ${cleanedTitle}` : hashes;
      });
    }

    cleaned.push(nextLine);
  }

  let content = cleaned.join(newline);
  if (hadFinalNewline && !content.endsWith(newline)) {
    content += newline;
  }

  stats.visited += 1;
  if (content !== original) {
    stats.changed += 1;
    stats.headersCleaned += headersCleanedInFile;
    stats.trailingTrimmed += trailingTrimInFile;
    if (!dryRun) {
      fs.writeFileSync(filePath, content, 'utf8');
    }
    console.log(`${dryRun ? 'Would clean' : 'Cleaned'}: ${filePath}`);
  }
}

function processPath(currentPath, stats) {
  const policy = shouldSkipByPolicy(currentPath);
  if (policy.skip) {
    stats.skipped += 1;
    stats.skipReasons[policy.reason] = (stats.skipReasons[policy.reason] || 0) + 1;
    return;
  }

  const stat = fs.statSync(currentPath);
  if (stat.isFile()) {
    if (currentPath.endsWith('.md')) {
      cleanFile(currentPath, stats);
    }
    return;
  }

  if (!stat.isDirectory()) {
    return;
  }

  const entries = fs.readdirSync(currentPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git') {
      continue;
    }
    if (entry.name.startsWith('.')) {
      continue;
    }
    if (entry.isSymbolicLink()) {
      continue;
    }
    processPath(path.join(currentPath, entry.name), stats);
  }
}

const stats = {
  visited: 0,
  changed: 0,
  headersCleaned: 0,
  trailingTrimmed: 0,
  skipped: 0,
  skipReasons: {},
};

processPath(targetPath, stats);
console.log('');
console.log(`Visited files: ${stats.visited}`);
console.log(`Changed files: ${stats.changed}`);
console.log(`Headers cleaned: ${stats.headersCleaned}`);
console.log(`Trailing-space trims: ${stats.trailingTrimmed}`);
console.log(`Skipped paths: ${stats.skipped}`);
for (const [reason, count] of Object.entries(stats.skipReasons)) {
  console.log(`- ${reason}: ${count}`);
}
console.log(dryRun ? 'Dry run complete.' : 'Cleanup complete.');
