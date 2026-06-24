const fs = require('fs');

function stripModuleSyntax(code) {
  return code
    .replace(/import\s+[\s\S]*?from\s+['"].*?['"]\s*;?/g, '')
    .replace(/export\s+default\s+/g, '')
    .replace(/export\s*\{[^}]*\}\s*;?/g, '')
    .replace(/export\s+/g, '');
}

const html = fs.readFileSync('index.html', 'utf8');
const style = fs.readFileSync('style.css', 'utf8');
const storage = stripModuleSyntax(fs.readFileSync('src/storage.js', 'utf8'));
const state = stripModuleSyntax(fs.readFileSync('src/state.js', 'utf8'));
const ui = stripModuleSyntax(fs.readFileSync('src/ui.js', 'utf8'));
const app = stripModuleSyntax(fs.readFileSync('src/app.js', 'utf8'));

const combinedJS = `${storage}\n${state}\n${ui}\n${app}`;

let output = html
  .replace('<link rel="stylesheet" href="style.css">', `<style>\n${style}\n  </style>`)
  .replace('<script type="module" src="src/app.js"></script>', `<script>\n${combinedJS}\n  </script>`);

fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', output);
console.log('✓ Build complete: dist/index.html');
