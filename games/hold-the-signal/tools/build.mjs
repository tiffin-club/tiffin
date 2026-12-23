// node tools/build.mjs [--dev] : bundles src into dist/ (index.html, app.js, assets/), as the page is served
import { build } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { gzipSync } from 'zlib';
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'dist'), dev = process.argv.includes('--dev');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
for (const f of fs.readdirSync(path.join(root, 'assets'))) {
  const from = path.join(root, 'assets', f), to = path.join(out, 'assets', f);
  if (f.endsWith('.bin')) fs.writeFileSync(to, gzipSync(fs.readFileSync(from), { level: 9 }));
  else fs.copyFileSync(from, to);
}
fs.copyFileSync(path.join(root, 'index.html'), path.join(out, 'index.html'));
await build({ entryPoints: [path.join(root, 'src/game.js')], bundle: true, minify: !dev, format: 'iife', target: 'es2020', outfile: path.join(out, 'app.js'), logLevel: 'warning' });
const size = fs.readdirSync(path.join(out, 'assets')).reduce((s, f) => s + fs.statSync(path.join(out, 'assets', f)).size, fs.statSync(path.join(out, 'app.js')).size);
console.log('app.js', (fs.statSync(path.join(out, 'app.js')).size / 1024) | 0, 'KB, all', (size / 1048576).toFixed(1), 'MB');
