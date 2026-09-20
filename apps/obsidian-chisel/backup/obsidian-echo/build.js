const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

// Bundle main.ts → main.js
esbuild.buildSync({
  entryPoints: ['src/main.js'],
  bundle: true,
  external: ['obsidian'],
  format: 'cjs',
  platform: 'node',
  target: 'es2018',
  outfile: 'main.js',
  minify: false,
  sourcemap: false,
});

// Copy styles
const stylesPath = path.join(__dirname, 'src', 'styles.css');
const outStyles = path.join(__dirname, 'styles.css');
if (fs.existsSync(stylesPath)) {
  fs.copyFileSync(stylesPath, outStyles);
  console.log('✓ styles.css copied');
} else {
  fs.writeFileSync(outStyles, '');
  console.log('✓ styles.css created (empty)');
}

console.log('✓ Echo plugin built');
