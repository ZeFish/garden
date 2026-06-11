const fs = require('fs');
const path = require('path');

const fontsDir = path.join(__dirname, '../packages/fonts');
const dirs = fs.readdirSync(fontsDir, { withFileTypes: true })
  .filter(d => d.isDirectory() && d.name !== 'node_modules' && d.name !== 'tools')
  .map(d => d.name);

for (const dir of dirs) {
  const fullPath = path.join(fontsDir, dir);
  const items = fs.readdirSync(fullPath);

  const hasFontsDir = items.includes('fonts');
  const hasCss = items.some(i => i.endsWith('.css'));
  const hasModule = items.includes('index.module.js');
  const hasMd = items.some(i => i.endsWith('.md') && i !== 'README.md');

  if (!hasFontsDir || !hasCss || !hasModule || !hasMd) {
    console.log(`[Missing in ${dir}] fonts: ${hasFontsDir}, css: ${hasCss}, module: ${hasModule}, md: ${hasMd}`);
  }
}
