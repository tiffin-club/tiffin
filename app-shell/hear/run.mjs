// The app's own listen() (web/src/hearing.ts), in a real browser, given recorded speech as its microphone, with a work beside it: what it
// sends to the speech service is kept as it is sent.   node hear/run.mjs <dir>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = process.argv[2], root = process.cwd(), HOME = 'https://tiffin.test';
const said = JSON.parse(readFileSync(dir + '/said.json', 'utf8'));
const bundle = async (o) => (await build({ bundle: true, write: false, logLevel: 'error', plugins: [{ name: 'url', setup: (b) => { b.onResolve({ filter: /\?url$/ }, (a) => ({ path: a.path, namespace: 'url' })); b.onLoad({ filter: /.*/, namespace: 'url' }, () => ({ contents: 'export default "/ear.js"' })); } }], ...o })).outputFiles[0].text;
const app = await bundle({ stdin: { contents: `import { listen } from './web/src/hearing.ts'; window.listen = listen;`, resolveDir: root }, format: 'iife' });
const { withSound } = await import('data:text/javascript;base64,' + Buffer.from(await bundle({ entryPoints: ['src/play/sound.ts'], format: 'esm', platform: 'node' })).toString('base64'));
const ear = existsSync('web/src/ear.worklet.js') ? readFileSync('web/src/ear.worklet.js', 'utf8') : '';
// What leaves the work is what a microphone near the speaker would have of it.
const OUT = `<script>(function(){var J=AudioNode.prototype.connect,m=new Map();window.outs=[];AudioNode.prototype.connect=function(to){if(to instanceof AudioDestinationNode){var c=to.context;if(!m.has(c)){var d=c.createMediaStreamDestination();m.set(c,d);outs.push(d.stream);}J.call(this,m.get(c));}return J.apply(this,arguments);};})();</script>`;
const work = (src) => withSound(`<!doctype html><html><head></head><body>${src ? `<script>(async()=>{const c=new AudioContext(),s=c.createBufferSource();s.buffer=await c.decodeAudioData(await(await fetch('${src}')).arrayBuffer());s.loop=true;s.connect(c.destination);s.start();window.ready=true})()</script>` : '<script>window.ready=true</script>'}</body></html>`).replace('<head>', '<head>' + OUT);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const wav = (b) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + b.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(b.length, 40); return Buffer.concat([h, b]); };
/** One hearing: `busy` ms of work on the screen's thread in every frame, `beside` what the work plays and how loud, `lift` ms from the end of the speech to the stop. */
async function hear(i, { busy = 0, beside = '', gain = 1, lift = 700 }) {
  const page = await browser.newPage(), pcm = [];
  page.on('pageerror', (e) => console.log('page error', e.message));
  await page.route(HOME + '/**', (r) => { const p = new URL(r.request().url()).pathname;
    if (p === '/') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><body><iframe src="/work" allow="autoplay"></iframe><script src="/app.js"></script>' });
    if (p === '/work') return r.fulfill({ contentType: 'text/html', body: work(beside && `/${beside}.wav`) });
    if (p === '/app.js') return r.fulfill({ contentType: 'text/javascript', body: app });
    if (p === '/ear.js') return r.fulfill({ contentType: 'text/javascript', body: ear });
    if (p.endsWith('.wav')) return r.fulfill({ contentType: 'audio/wav', body: readFileSync(dir + p) });
    if (p === '/api/hear') return r.fulfill({ json: { id: 'h', url: 'wss://speech.test/' } });
    return r.fulfill({ json: {} }); });
  await page.routeWebSocket('wss://speech.test/', (ws) => { ws.onMessage((m) => { const x = JSON.parse(m); if (x.commit) ws.send(JSON.stringify({ message_type: 'committed_transcript', text: 'ok' })); else pcm.push(Buffer.from(x.audio_base_64, 'base64')); }); });
  await page.goto(HOME + '/'); await page.waitForFunction(() => frames[0].ready);
  await page.evaluate(async ({ i, busy, gain, lift }) => {
    const c = new AudioContext({ sampleRate: 48000 }), b = await c.decodeAudioData(await (await fetch(`/s${i}.wav`)).arrayBuffer()), out = c.createMediaStreamDestination();
    // A room is never digital silence.
    const room = c.createBufferSource(), rb = c.createBuffer(1, 48000, 48000), d = rb.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = (Math.random() - .5) * .001; room.buffer = rb; room.loop = true; room.connect(out); room.start();
    let ends; const over = new Promise((ok) => { ends = ok; });
    navigator.mediaDevices.getUserMedia = async () => {
      for (const s of frames[0].outs) { const m = c.createMediaStreamSource(s), g = c.createGain(); g.gain.value = gain; m.connect(g); g.connect(out); }
      const s = c.createBufferSource(); s.buffer = b; s.connect(out); s.start(c.currentTime + .8); setTimeout(ends, 800 + b.duration * 1000 + lift); return out.stream; };
    if (busy) { const f = () => { const t = performance.now(); while (performance.now() - t < busy); requestAnimationFrame(f); }; requestAnimationFrame(f); }
    const h = window.listen({ onWords() {}, onLevel() {}, onRest() {}, onEnd() {}, onMiss(w) { console.log('miss', w); } });
    await over; await h.stop();
  }, { i, busy, gain, lift });
  await page.close(); return Buffer.concat(pcm);
}
const next = (i) => (i + 1) % said.length;
const cases = { quiet: () => ({}), slow60: () => ({ busy: 60 }), slow100: () => ({ busy: 100 }), slow200: () => ({ busy: 200 }), music: () => ({ beside: 'music' }), voice: (i) => ({ beside: 's' + next(i), gain: .56 }), lift: () => ({ lift: -120 }) };
const got = [];
for (const [name, of] of Object.entries(cases)) for (let i = 0; i < 10; i++) {
  const b = await hear(i, of(i)), ms = b.length / 32; writeFileSync(`${dir}/${name}-${i}.wav`, wav(b));
  got.push({ name, i, ms: Math.round(ms), whole: Math.round(said[i].ms + 800 + (of(i).lift ?? 700)) });
}
// How much of the sound is kept, by how heavy the work is.
for (const busy of [20, 40]) { const b = await hear(0, { busy }); writeFileSync(`${dir}/heavy-${busy}.wav`, wav(b)); console.log('@@KEPT', JSON.stringify({ busy, ms: Math.round(b.length / 32), whole: Math.round(said[0].ms + 1500) })); }
writeFileSync(dir + '/got.json', JSON.stringify(got)); await browser.close();
