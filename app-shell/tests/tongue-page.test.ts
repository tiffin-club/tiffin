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
  it('has a text of many lines line by line, however the page sets it, and each number in its own', async () => {
    const say = 'const t="해녀의 한 숨\\n12초 남음";', pre = 'style="white-space:pre-line"';
    for (const put of ['h.innerHTML=t.replace(/\\n/g,"<br>")', 'h.textContent=t']) expect(await played(`<h1 id="h" ${pre}></h1><script>${say}${put}</script>`, TEXT), put).toBe("The haenyeo's breath\n12 seconds left");
    // A line with no words in this tongue stands beside one that has them, as it does in an element of its own.
    expect(await played(`<h1 ${pre}>해녀의 한 숨\n모르는 말</h1>`, TEXT)).toBe("The haenyeo's breath\n모르는 말");
  });
  it('has them before it is painted, and before its own script reads them', async () => {
    expect(await played('<h1 id="h">해녀의 한 숨</h1><script>window.at=document.getElementById("h").textContent;requestAnimationFrame(()=>{window.first=document.getElementById("h").textContent})</script>', '[window.at,window.first].join("|")')).toBe("The haenyeo's breath|The haenyeo's breath");
  });
  it('has what its script writes later, and puts nothing of its own in the page', async () => {
    expect(await played('<b id="s"></b><p id="k"></p><script>setTimeout(()=>{s.textContent="다시 시작";k.innerHTML="<i>남은 숨</i>"},50)</script>', '[document.body.innerText.trim(), document.scripts[0].textContent.includes("__tiffinWritten"), document.querySelectorAll("script[type=\\"application/json\\"]").length, document.querySelector("i").outerHTML].join("|")')).toBe('Start again\n\nBreath left|false|0|<i>Breath left</i>');
  });
  const ENDS = 'JSON.stringify([...document.querySelectorAll("[data-t]")].map((e)=>{const g=document.createRange();g.selectNodeContents(e);const r=g.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(parseFloat(getComputedStyle(e).fontSize)*10)/10]}))';
  const lines = async (words: Record<string, string>, body: string, { app = '', ms = 700 } = {}): Promise<number[][]> => JSON.parse(await played(`<style>body{margin:0;font-family:sans-serif}</style>${body}`, ENDS, { words }, { ms, app }) as string);
  it('is set smaller where it would leave the screen and the page\'s own would not, with the line it is in', async () => {
    const words = { '검은 수확': 'The black harvest of sand', 시점: 'Point of view', 라이트: 'Headlights', '주행 시작': 'Start the drive', 도장: 'Paintwork', 엔진음: 'Engine sound', 흐름: 'A line that goes by and goes by and goes by and goes by' };
    const at = (body: string, app = ''): Promise<number[][]> => lines(words, body, { app });
    const TITLE = '<h1 data-t style="font-size:40px;white-space:nowrap;margin:20px">검은 수확</h1>', [title] = await at(TITLE);
    expect(title![0]).toBe(20); expect(title![1]).toBeLessThanOrEqual(391); expect(title![2]).toBeLessThan(40); expect(title![2]).toBeGreaterThanOrEqual(24);
    expect(title![1]).toBeLessThan(388);
    // A row of them is one size.
    const row = await at(`<div style="display:flex;justify-content:center;gap:16px;white-space:nowrap">${['시점', '라이트', '주행 시작', '도장', '엔진음'].map((t) => `<span data-t style="font-size:15px;flex:none">${t}</span>`).join('')}</div>`);
    expect(Math.min(...row.map((r) => r[0]!))).toBeGreaterThanOrEqual(-1); expect(Math.max(...row.map((r) => r[1]!))).toBeLessThanOrEqual(391);
    expect(new Set(row.map((r) => r[2])).size).toBe(1);
    // One that fits, one that goes off as the page wrote it, and one that is swept sideways stand as they are.
    expect((await at('<p data-t style="font-size:20px">시점</p><p data-t style="font-size:20px;white-space:nowrap;margin-left:360px">흐름</p><div style="overflow-x:auto;width:200px"><p data-t style="font-size:20px;white-space:nowrap">흐름</p></div>')).map((r) => r[2])).toEqual([20, 20, 20]);
    // The screen turned, it has its own size again.
    expect((await at(TITLE, 'if(!window.w){window.w=1;setTimeout(()=>{document.querySelector("iframe").width=900},250)}'))[0]![2]).toBe(40);
  });
  it('is set smaller where its own box would cut it and the page\'s own would not', async () => {
    const words = { '다시 시작': 'Start it again', 시점: 'Point of view', 흐름: 'A line that goes by and goes by and goes by and goes by' }, box = 'overflow:hidden;white-space:nowrap;font-size:16px;padding:0;border:0';
    const at = (body: string): Promise<number[][]> => lines(words, body);
    const [button] = await at(`<button data-t style="${box};width:84px;height:44px;position:absolute;left:40px;top:40px">다시 시작</button>`);
    expect(button![0]).toBeGreaterThanOrEqual(39); expect(button![1]).toBeLessThanOrEqual(125); expect(button![2]).toBeLessThan(16); expect(button![2]).toBeGreaterThanOrEqual(9.6);
    // A box around it that cuts, and one that has the room.
    const [inner, roomy] = await at(`<div style="${box};width:70px;margin:40px"><span data-t>시점</span></div><div style="${box};width:200px;margin:40px"><span data-t>시점</span></div>`);
    expect(inner![1]).toBeLessThanOrEqual(111); expect(inner![2]).toBeLessThan(16); expect(roomy![2]).toBe(16);
    // What the page's own box cuts of its own words, and what no size it may have would bring back, stand as they are.
    expect((await at(`<p data-t style="${box};width:20px">시점</p><p data-t style="${box};width:60px">흐름</p>`)).map((r) => r[2])).toEqual([16, 16]);
  });
  it('is set smaller where a line that changes in its place is cut then, and is the page\'s own size again for one that is not', async () => {
    const words = { 시작: 'Go', '다시 시작': 'Start it again', 흐름: 'It flows' }, box = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:16px;width:84px;margin:40px';
    const at = async (say: string[], ms: number): Promise<number[]> => (await lines(words, `<p id=p data-t style="${box}"></p><script>const say=${JSON.stringify(say)};p.textContent=say[0];say.slice(1).forEach((s,i)=>setTimeout(()=>{p.textContent=s},600*(i+1)))</script>`, { ms }))[0]!;
    const long = await at(['시작', '다시 시작'], 1400);
    expect(long[1]).toBeLessThanOrEqual(125); expect(long[2]).toBeLessThan(16); expect(long[2]).toBeGreaterThanOrEqual(9.6);
    expect((await at(['시작', '다시 시작', '흐름'], 2000))[2]).toBe(16);
    // However often it has been cut before.
    expect((await at(['시작', '다시 시작', '시작', '다시 시작', '시작', '다시 시작', '시작', '다시 시작'], 5000))[2]).toBe(long[2]);
  });
  it('is set anew in one go, and only where it has come to stand otherwise, so it is never seen going back and forth', async () => {
    const seen = async (then: string): Promise<number[]> => JSON.parse(await played(`<style>body{margin:0;font-family:sans-serif}</style><h1 style="font-size:40px;white-space:nowrap;margin:20px;width:max-content">검은 수확</h1>
      <script>const h=document.querySelector('h1');window.seen=[];(function on(){const px=Math.round(parseFloat(getComputedStyle(h).fontSize)*10)/10;if(seen[seen.length-1]!==px)seen.push(px);requestAnimationFrame(on)})();setTimeout(()=>{${then}},500)</script>`,
    'JSON.stringify(window.seen)', { words: { '검은 수확': 'The black harvest of sand' } }, { ms: 2200 }) as string);
    const [first, small, ...more] = await seen('');
    expect(first).toBe(40); expect(small).toBeLessThan(40); expect(more).toEqual([]);
    // A hair wider: as it was. Wider: once more, straight to the size that fits.
    expect(await seen("h.style.letterSpacing='.01px'")).toEqual([first, small]);
    expect((await seen("h.style.letterSpacing='3px'")).slice(1).every((px) => px < 40)).toBe(true);
  });
  it('is set smaller, with its row, where it is a control\'s and runs into the one beside it', async () => {
    const words = { 시점: 'Point of view', '흰 돌': 'White casing', 빈방: 'Empty space', '두 줄': 'Two' }, one = 'flex:0 0 72px;min-width:0;white-space:nowrap;font-size:16px;padding:0;border:0;display:flex;justify-content:center';
    const row = (...t: string[]): string => `<div style="display:flex;margin:40px 20px">${t.map((x) => `<button data-t style="${one}">${x}</button>`).join('')}</div>`, at = (body: string): Promise<number[][]> => lines(words, body);
    const [a, b, c] = await at(row('시점', '흰 돌', '빈방'));
    expect(a![1]!).toBeLessThan(b![0]!); expect(b![1]!).toBeLessThan(c![0]!);
    expect(a![2]).toBeLessThan(16); expect(a![2]).toBeGreaterThanOrEqual(9.6); expect([b![2], c![2]]).toEqual([a![2], a![2]]);
    // Labels hung over the points of a line, each as wide as its words.
    const hung = await at(`<div style="position:relative;margin:40px 20px">${['시점', '흰 돌', '빈방'].map((t, i) => `<button data-t style="position:absolute;left:${40 + i * 72}px;transform:translateX(-50%);white-space:nowrap;font-size:16px;padding:0;border:0">${t}</button>`).join('')}</div>`);
    expect(hung[0]![1]!).toBeLessThan(hung[1]![0]!); expect(hung[1]![1]!).toBeLessThan(hung[2]![0]!);
    // Two that touch read as one word: each is as far from the other as it may be, and no smaller than that takes.
    const touch = await at(`<div style="position:relative;margin:40px 20px">${['시점', '빈방'].map((t, i) => `<button data-t style="position:absolute;left:${i ? 'calc(var(--w) + 1px)' : 0};white-space:nowrap;font-size:16px;padding:0;border:0">${t}</button>`).join('')}</div><script>const b=document.createElement('button');b.style.cssText='position:absolute;visibility:hidden;white-space:nowrap;font-size:16px;padding:0;border:0';b.textContent='Point of view';document.body.append(b);document.body.style.setProperty('--w',b.getBoundingClientRect().width+'px');b.remove()</script>`);
    expect(touch[1]![0]! - touch[0]![1]!).toBeGreaterThanOrEqual(2); expect(touch[0]![2]).toBeLessThan(16); expect(touch[0]![2]).toBeGreaterThan(14);
    // One that runs out into nothing, one that is no control's, and words the page itself has over each other, stand as they are.
    expect((await at(`<p data-t style="width:40px;white-space:nowrap;font-size:16px;margin:40px 20px">시점</p>`))[0]![2]).toBe(16);
    expect((await at(row('시점', '흰 돌', '빈방').replace(/button/g, 'span'))).map((r) => r[2])).toEqual([16, 16, 16]);
    expect((await at(row('두 줄', '두 줄').replace(/72px/g, '12px'))).map((r) => r[2])).toEqual([16, 16]);
  });
  it('is set smaller where it is a caption that runs into a control below it, and the page\'s own does not', async () => {
    const words = { '돌을 쌓았다': 'Around 2600 BCE, people decided to stack stones up to this height', '소리 끄기': 'Turn sound off' }, own = '돌을 쌓았다';
    // A caption of two lines, its second level with the control at the right of the screen; how large it is, and how far each of its lines goes.
    const ask = '(()=>{const g=document.createRange(),q=(e)=>{g.selectNodeContents(e);return [...g.getClientRects()]},k=q(b)[0];return JSON.stringify([parseFloat(getComputedStyle(c).fontSize),q(c).some((r)=>Math.min(r.right,k.right)>Math.max(r.left,k.left)&&Math.min(r.bottom,k.bottom)-Math.max(r.top,k.top)>2)])})()';
    const at = async (t: string, { style = '', over = '', w = 240 } = {}): Promise<[number, boolean]> => JSON.parse(await played(`<style>body{margin:0;font-family:sans-serif}</style><p id="c" style="position:absolute;left:20px;top:300px;width:${w}px;margin:0;font-size:16px;line-height:23px">${t}</p><button id="b" style="position:absolute;right:100px;top:${w > 240 ? 300 : 326}px;padding:0;border:0;font-size:13px;white-space:nowrap;${style}">소리 끄기</button>${over}`, ask, { words }, { ms: 700 }) as string);
    const [px, runs] = await at(own);
    expect(runs).toBe(false); expect(px).toBeLessThan(16); expect(px).toBeGreaterThanOrEqual(9.6);
    // One the page itself has over the control, one that is not in sight, and one that something lies over, are none of its concern.
    expect((await at(`${own}<br>${'가나다 '.repeat(20)}`))[0]).toBe(16);
    expect((await at(own, { style: 'visibility:hidden' }))[0]).toBe(16);
    expect((await at(own, { over: '<div style="position:absolute;right:60px;top:320px;width:140px;height:40px"></div>' }))[0]).toBe(16);
  });
  it('is measured again once the page\'s own typeface has come, which may be wider', async () => {
    const words = { 시점: 'Point of view', '다시 시작': 'Start it again' }, wide = readFileSync(new URL('../web/public/assets/fonts/ibm-plex-mono-5.3.2-latin-600.woff2', import.meta.url)).toString('base64');
    const come = `<script>setTimeout(()=>{const f=new FontFace('W','url(data:font/woff2;base64,${wide})');document.fonts.add(f);f.load()},600)</script>`;
    // One that was made to fit the typeface before it, and one that fitted it as it was.
    const at = async (px: number, ms: number): Promise<number[]> => (await lines(words, `<style>p{font-family:W,sans-serif;white-space:nowrap;margin:20px}</style><p data-t style="font-size:${px}px">다시 시작</p>${come}`, { ms }))[0]!;
    expect((await at(70, 500))[2]).toBeLessThan(70); expect((await at(50, 500))[2]).toBe(50);
    for (const px of [70, 50]) { const line = await at(px, 1600); expect(line[1]).toBeLessThanOrEqual(391); expect(line[2]).toBeLessThan(px); }
  });
  it('has the size the page gives it again once the page has laid itself out, stood still or gone smaller; only what is beside it goes with it', async () => {
    const words = { '검은 수확': 'The black harvest of sand', 시점: 'Point of view' }, at = (body: string, ms = 1500): Promise<number[][]> => lines(words, body, { ms });
    const TITLE = '<h1 data-t style="font-size:40px;white-space:nowrap;margin:20px">검은 수확</h1>';
    // Laid out by a script that comes later.
    expect((await at('<style>:root{--u:4px}h1{font-size:calc(10*var(--u));white-space:nowrap;margin:20px}</style><h1 data-t>검은 수확</h1><script>setTimeout(()=>document.documentElement.style.setProperty("--u","1.5px"),500)</script>'))[0]![2]).toBe(15);
    // One that comes in large and lands on the screen.
    expect((await at('<style>@keyframes in{from{transform:scale(4)}}</style><main><h1 data-t style="font-size:24px;white-space:nowrap;text-align:center;animation:in .8s">시점</h1></main>'))[0]![2]).toBe(24);
    // What stands elsewhere on the page keeps its size.
    const [title, below] = await at(`<main>${TITLE}<p data-t style="font-size:20px">시점</p></main>`);
    expect(title![2]).toBeLessThan(40); expect(below![2]).toBe(20);
    // A page that eases every change is measured where the change ends.
    expect((await at(TITLE.replace('style="', 'style="transition:all 1s;')))[0]![2]).toBe(title![2]);
  });
  it('keeps the letters of a line it does not know, each set by itself; a word of one letter is still a word', async () => {
    const cells = (s: string): string => `<div>${[...s].map((c) => `<span>${c}</span>`).join('')}</div>`, words = { 뚜: 'Deckel', 껑: 'Deckel,', 월: 'Mo', 화: 'Di', 원: 'Won' };
    expect(await played(cells('뚜껑고분오름신호') + cells('월화'), TEXT, { words })).toBe('뚜껑고분오름신호\nMo Di');
    expect(await played('<p><b>3,000</b><i>원</i></p>', TEXT, { words })).toBe('3,000 Won');
  });
  it('finds the lines in letters that all stand in one place, each set where the page put it, small enough for its place', async () => {
    const LINES = ['뚜껑', '빗방울이 앉았다', '오름', '안개가 먼저 넘어가는', '고분', '풀을 덮고 누운'], words = { '빗방울이 앉았다': 'A raindrop', 오름: 'Oreum', '안개가 먼저 넘어가는': 'Fog crosses first', 고분: 'The burial mound of a king', '풀을 덮고 누운': 'Under the grass' };
    const BUILD = `<div id="w"></div><script>${JSON.stringify(LINES)}.forEach((s,i)=>[...s].forEach((ch,j)=>{const e=document.createElement('span');e.textContent=ch;e.dataset.l=i;e.style.cssText='position:absolute;white-space:pre;font-size:20px;top:'+i*30+'px;left:'+j*20+'px';w.append(e)}))</script>`;
    const [texts, small] = JSON.parse(await played(BUILD, 'JSON.stringify([[0,1,2,3,4,5].map((i)=>[...document.querySelectorAll(`[data-l="${i}"]`)].map((e)=>e.textContent).join("").replace(/\\s+/g,"")),[0,1,5].map((i)=>getComputedStyle(document.querySelector(`[data-l="${i}"]`)).fontSizeAdjust)])', { words }) as string);
    // One not known, and one too long for its letters' places, stay as the page wrote them.
    expect(texts).toEqual(['뚜껑', 'Araindrop', 'Oreum', 'Fogcrossesfirst', '고분', 'Underthegrass']);
    expect(small[0]).toBe('none'); expect(Number(small[2])).toBeGreaterThan(0.2); expect(Number(small[2])).toBeLessThan(0.55);
    // Letters that are no lines are not read as if they were.
    expect(await played(`<div>${[...'가나오름다라마바사아자차카타'].map((c) => `<b>${c}</b>`).join('')}</div>`, TEXT, { words })).toBe('가나오름다라마바사아자차카타');
  });
  it('has the letters of such a line side by side as in a word, whether the page sets each by its middle or its edge, and shows it at once or later', async () => {
    const LINES = ['옹기 뚜껑', '빗방울 자리'], words = { '옹기 뚜껑': 'Onggi Lid', '빗방울 자리': 'A seat for rain' };
    const build = (by: string, later: boolean, pitch = 0): string => `<div id="w"></div><script>const m=document.createElement('canvas').getContext('2d');m.font='40px serif';${JSON.stringify(LINES)}.forEach((s,i)=>{let x=30;[...s].forEach((ch)=>{const e=document.createElement('span'),wide=${pitch}||m.measureText(ch).width;e.textContent=ch;e.dataset.l=i;e.style.cssText='position:absolute;left:0;top:0;white-space:pre;font:40px/1 serif;transform:translate('+(x+${by === '-50%' ? 'wide/2' : 0})+'px,'+(i*60)+'px) translate(${by},0)${later ? ';display:none' : ''}';x+=wide;w.append(e)})});${later ? "setTimeout(()=>document.querySelectorAll('span').forEach((e)=>{e.style.display='block'}),120)" : ''}</script>`;
    const set = async (body: string): Promise<[number, number, string][][]> => JSON.parse(await played(body, 'JSON.stringify([0,1].map((i)=>[...document.querySelectorAll(`[data-l="${i}"]`)].filter((e)=>e.textContent.trim()).map((e)=>{const r=e.getBoundingClientRect();return [r.left,r.right,e.style.marginLeft]})))', { words }, { ms: 600 }) as string);
    // Beside the one before it, or a space from it.
    for (const [by, later] of [['-50%', true], ['-50%', false], ['0', false]] as const) {
      for (const line of await set(build(by, later))) line.slice(1).forEach(([left], i) => { const gap = left - line[i]![1]; expect(Math.abs(gap) < 3 || Math.abs(gap - 10) < 3, `${by} ${later} ${JSON.stringify(line)}`).toBe(true); });
    }
    // On a curve, each turned where it stands: large letters are further apart at their middle than at their foot, and one of another typeface is taller.
    const ring = `<div id="w"></div><script>const m=document.createElement('canvas').getContext('2d');m.font='60px serif';${JSON.stringify(LINES)}.forEach((s,l)=>{const all=[...s],room=all.map((c)=>m.measureText(c).width*1.04),of=room.reduce((a,b)=>a+b);let x=0;all.forEach((c,i)=>{const e=document.createElement('span'),turn=(x+room[i]/2-of/2)/250;x+=room[i];e.textContent=c;e.dataset.l=l;e.style.cssText='position:absolute;left:0;top:0;white-space:pre;font:60px/'+(i?1:1.4)+' serif;transform-origin:50% 60px;transform:translate('+(195+250*Math.sin(turn)-room[i]/2)+'px,'+(360+l*90-250*Math.cos(turn))+'px) rotate('+turn+'rad)';w.append(e)})})</script>`;
    for (const line of JSON.parse(await played(ring, 'JSON.stringify([0,1].map((i)=>[...document.querySelectorAll(`[data-l="${i}"]`)].filter((e)=>e.textContent.trim()).map((e)=>{const at=new DOMMatrix(getComputedStyle(e).transform).e+parseFloat(getComputedStyle(e).marginLeft);return [at,at+e.offsetWidth,e.style.marginLeft]})))', { words }, { ms: 600 }) as string) as [number, number, string][][]) {
      expect(line.every((l) => l[2]), JSON.stringify(line)).toBe(true);
      line.slice(1).forEach(([left], i) => { const gap = left - line[i]![1]; expect(Math.abs(gap) < 8 || Math.abs(gap - 15) < 8, JSON.stringify(line)).toBe(true); });
    }
    // A little further apart than the letters are: what comes in their places is one word yet, its parts no further from each other.
    const wide = (await set(build('0', false).replaceAll('x+=wide', 'x+=wide*1.08'))).map((line) => line.slice(1).map(([left], i) => left - line[i]![1]));
    for (const gaps of wide) for (const gap of gaps) expect(Math.abs(gap) < 1.6 || Math.abs(gap - 10) < 1.6, JSON.stringify(wide)).toBe(true);
    // Where the page gives every letter the same room, a space too, each stays where the page put it.
    expect((await set(build('-50%', false, 40))).flat().map((l) => l[2]).join('')).toBe('');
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
  it('comes out of noise as the page\'s own line does, none of that line in it', async () => {
    const words = { '{0}Hz 절전 · 빛의 알갱이 풀': '{0}Hz saver · pool of light grains', '설정 열기': 'Open settings', '{0}Hz 절전 · 빚': 'debt', '{0}Hz 절전 모드': '{0}Hz saver mode' }, line = '30Hz 절전 · 빛의 알갱이 풀';
    const at = (n: number): Promise<unknown> => played(`<p>${line.slice(0, n)}${[...line.slice(n)].map((c) => (c === ' ' ? c : 'X')).join('')}</p>`, TEXT, { words });
    for (const n of [6, 9, 11, 13]) expect(await at(n), String(n)).toMatch(/^30Hz s[\x20-\x7e·]*X$/);
    expect(await at(line.length)).toBe('30Hz saver · pool of light grains');
    // Another line that begins the same is no line in the making.
    for (const other of ['설정 열쇠', '설정 A', '설정 Apply']) expect(await played(`<p>${other}</p>`, TEXT, { words })).toBe(other);
  });
  it('is shared out over a line set one letter to an element', async () => {
    const split = (cls = ''): string => `<h1>${[...'해녀의 한 숨'].map((c) => `<span class="${cls}" style="display:inline-block">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</h1>`;
    expect(await played(split(), '[...document.querySelectorAll("span")].map(s=>s.textContent).join("|")')).toBe("The\u00a0|haenyeo's\u00a0|breath||||");
    expect(await played(split('a'), 'document.querySelectorAll("span").length + "|" + [...document.querySelectorAll("span")].map(s=>s.textContent).join("").replace(/\\u00a0+/g," ")', {}, { head: '<style>.a{position:absolute}</style>' })).toBe("7|The haenyeo's breath");
  });
  it('is a word to each where the letters stand one under another, none broken inside', async () => {
    const down = `<div>${[...'위로위로'].map((c, i) => `<i style="position:absolute;left:0;width:28px;font:24px/28px sans-serif;top:${i * 28}px">${c}</i>`).join('')}</div>`, ask = 'JSON.stringify([...document.querySelectorAll("i")].map((e)=>[e.textContent,e.scrollHeight]))';
    expect(JSON.parse(await played(down, ask, { words: { 위로위로: 'Up and up' } }) as string)).toEqual([['Up', 28], ['and', 28], ['up', 28], ['', 0]]);
    expect(JSON.parse(await played(down, ask, { to: 'ja', words: { 위로위로: '上へ' } }) as string).map(([t]: [string]) => t)).toEqual(['上', 'へ', '', '']);
    // Turned to the original and back, the page has its own letters, and nothing set on them.
    expect(await played(down, '[...document.querySelectorAll("i")].map((e)=>e.textContent+e.style.overflowWrap).join("|")', { words: { 위로위로: 'Up and up' } }, { app: 'setTimeout(()=>frames[0].postMessage({tiffin:"tongue",off:true},"*"),50)', ms: 500 })).toBe('위|로|위|로');
  });
  it('keeps the words of a cut sentence apart', async () => {
    expect(await played('<p>둥글게 <b>열둘</b>의 이야기</p>', TEXT)).toBe('Round twelve stories');
  });
  it('leaves what is the person\'s own, a name the page marks, and its code', async () => {
    expect(await played('<p contenteditable>점수</p><p translate="no">점수</p><style>.점수{}</style><textarea>점수</textarea>', '[...document.body.querySelectorAll("p,style,textarea")].slice(0,4).map(e=>e.textContent).join("|")')).toBe('점수|점수|.점수{}|점수');
  });
  it('counts as its viewer\'s tongue counts, a number that runs too', async () => {
    const words = { '{0} 명': '{0} people' };
    expect(await played('<p>100만 명</p><p>45만</p><p id="n">0만 명</p><script>setTimeout(()=>{n.textContent="4천 명"},40)</script>', '[...document.querySelectorAll("p")].map(e=>e.textContent).join("|")', { words })).toBe('1 million people|450,000|4,000 people');
  });
  it('is on a canvas as it is in the page: drawn, stroked and measured, each number its own', async () => {
    // What is drawn is told by its picture: the page's words and their translation leave the same one.
    const same = (draw: string, as: string, set = ''): string => `(()=>{const pic=(t,go)=>{const c=document.createElement('canvas');c.width=390;c.height=80;const x=c.getContext('2d');x.font='20px sans-serif';${set}go(x,t);return c.toDataURL()};const go=(x,t)=>{x.fillText(t,20,30);x.strokeText(t,20,60)};return pic(${JSON.stringify(draw)},go)===pic(${JSON.stringify(as)},go)})()`;
    expect(await played('', same('해녀의 한 숨', "The haenyeo's breath"))).toBe(true);
    expect(await played('', same('12초 남음', '12 seconds left'))).toBe(true);
    expect(await played('', same('모르는 말', '모르는 말'))).toBe(true);
    expect(await played('', "(()=>{const x=document.createElement('canvas').getContext('2d');return x.measureText('다시 시작').width===x.measureText('Start again').width})()")).toBe(true);
    // Turned off in a page with no translation, and never for a letter drawn alone: it is a picture of itself.
    expect(await played('', same('점', 'Dot'), { words: { '점': 'Dot' } })).toBe(false);
  });
  it('leaves a canvas its maker keeps as it is', async () => {
    const wide = (id: string): string => `document.getElementById('${id}').getContext('2d').measureText('다시 시작').width`;
    expect(await played('<canvas id="a"></canvas><canvas id="b" translate="no"></canvas><p class="notranslate"><canvas id="c"></canvas></p>', `[${wide('a')}===${wide('b')},${wide('b')}===${wide('c')}]`)).toEqual([false, true]);
  });
  it('stays inside its canvas where the page\'s own words did', async () => {
    const right = (align: string, x: number): string => `(()=>{const c=document.createElement('canvas');c.width=300;c.height=60;const x=c.getContext('2d');x.scale(2,2);x.font='20px sans-serif';x.textAlign='${align}';x.fillText('점수',${x},22);const d=x.getImageData(0,0,300,60).data;const ink=(from,to)=>{for(let i=from;i<to;i++)for(let y=0;y<60;y++)if(d[(y*300+i)*4+3]>40)return true;return false};return [ink(0,2),ink(298,300),ink(20,280)].join()})()`;
    const words = { '점수': 'A score that is far too long for this small canvas' };
    expect(await played('', right('left', 4), { words })).toBe('false,false,true');
    expect(await played('', right('center', 75), { words })).toBe('false,false,true');
    expect(await played('', right('right', 146), { words })).toBe('false,false,true');
  });
  it('has the labels a screen shows and a reader says, those set later too, and none a page keeps to itself', async () => {
    const ask = '[...document.querySelectorAll("[data-t]")].map(e=>["placeholder","aria-label","title","alt"].map(a=>e.getAttribute(a)).filter(Boolean).join("+")).join("|")';
    expect(await played('<input data-t placeholder="남은 숨"><button data-t aria-label="다시 시작" title="점수">x</button><img data-t alt="해녀의 한 숨"><p data-t translate="no" title="점수"></p><i data-t id="late"></i><script>setTimeout(()=>{late.setAttribute("aria-label","점수");late.setAttribute("title","모르는 말")},40)</script>', ask))
      .toBe("Breath left|Start again+Score|The haenyeo's breath|점수|Score+모르는 말");
    expect(await played('<button data-t aria-label="점수"></button>', '[document.querySelector("button").getAttribute("aria-label"),document.querySelectorAll("img").length].join("|")', { words: { '점수': '"><img src=x>' } })).toBe('"><img src=x>|0');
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
  it('breaks a line of Korean between its words, and inside one only where it has no room', async () => {
    const ko = { to: 'ko', words: { 'Walk slowly by the sea': '바닷가를 천천히 걸어 봅니다', 'A very long word': '아주긴낱말하나가여기있습니다' } } as const;
    const lines = `(()=>{const n=document.querySelector("p").firstChild,r=document.createRange(),out=[];let y=null;for(let i=0;i<n.data.length;i++){r.setStart(n,i);r.setEnd(n,i+1);const t=r.getClientRects()[0].top;if(y===null||t-y>8)out.push('');out[out.length-1]+=n.data[i];y=t}return out.map((s)=>s.trim())})()`;
    expect(await played('<p style="width:112px;font:20px sans-serif">Walk slowly by the sea</p>', lines, ko)).toEqual(['바닷가를', '천천히 걸어', '봅니다']);
    expect(await played('<p style="width:112px;font:20px sans-serif">A very long word</p>', 'document.querySelector("p").scrollWidth<=112', ko)).toBe(true);
    // No line of Japanese begins with a long mark or a small letter.
    expect(await played('<p style="width:62px;font:20px sans-serif">Tour</p>', lines, { to: 'ja', words: { Tour: '海のアート' } })).toEqual(['海の', 'アート']);
    // Nor is a word of Japanese broken inside, as long as it has room on a line of its own.
    expect(await played('<p style="width:104px;font:20px sans-serif">Tour</p>', lines, { to: 'ja', words: { Tour: '新年を数える' } })).toEqual(['新年を', '数える']);
    expect(await played('<p style="width:62px;font:20px sans-serif">Tour</p>', 'document.querySelector("p").scrollWidth<=62', { to: 'ja', words: { Tour: 'オートパンニング' } })).toBe(true);
    // How the page itself breaks a line stays.
    expect(await played('<p style="word-break:break-all">Walk slowly by the sea</p>', 'getComputedStyle(document.querySelector("p")).wordBreak', ko)).toBe('break-all');
  });
  it('breaks a line of Japanese that its page kept to its spaces', async () => {
    expect(await played('<p style="width:100px;word-break:keep-all">해녀의 한 숨</p>', 'document.querySelector("p").scrollWidth<=100', { to: 'ja', words: { '해녀의 한 숨': '海女のひと息が海の底から戻ってくるまで' } })).toBe(true);
  });
});
