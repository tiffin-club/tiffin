// A page in an AI app's message finds its own files (src/play/away.ts), in a real browser and under a frame that refuses a <base>,
// stands on another origin and lets nothing fetch blob: or data:, the strictest an AI app's frame is known to be.
//   node tests/away.e2e.mjs
import { createRequire } from 'node:module';
import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)('playwright');

const HOME = 'https://tiffin.test', AT = `${HOME}/play/pg_1/~v0123456789/`, BOX = 'https://box.test';
const { outputFiles } = await build({ entryPoints: [new URL('../src/play/away.ts', import.meta.url).pathname], bundle: true, format: 'esm', write: false });
const { away } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const fail = (m) => { throw new Error(m); };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
/** Each way a page names a file as it runs, by the file's own name: every one is asked of tiffin, and none of the box. */
const WAYS = {
  'tag.png': '', 'root.css': '', 'style.png': '', 'module.js': '', 'later.js': `import('./later.js')`,
  'src.png': `new Image().src='src.png'`, 'attr.png': `var i=document.createElement('img');i.setAttribute('src','./attr.png')`,
  'inner.png': `d.innerHTML='<b><img src="inner.png"></b>'`, 'beside.png': `d.insertAdjacentHTML('beforeend','<img src=\\'beside.png\\'>')`,
  'camel.png': `d.style.backgroundImage='url(camel.png)'`, 'dash.png': `d2.style['background-image']='url("dash.png")'`, 'prop.png': `d3.style.setProperty('background-image','url(prop.png)')`, 'text.png': `d4.style.cssText='background:url(text.png)'`,
  'sheet.png': `var s=document.createElement('style');s.textContent='#d5{background:url(sheet.png)}';document.head.append(s)`,
  'fetch.json': `fetch('fetch.json')`, 'url.json': `fetch(new URL('url.json',document.baseURI))`, 'request.json': `fetch(new Request('request.json'))`, 'xhr.json': `var x=new XMLHttpRequest();x.open('GET','a/../xhr.json');x.send()`,
  'made.json': `var a=document.createElement('a');a.setAttribute('href','made.json');fetch(a.href)`,
  'sound.mp3': `new Audio('sound.mp3').load()`, 'font.woff2': `new FontFace('F','url(font.woff2)').load().catch(function(){})`, 'worker.js': `new Worker('worker.js')`,
};
const { withWorkers } = await (async () => { const b = await build({ entryPoints: [new URL('../src/play/workers.ts', import.meta.url).pathname], bundle: true, format: 'esm', write: false }); return import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].text).toString('base64')); })();
const PAGE = `<!doctype html><html><head><base href="${AT}"><link rel="stylesheet" href="/assets/root.css"><style>#s{background:url('style.png')}</style></head><body><img src="tag.png"><i id="s">.</i><div id="d">.</div><div id="d2">.</div><div id="d3">.</div><div id="d4">.</div><div id="d5">.</div>
<script type="module">import './module.js';</script><script>var d=document.getElementById('d'),told=[];
${Object.values(WAYS).filter(Boolean).map((js) => `try{(function(){${js}})()}catch(e){told.push(String(e))}`).join('\n')}
Promise.all([fetch('data:application/json,{"n":1}').then(r=>r.json()),fetch(URL.createObjectURL(new Blob(['{"n":2}'],{type:'application/json'}))).then(r=>r.json()),fetch('data:text/plain;base64,aGk=').then(r=>r.text())]).then(function(v){parent.postMessage({v:v,told:told},'*')},function(e){parent.postMessage({v:String(e),told:told},'*')});</script></body></html>`;
const CSP = `default-src 'none'; script-src 'self' 'unsafe-inline' blob: ${HOME}; style-src 'self' 'unsafe-inline' ${HOME}; img-src 'self' data: blob: ${HOME}; font-src 'self' ${HOME}; media-src 'self' ${HOME}; connect-src 'self' ${HOME}; worker-src blob:; base-uri 'self'`;
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext(), page = await ctx.newPage(), home = new Set(), strayed = new Set();
  await ctx.route(HOME + '/**', (r) => { const f = new URL(r.request().url()).pathname; home.add(f); const kind = f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : f.endsWith('.png') ? 'image/png' : 'application/octet-stream'; return r.fulfill({ body: f.endsWith('.png') ? PNG : f.endsWith('.json') ? '{}' : '', headers: { 'content-type': kind, 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' } }); });
  await ctx.route(BOX + '/**', (r) => { const f = new URL(r.request().url()).pathname; if (f !== '/v/view') strayed.add(f); return r.fulfill({ headers: { 'content-type': 'text/html', 'content-security-policy': CSP }, body: '<!doctype html><iframe id="f" sandbox="allow-scripts"></iframe>' }); });
  // One refused by the frame's policy is never asked, so what the browser says of it is read too.
  page.on('console', (m) => { const u = m.text().match(/https:\/\/box\.test\/[^\s'"]+/); if (u) strayed.add(u[0]); });
  await page.goto(BOX + '/v/view');
  const said = await page.evaluate((html) => new Promise((ok) => { addEventListener('message', (e) => { if (e.data?.v) ok(e.data); }); document.getElementById('f').srcdoc = html; setTimeout(() => ok({ v: 'nothing said', told: [] }), 8000); }), away(withWorkers(PAGE), AT));
  await page.waitForTimeout(1000);
  if (said.told.length) fail('it threw: ' + said.told.join('; '));
  if (JSON.stringify(said.v) !== '[{"n":1},{"n":2},"hi"]') fail('what it holds itself was not given back: ' + JSON.stringify(said.v));
  const missed = Object.keys(WAYS).filter((f) => !home.has(f === 'root.css' ? '/assets/root.css' : new URL(f, AT).pathname));
  if (missed.length || strayed.size) fail(`not asked of tiffin: ${missed.join(', ') || 'none'}; asked of the frame: ${[...strayed].join(', ') || 'none'}`);
  console.log(`away: ${Object.keys(WAYS).length} ways to name a file, each read from the page's own place`);
} finally { await browser.close(); }
