import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { CANVAS_CUT, CANVAS_WORDS, DEAD_LINKS, asksOf } from '../src/make/evidence.js';
import { firstOf, qualityOf, type Seen } from '../src/make/reads.js';

/*
 * What a page's code and canvas show that its layout does not (2026-12-26), and which of it is fixed first.
 */
const FIGURES = 'Up 202.9 times, 2.41 dollars, 13,860 a day';
const drawn = (h: string, more = ''): string => `const s={m:202.9};const H=844,avgH=H*0.1;${more}
for(let i=0;i<20;i++){const hh=${h};ctx.beginPath();ctx.roundRect(i*14,500-hh,10,hh,3);ctx.fill()}`;

describe('what the code is asked', () => {
  it('names a bar whose height is made up, with its line, and one that grows by an unsaid logarithm', () => {
    expect(asksOf(drawn('avgH*(0.75+0.5*Math.abs(Math.sin(i*2.7+s.m)))'), FIGURES)).toEqual([expect.stringMatching(/^invented: .*hh = avgH\*\(0\.75\+0\.5\*Math\.abs\(Math\.sin/)]);
    const log = 'const targetH=avgH+Math.min(Math.log10(s.m),2.31)/2.31*(H*0.42);const h=avgH+(targetH-avgH)*grow;ctx.fillRect(170,500-h,30,h);';
    expect(asksOf(log, FIGURES)).toEqual([expect.stringMatching(/^scale: .*Math\.log10/)]);
    // Said on the page, in its words or drawn by its code, it is asked nothing.
    expect(asksOf(log, FIGURES + ' (log scale)')).toEqual([]);
    expect(asksOf(log + "ctx.fillText('로그 눈금',10,20)", FIGURES)).toEqual([]);
  });
  it('leaves alone real figures, scattered dots, a wave, a page with no figures, and a bundle', () => {
    expect(asksOf(drawn('days[i]/max*300'), FIGURES)).toEqual([]);
    expect(asksOf('const x=Math.random()*W,y=Math.random()*H,r=Math.random()*2;ctx.fillRect(x,y,r,r);ctx.fillRect(x,y,2,2)', FIGURES)).toEqual([]);
    expect(asksOf('const y=py+Math.sin(x/9)*3;ctx.lineTo(x,y)', FIGURES)).toEqual([]);
    expect(asksOf(drawn('Math.random()*90'), 'A city at night')).toEqual([]);
    expect(asksOf('/*' + 'x'.repeat(1200) + '*/' + drawn('Math.random()*90').replace(/\n/g, ''), FIGURES)).toEqual([]);
  });
  it('reads a large page quickly', () => {
    const t0 = performance.now();
    asksOf(Array.from({ length: 6000 }, (_, i) => `const v${i}=w${i}+Math.sin(${i});ctx.fillRect(0,0,9,v${i});`).join('\n'), FIGURES);
    expect(performance.now() - t0).toBeLessThan(2000);
  });
});

/** A canvas of 390 by 844 at twice its pixels, and the scripts run beside it as the box runs them. */
async function screen(draw: (g: { fillText(t: string, x: number, y: number): void }, frame: number) => void, links: { events: string }[] = []) {
  class CanvasRenderingContext2D {
    canvas = { isConnected: true, width: 780, getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }), checkVisibility: () => true };
    getTransform() { return { a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }; }
    measureText(t: string) { return { actualBoundingBoxLeft: 0, actualBoundingBoxRight: t.length * 8 }; }
    fillText() { /* drawn */ } strokeText() { /* drawn */ }
  }
  const a = links.map((l) => ({ ...l, href: 'https://example.org/', textContent: 'Source', checkVisibility: () => true, getBoundingClientRect: () => ({ width: 40, height: 12 }) }));
  const box = { CanvasRenderingContext2D, performance, setTimeout, innerWidth: 390, innerHeight: 844, getComputedStyle: (e: { events: string }) => ({ pointerEvents: e.events }), document: { querySelectorAll: () => a } } as Record<string, unknown>;
  box.window = box; vm.createContext(box);
  vm.runInContext(CANVAS_WORDS.replace(/<\/?script>/g, ''), box);
  const g = new (box.CanvasRenderingContext2D as typeof CanvasRenderingContext2D)();
  let n = 0; const timer = setInterval(() => draw(g as never, n++), 15); draw(g as never, n++);
  const cut = await vm.runInContext(CANVAS_CUT, box) as string[] | null;
  clearInterval(timer);
  return { cut: cut && [...cut], dead: vm.runInContext(DEAD_LINKS, box) as string[] | null };
}

describe('what the canvas and the links show', () => {
  it('names the words the edge cuts, and not the ones that are whole, gone, or passing', async () => {
    expect((await screen((g) => { g.fillText('20-day average', -22, 560); g.fillText('Today 2.8M', 160, 200); })).cut).toEqual(['20-day average']);
    expect((await screen((g, i) => { g.fillText('passing by here', -20 - i, 560); })).cut).toEqual([]);
    expect((await screen((g, i) => { if (i < 1) g.fillText('came in from here', -20, 560); g.fillText('at rest', 20, 560); })).cut).toEqual([]);
    expect((await screen(() => undefined)).cut).toBeNull();
  });
  it('names a link no finger can reach, unless another can be', async () => {
    expect((await screen(() => undefined, [{ events: 'none' }])).dead).toHaveLength(1);
    expect((await screen(() => undefined, [{ events: 'none' }, { events: 'auto' }])).dead).toBeNull();
  });
});

describe('the first thing to fix', () => {
  const seen = (more: Partial<Seen> = {}): Seen => ({ frames: [{ words: FIGURES, moved: null, touch: false }, { words: FIGURES, moved: 0.1, touch: false }, { words: FIGURES, moved: 0.2, touch: true }], wall: null, measured: true, ...more });
  const html = `<canvas></canvas><a href="https://example.org/">Source</a><script>${drawn('Math.sin(i)*40')}</script>`;
  it('is one: what cannot be read, then what may be untrue, then what is thin; a missing photograph is never it', () => {
    const q = qualityOf(html, [], null, seen({ evidence: { cut: ['20-day average'], dead: null } }));
    expect(q.first).toMatch(/^edges: /);
    expect(qualityOf(html, [], null, seen({ evidence: { cut: [], dead: null } })).first).toMatch(/^invented: /);
    expect(qualityOf(html, [], null, seen({ evidence: { cut: null, dead: ['Source'] } })).first).toMatch(/^leads_on: .*cannot be tapped/);
    // A silent page is told of that once nothing worse is left (owner 12-26), and one that sounds of nothing more.
    const real = html.replace('Math.sin(i)*40', 'days[i]');
    expect(qualityOf(real, [], null, seen()).first).toMatch(/^sound: NO_AUDIO_ASSET: .*It is silent/);
    const plain = qualityOf(real + '<audio src="rain.mp3"></audio>', [{ name: 'rain.mp3' }], null, seen());
    expect(plain.checks.find((c) => c.name === 'media')!.ok).toBe(false);
    expect(plain.first).toBeNull();
    expect(firstOf([], [])).toBeNull();
  });
});
