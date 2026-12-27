// The glass's eye inside a work's frame (src/play/glass.client.js): it does nothing until the app asks, hears only the app,
// hands over the piece of a canvas behind the glass just after the work drew it, and stops when told.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { glassModule } from '../scripts/build-bridge.mjs';

const src = readFileSync(new URL('../src/play/glass.client.js', import.meta.url), 'utf8');

function frame() {
  const queue: ((t: number) => void)[] = [], sent: any[] = [], cuts: number[][] = [], ears: ((e: any) => void)[] = [];
  const canvas = { tagName: 'CANVAS', width: 780, height: 1688, getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }) };
  const parent = { postMessage: (m: any) => sent.push(m) };
  const window: any = { parent, requestAnimationFrame: (f: (t: number) => void) => queue.push(f), addEventListener: (_: string, f: (e: any) => void) => ears.push(f),
    createImageBitmap: (_: unknown, ...r: number[]) => { cuts.push(r); return Promise.resolve({ close: () => {} }); } };
  const document = { hidden: false, elementsFromPoint: () => [canvas] };
  new Function('window', 'document', 'parent', 'addEventListener', 'createImageBitmap', src)(window, document, parent, window.addEventListener, window.createImageBitmap);
  const tick = async () => { for (const f of queue.splice(0)) f(0); await Promise.resolve(); await Promise.resolve(); };
  const say = (data: unknown, source: unknown = parent) => ears.forEach((f) => f({ data, source }));
  const work = () => window.requestAnimationFrame(() => {});
  return { sent, cuts, say, tick, work };
}

describe('the glass inside a work', () => {
  it('takes nothing until the app asks', async () => { const f = frame(); f.work(); await f.tick(); expect(f.cuts).toHaveLength(0); expect(f.sent).toHaveLength(0); });
  it('hears the app alone', async () => { const f = frame(); f.say({ tiffin: 'glass', at: [20, 700, 132, 64] }, {}); f.work(); await f.tick(); expect(f.cuts).toHaveLength(0); });
  it('hands over the piece behind the box, in the canvas\'s own pixels, after the work drew', async () => {
    const f = frame(); f.say({ tiffin: 'glass', at: [20, 700, 132, 64] }); f.work(); await f.tick();
    expect(f.cuts).toEqual([[40, 1400, 264, 128]]);
    expect(f.sent[0]).toMatchObject({ tiffin: 'glassed', at: [20, 700, 132, 64] });
  });
  it('stops when told', async () => { const f = frame(); f.say({ tiffin: 'glass', at: [20, 700, 132, 64] }); f.say({ tiffin: 'glass', at: null }); f.work(); await f.tick(); expect(f.cuts).toHaveLength(0); });
  it('is built from its source', () => { expect(readFileSync(new URL('../src/play/glass.gen.ts', import.meta.url), 'utf8')).toBe(glassModule()); });
  it('is in every page before the work\'s own scripts', () => { expect(readFileSync(new URL('../src/play/bridge.ts', import.meta.url), 'utf8')).toContain('<script>${GLASS_CLIENT}</script>'); });
});
