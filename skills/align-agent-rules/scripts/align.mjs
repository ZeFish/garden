#!/usr/bin/env node

import fs from 'fs';
import path from 'path';

const targetDir = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();

if (!fs.existsSync(targetDir)) {
  console.error(`Error: Target directory does not exist: ${targetDir}`);
  process.exit(1);
}

// Safety check: verify README.md exists to redirect to
const readmePath = path.join(targetDir, 'README.md');
if (!fs.existsSync(readmePath)) {
  console.warn(`Warning: No README.md found at ${targetDir}. Redirection links might be broken until a README.md is created.`);
}

const standardRedirection = (title, relativePath) => `---
mode: read
visibility: private
---

# ${title}

> [!important]
> **→ Read [\`README.md\`](${relativePath}). It is the single source of truth**

All rules, conventions, and instructions for agents are defined in the root [README.md](${relativePath}). Please refer to it directly.
`;

const filesToCreate = [
  {
    name: 'AGENTS.md',
    content: standardRedirection('AGENTS Instructions', './README.md'),
    subDir: ''
  },
  {
    name: 'GEMINI.md',
    content: standardRedirection('Gemini Instructions', './README.md'),
    subDir: ''
  },
  {
    name: 'CLAUDE.md',
    content: standardRedirection('Claude Instructions', './README.md'),
    subDir: ''
  },
  {
    name: 'copilot-instructions.md',
    content: standardRedirection('GitHub Copilot Instructions', '../../README.md'),
    subDir: '.github'
  }
];

console.log(`Aligning agent rules in: ${targetDir}`);

for (const file of filesToCreate) {
  const writeDir = file.subDir ? path.join(targetDir, file.subDir) : targetDir;
  
  if (!fs.existsSync(writeDir)) {
    fs.mkdirSync(writeDir, { recursive: true });
  }
  
  const destPath = path.join(writeDir, file.name);
  fs.writeFileSync(destPath, file.content, 'utf8');
  console.log(`  ✓ Created/Updated: ${path.relative(targetDir, destPath)}`);
}

// Platforms aggregation: Sync all workspace skills to agent-specific formats
const skillsDir = path.join(targetDir, 'skills');
const claudeSkillsDir = path.join(targetDir, '.claude', 'skills');

if (fs.existsSync(skillsDir)) {
  console.log('Aggregating platform-specific skills...');
  
  if (!fs.existsSync(claudeSkillsDir)) {
    fs.mkdirSync(claudeSkillsDir, { recursive: true });
  }

  const items = fs.readdirSync(skillsDir);
  for (const item of items) {
    const itemPath = path.join(skillsDir, item);
    
    // Ignore dotfiles, files, and metadata
    if (fs.statSync(itemPath).isDirectory() && !item.startsWith('.')) {
      const symlinkPath = path.join(claudeSkillsDir, item);
      const targetSymlinkPath = `../../skills/${item}`;
      
      try {
        if (fs.existsSync(symlinkPath) || fs.lstatSync(symlinkPath).isSymbolicLink()) {
          fs.unlinkSync(symlinkPath);
        }
      } catch (err) {
        // Doesn't exist, proceed
      }
      
      fs.symlinkSync(targetSymlinkPath, symlinkPath, 'dir');
      console.log(`  ✓ Platform-synced Claude skill: ${item} -> ${targetSymlinkPath}`);
    }
  }
}

console.log('Alignment completed successfully!');
