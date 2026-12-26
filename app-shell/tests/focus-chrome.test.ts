import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

/*
 * Owner 12-21: "포커스 모드이니만큼 rail이 안보이는게 디폴트라야 하지 않을까요 짧게 톡치면 나오는 걸로? 탈출버튼 포함".
 * In Focus the rail and ✕ are away until a short still tap on the page, and go again a few seconds later, as a video's
 * controls do. The page says the tap (the bridge's 'tap'); the app shows its chrome; CSS hides it while data-chrome="off".
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const bridge = read('../src/play/bridge.client.js');
/** The page on stage says it is a game. */
let game = false;
const tapCode = bridge.slice(bridge.indexOf('var tx = 0, ty = 0, tt = -1;'), bridge.indexOf('// Esc the work did not use'));

function press(steps: [string, Record<string, unknown>][]): unknown[] {
  const said: unknown[] = [];
  const on: Record<string, (e: unknown) => void> = {};
  runInNewContext(tapCode, { say: (m: unknown) => said.push(m), addEventListener: (t: string, f: (e: unknown) => void) => { on[t] = f; }, words: () => {}, played: () => game, atTop: (y: number) => y < 48, setTimeout: () => 0 });
  for (const [type, e] of steps) on[type]?.({ isPrimary: true, ...e });
  return said;
}

describe('a short still tap on a page is said to the app', () => {
  it('says a tap under 300 ms within 10 px', () => {
    expect(press([['pointerdown', { clientX: 100, clientY: 100, timeStamp: 0 }], ['pointerup', { clientX: 104, clientY: 98, timeStamp: 180, pointerType: 'touch' }]])).toEqual([{ tiffin: 'tap', touch: true }]);
  });
  it('says nothing for a drag, a long press, a cancelled press or a second finger', () => {
    expect(press([['pointerdown', { clientX: 100, clientY: 100, timeStamp: 0 }], ['pointerup', { clientX: 140, clientY: 100, timeStamp: 120 }]])).toEqual([]);
    expect(press([['pointerdown', { clientX: 100, clientY: 100, timeStamp: 0 }], ['pointerup', { clientX: 100, clientY: 100, timeStamp: 700 }]])).toEqual([]);
    expect(press([['pointerdown', { clientX: 100, clientY: 100, timeStamp: 0 }], ['pointercancel', {}], ['pointerup', { clientX: 100, clientY: 100, timeStamp: 50 }]])).toEqual([]);
    expect(press([['pointerdown', { clientX: 100, clientY: 100, timeStamp: 0 }], ['pointerup', { isPrimary: false, clientX: 100, clientY: 100, timeStamp: 50 }]])).toEqual([]);
  });
});

describe('a tap on a control of the page is the page\'s alone (review 12-23: the marks came up over the buttons being used)', () => {
  const body = { nodeType: 1 };
  const el = (tag: string, w: number, h: number, parent: unknown = body, cursor = 'auto') => ({ nodeType: 1, tag, cursor, parentElement: parent, isContentEditable: false, getBoundingClientRect: () => ({ width: w, height: h }), matches: (q: string) => q.split(',').includes(tag) });
  const tapOn = (target: unknown): unknown[] => {
    const said: unknown[] = [], on: Record<string, (e: unknown) => void> = {};
    runInNewContext(tapCode, { say: (m: unknown) => said.push(m), addEventListener: (t: string, f: (e: unknown) => void) => { on[t] = f; }, words: () => {}, played: () => game, atTop: (y: number) => y < 48, setTimeout: () => 0, innerWidth: 390, innerHeight: 844, document: { body, documentElement: {} }, getComputedStyle: (e: { cursor: string }) => ({ cursor: e.cursor }) });
    for (const [t, timeStamp] of [['pointerdown', 0], ['pointerup', 90]] as const) on[t]?.({ isPrimary: true, clientX: 100, clientY: 100, timeStamp, target, pointerType: 'touch' });
    return said;
  };
  it('a button, what stands in one, and what shows a pointer say nothing', () => {
    expect(tapOn(el('button', 120, 44))).toEqual([]);
    expect(tapOn(el('span', 60, 20, el('button', 120, 44)))).toEqual([]);
    expect(tapOn(el('div', 120, 44, body, 'pointer'))).toEqual([]);
  });
  it('plain ground does, and so does a control as large as the page, so there is always a way out', () => {
    expect(tapOn(el('p', 300, 80))).toEqual([{ tiffin: 'tap', touch: true }]);
    expect(tapOn(el('canvas', 390, 844, body, 'pointer'))).toEqual([{ tiffin: 'tap', touch: true }]);
    expect(tapOn(el('button', 390, 844))).toEqual([{ tiffin: 'tap', touch: true }]);
  });
});

describe('a game being played has the screen alone (owner 12-23: "작품설명때문에 게임에 몰입안됨")', () => {
  const at = (y: number): unknown[] => press([['pointerdown', { clientX: 100, clientY: y, timeStamp: 0 }], ['pointerup', { clientX: 100, clientY: y, timeStamp: 90, pointerType: 'touch' }]]);
  it('a tap in it is its own, and one at its top edge brings the marks', () => {
    game = true;
    try { expect(at(400)).toEqual([]); expect(at(20)).toEqual([{ tiffin: 'tap', touch: true }]); } finally { game = false; }
  });
  it('while the marks are away a grip at that edge says where they come from; it takes no touch', () => {
    const app = read('../web/src/App.tsx'), css = read('../web/src/styles.css');
    expect(app).toContain('{game && !paused && <i className="focus-grip" aria-hidden="true" />}');
    expect(css).toMatch(/\.focus-grip \{[^}]*env\(safe-area-inset-top\)[^}]*pointer-events: none; opacity: 0;/);
    expect(css).toMatch(/\.app\[data-chrome='off'\] \.focus-grip \{ opacity: \.8;/);
  });
  it('an Escape the game keeps brings the marks, and one it does not leads out', () => {
    const from = bridge.indexOf('var escaped = false;'), code = bridge.slice(from, bridge.indexOf('// Touch and a moving mouse', from));
    const esc = (kept: boolean, playing = true): unknown[] => {
      const said: unknown[] = [], later: (() => void)[] = []; let hear = (_: unknown): void => {};
      const box = { say: (m: unknown) => said.push(m), played: () => playing, setTimeout: (f: () => void) => later.push(f), addEventListener: (_: string, f: (e: unknown) => void) => { hear = f; } };
      runInNewContext(code, box); hear({ key: 'Escape' });
      if (!kept) (box as unknown as { escaped: boolean }).escaped = true;
      later.forEach((f) => f()); return said;
    };
    expect(esc(true)).toEqual([{ tiffin: 'tap' }]); expect(esc(false)).toEqual([]); expect(esc(true, false)).toEqual([]);
  });
  it('the person\'s own work is not described to them, nor a game once it has been played', () => {
    expect(read('../web/src/App.tsx')).toMatch(/<Place page=\{own \|\| begun === page\.id \? \{ \.\.\.page, subtitle: undefined, maker: undefined \} : toldOf\(page\)\}/);
  });
});

describe('in Focus the rail is away until that tap, and ✕ only fades', () => {
  const app = read('../web/src/App.tsx');
  const pages = read('../web/src/Pages.tsx');
  const css = read('../web/src/styles.css');
  it('marks the app chrome-off in Focus unless a tap brought it or a sheet of the rail is open, and under the pause menu; in the reel while its rail is away', () => {
    expect(app).toMatch(/data-chrome=\{\(focus \? paused \|\| !chrome : reeling && !railUp\) && !more && !said && !laidOver \? 'off' : undefined\}/);
    // Entering Focus shows them first; the 3 s timer takes them away (audit 2, P1-8). A link's arrival starts without them.
    expect(app).toMatch(/useEffect\(\(\) => \{ setChrome\(focus && !came\.current\); playing\.current = null; setBegun\(null\); return \(\) => \{ if \(focus\) came\.current = false; \}; \}, \[focus\]\);/);
    expect(app).toMatch(/setChrome\(false\);\s*\/\/[^\n]*\n\s*t = window\.setTimeout\(gone, CHROME_FOR\);\s*\}, up !== page\?\.id \? CHROME_WAIT : CHROME_FOR\);/);
    // A finger's tap brings them, and the next puts them away; a mouse over the page only brings them.
    expect(app).toMatch(/onTap=\{\(touch\) => \{ setBegun\(playing\.current\); setCalled\(true\); setChrome\(\(on\) => !\(touch && on\)\); \}\} onAway=\{\(\) => \{ playing\.current = page\.id; setChrome\(false\); \}\}/);
    expect(app).toMatch(/export const CHROME_FOR = 3000;/);
  });
  it('brings it on the page\'s tap or a mouse over the page, in Focus only', () => {
    expect(pages).toMatch(/if \(m\.tiffin === 'tap'\) \{ if \(focusRef\.current && e\.source === win\(\)\) tapRef\.current\?\.\(m\.touch === true\); return; \}/);
    expect(pages).toMatch(/if \(m\.tiffin === 'mouse'\) \{ lives\.current\?\.touch\(\); if \(focusRef\.current && e\.source === win\(\) && m\.quiet !== true && !\(gameRef\.current && pairAt\.current\)\) tapRef\.current\?\.\(false\); \}/);
  });
  it('hides the rail so it takes no touch, and shows what the keyboard reaches', () => {
    expect(css).toMatch(/\.app\[data-chrome='off'\] \.rail \{ opacity: 0; pointer-events: none;/);
    expect(css).toMatch(/\.app\[data-chrome='off'\] \.rail:focus-within \{ opacity: 1; pointer-events: auto; \}/);
  });
  // Owner 12-23: over a game no tap brought ✕, and only the system's back led out.
  it('keeps ✕ in sight and in reach, faded, so there is always a way out', () => {
    expect(css).toMatch(/\.app\[data-chrome='off'\] \.focus-exit\[data-on\] \{ opacity: var\(--faint-mark\); transition:/);
    expect(css).not.toMatch(/\.app\[data-chrome='off'\][^{}]*\.focus-exit[^{}]*\{[^}]*pointer-events: none/);
  });
});
