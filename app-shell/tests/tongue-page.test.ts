import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { tongueModule } from '../scripts/build-bridge.mjs';
import { withBridge } from '../src/play/bridge.js';
import { playHeaders } from '../src/play/serve.js';
import { withTongue, type Given } from '../src/play/tongue.js';

/*
 * A work's words put into its viewer's tongue as it plays (src/play/tongue.client.js), in a real browser and in the frame it
 * plays in: no origin, and the policy it is served with.
 */
type Frame = { url(): string; evaluate(s: string): Promise<unknown> };
type Page = { route(u: string, f: (r: { request(): { url(): string }; fulfill(o: unknown): Promise<void> }) => Promise<void>): Promise<void>; goto(u: string): Promise<unknown>; evaluate(s: string): Promise<unknown>; frames(): Frame[]; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;
afterAll(async () => { await browser?.close(); });

const AT = 'https://play.test', EN: Record<string, string> = { '해녀의 한 숨': "The haenyeo's breath", '남은 숨': 'Breath left', '{0}초 남음': '{0} seconds left', '둥글게': 'Round', '열둘': 'twelve', '의 이야기': 'stories', '다시 시작': 'Start again', '점수': 'Score' };
/** The page played with these words, and what `ask` answers in it once it has stood a moment. */
async function played(body: string, ask: string, given: Partial<Given> = {}, { head = '', app = '', ms = 250 } = {}): Promise<unknown> {
  const page = await browser!.newPage();
  try {
    await page.route(AT + '/**', async (r) => (r.request().url() === AT + '/'
      ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<script>addEventListener('message',e=>{${app}})</script><iframe sandbox="allow-scripts allow-pointer-lock" src="/play/pg_1" width="390" height="700"></iframe>` })
      : r.fulfill({ body: withTongue(withBridge(`<!doctype html><html lang="ko"><head>${head}</head><body>${body}</body></html>`), { to: 'en', words: EN, wait: false, ...given }), headers: Object.fromEntries(playHeaders(AT, { own: AT + '/play/pg_1/' })) })));
    await page.goto(AT + '/');
    await new Promise((ok) => setTimeout(ok, ms));
    return await page.frames().find((f) => f.url().includes('/play/pg_1'))!.evaluate(ask);
  } finally { await page.close(); }
}
const TEXT = 'document.body.innerText.trim()';

it('is the source as it stands (npm run bridge)', () => { expect(readFileSync(new URL('../src/play/tongue.gen.ts', import.meta.url), 'utf8')).toBe(tongueModule()); });

it('goes in as data that nothing in it can end', () => {
  const html = withTongue('<!doctype html><html><head></head><body></body></html>', { to: 'en', words: { a: '</script><img src=x onerror=alert(1)><!--' }, wait: false });
  expect(html.match(/<\/script>/g)).toHaveLength(2);
  expect(html).not.toContain('<img');
  expect(html).toMatch(/^<!doctype html><html><head><script type="application\/json">/);
});

describe.skipIf(!browser)('a work in its viewer\'s tongue', { timeout: 30_000 }, () => {
  it('has its texts, each number its own, and what is in no translation as it was', async () => {
    expect(await played('<h1>해녀의 한 숨</h1><p>12초 남음</p><p>30초 남음</p><p>모르는 말</p>', TEXT)).toBe("The haenyeo's breath\n\n12 seconds left\n\n30 seconds left\n\n모르는 말");
    expect(await played('<p>a</p>', 'document.documentElement.lang')).toBe('en');
  });
  it('has them before it is painted, and before its own script reads them', async () => {
    expect(await played('<h1 id="h">해녀의 한 숨</h1><script>window.at=document.getElementById("h").textContent;requestAnimationFrame(()=>{window.first=document.getElementById("h").textContent})</script>', '[window.at,window.first].join("|")')).toBe("The haenyeo's breath|The haenyeo's breath");
  });
  it('has what its script writes later, and puts nothing of its own in the page', async () => {
    expect(await played('<b id="s"></b><p id="k"></p><script>setTimeout(()=>{s.textContent="다시 시작";k.innerHTML="<i>남은 숨</i>"},50)</script>', '[document.body.innerText.trim(), document.scripts[0].textContent.includes("__tiffinWritten"), document.querySelectorAll("script[type=\\"application/json\\"]").length, document.querySelector("i").outerHTML].join("|")')).toBe('Start again\n\nBreath left|false|0|<i>Breath left</i>');
  });
  it('is text and never markup', async () => {
    expect(await played('<p>점수</p>', '[document.querySelectorAll("img").length, document.querySelector("p").textContent].join("|")', { words: { '점수': '<img src=x onerror="window.bad=1">' } })).toBe('0|<img src=x onerror="window.bad=1">');
  });
  it('goes on from what the page wrote where it adds to its own text', async () => {
    expect(await played('<p id="p">다시</p><script>setTimeout(()=>{p.textContent+=" 시작"},30)</script>', TEXT, { words: { '다시': 'Again', '다시 시작': 'Start again' } })).toBe('Start again');
    // Typed out a letter at a time, it is its translation that is typed.
    expect(await played('<p id="p"></p><script>window.seen=[];const t="해녀의 한 숨";let i=0;const go=()=>{p.textContent=t.slice(0,++i);queueMicrotask(()=>setTimeout(()=>window.seen.push(p.textContent)));if(i<t.length)setTimeout(go,10)};go()</script>', 'window.seen.slice(1).join("|")', {}, { ms: 500 }))
      .toBe("The ha|The haeny|The haeny|The haenyeo's b|The haenyeo's b|The haenyeo's breath");
  });
  it('is shared out over a line set one letter to an element', async () => {
    const split = (cls = ''): string => `<h1>${[...'해녀의 한 숨'].map((c) => `<span class="${cls}" style="display:inline-block">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</h1>`;
    expect(await played(split(), '[...document.querySelectorAll("span")].map(s=>s.textContent).join("|")')).toBe("The\u00a0|haenyeo's\u00a0|breath||||");
    expect(await played(split('a'), 'document.querySelectorAll("span").length + "|" + [...document.querySelectorAll("span")].map(s=>s.textContent).join("").replace(/\\u00a0+/g," ")', {}, { head: '<style>.a{position:absolute}</style>' })).toBe("7|The haenyeo's breath");
  });
  it('keeps the words of a cut sentence apart', async () => {
    expect(await played('<p>둥글게 <b>열둘</b>의 이야기</p>', TEXT)).toBe('Round twelve stories');
  });
  it('leaves what is the person\'s own, a name the page marks, and its code', async () => {
    expect(await played('<p contenteditable>점수</p><p translate="no">점수</p><style>.점수{}</style><textarea>점수</textarea>', '[...document.body.querySelectorAll("p,style,textarea")].slice(0,4).map(e=>e.textContent).join("|")')).toBe('점수|점수|.점수{}|점수');
  });
  it('says its own name to the bridge as it was written', async () => {
    expect(await played('<h1>해녀의 한 숨</h1>', 'window.__tiffinWritten(document.querySelector("h1").firstChild)')).toBe('해녀의 한 숨');
  });
  it('plays as it was sent until its words come, and is told them by the app', async () => {
    const app = "if(e.data.tiffin==='tongue')setTimeout(()=>e.source.postMessage({tiffin:'tongue',words:{'점수':'Score'}},'*'),100)";
    expect(await played('<p>점수</p>', TEXT, { words: {}, wait: true }, { app, ms: 40 })).toBe('점수');
    expect(await played('<p>점수</p><p id="late"></p><script>setTimeout(()=>{late.textContent="점수"},200)</script>', TEXT, { words: {}, wait: true }, { app, ms: 500 })).toBe('Score\n\nScore');
  });
  it('has no origin still', async () => {
    expect(await played('<p>점수</p>', '(()=>{try{return parent.document.title}catch(e){return e.name+"|"+self.origin}})()')).toBe('SecurityError|null');
  });
  it('breaks a line of Japanese that its page kept to its spaces', async () => {
    expect(await played('<p style="width:100px;word-break:keep-all">해녀의 한 숨</p>', 'document.querySelector("p").scrollWidth<=100', { to: 'ja', words: { '해녀의 한 숨': '海女のひと息が海の底から戻ってくるまで' } })).toBe(true);
  });
});
