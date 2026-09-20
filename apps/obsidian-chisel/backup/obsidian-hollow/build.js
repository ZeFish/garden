const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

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

const stylesPath = path.join(__dirname, 'src', 'styles.css');
const outStyles = path.join(__dirname, 'styles.css');
if (fs.existsSync(stylesPath)) {
  fs.copyFileSync(stylesPath, outStyles);
  console.log('✓ styles.css copied');
}

console.log('✓ Hollow plugin built');
