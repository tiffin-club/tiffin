// Shared by the before and after runs. usage: ROOT=<app-shell dir>
import { createRequire } from 'node:module';
export const ROOT = process.env.ROOT, OUT = process.env.OUT, HOME = 'https://tiffin.test';
export const { chat, read } = await import(ROOT + '/tests/_host/chat.mjs');
export const { chromium } = createRequire(ROOT + '/tests/x.mjs')('playwright');
export const { cards, APP_URI } = await read('connector/card.ts'), { pickers, PICK_APP_URI } = await read('connector/picker.ts');
const { away } = await read('play/away.ts'), { withBridge } = await read('play/bridge.ts'), { withSound } = await read('play/sound.ts');
// 2 s of a 440 Hz tone, wav
const wav = (() => { const n = 16000, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); for (let i = 0; i < n; i++) b[44 + i] = 128 + 90 * Math.sin(2 * Math.PI * 440 * i / 8000); return 'data:audio/wav;base64,' + b.toString('base64'); })();
const SRC = {
  webaudio: `<script>var c=new AudioContext(),o=c.createOscillator(),g=c.createGain();g.gain.value=.4;o.connect(g);g.connect(c.destination);o.start();window.C=c;</script>`,
  audio: `<audio autoplay loop src="${wav}"></audio>`,
  video: `<video autoplay loop playsinline src="${wav}" style="position:absolute;width:2px;height:2px"></video>`,
  detached: `<script>var a=new Audio("${wav}");a.loop=true;a.play().catch(function(){});</script>`,
  silent: '',
};
export const at = `${HOME}/play/pg_000000000001/~k/~v0123456789/`;
export const scene = (kind, name = 'Low tide', sky = '#8fc3d9', sea = '#2f6f86', light = '#fff3c4') => away(withSound(withBridge(`<!doctype html><html><head><base href="${at}"><meta name="viewport" content="width=device-width"></head><body style="margin:0;height:100vh;overflow:hidden;background:${sky}"><svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" style="position:absolute;width:100%;height:100%"><circle cx="195" cy="330" r="54" fill="${light}"/><path d="M0 520h390v324H0z" fill="${sea}"/><path d="M165 520h60l40 324H125z" fill="${light}" opacity=".35"/></svg><h1 style="position:absolute;left:24px;top:20px;margin:0;font:600 28px Georgia;color:#12303b">${name}</h1><button id="b" style="position:absolute;right:24px;bottom:24px;width:88px;height:48px;border:0;border-radius:10px;font:600 20px system-ui">0</button><script>var n=0;b.onclick=function(){b.textContent=++n;tiffin.action({n:n})};</script>${SRC[kind]}</body></html>`)), at);
// What truly leaves the page: the level of all that is joined to a context's real end, and media that plays unmuted.
export const EAR = () => {
  if (!window.AudioNode) return; const NC = AudioNode.prototype.connect, taps = [];
  AudioNode.prototype.connect = function (to) { if (to instanceof AudioDestinationNode && !(to.context instanceof OfflineAudioContext)) { const a = to.context.__an ??= (() => { const x = to.context.createAnalyser(); taps.push([to.context, x]); return x; })(); NC.call(this, a); } return NC.apply(this, arguments); };
  const muted = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'muted').get, made = new Set(), PL = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { made.add(this); return PL.apply(this, arguments); };
  window.__ear = () => { let on = false; const why = [];
    for (const [c, x] of taps) { const d = new Float32Array(x.fftSize); x.getFloatTimeDomainData(d); const p = Math.max(...d.map(Math.abs)); why.push(`${c.state}:${p.toFixed(3)}`); if (c.state === 'running' && p > .01) on = true; }
    document.querySelectorAll('audio,video').forEach((m) => made.add(m));
    for (const m of made) { if (/UklGRnQAAABXQVZF/.test(m.src)) { why.push('clip:' + (m.paused ? 'off' : 'on')); continue; } const l = !m.paused && !muted.call(m) && m.volume > 0; why.push(`${m.tagName}:${m.paused ? 'paused' : 'playing'}:${muted.call(m) ? 'muted' : 'open'}`); if (l) on = true; }
    return { on, why }; };
};
export const launch = () => chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
export const ear = async (v) => { const f = v.locator('#stage iframe').last(); const h = await (await f.elementHandle()).contentFrame(); return h.evaluate(() => window.__ear()); };
export const page = (kind, id = 'pg_000000000001', title = 'Low tide', extra = {}) => ({ title, url: `${HOME}/?p=${id}`, html: scene(kind, title, ...(extra.sky ?? [])), data: null, mine: {}, stamp: kind + '.1', version: 1, ...extra.o });
