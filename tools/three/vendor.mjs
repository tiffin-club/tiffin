// node tools/three/vendor.mjs <unpacked three package dir>
// Copies the pinned three.js build, and the addons a page may import with everything they import, into the app's
// static files (app-shell/web/public/assets/three/<version>/). A page imports them by bare name ('three',
// 'three/addons/...') through the import map the server writes (app-shell/src/play/three.ts).
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';

const src = process.argv[2];
if (!src) throw new Error('usage: node tools/three/vendor.mjs <dir of the unpacked three package>');
const { version } = JSON.parse(readFileSync(join(src, 'package.json'), 'utf8'));
const ADDONS = [
  'controls/OrbitControls.js', 'controls/TrackballControls.js', 'controls/DragControls.js',
  'geometries/RoundedBoxGeometry.js', 'geometries/TextGeometry.js', 'geometries/ConvexGeometry.js',
  'loaders/GLTFLoader.js', 'loaders/FontLoader.js', 'loaders/RGBELoader.js',
  'environments/RoomEnvironment.js', 'math/SimplexNoise.js', 'math/ImprovedNoise.js',
  'postprocessing/EffectComposer.js', 'postprocessing/RenderPass.js', 'postprocessing/UnrealBloomPass.js',
  'postprocessing/OutputPass.js', 'postprocessing/ShaderPass.js', 'postprocessing/BokehPass.js',
  'utils/BufferGeometryUtils.js', 'utils/SkeletonUtils.js', 'objects/Sky.js', 'lines/Line2.js', 'lines/LineMaterial.js', 'lines/LineGeometry.js',
];
const out = join(import.meta.dirname, '../../app-shell/web/public/assets/three', version);
rmSync(join(out, '..'), { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(src, 'build/three.module.min.js'), join(out, 'three.module.min.js'));
const jsm = join(src, 'examples/jsm'), seen = new Set();
const walk = (rel) => {
  if (seen.has(rel)) return; seen.add(rel);
  const text = readFileSync(join(jsm, rel), 'utf8');
  for (const m of text.matchAll(/(?:from|import)\s*['"](\.{1,2}\/[^'"]+)['"]/g)) walk(normalize(join(dirname(rel), m[1])));
};
ADDONS.forEach(walk);
for (const rel of seen) { mkdirSync(dirname(join(out, 'addons', rel)), { recursive: true }); cpSync(join(jsm, rel), join(out, 'addons', rel)); }
writeFileSync(join(out, 'FILES.txt'), ['three.module.min.js', ...[...seen].sort().map((r) => 'addons/' + r)].join('\n') + '\n');
const gen = join(import.meta.dirname, '../../app-shell/src/play/three.gen.ts');
writeFileSync(gen, `// Written by tools/three/vendor.mjs: the pinned three.js and the addons served from the app's own files.\nexport const THREE_VERSION = ${JSON.stringify(version)};\nexport const THREE_ADDONS: readonly string[] = ${JSON.stringify([...seen].sort())};\n`);
console.log(`three ${version}: ${seen.size} addon files in ${relative(process.cwd(), out)}`);
