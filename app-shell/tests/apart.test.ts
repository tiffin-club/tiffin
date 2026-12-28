import { createRequire } from 'node:module';
import { afterAll, describe, expect, it } from 'vitest';
import { FRAME } from '../src/connector/frame.js';
import { previewSaid } from '../src/connector/mcp.js';
import { forLook } from '../src/make/critic.js';
import { CANVAS_WORDS } from '../src/make/evidence.js';
import { previewLoad, previewOf, type Preview } from '../src/page/preview.js';
import { apartOf } from '../src/tongue/apart.js';

/*
 * What a viewer's own browser would not read whole on a page (src/tongue/apart.ts), for its maker to see before it goes up:
 * played in a real browser by the steps preview_page sends the box. It is told, and holds nothing back.
 */
type Page = { setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o?: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;
afterAll(async () => { await browser?.close(); });
const each = (line: string, by: string, style = 'display:inline-block'): string => line.split(by).map((s) => (s === ' ' ? ' ' : `<span style="${style}">${s}</span>`)).join(by);

async function seen(body: string, js: { name: string; text: string }[] = []): Promise<Preview> {
  const html = `<!doctype html><html lang="ko"><head><style>body{margin:20px;font:22px/1.4 sans-serif}</style></head><body>${body}</body></html>`, ask = { at: [0], touch: [] };
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 } }), { names, load } = previewLoad(ask);
  try {
    await page.setContent(forLook(html).replace('<head>', `<head>${CANVAS_WORDS}`));
    const outputs: unknown[] = [];
    for (const s of load.steps as { eval?: string; shot?: unknown }[]) outputs.push(s.shot ? '/9j/AAAA' : await page.evaluate(s.eval!));
    return previewOf(html, js.map((f) => ({ name: f.name, bytes: new TextEncoder().encode(f.text) })) as never, ask, names, { ok: true, outputs, errors: [], seen: [] })!;
  } finally { await page.close(); }
}
const apart = async (body: string, js?: { name: string; text: string }[]) => (await seen(body, js)).apart;

describe.skipIf(!browser)('what a browser reads apart', { timeout: 30_000 }, () => {
  it('is a line left in letters, or in words of their own boxes, named by where it stands', async () => {
    expect(await apart(`<h1 class="t">${each('숨은 방을 찾아 끝까지', '')}</h1>`)).toEqual([{ kind: 'letters', where: 'h1.t "숨은 방을 찾아 끝까지"' }]);
    expect(await apart(`<h1>${each('Find the room', '', 'position:relative')}</h1>`)).toEqual([{ kind: 'letters', where: 'h1 "Find the room"' }]);
    expect(await apart(`<p id="say">${each('숨은 방을 찾아 끝까지 걸어 보세요', ' ')}</p>`)).toEqual([{ kind: 'words', where: 'p#say "숨은 방을 찾아 끝까지 걸어 보세요"' }]);
  });
  it('is not a line that is whole, however it is dressed, nor a row of things to press or to read one by one', async () => {
    for (const whole of [
      '<h1>숨은 방을 찾아 끝까지 걸어 보세요</h1>', '<p>숨은 <b>방</b>을 찾아 <i>끝까지</i> 걸어 보세요</p>',
      `<nav>${['방', '문', '창', '벽', '길'].map((s) => `<button>${s}</button>`).join('')}</nav>`, `<nav>${['Home', 'Works', 'About', 'Shop'].map((s) => `<a href="#" style="display:inline-block">${s}</a>`).join(' ')}</nav>`,
      `<div style="display:flex;justify-content:space-between">${[...'JFMAMJJASOND'].map((s) => `<span>${s}</span>`).join('')}</div>`,
      `<div>${['바다', '바람', '모래', '파도'].map((s) => `<span style="display:inline-block;padding:4px 12px">${s}</span>`).join(' ')}</div>`,
      '<p>숨은 방을 찾아<br>끝까지 걸어 보세요.</p>',
      `<h1 style="opacity:0">${each('숨은 방을 찾아', '')}</h1>`,
    ]) expect(await apart(whole), whole).toEqual([]);
  });
  it('is the words drawn on a canvas, which stay as they were written, and apart from them the words of an SVG, which Firefox did translate', async () => {
    const draw = (s: string): string => `<canvas width="350" height="100"></canvas><script>const c=document.querySelector('canvas').getContext('2d');c.font='22px sans-serif';c.fillText(${JSON.stringify(s)},10,40)</script>`;
    expect(await apart(draw('비 오는 밤의 랠리'))).toEqual([{ kind: 'drawn', where: '"비 오는 밤의 랠리"' }]);
    expect(await apart('<svg width="350" height="100"><text x="10" y="40">Lighthouse keeper</text></svg>')).toEqual([{ kind: 'svg', where: '"Lighthouse keeper"' }]);
    const told = async (body: string): Promise<string> => JSON.stringify(previewSaid(await seen(body)).structuredContent.apart);
    expect(await told('<svg width="350" height="100"><text x="10" y="40">Lighthouse keeper</text></svg>')).toMatch(/Chrome left it as it was written, and Firefox translated it roughly/);
    expect(await told(draw('비 오는 밤의 랠리'))).toMatch(/neither browser translated it/);
    // A figure, a unit or a letter of an axis reads the same in any tongue.
    for (const s of ['42 km', 'N', '06:49']) expect(await apart(draw(s)), s).toEqual([]);
  });
  it('is code that asks the words on the screen what they say, in the page or in a file of it', async () => {
    const code = "if (go.textContent === '소리 켜기') start()";
    expect(await apart(`<button id="go">소리 켜기</button><script>const go=document.querySelector('#go');go.onclick=()=>{${code}}</script>`)).toEqual([{ kind: 'compared', where: "go.textContent === '소리 켜기'" }]);
    expect(await apart('<button id="go">소리 켜기</button>', [{ name: 'app.js', text: code }])).toHaveLength(1);
    expect(await apart("<p>42</p><script>const a='x';if(document.body.textContent===a){}</script>")).toEqual([]);
  });
  it('is said with what was seen to be read whole, in the answer\'s data too, and keeps no page back', async () => {
    const v = await seen(`<h1 class="t">${each('숨은 방을 찾아 끝까지', '')}</h1>`), said = previewSaid(v), words = JSON.stringify(said.content);
    expect(words).toMatch(/a viewer's browser would read apart/); expect(words).toContain('h1.t');
    // An app may hand its model the data alone: what was seen is in it too.
    expect(said.structuredContent.apart).toEqual([{ ...v.apart[0], seen: expect.stringMatching(/each was translated by itself\. Written back as one line once its intro ends/) }]);
    expect(JSON.stringify([v.first, v.once, v.refused, v.found])).not.toMatch(/apart|translat/);
    const none = previewSaid(await seen('<h1>숨은 방을 찾아 끝까지 걸어 보세요</h1>'));
    expect(JSON.stringify(none.content)).not.toMatch(/read apart/); expect(none.structuredContent).not.toHaveProperty('apart');
  });
});

describe('what a browser reads apart, on a heavy page', () => {
  it('reads through a file written into the code in one long run, in no time', () => {
    const t = Date.now(), long = 'A'.repeat(400_000);
    expect(apartOf([], `<script>const wasm='${long}';if(go.textContent==='Sound on')start()</script>`, [long])).toEqual([{ kind: 'compared', where: "go.textContent==='Sound on'" }]);
    expect(Date.now() - t).toBeLessThan(1000);
  });
  it('is asked for once the page has been seen, so it takes no time from how the page is looked at', () => {
    const { names } = previewLoad({ at: [0], touch: [] }), at = names.indexOf('apart');
    for (const first of ['geometry', 'voids', 'errs', 'frames', 'after']) expect(names.indexOf(first), first).toBeLessThan(at);
  });
});

describe('the frame, on a work read in another tongue', () => {
  const read = FRAME.in_the_page.read;
  it('says what was seen to read well in a browser\'s own translation, and orders nothing', () => {
    for (const fact of [/whole in one element/, /once an intro that moves them letter by letter or word by word has ended/, /textContent/, /the code's own state/, /a figure and its unit in one element/, /:lang\(ko\) \{ word-break: keep-all \}/, /HTML over the drawing/, /<html lang>/, /Firefox/, /Chrome/]) expect(read).toMatch(fact);
    expect(read).not.toMatch(/\b(must|never|always|should|do not|don't)\b/i);
  });
});
