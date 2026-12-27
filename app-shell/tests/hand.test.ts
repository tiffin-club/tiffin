import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/*
 * A real finger in C-Side (cside/box/hand.mjs): the touch goes in through the browser's own input, so the page gets
 * trusted events and its own touch-action, and a load says what each shot changed and gives back what it did in time.
 */
type Out = { ok?: boolean; error?: string; outputs?: unknown[]; cut?: boolean; cutAt?: number; ms?: number; after?: { answered: boolean; frameMs?: number; canvas?: number[][]; capMs?: number }; seen?: ({ moved: number | null; flat: boolean } | null)[] };
const chrome = [process.env.CHROMIUM_PATH, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find((p) => p && existsSync(p));
const PHONE = { width: 390, height: 844 };
const SHOT = { shot: { qualities: [60], maxChars: 500_000 } };

describe('the finger\'s path', () => {
  it('is read strictly: points inside the screen, one or more', async () => {
    const { pathOf } = await import('../../cside/box/hand.mjs');
    expect(pathOf([[10, 20]], PHONE)).toEqual([[10, 20]]);
    for (const bad of [null, [], [[10]], [['1', 2]], [[NaN, 1]], [[-1, 5]], [[10, 845]], Array(25).fill([1, 1])]) expect(pathOf(bad, PHONE)).toBeNull();
  });
  it('is walked in even steps to its end, round its corners', async () => {
    const { walk } = await import('../../cside/box/hand.mjs');
    expect(walk([[0, 0]])).toEqual([]);
    const w = walk([[0, 0], [100, 0], [100, 100]], 4);
    expect(w).toEqual([[50, 0], [100, 0], [100, 50], [100, 100]]);
  });
});

const runnable = chrome && existsSync(new URL('../../cside/box/node_modules/playwright-core', import.meta.url));
describe.skipIf(!runnable)('in the box', () => {
  const load = async (l: object): Promise<Out> => {
    const port = 21000 + Math.floor(Math.random() * 20000);
    const cside = spawn(process.execPath, [fileURLToPath(new URL('../../cside/box/server.mjs', import.meta.url))], { env: { ...process.env, PORT: String(port), CHROMIUM_PATH: chrome }, stdio: 'ignore' });
    try {
      for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
      const r = await fetch(`http://127.0.0.1:${port}/load`, { method: 'POST', body: JSON.stringify({ loads: [{ net: 'work', settleMs: 200, viewport: { ...PHONE, isMobile: true, hasTouch: true }, ...l }] }) });
      return ((await r.json()) as { outs: Out[] }).outs[0]!;
    } finally { cside.kill(); }
  };
  const PAGE = `<meta name="viewport" content="width=device-width"><body style="margin:0;background:#fff"><div id="b" style="touch-action:none;height:844px"></div><script>
    window.got=[];['pointerdown','pointermove','pointerup','touchstart','click'].forEach(function(t){b.addEventListener(t,function(e){got.push(t+(e.isTrusted?'':'!'));if(t==='pointermove')b.style.background='#000'})})</script>`;

  it('a drag is trusted and moves the page; a tap clicks; each shot says how much changed', async () => {
    const o = await load({ html: PAGE, compare: true, steps: [SHOT, { touch: { path: [[100, 400]] } }, { eval: 'got.join()' }, SHOT, { touch: { path: '[[100,400],[250,420]]' } }, { eval: 'got.join()' }, SHOT, { touch: { path: '[]' } }] });
    expect(o.error).toBeUndefined();
    expect(o.outputs![2]).toContain('click');
    expect(o.outputs![5]).toContain('pointermove');
    expect(o.outputs![5]).not.toContain('!');
    expect(o.outputs![7]).toBe(false);
    expect(o.seen).toEqual([{ moved: null, flat: true }, { moved: 0, flat: true }, { moved: 1, flat: true }]);
  }, 30_000);

  it('gives back what it did when the page never answers again', async () => {
    const o = await load({ html: PAGE, compare: true, maxMs: 4000, steps: [SHOT, { eval: 'while(true){}' }, SHOT] });
    expect(o).toMatchObject({ ok: true, cut: true, cutAt: 1, after: { answered: false, capMs: 1500 } });
    expect(typeof o.ms).toBe('number');
    expect(typeof o.outputs![0]).toBe('string');
    expect(o.outputs!.slice(1)).toEqual([null, null]);
    expect(o.seen![0]).toMatchObject({ flat: true });
  }, 30_000);

  it('a load cut short says what the page was doing then: one frame\'s length, and its canvas\'s pixels', async () => {
    const slow = `<meta name="viewport" content="width=device-width"><body style="margin:0"><canvas width="780" height="1688"></canvas><script>(function f(){var e=performance.now()+120;while(performance.now()<e);requestAnimationFrame(f)})()</script>`;
    const o = await load({ html: slow, maxMs: 2200, steps: [{ eval: 'new Promise(function(r){setTimeout(r, 60000)})' }] });
    expect(o).toMatchObject({ ok: true, cut: true, cutAt: 0, after: { answered: true, canvas: [[780, 1688]] } });
    expect(o.after!.frameMs!).toBeGreaterThan(60);
  }, 30_000);

  it('waits for a slow page\'s shot up to maxMs, not Playwright\'s 30 s', async () => {
    const o = await load({ html: PAGE, maxMs: 50_000, steps: [{ eval: 'setTimeout(function(){var e=Date.now()+32000;while(Date.now()<e);},0),1' }, SHOT] });
    expect(o.error).toBeUndefined();
    expect(typeof o.outputs![1]).toBe('string');
  }, 70_000);

  it('css gives a shot at the page\'s own pixels while it plays at the phone\'s', async () => {
    const width = (b64: unknown): number => { const b = Buffer.from(String(b64), 'base64'); let i = 2; while (!(b[i + 1]! >= 0xc0 && b[i + 1]! <= 0xc2)) i += 2 + b.readUInt16BE(i + 2); return b.readUInt16BE(i + 7); };
    const o = await load({ html: PAGE, viewport: { ...PHONE, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, steps: [{ eval: 'devicePixelRatio' }, { shot: { ...SHOT.shot, css: true } }, SHOT] });
    expect([o.outputs![0], width(o.outputs![1]), width(o.outputs![2])]).toEqual([2, 390, 780]);
  }, 30_000);

  it('answers as before with neither maxMs nor compare', async () => {
    const o = await load({ html: PAGE, steps: [{ eval: '1+1' }] });
    expect(o.outputs).toEqual([2]);
    expect('cut' in o || 'seen' in o).toBe(false);
  }, 30_000);
});
