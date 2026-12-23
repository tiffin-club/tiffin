import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { forLook } from '../src/make/critic.js';
import { GEOMETRY, type Defect } from '../src/make/geometry.js';

/*
 * The zero-token oracle, run for real in Chromium where it is installed: one small page that breaks each
 * rule, and the page that must pass it. What a page is free to do stays free (the ceiling); a defect is named by kind,
 * selector, px and the page's own CSS. These pages are written for the test: they say what the oracle measures, not how
 * good any made page is (tests/fixtures hold none; the corpus of real pages was run by hand and is in the PR).
 */
type Page = { setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;

/** The defects GEOMETRY names for a page on a screen, face 'front' unless told. */
async function found(html: string, o: { w?: number; h?: number; face?: 'front' | 'back'; wait?: number; dpr?: number } = {}): Promise<Defect[]> {
  const page = await browser!.newPage({ viewport: { width: o.w ?? 390, height: o.h ?? 844 }, deviceScaleFactor: o.dpr ?? 1 });
  try {
    await page.setContent(forLook(html));
    await page.waitForTimeout(o.wait ?? 150);
    return (await page.evaluate(GEOMETRY(o.face ?? 'front'))) as Defect[];
  } finally { await page.close(); }
}
const kinds = (d: Defect[]): string[] => d.map((x) => x.kind);

/** A picture of one dark blue, as the F1 photograph was where red words were set on it (rgb 24, 48, 90). */
const BLUE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGOQMIjCihiGlgQAwykogTB5F38AAAAASUVORK5CYII=';
const NAVY = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGPg4tPAihiGlgQAOaIQAfizea0AAAAASUVORK5CYII=';
/** The same two colours as pictures the shape of a phone screen (tall) and of a photograph (wide): cover cuts the second, not the first. */
const NAVY_TALL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABIAAAAnCAIAAACNG48eAAAAIUlEQVR4nGPgkrIhAzGMahvVNqptVNuotlFto9pGteFEAJ93B1DECHmiAAAAAElFTkSuQmCC';
const BLUE_TALL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABIAAAAnCAIAAACNG48eAAAAIUlEQVR4nGOQMIgiAzGMahvVNqptVNuotlFto9pGteFEANm/vEwSM74EAAAAAElFTkSuQmCC';
const NAVY_WIDE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAASCAIAAAC1qksFAAAAH0lEQVR4nGPgkrKhKWIYtWDUglELRi0YtWDUAnpYAABZctgBCIrKDwAAAABJRU5ErkJggg==';
/** A test page; unless it is `bare`, a few lines of words low on the screen keep it from being an empty screen. */
const FILL = '<div style="position:absolute;left:24px;top:520px;width:250px;font-size:22px;line-height:26px">Filler words keep this page from being empty on any screen.</div>';
const page = (css: string, body: string, head = '', bare = false): string => `<!doctype html><html><head><meta charset="utf-8">${head}<style>html,body{margin:0;height:100%;overflow:hidden;background:#111;color:#fff;font:16px sans-serif}${css}</style></head><body>${body}${bare ? '' : FILL}</body></html>`;
/** Words over a picture with a scrim: the page the oracle must leave alone. */
const CLEAN = page('img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.scrim{position:absolute;inset:0;background:linear-gradient(transparent,rgba(0,0,0,.7))}h1{position:absolute;left:24px;top:140px;right:90px;margin:0;font-size:40px;line-height:1.1}p{position:absolute;left:24px;top:300px;right:90px}',
  `<img alt="" src="${NAVY_TALL}"><div class="scrim"></div><h1>The car got smaller</h1><p>Wheelbase down by two hundred millimetres, width by one hundred.</p>`);

describe.skipIf(!browser)('the zero-token oracle, in a real browser', { timeout: 30_000 }, () => {
  it('leaves a page alone with its words over a picture', async () => {
    expect(await found(CLEAN)).toEqual([]);
  });

  it('TEXT_OVERLAP: words crossing words are named, with how much; an echo, and a line set tight, are not', async () => {
    const d = await found(page('div{position:absolute;left:24px;font-size:40px}', '<div style="top:200px">The battery got bigger</div><div id="b" style="top:210px">COMBUSTION ELECTRIC</div>'));
    expect(d).toEqual([expect.objectContaining({ kind: 'TEXT_OVERLAP', selector: expect.stringContaining('#b'), px: expect.stringMatching(/^\d+×\d+px over "The battery/), css: expect.stringContaining('position:absolute') })]);
    expect(await found(page('div{position:absolute;left:24px;font-size:40px}', '<div style="top:200px">Echo</div><div style="top:204px;color:#f55">Echo</div>'))).toEqual([]);
    expect(await found(page('', '<div style="position:absolute;left:24px;top:200px;font-size:40px;line-height:.8"><div>Tight</div><div>leading</div></div>'))).toEqual([]);
  });

  it('names nothing for sitting where the app\'s header, rail or foot once were: the page has the whole screen', async () => {
    const body = '<div style="position:absolute;left:24px;top:20px">FORMULA 1 · 2026</div><div style="position:absolute;right:10px;top:300px">WHEELBASE</div><button style="position:absolute;left:24px;bottom:40px">Book</button><div style="position:absolute;inset:0;background:#335"></div>';
    expect(await found(page('', body))).toEqual([]);
    expect(await found(page('', `<img alt="" src="${NAVY}" style="position:absolute;inset:0;width:100%;height:100%"><p style="position:absolute;left:24px;top:200px">x marks it</p>`))).toEqual([]);
  });

  it('OFF_SCREEN: a line part on and part off the side is named; a piece parked wholly off, or in a box that scrolls, is not', async () => {
    const d = await found(page('', '<h1 style="position:absolute;left:200px;top:300px;font-size:60px;white-space:nowrap;margin:0">Espresso extraction</h1>'));
    expect(kinds(d)).toEqual(['OFF_SCREEN']);
    expect(d[0]!.px).toMatch(/px past the side$/);
    expect(await found(page('', '<h1 style="position:absolute;left:500px;top:300px;white-space:nowrap">parked</h1><div style="overflow:auto;width:300px;margin-top:300px"><h2 style="white-space:nowrap;margin-left:200px">scrolls by design</h2></div>'))).toEqual([]);
  });

  it('TEXT_CLIPPED: a line a box of its own cuts, an ellipsis and a clamped line are named; a ticker in motion is not', async () => {
    expect(kinds(await found(page('', '<div style="margin-top:300px;margin-left:24px;overflow:hidden;height:14px;font-size:30px;line-height:30px">Cut across the middle</div>')))).toEqual(['TEXT_CLIPPED']);
    const e = await found(page('', '<div style="margin-top:300px;margin-left:24px;width:120px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">A headline far too long for its box</div>'));
    expect(e).toEqual([expect.objectContaining({ kind: 'TEXT_CLIPPED', css: expect.stringContaining('text-overflow:ellipsis') })]);
    expect(kinds(await found(page('', '<p style="margin:300px 24px 0;width:200px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">One line after another line after another line after another line</p>')))).toEqual(['TEXT_CLIPPED']);
    expect(await found(page('@keyframes m{to{transform:translateX(-300px)}}.t{margin-top:300px;overflow:hidden;width:390px;white-space:nowrap}.t div{display:inline-block;animation:m 8s linear infinite}', '<div class="t"><div>LIVE · FORMULA 1 · LIVE · FORMULA 1 · LIVE · FORMULA 1 · LIVE · FORMULA 1</div></div>'))).toEqual([]);
  });

  it('H_OVERFLOW: no page scrolls sideways, whatever its own styles say: it is played with the floor it is served with (src/make/safe.ts)', async () => {
    // 2026-12-16, Block Down at 390 by 844: 21 pixels off the left. The floor hides sideways overflow on html and body;
    // words past an edge are still named (OFF_SCREEN), and the oracle names a sideways scroll where a page has no floor.
    const body = '<div id="w" style="position:absolute;top:300px;width:600px;height:40px;background:#a33"></div>';
    expect(await found(page('html,body{overflow:visible}', body))).toEqual([]);
    expect(await found(page('', body))).toEqual([]);
    const words = '<p id="o" style="position:absolute;top:300px;left:-21px;width:420px;margin:0;font-size:20px">Block Down, a city block made to fall</p>';
    expect((await found(page('html,body{overflow:visible}', words))).map((x) => x.kind)).toContain('OFF_SCREEN');
  });

  it('V_OVERFLOW: a page that scrolls down is named, with the piece that makes it; one that hides it, or scrolls a box of its own, is not', async () => {
    const tall = '<div id="t" style="height:1400px;margin:300px 24px 0;width:200px;background:#335"></div>';
    for (const [w, h] of [[390, 844], [375, 667]] as const) {
      const d = await found(page('html,body{height:auto;overflow:visible}', tall), { w, h });
      expect(d.filter((x) => x.kind === 'V_OVERFLOW')).toEqual([expect.objectContaining({ kind: 'V_OVERFLOW', selector: 'div#t', px: expect.stringMatching(/^\d+px of scroll down$/), css: expect.stringContaining('height:1400px') })]);
    }
    // One screen, nothing past it: free. A piece parked wholly below a page that hides overflow: free. A column that scrolls itself: free.
    expect(await found(page('', '<div style="position:absolute;left:24px;top:1200px">parked</div>'))).toEqual([]);
    expect(await found(page('', `<div style="position:absolute;top:140px;bottom:160px;left:24px;right:90px;overflow-y:auto">${tall}</div>`))).toEqual([]);
  });

  it('IMG_BROKEN: a picture that did not load is named', async () => {
    const d = await found(page('', '<img alt="the car" src="data:image/png;base64,AAAA" style="position:absolute;left:24px;top:200px;width:200px;height:120px">'));
    expect(d).toEqual([expect.objectContaining({ kind: 'IMG_BROKEN', selector: 'img "the car"', px: '200×120px of nothing' })]);
  });

  it('a canvas that starts late is waited for, by frames: black, then one tone, then drawn is no defect; one that never draws still is', async () => {
    // Staging 12-23: Gaussian splats light up at about their 20th frame, a moment on a phone, 8 to 10 s where the box plays
    // six screens at once with no GPU; read at its 11th to 15th, a page that plays was refused as undrawn.
    const late = (draw: string): string => page('canvas{position:absolute;inset:0;width:100%;height:100%;display:block}', `<canvas id="c"></canvas><script>var c=document.getElementById('c'),g=c.getContext('2d'),n=0;c.width=innerWidth;c.height=innerHeight;
      function all(f){g.fillStyle=f;g.fillRect(0,0,c.width,c.height)}function scene(){all('#101820');for(var i=0;i<12;i++){g.fillStyle='hsl('+i*30+',70%,55%)';g.fillRect((i%3)*130+10,(i>>2)*200+20,110,160)}}
      requestAnimationFrame(function f(){n++;${draw};requestAnimationFrame(f)})</script>`);
    const canvasKinds = async (draw: string, face: 'front' | 'back' = 'front'): Promise<string[]> => kinds(await found(late(draw), { face })).filter((k) => /^(CANVAS_(FLAT|BLANK)|EMPTY_SCREEN)$/.test(k));
    expect(await canvasKinds("if(n<40)all('#000');else scene()")).toEqual([]);
    expect(await canvasKinds("if(n<30)all('#000');else if(n<45){all('#101820');g.fillStyle='#fff';g.fillRect(0,0,60,60)}else scene()")).toEqual([]);
    expect(await canvasKinds("all('#000')")).toContain('CANVAS_BLANK');
    expect(await canvasKinds("all('#101820');g.fillStyle='#fff';g.fillRect(0,0,60,60)")).toEqual(['CANVAS_FLAT']);
  });

  it('the wait is one for the page, and none where it threw', async () => {
    const dead = (script: string): string => page('canvas{position:absolute;inset:0;width:100%;height:100%;display:block}', `<canvas id="c"></canvas><script>var c=document.getElementById('c'),g=c.getContext('2d');c.width=innerWidth;c.height=innerHeight;g.fillRect(0,0,c.width,c.height);${script}</script>`);
    const waits = async (html: string): Promise<number[]> => {
      const p = await browser!.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
      try {
        await p.setContent(forLook(html)); await p.waitForTimeout(100);
        const frames: number[] = [];
        for (const face of ['front', 'back'] as const) frames.push((await p.evaluate(`(async function(){var n=0,on=true;requestAnimationFrame(function f(){n++;if(on)requestAnimationFrame(f)});await ${GEOMETRY(face)};on=false;return n})()`)) as number);
        return frames;
      } finally { await p.close(); }
    };
    const [front, back] = await waits(dead(''));
    expect(front).toBeGreaterThanOrEqual(55); expect(back).toBeLessThan(15);
    expect((await waits(dead("throw new Error('no scene')")))[0]).toBeLessThan(15);
  });

  it('CANVAS_BLANK: an opaque canvas of one colour, 2D or WebGL, is named; a see-through layer and a drawn canvas are not', async () => {
    const canvas = (draw: string): string => page('canvas{position:absolute;left:24px;top:200px;width:300px;height:300px}', `<canvas id="c" width="300" height="300"></canvas><script>var c=document.getElementById('c');${draw}</script>`);
    expect(kinds(await found(canvas("var g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,300,300)")))).toEqual(['CANVAS_BLANK']);
    expect(await found(canvas("c.getContext('2d')"))).toEqual([]);
    expect(await found(canvas("var g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,300,300);g.fillStyle='#fa0';g.fillRect(140,140,20,20)"))).toEqual([]);
    // WebGL has to be read back: the look makes the page keep its buffer. A browser with no WebGL has nothing to say.
    const probe = await browser!.newPage({ viewport: { width: 10, height: 10 } });
    const hasGL = await probe.evaluate("!!document.createElement('canvas').getContext('webgl')").finally(() => probe.close());
    if (hasGL) {
      expect(kinds(await found(canvas("var x=c.getContext('webgl');x.clearColor(0,0,0,1);x.clear(x.COLOR_BUFFER_BIT)")))).toEqual(['CANVAS_BLANK']);
      expect(await found(canvas("var x=c.getContext('webgl');x.clearColor(0,0,0,1);x.clear(x.COLOR_BUFFER_BIT);x.enable(x.SCISSOR_TEST);x.scissor(120,120,60,60);x.clearColor(0.9,0.4,0.1,1);x.clear(x.COLOR_BUFFER_BIT)"))).toEqual([]);
    }
  });

  it('the main canvas (the largest, over 40% of the screen) is drawn, at the phone\'s pixels, and not one tone', async () => {
    // Staging 2026-12-16: a 3D page whose first frame threw (see-through buffer over a CSS gradient), one whose module
    // never ran (the 300 by 150 default stretched), and one kept as a bare gradient all passed with no defect.
    const main = (draw: string, size = '', css = 'position:fixed;inset:0;width:100%;height:100%'): string => page(`body{background:linear-gradient(#123,#456)}canvas#scene{${css}}`, `<canvas id="scene"${size}></canvas><script>var c=document.getElementById('scene');${draw}</script>`);
    const fill = "c.width=innerWidth*Math.min(devicePixelRatio,2);c.height=innerHeight*Math.min(devicePixelRatio,2);var g=c.getContext('2d');";
    const scene = fill + "for(var i=0;i<400;i++){g.fillStyle='hsl('+(i*37%360)+',70%,'+(20+i%60)+'%)';g.fillRect((i*53)%c.width,(i*97)%c.height,40,40)}";
    expect(await found(main(scene), { dpr: 2 })).toEqual([]);
    // Never sized and never drawn: both are said.
    expect(await found(main("c.getContext('2d')"), { dpr: 2 })).toEqual([expect.objectContaining({ kind: 'CANVAS_SCALE' }), expect.objectContaining({ kind: 'CANVAS_BLANK', px: expect.stringMatching(/^nothing was drawn/) })]);
    expect(await found(main(fill), { dpr: 2 })).toEqual([expect.objectContaining({ kind: 'CANVAS_BLANK', px: expect.stringMatching(/^nothing was drawn/) })]);
    const stretched = await found(main("var g=c.getContext('2d');for(var i=0;i<30;i++){g.fillStyle='hsl('+i*12+',70%,50%)';g.fillRect(i*10,(i*37)%150,9,9)}", ' width="300" height="150"', 'display:block;width:390px;height:676px'), { dpr: 2 });
    expect(stretched).toEqual([expect.objectContaining({ kind: 'CANVAS_SCALE', px: 'main canvas: 300×150 of buffer for 390×676 at dpr 2' })]);
    const flat = await found(main(fill + "var r=g.createLinearGradient(0,0,0,c.height);r.addColorStop(0,'#202a40');r.addColorStop(1,'#26304a');g.fillStyle=r;g.fillRect(0,0,c.width,c.height)"), { dpr: 2 });
    expect(kinds(flat)).toEqual(['CANVAS_FLAT']);
    // The same soft canvas under the page's own tiles and words is their backdrop, not a scene left undrawn (staging 12-17).
    const tiles = '<div style="position:fixed;left:65px;top:300px;width:260px;display:grid;grid-template-columns:repeat(5,1fr);gap:6px">' + '<i style="display:block;height:46px;background:#c8913b"></i>'.repeat(15) + '</div><h2 style="position:fixed;left:40px;top:220px;margin:0;font-size:40px">오늘의 다섯 칸</h2>';
    const under = page(`body{background:linear-gradient(#123,#456)}canvas#scene{position:fixed;inset:0;width:100%;height:100%}`, `<canvas id="scene"></canvas>${tiles}<script>var c=document.getElementById('scene');${fill}var r=g.createLinearGradient(0,0,0,c.height);r.addColorStop(0,'#202a40');r.addColorStop(1,'#26304a');g.fillStyle=r;g.fillRect(0,0,c.width,c.height)</script>`);
    expect(kinds(await found(under, { dpr: 2 }))).not.toContain('CANVAS_FLAT');
    // Staging 2026-12-21 (Draw Anything, Explore): the main canvas a title is ruled on holds only thin lines. Read at 48 by
    // 48, nearest pixel, every line fell between the samples and it was refused as see-through; the whole buffer is inked.
    const ruled = fill + "g.strokeStyle='#7a1f3d';g.lineWidth=1;[100.5,400.5,700.5].forEach(function(y){g.beginPath();g.moveTo(0,y);g.lineTo(c.width,y);g.stroke()})";
    expect(kinds(await found(main(ruled), { dpr: 2 }))).not.toContain('CANVAS_BLANK');
    // Staging 2026-12-22 (a subway-line chart, a tone trainer, a timeline): dark ground, the work in lines a few pixels wide.
    // On the tablet's 820 by 1180 the 48 by 48 nearest samples fell between the lines, and three updates that play were refused
    // as one tone, or as one colour: what is one tone at 48 by 48 is read again at the canvas's own pixels.
    const lines = fill + "g.fillStyle='#0d1013';g.fillRect(0,0,c.width,c.height);g.lineWidth=4;g.strokeStyle='#3aa9e0';for(var k=14;k<34;k+=3){var y=Math.round(k*c.height/48)+.5,x=Math.round(k*c.width/48)+.5;g.beginPath();g.moveTo(0,y);g.lineTo(c.width,y);g.moveTo(x,0);g.lineTo(x,c.height);g.stroke()}";
    expect(kinds(await found(main(lines), { dpr: 2, w: 820, h: 1180 })).filter((k) => /^CANVAS_(FLAT|BLANK)$/.test(k))).toEqual([]);
    expect(kinds(await found(main(lines + "g.fillStyle='#c8913b';g.fillRect(0,0,90,90)"), { dpr: 2, w: 820, h: 1180 })).filter((k) => /^CANVAS_(FLAT|BLANK)$/.test(k))).toEqual([]);
    expect(kinds(await found(main(fill + "g.fillStyle='#0d1013';g.fillRect(0,0,c.width,c.height)"), { dpr: 2, w: 820, h: 1180 }))).toContain('CANVAS_BLANK');
    expect(kinds(flat)).toEqual(['CANVAS_FLAT']);
    // A see-through layer over the scene (dust, a HUD) is a layer, and a small canvas under-buffered is not the page's heart.
    expect(await found(page('canvas{position:fixed;inset:0;width:100%;height:100%}', `<canvas id="scene"></canvas><canvas id="dust" style="width:90%;height:90%"></canvas><canvas id="mini" width="60" height="60" style="position:absolute;left:20px;top:300px;width:120px;height:120px"></canvas><script>var c=document.getElementById('scene');${scene}var m=document.getElementById('mini').getContext('2d');m.fillStyle='#f80';m.fillRect(0,0,30,60);document.getElementById('dust').getContext('2d')</script>`), { dpr: 2 })).toEqual([]);
  });

  it('TEXT_OVERLAP over a heading says so first: a readout over the title is never taste', async () => {
    const d = await found(page('h1,div{position:absolute;left:24px;top:200px;font-size:40px;margin:0}', '<h1>Block Down</h1><div id="hud">13% gone</div>'));
    expect(d).toEqual([expect.objectContaining({ kind: 'TEXT_OVERLAP', px: expect.stringMatching(/^a heading crossed: \d+×\d+px over /) })]);
  });

  it('EMPTY_SCREEN: a face that holds almost nothing is named', async () => {
    expect(kinds(await found(page('p{position:absolute;left:24px;top:200px;margin:0;font-size:12px}', '<p>Front</p>', '', true)))).toEqual(['EMPTY_SCREEN']);
  });

  it('IMG_CROPPED: a photograph cut by cover to under half is named, in an img or a background; shown whole over its own blur, or close to the screen\'s shape, it is free', async () => {
    const fill = 'position:absolute;inset:0;width:100%;height:100%';
    const d = await found(page(`img{${fill};object-fit:cover}`, `<img alt="Shed" src="${NAVY_WIDE}">`));
    expect(d).toEqual([expect.objectContaining({ kind: 'IMG_CROPPED', selector: 'img "Shed"', px: '26% of the 32×18 picture shows on 390×844', css: expect.stringContaining('object-fit:cover') })]);
    const b = await found(page(`div{${fill};background:url(${NAVY_WIDE}) center/cover}`, '<div></div>'));
    expect(b).toEqual([expect.objectContaining({ kind: 'IMG_CROPPED', px: '26% of the 32×18 picture shows on 390×844', css: expect.stringContaining('background-size:cover') })]);
    // The same picture whole in front of a blurred copy of itself: the copy is the stage, the picture is not cut.
    expect(await found(page(`img{${fill}}.stage{object-fit:cover;filter:blur(24px)}.whole{object-fit:contain}`, `<img class="stage" alt="" src="${NAVY_WIDE}"><img class="whole" alt="Shed" src="${NAVY_WIDE}">`))).toEqual([]);
    expect(await found(page(`img{${fill}}.whole{object-fit:contain}.stage{object-fit:cover}`, `<img class="stage" alt="" src="${NAVY_WIDE}"><img class="whole" alt="Shed" src="${NAVY_WIDE}">`))).toEqual([]);
    // A picture the shape of the screen is cover-fitted with little cut; a small one (a thumbnail) is not judged; a wide screen suits a wide picture.
    expect(await found(page(`img{${fill};object-fit:cover}`, `<img alt="" src="${NAVY_TALL}">`))).toEqual([]);
    expect(await found(page('img{position:absolute;left:24px;top:200px;width:120px;height:120px;object-fit:cover}', `<img alt="" src="${NAVY_WIDE}">`))).toEqual([]);
    expect(await found(page(`img{${fill};object-fit:cover}`, `<img alt="" src="${NAVY_WIDE}">`, '', true), { w: 890, h: 626 })).toEqual([]);
  });

  it('LOW_CONTRAST: words over a picture are free, but not unreadable; a scrim, a shadow or a card of their own makes them so', async () => {
    const over = (extra: string, css = ''): string => page(`img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}h1{position:absolute;left:24px;top:200px;margin:0;font-size:40px;color:#e10600;${css}}${extra}`, `<img alt="" src="${BLUE_TALL}"><h1>-30 kg</h1>`);
    const d = await found(over(''));
    expect(d).toEqual([expect.objectContaining({ kind: 'LOW_CONTRAST', px: expect.stringMatching(/^[12]\.\d:1 against the picture behind it$/), css: expect.stringContaining('object-fit:cover') })]);
    expect(await found(over('', 'text-shadow:0 2px 8px #000'))).toEqual([]);
    expect(await found(over('h1{color:#fff}'))).toEqual([]);
    expect(await found(page('img{position:absolute;inset:0;width:100%;height:100%}h1{position:absolute;left:24px;top:200px;margin:0;color:#e10600;background:#fff;padding:6px}', `<img alt="" src="${BLUE}"><h1>-30 kg</h1>`))).toEqual([]);
  });

  it('measures the face it is asked for: a face that does not show is the floor\'s to name, not this\'s', async () => {
    const faces = (front: string): string => page('.face{position:absolute;inset:0}.back{opacity:0}', `<section class="face front">${front}</section><section class="face back"><p style="margin:200px 24px">back</p></section>`);
    expect(await found(faces('<p style="margin:200px 24px">front</p>'), { face: 'back' })).toEqual([]);
    expect(kinds(await found(faces('<h1 style="position:absolute;left:200px;top:300px;font-size:60px;white-space:nowrap;margin:0">Espresso extraction</h1>')))).toEqual(['OFF_SCREEN']);
  });

  it('WORD_BROKEN and TEXT_WALL: Korean words cut over two lines, and a screen of words, are measured; keep-all and a few lines are not', async () => {
    const korean = '방문자가 화면을 넘기지 않습니다 그래서 패턴을 다시 고칩니다 기록이 산책로가 되는 하루를 모읍니다 '.repeat(2);
    const prose = (css: string) => page(`p{position:absolute;left:24px;top:120px;width:200px;font-size:22px;line-height:30px;margin:0;${css}}`, `<p>${korean}</p>`, '', true);
    const cut = (await found(prose(''))).find((d) => d.kind === 'WORD_BROKEN');
    expect(cut).toMatchObject({ selector: 'p', px: expect.stringMatching(/^\d+ Korean words cut over two lines: /), css: expect.stringContaining('word-break:normal') });
    expect(kinds(await found(prose('word-break:keep-all')))).not.toContain('WORD_BROKEN');
    const words = (n: number) => page('p{margin:0 16px;font-size:13px;line-height:17px}', `<p>${'The words go on. '.repeat(n)}</p>`, '', true);
    expect((await found(words(40))).find((d) => d.kind === 'TEXT_WALL')).toMatchObject({ px: expect.stringMatching(/^\d{3} characters of words on one screen$/) });
    expect(kinds(await found(words(12)))).not.toContain('TEXT_WALL');
  });

  it('names at most a dozen, each once', async () => {
    const rows = Array.from({ length: 30 }, (_, i) => `<button style="position:absolute;left:${10 + (i % 3) * 5}px;top:${i % 5}px">B${i}</button>`).join('');
    const d = await found(page('', rows));
    expect(d.length).toBeLessThanOrEqual(12);
    expect(new Set(d.map((x) => `${x.kind}|${x.selector}`)).size).toBe(d.length);
  });
});
