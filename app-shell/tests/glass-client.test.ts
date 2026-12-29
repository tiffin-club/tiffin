// The glass's eye inside a work's frame (src/play/glass.client.js): it does nothing until the app asks, hears only the app,
// hands over the piece of a canvas behind the glass just after the work drew it, and stops when told.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { cardGlassModule, glassModule, painterModule } from '../scripts/build-bridge.mjs';

const src = readFileSync(new URL('../src/play/glass.client.js', import.meta.url), 'utf8');

function frame() {
  const queue: ((t: number) => void)[] = [], sent: any[] = [], cuts: number[][] = [], ears: ((e: any) => void)[] = [];
  const canvas = { tagName: 'CANVAS', width: 780, height: 1688, getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }) };
  const parent: { postMessage: (m: any) => void } = { postMessage: (m: any) => { sent.push(m); } };
  let taint = false; parent.postMessage = (m: any) => { if (taint) throw new Error('DataCloneError'); sent.push(m); };
  const window: any = { parent, requestAnimationFrame: (f: (t: number) => void) => queue.push(f), cancelAnimationFrame: (id: number) => { delete queue[id - 1]; }, addEventListener: (_: string, f: (e: any) => void) => ears.push(f),
    createImageBitmap: (_: unknown, ...r: number[]) => { cuts.push(r); return Promise.resolve({ close: () => {} }); } };
  const page = { bare: false }, document = { hidden: false, elementsFromPoint: () => (page.bare ? [] : [canvas]) };
  new Function('window', 'document', 'parent', 'addEventListener', 'createImageBitmap', src)(window, document, parent, window.addEventListener, window.createImageBitmap);
  const tick = async (t = 0) => { for (const f of queue.splice(0)) f?.(t); await Promise.resolve(); await Promise.resolve(); };
  const say = (data: unknown, source: unknown = parent) => ears.forEach((f) => f({ data, source }));
  const work = () => window.requestAnimationFrame(() => {});
  return { sent, cuts, say, tick, work, window, page, spoil: () => { taint = true; } };
}

describe('the glass inside a work', () => {
  it('takes nothing until the app asks', async () => { const f = frame(); f.work(); await f.tick(); expect(f.cuts).toHaveLength(0); expect(f.sent).toHaveLength(0); });
  it('hears the app alone', async () => { const f = frame(); f.say({ tiffin: 'glass', id: 'a', at: [[20, 700, 132, 64]] }, {}); f.work(); await f.tick(); expect(f.cuts).toHaveLength(0); });
  it('hands over the piece behind the box, in the canvas\'s own pixels, after the work drew', async () => {
    const f = frame(); f.say({ tiffin: 'glass', id: 'a', at: [[20, 700, 132, 64]] }); f.work(); await f.tick();
    expect(f.cuts).toEqual([[40, 1400, 264, 128]]);
    expect(f.sent[0]).toMatchObject({ tiffin: 'glassed', id: 'a', at: [20, 700, 132, 64] });
  });
  it('takes a piece thirty times a second at most, and none while the app moves under a finger', async () => {
    const f = frame(), now = vi.spyOn(performance, 'now'), at = async (ms: number) => { now.mockReturnValue(ms); f.work(); await f.tick(); return f.cuts.length; };
    f.say({ tiffin: 'glass', id: 'a', at: [[20, 700, 132, 64]] });
    expect([await at(1000), await at(1016), await at(1033)]).toEqual([1, 1, 2]);
    f.say({ tiffin: 'ease', on: true }); expect(await at(1100)).toBe(2);
    // Where it stands now is cut anew all the same: the glass is never empty.
    f.say({ tiffin: 'glass', id: 'a', at: [[20, 600, 132, 64]] }); expect(await at(1116)).toBe(3);
    f.say({ tiffin: 'ease', on: false }); expect(await at(1200)).toBe(4); now.mockRestore();
  });
  it('stops when told', async () => { const f = frame(); f.say({ tiffin: 'glass', id: 'a', at: [[20, 700, 132, 64]] }); f.say({ tiffin: 'glass', id: 'a', at: null }); f.work(); await f.tick(); expect(f.cuts).toHaveLength(0); });
  it('takes several boxes, and one asker stopping leaves the other\'s', async () => {
    const f = frame(); f.say({ tiffin: 'glass', id: 'a', at: [[0, 0, 10, 10], [20, 0, 10, 10]] }); f.say({ tiffin: 'glass', id: 'b', at: [[40, 0, 10, 10]] }); f.say({ tiffin: 'glass', id: 'b', at: null }); f.work(); await f.tick();
    expect(f.sent.map((m) => m.id)).toEqual(['a', 'a']);
  });
  it('reads after the last of the frame\'s callbacks, when the drawing is done', async () => {
    const f = frame(); f.say({ tiffin: 'glass', id: 'a', at: [[20, 700, 132, 64]] }); let drew = false, early = 0;
    f.window.requestAnimationFrame(() => { early = f.cuts.length; }); f.window.requestAnimationFrame(() => { drew = true; expect(f.cuts).toHaveLength(0); }); await f.tick();
    expect([drew, early, f.cuts.length]).toEqual([true, 0, 1]);
  });
  it('is not held up by a callback the work took back', async () => {
    const f = frame(); f.say({ tiffin: 'glass', id: 'a', at: [[20, 700, 132, 64]] }); f.work(); f.window.cancelAnimationFrame(f.window.requestAnimationFrame(() => {})); await f.tick();
    expect(f.cuts).toHaveLength(1);
  });
  it('gives up quietly on a picture it may not pass on', async () => {
    const f = frame(); f.spoil(); f.say({ tiffin: 'glass', id: 'a', at: [[20, 700, 132, 64]] }); f.work(); await f.tick(); await f.tick(); f.work(); await f.tick();
    expect(f.cuts).toHaveLength(1);
  });
  it('asks for the painter once, only where the glass stands over no canvas or film, and draws with it', async () => {
    const f = frame(); f.page.bare = true; f.say({ tiffin: 'glass', id: 'a', at: [[0, 0, 10, 10]] }); await f.tick(); await f.tick();
    expect(f.sent).toEqual([{ tiffin: 'glass-need', id: 'a' }]);
    f.say({ tiffin: 'glass-paint', code: 'window.__tiffinPainter = () => (boxes) => boxes.map(() => ({ piece: 1 }));' }); await f.tick(); await f.tick();
    expect(f.sent.at(-1)).toMatchObject({ tiffin: 'glassed', id: 'a', at: [0, 0, 10, 10] });
  });
  it('draws words thirty times a second while they move and drawing them is cheap, and five where it is not', async () => {
    const paint = (slow: number) => `window.__tiffinPainter = () => (boxes) => { const t = performance.now(); while (performance.now() - t < ${slow}); return boxes.map(() => ({})); };`;
    for (const [cost, pieces] of [[0, 2], [6, 1]]) {
      const f = frame(); f.page.bare = true; f.say({ tiffin: 'glass-paint', code: paint(cost!) }); f.say({ tiffin: 'glass', id: 'a', at: [[0, 0, 10, 10]] });
      await f.tick(1000); await f.tick(1040); await f.tick(1041);
      expect(f.sent).toHaveLength(pieces!);
    }
  });
  it('takes a painter from the app alone', async () => {
    const f = frame(); f.page.bare = true; f.say({ tiffin: 'glass-paint', code: 'window.__tiffinPainter = () => () => { throw 1; };' }, {}); expect(f.window.__tiffinPainter).toBeUndefined();
  });
  it('is built from its source on the card too', () => { expect(readFileSync(new URL('../src/play/cardglass.gen.ts', import.meta.url), 'utf8')).toBe(cardGlassModule()); });
  it('is built from its source', () => { expect(readFileSync(new URL('../src/play/glass.gen.ts', import.meta.url), 'utf8')).toBe(glassModule()); });
  it('keeps the painter out of the page, and built from its source', () => { expect(readFileSync(new URL('../src/play/painter.gen.ts', import.meta.url), 'utf8')).toBe(painterModule()); expect(readFileSync(new URL('../src/play/bridge.ts', import.meta.url), 'utf8')).not.toContain('PAINTER'); });
  it('is in every page before the work\'s own scripts', () => { expect(readFileSync(new URL('../src/play/bridge.ts', import.meta.url), 'utf8')).toContain('<script>${GLASS_CLIENT}</script>'); });
});
