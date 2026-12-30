/*
 * How the box plays pages (server.mjs POST /load): each load in its own context, what it reaches for, when it has settled, and
 * its steps. The browser is handed in, so tiffin's check (plugins/tiffin/check) plays a page on its maker's own machine by
 * this same code before it goes up.
 */
import { withStub, STUB, allowedHost, ownFile } from './page.mjs';
import { FIND_JS, SCROLL_JS, pickPictures } from './pictures.mjs';
import { waitedOn, webSettled } from './settle.mjs';
import { BARE_PLAYER } from './still.mjs';
import { COMPARE, pathOf, touch } from './hand.mjs';

export const MAX_LOADS = 8;
const PRIVATE = /^(localhost|.*\.local|.*\.internal|metadata\.google\.internal)$|^\d+\.\d+\.\d+\.\d+$|^\[|:/i;
const publicHttps = (u) => { try { const x = new URL(u); return (x.protocol === 'https:' || x.protocol === 'wss:') && !PRIVATE.test(x.hostname); } catch { return false; } };

const frames = (page) => page.evaluate('new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(function(){r(true)})})})').catch(() => false);

/**
 * After a load's time ran out: what the page was doing then, raced against a short cap so it never holds the answer.
 * One frame's length, from two requestAnimationFrame callbacks in a row, and the canvases' pixel sizes; `answered: false`
 * where the page's main thread did not get to it (a script or one frame still running).
 */
async function afterCut(page, cap = 1500) {
  const probe = page.evaluate(`new Promise(function(done){
    var cs=[].slice.call(document.querySelectorAll('canvas')).slice(0,4).map(function(c){return [c.width,c.height]});
    var at=0;
    function tick(){ if(!at){ at=performance.now(); requestAnimationFrame(tick); return } done({ answered: true, frameMs: Math.round(performance.now()-at), canvas: cs }) }
    requestAnimationFrame(tick);
  })`).catch(() => null);
  let timer;
  const late = new Promise((r) => { timer = setTimeout(() => r(null), cap); });
  const got = await Promise.race([probe, late]);
  clearTimeout(timer);
  return got ?? { answered: false, capMs: cap };
}

/** Waits until the page has settled, never longer than cap; says what settled it. */
async function settle(page, kind, cap, inflight, words = false) {
  const t = performance.now(), end = t + cap;
  if (kind === 'work') {
    let calls = -1;
    while (performance.now() < end) {
      // A page may say it has drawn its first full frame (docs/UPLOAD_CHECK.md, the frame contract, optional): either name.
      const s = await page.evaluate('({ d: !!(window.__tiffinDrawn || window.__frameReady === true), c: window.__tiffinTimeCalls || 0 })').catch(() => ({ d: false, c: 0 }));
      if (s.d) return { by: 'drawn', ms: Math.round(performance.now() - t) };
      // A work that reports its clock and has run a few frames is playing; that is enough to measure it.
      if (s.c > 0 && s.c === calls) return { by: 'clock', ms: Math.round(performance.now() - t) };
      calls = s.c;
      // Its time for settling is over (a heavy page can take longer than the cap to answer once): no frame is waited for past it.
      if (performance.now() >= end) break;
      await frames(page); await new Promise((r) => setTimeout(r, 120));
    }
    return { by: 'cap', ms: Math.round(performance.now() - t) };
  }
  // A web page settles when its network is idle and its words have stopped changing: scores, tables and rankings are
  // often filled in by scripts after the page itself has loaded, and a page read before that holds empty slots.
  let quietSince = performance.now(), size = -1, sameSince = performance.now(), lastLook = 0;
  while (performance.now() < end) {
    const now = performance.now();
    if (inflight.n > 0) quietSince = now;
    if (now - lastLook >= 250) {
      lastLook = now;
      const n = await page.evaluate('(document.body && document.body.innerText.length) || 0').catch(() => size);
      if (n !== size) { size = n; sameSince = now; }
    }
    if (webSettled({ now, quietSince, sameSince, size, words })) return { by: 'idle', ms: Math.round(now - t) };
    await new Promise((r) => setTimeout(r, 50));
  }
  return { by: 'cap', ms: Math.round(performance.now() - t) };
}

/**
 * Stills of a YouTube clip (the watch skill's missing half: YouTube refuses the media itself to a cloud box, so the clip is
 * played in the browser and its picture is kept, as a person's screenshot would): pause the player, seek to each second
 * asked, wait for the frame, keep the player's picture. Never more than eight; a frame that does not come is left out.
 */
async function stills(page, o) {
  if (!/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}/.test(page.url())) return [];
  const at = (Array.isArray(o.at) ? o.at : []).map(Number).filter((t) => t >= 0 && t < 36000).slice(0, 8);
  const video = await page.waitForSelector('video', { timeout: 10_000 }).catch(() => null);
  if (!video) return [];
  // An advertisement plays first on some clips: wait it out, never longer than a few seconds.
  await page.waitForFunction("!document.querySelector('.ad-showing')", undefined, { timeout: 8000 }).catch(() => undefined);
  await page.evaluate("(function () { var v = document.querySelector('video'); v.muted = true; v.pause(); })()").catch(() => undefined);
  // The player's own chrome off the picture, and the pointer off the player so none comes back on hover (still.mjs).
  await page.addStyleTag({ content: BARE_PLAYER }).catch(() => undefined);
  await page.mouse.move(0, 0).catch(() => undefined);
  const out = [];
  for (const t of at) {
    const seeked = await page.evaluate(`new Promise(function (done) { var v = document.querySelector('video'), to = setTimeout(function () { done(false); }, 6000); v.addEventListener('seeked', function () { clearTimeout(to); requestAnimationFrame(function () { done(true); }); }, { once: true }); v.currentTime = ${t}; })`).catch(() => false);
    if (!seeked) continue;
    const buf = await video.screenshot({ type: 'jpeg', quality: 78, timeout: 8000 }).catch(() => null);
    if (buf && buf.length > 5000 && buf.length < 900_000) out.push({ t, type: 'image/jpeg', b64: buf.toString('base64') });
  }
  return out;
}

/** The load's shots, each against the one before (hand.mjs COMPARE), in a blank page of its own; null where it could not. */
async function compared(b, shots) {
  const context = await b.newContext({ serviceWorkers: 'block' });
  try { return await (await context.newPage()).evaluate(`${COMPARE}(${JSON.stringify(shots)})`); } catch { return null; } finally { await context.close().catch(() => undefined); }
}

async function one(b, l, page0, files = new Map()) {
  const t0 = performance.now();
  const { width = 390, height = 844, deviceScaleFactor = 1, isMobile = false, hasTouch = false } = l.viewport ?? {};
  const context = await b.newContext({ viewport: { width, height }, deviceScaleFactor, isMobile, hasTouch, serviceWorkers: 'block', acceptDownloads: false, ...(l.ua ? { userAgent: l.ua } : {}) });
  // Every address the page reached for code or data, let through or not: a page that waits on a site is seen, not
  // silently aborted (G1). Fonts, pictures and styles are the page's look, not its bundle, and are not logged.
  const inflight = { n: 0 }, pending = new Map(), errors = [], asked = new Set();
  // Where the load was when it stopped: open (its load event), settle, steps (cutAt names the step), compare.
  let stage = 'start';
  try {
    await context.route('**/*', (r) => {
      const q = r.request(), u = q.url(), type = q.resourceType();
      // The page's own files, before anything is logged or let out: they are where it plays, not a site it reached for.
      const own = ownFile(u, files);
      if (own) return r.fulfill(own);
      let ok = u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('about:');
      if (!ok && asked.size < 30 && ['script', 'fetch', 'xhr', 'websocket'].includes(type)) asked.add(u.slice(0, 300));
      if (!ok && l.net === 'work') { try { ok = ['script', 'stylesheet', 'font'].includes(type) && allowedHost(new URL(u).hostname); } catch { ok = false; } }
      // The photos a work may show where it plays (worker/html.ts playHeaders): a model's page, from the sites its mark
      // names and a clip's thumbnail; a person's own work ('*'), any public https picture.
      if (!ok && l.net === 'work' && type === 'image' && Array.isArray(l.pictures)) { try { const h = new URL(u).hostname; ok = u.startsWith('https://') && (h === 'i.ytimg.com' || l.pictures.includes(h) || (l.pictures.includes('*') && publicHttps(u))); } catch { ok = false; } }
      if (!ok && l.net === 'public') ok = !['image', 'media', 'font'].includes(type) && publicHttps(u);
      if (!ok && l.net === 'open') ok = publicHttps(u);
      return ok ? r.continue() : r.abort();
    });
    if (l.stub) await context.addInitScript(STUB);
    const page = await context.newPage();
    // What the browser received as pictures, by address, for a step that captures them.
    const received = new Map();
    if ((l.steps ?? []).some((s) => s.pictures)) page.on('response', async (r) => {
      try { const t = (r.headers()['content-type'] ?? '').split(';')[0].trim(); if (r.request().resourceType() === 'image' && r.ok() && received.size < 80) received.set(r.url(), { type: t, bytes: await r.body() }); } catch { /* a redirect or a body that is gone */ }
    });
    page.on('request', (q) => { inflight.n += 1; pending.set(q, { url: q.url(), t: performance.now() }); });
    page.on('requestfinished', (q) => { pending.delete(q); inflight.n = Math.max(0, inflight.n - 1); });
    page.on('requestfailed', (q) => { pending.delete(q); inflight.n = Math.max(0, inflight.n - 1); });
    page.on('pageerror', (e) => errors.push(String(e.message ?? e).slice(0, 160)));
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_BLOCKED|ERR_FAILED|net::/i.test(m.text())) errors.push(m.text().slice(0, 160)); });
    const html = typeof l.html === 'string' ? l.html : typeof l.url === 'string' ? null : page0;
    stage = 'open';
    if (typeof html === 'string') await page.setContent(l.stub ? withStub(html) : html, { waitUntil: 'load', timeout: 20_000 }).catch((e) => {
      // Said with what it waited on: a request that hangs and a page that is busy need different cures.
      if (e?.name !== 'TimeoutError') throw e;
      throw new Error(`the page did not open in 20 s, ${waitedOn(pending.values(), performance.now())}`);
    });
    else if (typeof l.url === 'string' && publicHttps(l.url)) await page.goto(l.url, { waitUntil: 'domcontentloaded', timeout: Math.min(15_000, Math.max(3000, +l.openMs || 15_000)) });
    else throw new Error('html or a public https url');
    const loadMs = Math.round(performance.now() - t0);
    stage = 'settle';
    const settled = await settle(page, l.net === 'work' ? 'work' : 'web', Math.min(8000, Math.max(200, +l.settleMs || 3000)), inflight, l.settle === 'words');
    stage = 'steps';
    const outputs = [], steps = l.steps ?? [], end = +l.maxMs > 0 ? t0 + +l.maxMs : Infinity;
    let cdp = null;
    const step = async (s) => {
      if (typeof s.eval === 'string') outputs.push(await page.evaluate(s.eval));
      else if (typeof s.seek === 'number') { await page.evaluate(`dispatchEvent(new CustomEvent('tiffinseek',{detail:{t:${+s.seek}}}))`); await frames(page); await new Promise((r) => setTimeout(r, 150)); await frames(page); outputs.push(true); }
      else if (s.shot) {
        // With maxMs that is the shot's limit too, not Playwright's 30 s: a heavy page without a GPU can take longer over one.
        let got = null;
        for (const q of s.shot.qualities ?? [72]) { const b64 = (await page.screenshot({ type: 'jpeg', quality: q, ...(s.shot.css ? { scale: 'css' } : {}), ...(end < Infinity ? { timeout: 0 } : {}) })).toString('base64'); if (b64.length < (s.shot.maxChars ?? 800_000)) { got = b64; break; } }
        outputs.push(got);
      } else if (s.frames) {
        outputs.push(await stills(page, s.frames));
      } else if (s.pictures) {
        // A picture of the page as it is drawn (net 'open' only): scroll it so lazy ones load, then keep the best.
        await page.evaluate(SCROLL_JS).catch(() => undefined);
        await new Promise((r) => setTimeout(r, 400));
        const found = await page.evaluate(FIND_JS).catch(() => []);
        const get = async (u) => { if (!publicHttps(u)) return null; const x = await context.request.get(u, { timeout: 8000, headers: { referer: page.url(), accept: 'image/webp,image/png,image/jpeg' } }); return x.ok() ? { type: (x.headers()['content-type'] ?? '').split(';')[0].trim(), bytes: await x.body() } : null; };
        outputs.push(await pickPictures(found, (u) => received.get(u), get, { max: Math.min(8, +s.pictures.max || 6), kind: s.pictures.kind === 'logo' || s.pictures.kind === 'portrait' ? s.pictures.kind : undefined, about: typeof s.pictures.about === 'string' ? s.pictures.about.slice(0, 120) : undefined }));
      } else if (typeof s.text === 'number') outputs.push(await page.evaluate(`({ title: document.title || '', text: ((document.body && document.body.innerText) || '').slice(0, ${Math.min(100_000, +s.text)}) })`));
      else if (s.touch) {
        const path = pathOf(typeof s.touch.path === 'string' ? await page.evaluate(s.touch.path) : s.touch.path, { width, height });
        // What the finger did is drawn before the next step looks.
        if (path) { await touch(cdp ??= await context.newCDPSession(page), path, Math.min(2000, Math.max(80, +s.touch.ms || 240))); await frames(page); await frames(page); }
        outputs.push(path ?? false);
      } else outputs.push(null);
    };
    // With maxMs a step that never answers (a page in an endless loop) is left behind, and what came before it still comes back.
    let cut = false, cutAt = -1, cutMs = 0;
    for (const [i, s] of steps.entries()) {
      if (end === Infinity) { await step(s); continue; }
      let timer;
      const late = new Promise((r) => { timer = setTimeout(() => r(true), Math.max(0, end - performance.now())); });
      const run = step(s).then(() => false);
      run.catch(() => undefined);
      cut = await Promise.race([run, late]);
      clearTimeout(timer);
      if (cut) { cutAt = i; cutMs = Math.round(performance.now() - t0); outputs.length = Math.min(outputs.length, i); break; }
    }
    const done = cut ? [...outputs, ...Array(steps.length - outputs.length).fill(null)] : outputs;
    // What the page was doing at the cut, before anything else shares its browser: one frame's length and its canvases.
    const after = cut ? await afterCut(page) : undefined;
    stage = 'compare';
    const seen = l.compare ? await compared(b, steps.flatMap((s, i) => (s.shot ? [done[i]] : []))) : undefined;
    return { ok: true, url: page.url(), loadMs, settledBy: settled.by, settleMs: settled.ms, outputs: done, errors, asked: [...asked], ms: Math.round(performance.now() - t0), ...(cut ? { cut, cutAt, cutMs } : {}), ...(after ? { after } : {}), ...(seen ? { seen } : {}) };
  } catch (e) {
    return { ok: false, stage, ms: Math.round(performance.now() - t0), error: String(e?.message ?? e).slice(0, 300), errors, asked: [...asked] };
  } finally { await Promise.race([context.close().catch(() => undefined), new Promise((r) => setTimeout(r, 3000).unref())]); }
}

/** Every load asked for, played at once in the browser `getBrowser` gives. */
export async function load({ body, files }, getBrowser) {
  const loads = Array.isArray(body?.loads) ? body.loads.slice(0, MAX_LOADS) : [];
  const t0 = performance.now(), b = await getBrowser(), launchMs = Math.round(performance.now() - t0);
  const page = typeof body?.page === 'string' ? body.page : null;
  const outs = await Promise.all(loads.map((l) => one(b, l, page, files)));
  return { outs, launchMs, ms: Math.round(performance.now() - t0) };
}
