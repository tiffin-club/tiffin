// node tools/build.mjs [--part N] [--dev] : bundles src into dist/ (index.html, app.js, assets/), as the page is served.
// Part 1 is src/ as it stands. Another part is the same engine with its own files over it: any module of src/ that also
// stands in src/partN/ is taken from there ('../x.js' inside partN means the one underneath), out to distN/.
import { build } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { gzipSync } from 'zlib';
const at = process.argv.indexOf('--part'), part = at > 0 ? +process.argv[at + 1] : 1;
const root = path.resolve(import.meta.dirname, '..'), src = path.join(root, 'src'), over = path.join(src, 'part' + part), out = path.join(root, part > 1 ? 'dist' + part : 'dist'), dev = process.argv.includes('--dev');
const own = part > 1 ? JSON.parse(fs.readFileSync(path.join(over, 'assets.json'), 'utf8')) : { drop: [] };
const drop = own.drop.map((d) => new RegExp('^' + d + '$'));
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
const sets = [path.join(root, 'assets')];
if (part > 1) sets.push(path.join(root, 'assets' + part));
for (const dir of sets)
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    if (dir === sets[0] && drop.some((d) => d.test(f))) continue;
    const from = path.join(dir, f), to = path.join(out, 'assets', f);
    if (f.endsWith('.bin')) fs.writeFileSync(to, gzipSync(fs.readFileSync(from), { level: 9 }));
    else fs.copyFileSync(from, to);
  }
fs.copyFileSync(part > 1 ? path.join(over, 'index.html') : path.join(root, 'index.html'), path.join(out, 'index.html'));
const layered = {
  name: 'layered',
  setup(b) {
    b.onResolve({ filter: /^\.\.?\// }, (a) => {
      const f = path.resolve(a.resolveDir, a.path), o = path.join(over, path.basename(f));
      if (path.dirname(f) === src && a.resolveDir === src && fs.existsSync(o)) return { path: o };
    });
  },
};
await build({ entryPoints: [path.join(src, 'game.js')], bundle: true, minify: !dev, format: 'iife', target: 'es2020', outfile: path.join(out, 'app.js'), logLevel: 'warning', plugins: part > 1 ? [layered] : [] });
const size = fs.readdirSync(path.join(out, 'assets')).reduce((s, f) => s + fs.statSync(path.join(out, 'assets', f)).size, fs.statSync(path.join(out, 'app.js')).size);
console.log('part', part, 'app.js', (fs.statSync(path.join(out, 'app.js')).size / 1024) | 0, 'KB, all', size, 'bytes');
