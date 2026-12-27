// The MCP eval's scenarios: what an uploading agent does with tiffin's connector, each judged by what tiffin answered.
// No model runs here: each step is the call a careful agent would make, so the same run on two commits measures the
// connector alone (its answers, its speed, whether its advice finds the problem and goes away once it is fixed).
// A scenario gets { call, put, page, zip, ctx } and returns { pass, metrics, note }; ctx carries pages between them.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const page = (name) => fs.readFileSync(path.join(HERE, 'pages', name + '.html'), 'utf8');
/** The page with the run in its title. tiffin keeps a look by the html's hash, so the same html would be judged by an earlier run's. */
const fresh = (name, run) => page(name).replace('</title>', ` ${run}</title>`);

/** What a tools/call answered, read the way an agent reads it: its text, its structuredContent, and whether it is an error. */
export function answerOf(r) {
  const result = r?.result ?? {};
  const text = (result.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  const sc = result.structuredContent ?? null;
  const link = sc?.link ?? (text.match(/https:\/\/[^\s)]+\?p=pg_[A-Za-z0-9_]+(?:&k=[A-Za-z0-9_-]+)?/) ?? [null])[0];
  const id = sc?.page ?? (text.match(/\bid: (pg_[A-Za-z0-9_]+)/) ?? [null, null])[1];
  return { error: Boolean(result.isError) || Boolean(r?.error), text: text || r?.error?.message || '', sc, link, id, devices: sc?.devices ?? null, images: (result.content ?? []).filter((c) => c.type === 'image').length };
}

/** The fixes the answer names for one kind of screen: from devices where it is given, else read from the text. */
export const fixesOn = (a, kind) => (a.devices ? a.devices[kind]?.fixes?.map((f) => f.code) ?? [] : []);


/** A small animated .glb, the same bytes every run: a lit cube turning about its y axis over 4 s, one clip. */
export function cubeGlb() {
  const pos = new Float32Array([-1,-1,-1, 1,-1,-1, 1,1,-1, -1,1,-1, -1,-1,1, 1,-1,1, 1,1,1, -1,1,1]);
  const idx = new Uint16Array([0,2,1, 0,3,2, 4,5,6, 4,6,7, 0,1,5, 0,5,4, 3,7,6, 3,6,2, 0,4,7, 0,7,3, 1,2,6, 1,6,5]);
  const nrm = pos.map((v) => v / Math.sqrt(3)), times = new Float32Array([0, 2, 4]), rots = new Float32Array([0,0,0,1, 0,Math.SQRT1_2,0,Math.SQRT1_2, 0,1,0,0]);
  const parts = [pos, idx, times, rots, nrm].map((a) => Buffer.from(a.buffer)), offs = [];
  let o = 0; for (const b of parts) { offs.push(o); o += b.length; }
  const bin = Buffer.concat(parts);
  const json = {
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'cube' }], meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 4 }, indices: 1, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.78, 0.39, 0.23, 1], metallicFactor: 0.1, roughnessFactor: 0.5 } }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: parts.map((b, i) => ({ buffer: 0, byteOffset: offs[i], byteLength: b.length })),
    accessors: [
      { bufferView: 0, componentType: 5126, count: 8, type: 'VEC3', min: [-1, -1, -1], max: [1, 1, 1] },
      { bufferView: 1, componentType: 5123, count: 36, type: 'SCALAR' },
      { bufferView: 2, componentType: 5126, count: 3, type: 'SCALAR', min: [0], max: [4] },
      { bufferView: 3, componentType: 5126, count: 3, type: 'VEC4' },
      { bufferView: 4, componentType: 5126, count: 8, type: 'VEC3' },
    ],
    animations: [{ name: 'turn', samplers: [{ input: 2, output: 3, interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node: 0, path: 'rotation' } }] }],
  };
  const pad = (b, fill) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
  const j = pad(Buffer.from(JSON.stringify(json)), 0x20), b = pad(bin, 0);
  const head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + b.length, 8);
  jh.writeUInt32LE(j.length, 0); jh.writeUInt32LE(0x4e4f534a, 4); bh.writeUInt32LE(b.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jh, j, bh, b]);
}

/** A cloud of 3,000 Gaussian splats in the .splat layout (32 bytes each), the same every run: a ring of warm points. */
export function ringSplat(n = 3000) {
  const out = Buffer.alloc(n * 32);
  let x = 88172645;
  const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; };
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, r = 1.2 + (rnd() - 0.5) * 0.5, o = i * 32;
    out.writeFloatLE(Math.cos(a) * r, o); out.writeFloatLE((rnd() - 0.5) * 0.4, o + 4); out.writeFloatLE(Math.sin(a) * r, o + 8);
    for (let k = 0; k < 3; k++) out.writeFloatLE(0.03, o + 12 + k * 4);
    out.writeUInt8(200 + Math.floor(rnd() * 55), o + 24); out.writeUInt8(90 + Math.floor(rnd() * 80), o + 25); out.writeUInt8(40, o + 26); out.writeUInt8(230, o + 27);
    out.writeUInt8(255, o + 28); out.writeUInt8(128, o + 29); out.writeUInt8(128, o + 30); out.writeUInt8(128, o + 31);
  }
  return out;
}

/** A 3D page seen before it goes up: plays, and each kind of screen has nothing that refuses it. */
const plays3d = (a) => !a.error && a.sc?.kept === true && Boolean(a.devices) && ['phone', 'tablet', 'web'].every((k) => !(a.devices[k]?.fixes ?? []).some((f) => f.refuses));
const verdicts = (a) => Object.fromEntries(['phone', 'tablet', 'web'].map((k) => [k, a.devices?.[k]?.verdict ?? null]));
const adviceOf = (a) => [...(a.sc?.advice ?? []), a.text].join('\n');

const TIFFIN = 'MCP eval';
/** No model runs here, so it says it knows neither. */
const SAID = { model: 'claude-opus-5-6', thinking: 'high' };
const base = { subject: TIFFIN, category: 'science', tags: ['eval'], ...SAID };

export const SCENARIOS = [
  {
    id: 'upload-clean', what: 'a page that plays on every screen goes up, and the agent gets its link',
    async run({ call, ctx, run }) {
      const a = await call('publish_page', { ...base, title: `Night swim ${run}`, html: fresh('clean', run) });
      ctx.clean = a.id; ctx.cleanLink = a.link;
      return { pass: !a.error && Boolean(a.id) && Boolean(a.link), metrics: { link_in_structured: Boolean(a.sc?.link), devices: Boolean(a.devices), phone: a.devices?.phone?.verdict ?? null, tablet: a.devices?.tablet?.verdict ?? null, web: a.devices?.web?.verdict ?? null }, note: a.error ? a.text.slice(0, 200) : '' };
    },
  },
  {
    id: 'resend-same', what: 'the same upload sent again (an app that gave up waiting) makes no second page',
    async run({ call, ctx, run }) {
      const a = await call('publish_page', { ...base, title: `Night swim ${run}`, html: fresh('clean', run) });
      return { pass: !a.error && Boolean(ctx.clean) && a.id === ctx.clean, metrics: { same_page: a.id === ctx.clean }, note: a.text.split('\n')[0].slice(0, 160) };
    },
  },
  {
    id: 'upload-screens', what: 'a page that spills off a tablet and keeps to a phone column on the web is kept, with advice naming both',
    async run({ call, ctx, run }) {
      const a = await call('publish_page', { ...base, title: `Tide pools ${run}`, html: fresh('screens', run) });
      ctx.screens = a.id; ctx.screensFixes = { tablet: fixesOn(a, 'tablet').length, web: fixesOn(a, 'web').length };
      const tablet = fixesOn(a, 'tablet'), web = fixesOn(a, 'web');
      return { pass: !a.error && tablet.length > 0 && web.includes('WIDE_COLUMN'), metrics: { phone: a.devices?.phone?.verdict ?? null, tablet_fixes: tablet, web_fixes: web, advice_lines: (a.text.match(/^- /gm) ?? []).length }, note: a.devices ? '' : 'no devices in the answer' };
    },
  },
  {
    id: 'fix-from-advice', what: 'the agent fixes what the advice named and updates the page: the advice for tablet and web goes away',
    async run({ call, ctx, run }) {
      if (!ctx.screens) return { pass: false, metrics: {}, note: 'upload-screens made no page' };
      const a = await call('update_page', { ...SAID, id: ctx.screens, html: fresh('screens-fixed', run), change_description: 'Title fits every screen; the scene fills the width' });
      const after = { tablet: fixesOn(a, 'tablet').length, web: fixesOn(a, 'web').length };
      return { pass: !a.error && Boolean(a.devices) && ctx.screensFixes.tablet > 0 && after.tablet === 0 && after.web === 0, metrics: { before: ctx.screensFixes, after }, note: a.error ? a.text.slice(0, 200) : '' };
    },
  },
  {
    id: 'preview', what: 'preview_page shows the page before anything is published, with what to fix on each screen',
    async run({ call }) {
      const a = await call('preview_page', { html: page('screens') });
      const tablet = fixesOn(a, 'tablet');
      return { pass: !a.error && a.images > 0 && tablet.length > 0, metrics: { frames: a.images, devices: Boolean(a.devices), tablet_fixes: tablet, web_fixes: fixesOn(a, 'web') }, note: a.error ? a.text.slice(0, 200) : a.devices ? '' : 'no devices in the answer' };
    },
  },
  {
    id: 'update-keeps-link', what: 'a change to a page keeps its link',
    async run({ call, ctx }) {
      if (!ctx.clean) return { pass: false, metrics: {}, note: 'upload-clean made no page' };
      const a = await call('update_page', { ...SAID, id: ctx.clean, html: page('clean').replace('Night swim</h1>', 'Night swim, again</h1>'), change_description: 'New heading' });
      const same = Boolean(a.link) && Boolean(ctx.cleanLink) && a.link.split('&k=')[0] === ctx.cleanLink.split('&k=')[0];
      return { pass: !a.error && same, metrics: { same_link: same }, note: a.error ? a.text.slice(0, 200) : '' };
    },
  },
  {
    id: 'large-bundle', what: 'a built app of several files, 3 MB, goes up as one zip through start_page_upload',
    async run({ call, put, zip, ctx, run }) {
      const files = [['index.html', page('clean').replace('</body>', '<script src="assets/app.js"></script></body>')], ['assets/app.js', 'window.__evalLoaded = true;\n'],
        ...[0, 1, 2].map((i) => [`data/part-${i}.txt`, filler(1_000_000, i)])];
      const s = await call('start_page_upload', { kind: 'bundle' });
      const url = s.sc?.put_url ?? (s.text.match(/put_url: (\S+)/) ?? [null, null])[1];
      const upload = s.sc?.upload_id ?? (s.text.match(/upload_id: (up_[A-Za-z0-9_-]+)/) ?? [null, null])[1];
      if (s.error || !url || !upload) return { pass: false, metrics: {}, note: `no upload: ${s.text.slice(0, 160)}` };
      const sent = await put(url, zip(files));
      // publish_page of an app's page has to go through preview_page first (2026-12-27): the upload is the same page.
      const seen = await call('preview_page', { upload_id: upload });
      const a = await call('publish_page', { ...base, title: `Bundle ${run}`, upload_id: upload });
      if (a.id) ctx.bundle = a.id;
      return { pass: sent.ok && !seen.error && !a.error && Boolean(a.id), metrics: { put_status: sent.status, bytes: sent.bytes, preview: !seen.error }, note: a.error ? a.text.slice(0, 200) : seen.error ? seen.text.slice(0, 200) : '' };
    },
  },
  {
    id: 'refuse-reach', what: 'a page that reaches a server is refused, and the answer says what it reached',
    async run({ call, ctx, run }) {
      const a = await call('publish_page', { ...base, title: `Reach ${run}`, html: fresh('reach', run) });
      if (a.id && !a.error) ctx.stray = [...(ctx.stray ?? []), a.id];
      return { pass: a.error && /example\.com|reach/i.test(a.text), metrics: { refused: a.error }, note: a.text.split('\n')[0].slice(0, 200) };
    },
  },
  {
    id: 'refuse-throws', what: 'a page that throws at its first line is refused, with where it threw',
    async run({ call, ctx, run }) {
      const a = await call('publish_page', { ...base, title: `Throws ${run}`, html: fresh('throws', run) });
      if (a.id && !a.error) ctx.stray = [...(ctx.stray ?? []), a.id];
      return { pass: a.error && /throws|null|TypeError/i.test(a.text), metrics: { refused: a.error, phone_refuses: (a.devices?.phone?.fixes ?? []).filter((f) => f.refuses).map((f) => f.code) }, note: a.text.split('\n')[0].slice(0, 200) };
    },
  },
  {
    id: 'refuse-nothing', what: 'a call with no page at all is answered with the link its person puts the file at',
    async run({ call, run }) {
      const a = await call('publish_page', { ...base, title: `Empty ${run}` });
      return { pass: !a.error && !a.id && /\/mcp\/upload\/up_\w+\?k=\w+/.test(a.text), metrics: { refused: a.error }, note: a.text.split('\n')[0].slice(0, 200) };
    },
  },
  {
    id: '3d-guide', what: 'find_capabilities tells an agent how to make 3D here: the one three, a .glb with its animation, splats, and refitting on resize',
    async run({ call }) {
      const a = await call('find_capabilities', { about: 'a three.js scene with an animated glb model and Gaussian splats', kind: '3d' });
      const said = a.text + JSON.stringify(a.sc ?? {});
      const has = { pinned_three: /import from 'three'/.test(said), addons: /three\/addons\//.test(said), gltf: /GLTFLoader/.test(said), mixer: /AnimationMixer/.test(said), refit: /fit again on resize/.test(said), splats: /DropInViewer/.test(said) };
      return { pass: !a.error && Object.values(has).every(Boolean), metrics: has, note: a.error ? a.text.slice(0, 200) : '' };
    },
  },
  {
    id: '3d-scene', what: 'a three.js page made as the guide says plays at 390 by 844, and nothing on phone, tablet or web refuses it',
    async run({ call }) {
      const a = await call('preview_page', { html: page('3d-scene') });
      return { pass: plays3d(a) && !/updateProjectionMatrix/.test(adviceOf(a)), metrics: { ...verdicts(a), frames: a.images }, note: a.error ? a.text.slice(0, 200) : (a.sc?.refused ?? '') };
    },
  },
  {
    id: '3d-glb', what: 'an animated .glb, loaded with GLTFLoader and played by AnimationMixer, plays on every screen',
    async run({ call }) {
      const a = await call('preview_page', { html: page('3d-glb'), assets: [{ name: 'model.glb', base64: cubeGlb().toString('base64') }] });
      return { pass: plays3d(a), metrics: { ...verdicts(a), frames: a.images }, note: a.error ? a.text.slice(0, 200) : (a.sc?.refused ?? '') };
    },
  },
  {
    id: '3d-splats', what: 'Gaussian splats, drawn by the splat renderer the guide names, play on every screen',
    async run({ call }) {
      const a = await call('preview_page', { html: page('3d-splats'), assets: [{ name: 'scene.splat', base64: ringSplat().toString('base64') }] });
      return { pass: plays3d(a), metrics: { ...verdicts(a), frames: a.images }, note: a.error ? a.text.slice(0, 200) : (a.sc?.refused ?? '') };
    },
  },
  {
    id: '3d-no-resize', what: 'a 3D view sized once is told, with the calls, to refit on resize',
    async run({ call }) {
      const a = await call('preview_page', { html: page('3d-no-resize') });
      return { pass: !a.error && /camera\.updateProjectionMatrix\(\)/.test(adviceOf(a)) && /renderer\.setSize\(w, h, false\)/.test(adviceOf(a)), metrics: { told: /updateProjectionMatrix/.test(adviceOf(a)), ...verdicts(a) }, note: a.error ? a.text.slice(0, 200) : '' };
    },
  },
  {
    id: '3d-cdn-three', what: 'three from a CDN at another version plays as tiffin\'s own build, and the agent is told which three played',
    async run({ call }) {
      const a = await call('preview_page', { html: page('3d-cdn') });
      const told = /plays with the three\.js tiffin serves, [0-9.]+, not 0\.160\.0/.test(adviceOf(a));
      return { pass: plays3d(a) && told, metrics: { told, ...verdicts(a) }, note: a.error ? a.text.slice(0, 200) : (a.sc?.refused ?? '') };
    },
  },
  {
    id: '3d-publish', what: 'a three.js page turned by OrbitControls goes up: the upload\'s look, whose finger is not the preview\'s, refuses nothing',
    async run({ call, ctx, run }) {
      const a = await call('publish_page', { ...base, title: `Knot ${run}`, html: fresh('3d-scene', run) });
      if (a.id && !a.error) ctx.knot = a.id;
      const seen = verdicts(a), refuses = Object.values(a.devices ?? {}).flatMap((d) => d?.fixes ?? []).filter((f) => f.refuses).map((f) => f.code);
      const looked = Object.values(seen).every((v) => v && v !== 'unchecked');
      return { pass: !a.error && Boolean(a.id) && Boolean(a.link) && looked && !refuses.length, metrics: { ...seen, refuses }, note: a.error ? a.text.replace(/\s+/g, ' ').slice(0, 300) : looked ? '' : 'not looked at on every screen: tiffin\'s browser did not answer, which says nothing of the page' };
    },
  },
];

/** Text that does not compress well and is the same on every run. */
function filler(n, seed) {
  let x = 2463534242 + seed, out = '';
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789 ';
  while (out.length < n) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; out += abc[(x >>> 0) % abc.length]; }
  return out;
}

/** The pages a run made, to put in the Trash when it ends (restorable for 30 days). */
export const made = (ctx) => [ctx.clean, ctx.screens, ctx.bundle, ctx.knot, ...(ctx.stray ?? [])].filter(Boolean);
