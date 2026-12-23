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
const tapCode = bridge.slice(bridge.indexOf('var tx = 0, ty = 0, tt = -1;'), bridge.indexOf('// Esc the work did not use'));

function press(steps: [string, Record<string, unknown>][]): unknown[] {
  const said: unknown[] = [];
  const on: Record<string, (e: unknown) => void> = {};
  runInNewContext(tapCode, { say: (m: unknown) => said.push(m), addEventListener: (t: string, f: (e: unknown) => void) => { on[t] = f; } });
  for (const [type, e] of steps) on[type]?.({ isPrimary: true, ...e });
  return said;
}

describe('a short still tap on a page is said to the app', () => {
  it('says a tap under 300 ms within 10 px', () => {
    expect(press([['pointerdown', { clientX: 100, clientY: 100, timeStamp: 0 }], ['pointerup', { clientX: 104, clientY: 98, timeStamp: 180 }]])).toEqual([{ tiffin: 'tap' }]);
  });
  it('says nothing for a drag, a long press, a cancelled press or a second finger', () => {
    expect(press([['pointerdown', { clientX: 100, clientY: 100, timeStamp: 0 }], ['pointerup', { clientX: 140, clientY: 100, timeStamp: 120 }]])).toEqual([]);
    expect(press([['pointerdown', { clientX: 100, clientY: 100, timeStamp: 0 }], ['pointerup', { clientX: 100, clientY: 100, timeStamp: 700 }]])).toEqual([]);
    expect(press([['pointerdown', { clientX: 100, clientY: 100, timeStamp: 0 }], ['pointercancel', {}], ['pointerup', { clientX: 100, clientY: 100, timeStamp: 50 }]])).toEqual([]);
    expect(press([['pointerdown', { clientX: 100, clientY: 100, timeStamp: 0 }], ['pointerup', { isPrimary: false, clientX: 100, clientY: 100, timeStamp: 50 }]])).toEqual([]);
  });
});

describe('in Focus the rail and ✕ are away until that tap', () => {
  const app = read('../web/src/App.tsx');
  const pages = read('../web/src/Pages.tsx');
  const css = read('../web/src/styles.css');
  it('marks the app chrome-off in Focus unless a tap brought it or a sheet of the rail is open', () => {
    expect(app).toMatch(/data-chrome=\{focus && !chrome && !more && !said && !sheetOf \? 'off' : undefined\}/);
    // Entering Focus shows them first; the 3 s timer takes them away (audit 2, P1-8).
    expect(app).toMatch(/useEffect\(\(\) => \{ setChrome\(focus\); \}, \[focus\]\);/);
    expect(app).toMatch(/if \(!chrome \|\| more \|\| said \|\| sheetOf\) return;\s*\/\/[^\n]*\s*const t = setTimeout\(\(\) => \{ came\.current = false; setChrome\(false\); \}, up !== page\?\.id \? CHROME_WAIT : came\.current \? CHROME_FIRST : CHROME_FOR\);/);
    expect(app).toMatch(/onTap=\{\(\) => setChrome\(true\)\}/);
    expect(app).toMatch(/export const CHROME_FOR = 3000;/);
  });
  it('brings it on the page\'s tap or a mouse over the page, in Focus only', () => {
    expect(pages).toMatch(/if \(m\.tiffin === 'tap'\) \{ if \(focusRef\.current && e\.source === win\(\)\) tapRef\.current\?\.\(\); return; \}/);
    expect(pages).toMatch(/if \(m\.tiffin === 'mouse'\) \{ lives\.current\?\.touch\(\); if \(focusRef\.current && e\.source === win\(\)\) tapRef\.current\?\.\(\); \}/);
  });
  it('hides rail and ✕ so they take no touch, and shows what the keyboard reaches', () => {
    expect(css).toMatch(/\.app\[data-chrome='off'\] \.rail, \.app\[data-chrome='off'\] \.focus-exit\[data-on\] \{ opacity: 0; pointer-events: none;/);
    expect(css).toMatch(/\.app\[data-chrome='off'\] \.rail:focus-within, \.app\[data-chrome='off'\] \.focus-exit\[data-on\]:focus-visible \{ opacity: 1; pointer-events: auto; \}/);
  });
});
