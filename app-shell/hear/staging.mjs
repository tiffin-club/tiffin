// The test place as it stands, nobody signed in: a work that sounds goes silent while the app hears, and is heard again; and the recorder runs under the app's own policy.
import { createRequire } from 'node:module';
const { chromium, webkit } = createRequire(import.meta.url)('playwright');
const HOST = 'https://staging.tiffin.club', WANT = process.env.WANT;
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? '@@ok   ' : '@@FAIL ') + m); };
for (const h of [HOST, 'https://hermes.tiffin.club']) { const r = await (await fetch(h + '/api/health', { headers: { accept: 'application/json' } })).json().catch(() => ({})); const c = r.release ? await (await fetch(`https://api.github.com/repos/tiffin-club/tiffin/compare/${WANT}...${r.release}`, { headers: { authorization: 'Bearer ' + process.env.GH } })).json() : {}; say(['ahead', 'identical'].includes(c.status), `${new URL(h).host} runs the merged change (${String(r.release).slice(0, 8)}, ${c.status})`); }
const EAR = () => { if (!window.AudioNode) return; const join = AudioNode.prototype.connect, ends = new Map(), media = new Set(), play = HTMLMediaElement.prototype.play, muted = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'muted').get, vol = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'volume').get;
  AudioNode.prototype.connect = function (to) { if (to instanceof AudioDestinationNode && !(to.context instanceof OfflineAudioContext)) { if (!ends.has(to.context)) ends.set(to.context, to.context.createAnalyser()); join.call(this, ends.get(to.context)); } return join.apply(this, arguments); };
  HTMLMediaElement.prototype.play = function () { media.add(this); return play.apply(this, arguments); };
  window.heardNow = () => ({ web: Math.max(0, ...[...ends].map(([c, a]) => { const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); return c.state === 'running' ? Math.max(...d.map(Math.abs)) : 0; })), media: [...media].filter((m) => !(m.src || '').startsWith('data:audio/wav;base64,UklGRnQAAABXQVZF') && !m.paused && !muted.call(m) && vol.call(m) > .01).length, clocks: [...ends.keys()].map((c) => c.currentTime), plays: [...media].filter((m) => !m.paused).map((m) => m.currentTime) }); };
for (const engine of ['chromium', 'webkit']) {
const chrome = engine === 'chromium', browser = await (chrome ? chromium : webkit).launch(!chrome ? {} : { args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
for (const [at, viewport] of [['phone', { width: 390, height: 844 }], ['web', { width: 1440, height: 900 }]]) {
  const name = engine + ' ' + at, ctx = await browser.newContext({ viewport, hasTouch: at === 'phone', ...(chrome ? { permissions: ['microphone'] } : {}) }); await ctx.addInitScript(EAR); const page = await ctx.newPage(); let done = 0;
  for (const id of process.env.WORKS.split(',')) { if (done >= 2) break;
    await page.goto(`${HOST}/?p=${id}`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(6000);
    const pl = page.locator('.view-play'); if (await pl.count()) await pl.first().click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(2500);
    for (const y of [.5, .7]) { await page.mouse.click(viewport.width / 2, viewport.height * y); await page.waitForTimeout(1200); }
    const peak = async () => { let web = 0, media = 0; const last = {}; for (let i = 0; i < 24; i++) { for (const f of page.frames().slice(1)) { const v = await f.evaluate(() => window.heardNow?.()).catch(() => null); if (v) { web = Math.max(web, v.web); media = Math.max(media, v.media); last[f.url()] = [...v.clocks, ...v.plays]; } } await page.waitForTimeout(70); } return { web, media, last }; };
    const a = await peak(); if (a.web < .004 && !a.media) { console.log('@@      ' + name, id, 'nothing heard, next', page.frames().length); continue; }
    const hush = (on) => page.evaluate((o) => document.querySelectorAll('iframe').forEach((f) => f.contentWindow.postMessage({ tiffin: 'hush', on: o }, '*')), on);
    await hush(true); await page.waitForTimeout(700); const b = await peak(); await hush(false); await page.waitForTimeout(700); const c = await peak(); done++;
    say(b.web < .003 && !b.media, `${name}, work ${done}: silent while it hears (${a.web.toFixed(3)}/${a.media} to ${b.web.toFixed(3)}/${b.media})`);
    say(c.web >= .004 || c.media > 0, `${name}, work ${done}: heard again (${c.web.toFixed(3)}/${c.media})`);
    const mid = Object.entries(b.last).map(([u, v]) => Math.max(0, ...v.map((t, i) => t - (a.last[u]?.[i] ?? t)))); say(Math.max(0, ...mid) > 1, `${name}, work ${done}: it went on while silent (${Math.max(0, ...mid).toFixed(1)} s)`);
  }
  say(done > 0, `${name}: a work that sounds was found`);
  const got = await page.evaluate(async (chrome) => { const all = [...document.querySelectorAll('script[src],link[href]')].map((x) => x.src || x.href).filter((u) => /\/assets\/.*\.js/.test(u)); let ear; for (const u of all) { const m = /ear\.worklet-[\w-]+\.js/.exec(await (await fetch(u)).text()); if (m) ear = '/assets/' + m[0]; } if (!ear) return { ear: null, all };
    const ac = new AudioContext(); await ac.audioWorklet.addModule(ear); const from = chrome ? ac.createMediaStreamSource(await navigator.mediaDevices.getUserMedia({ audio: true })) : ac.createOscillator(); from.start?.(); await ac.resume(); const n = new AudioWorkletNode(ac, 'ear', { channelCount: 1, channelCountMode: 'explicit' }); let k = 0; n.port.onmessage = (e) => { k += e.data.length; }; from.connect(n); n.connect(ac.destination); await new Promise((r) => setTimeout(r, 2000)); return { ear: true, seconds: k / ac.sampleRate, state: ac.state }; }, chrome).catch((e) => ({ error: e.message }));
  say(got.ear === true && got.seconds > 1.5, `${name}: the recorder runs under the app's policy ${JSON.stringify(got).slice(0, 300)}`);
  await ctx.close();
}
await browser.close(); }
process.exit(bad ? 1 : 0);
