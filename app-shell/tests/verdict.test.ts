import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { machineFaults, oneLine, unkeepable, type Look } from '../src/make/critic.js';
import { failed, keepable, verdictOf, GATES } from '../src/make/verdict.js';

/*
 * The five gates, judged in one place from what a machine measured (src/make/verdict.ts). These looks are written for
 * the test: they say what the judge does with a measure, not how good any made page is.
 */
const HTML = '<!doctype html><html><head><title>T</title></head><body><section class="face front"><canvas id="scene"></canvas></section><script>var c=document.getElementById("scene").getContext("2d")</script></body></html>';
const TEXT = '<!doctype html><html><head><title>T</title></head><body><section class="face front"><h1>Words</h1></section></body></html>';
const look = (o: Partial<Look> = {}): Look => ({ frameMs: 4, errors: [], still: false, voids: [], defects: [], ...o });
const d = (kind: string, px = '', at = 'iPhone 16 front') => ({ kind, selector: 'canvas#scene', px, css: '', at });

describe('the five gates are judged in one place', () => {
  it('keeps a page no gate failed, and names the ones that did', () => {
    const g = verdictOf({ html: HTML, look: look(), now: 1 });
    expect(g).toEqual({ g1: 'pass', g2: 'pass', g3: 'pass', g4: 'unchecked', g5: 'pass', says: [], at: 1 });
    expect(keepable(g, look())).toBe(true);
    expect(failed(g)).toEqual([]);
    const thrown = look({ errors: ['TypeError: m is undefined at line 105: ringAt(m)'] }), bad = verdictOf({ html: HTML, look: thrown });
    expect(keepable(bad, thrown)).toBe(false);
    expect(failed(bad)).toEqual(['g2']);
  });

  it('with no eyes, only what the page\'s own text shows is judged (G1 and a script that does not parse); nothing else is passed unseen', () => {
    expect(verdictOf({ html: HTML, look: null })).toMatchObject({ g1: 'pass', g2: 'unchecked', g3: 'unchecked', g4: 'unchecked', g5: 'unchecked', says: [] });
    // A script that does not parse fails G2 before anything plays.
    const g = verdictOf({ html: HTML.replace('getContext("2d")', 'getContext("2d"'), look: null });
    expect(g.g2).toBe('fail');
    expect(g.says[0]).toMatch(/line \d+/);
  });

  it('the smoke judges what it measures: it fails G3 on a dead canvas, and never passes G3, G4 or G5', () => {
    const smoke = verdictOf({ html: HTML, look: look({ smoke: true }) });
    expect(smoke).toMatchObject({ g2: 'pass', g3: 'unchecked', g4: 'unchecked', g5: 'unchecked' });
    expect(verdictOf({ html: HTML, look: look({ smoke: true, defects: [d('CANVAS_BLANK', 'nothing was drawn: 390×844px of a see-through buffer')] }) }).g3).toBe('fail');
  });

  it('G3 fails on a canvas that draws nothing, flat, or under the phone\'s pixels; a small canvas under-buffered is not fatal', () => {
    for (const x of [d('CANVAS_BLANK', 'nothing was drawn'), d('CANVAS_FLAT', 'the centre is one tone (std 2.9)'), d('CANVAS_SCALE', 'main canvas: 300×150 of buffer for 390×676 at dpr 2'), d('IMG_BROKEN', '120×80px of nothing')])
      expect(verdictOf({ html: HTML, look: look({ defects: [x] }) }).g3, x.kind).toBe('fail');
    expect(verdictOf({ html: HTML, look: look({ defects: [d('CANVAS_SCALE', '60×60 of buffer for 120×120 at dpr 2')] }) }).g3).toBe('pass');
    expect(verdictOf({ html: HTML, look: look({ voids: ['an empty box (div.card, 300×200 at 0,0)'] }) }).g3).toBe('fail');
  });

  it('G3 for a page that draws no canvas: it moves, and it shows something on the phone', () => {
    expect(verdictOf({ html: TEXT, look: look({ still: true }) }).g3).toBe('fail');
    expect(verdictOf({ html: TEXT, look: look({ defects: [{ ...d('EMPTY_SCREEN', '1.2% of the screen holds anything'), selector: 'body' }] }) }).g3).toBe('fail');
    expect(verdictOf({ html: TEXT, look: look() }).g3).toBe('pass');
    // A scene still for a moment is the canvas's own gate, not this one.
    expect(verdictOf({ html: HTML, look: look({ still: true }) }).g3).toBe('pass');
  });

  it('says exactly one line, with no line breaks, for each gate that failed', () => {
    const g = verdictOf({ html: HTML, look: look({ errors: ['TypeError: a\n  at b', 'second'], defects: [d('CANVAS_FLAT', 'the centre is one tone (std 1)'), d('CANVAS_BLANK', 'x')] }) });
    expect(failed(g)).toEqual(['g2', 'g3']);
    expect(g.says).toHaveLength(2);
    for (const s of g.says) expect(s).not.toMatch(/\n/);
    expect(g.says[1]).toMatch(/CANVAS_FLAT/);
  });

  it('never keeps what the look already refuses', () => {
    const refused: Look[] = [
      look({ errors: ['boom'] }), look({ voids: ['an empty box'] }),
      ...['IMG_BROKEN', 'CANVAS_BLANK', 'CANVAS_FLAT'].map((k) => look({ defects: [d(k, 'x')] })),
      look({ defects: [d('CANVAS_SCALE', 'main canvas: 300×150 of buffer for 390×676 at dpr 2')] }),
      look({ smoke: true, errors: ['boom'] }), look({ smoke: true, defects: [d('CANVAS_BLANK', 'x')] }),
    ];
    for (const l of refused) {
      expect(unkeepable(l)).toBe(true);
      // A canvas drawn under its box's resolution plays: advice, on every page (one standard, 12-21).
      if (!l.defects?.some((x) => x.kind === 'CANVAS_SCALE')) expect(keepable(verdictOf({ html: HTML, look: l }), l)).toBe(false);
    }
    expect(GATES).toHaveLength(5);
  });

  it('G1 fails a page that imports from, or reaches as it plays, a site it may not reach; three by any CDN address is pinned', () => {
    const mod = (body: string) => HTML.replace('<script>', '<script type="module">' + body + ';');
    expect(verdictOf({ html: mod("import * as THREE from 'https://esm.sh/three@0.170.0'"), look: null }).g1).toBe('pass');
    // A library from a host the page's CSP grants is reachable where it plays (the makers are told to load from them).
    expect(verdictOf({ html: mod("import gsap from 'https://esm.sh/gsap'"), look: null }).g1).toBe('pass');
    const skypack = verdictOf({ html: mod("import gsap from 'https://cdn.skypack.dev/gsap'"), look: null });
    expect(skypack.g1).toBe('fail');
    expect(skypack.says[0]).toMatch(/^a script imports https:\/\/cdn\.skypack\.dev\/gsap from the web; a page reaches only cdnjs/);
    expect(verdictOf({ html: mod("const m = await import('https://x.example/x.js')"), look: null }).g1).toBe('fail');
    const reached = verdictOf({ html: HTML, look: look({ asked: ['data:image/png;base64,x', 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js', 'https://api.example.com/scores', 'https://api.example.com/x', 'http://esm.sh/x'] }) });
    expect(reached.g1).toBe('fail');
    expect(reached.says).toEqual([expect.stringMatching(/reached outside itself as it played: api\.example\.com, esm\.sh;/)]);
    expect(verdictOf({ html: HTML, look: look({ asked: ['https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js', 'blob:x'] }) }).g1).toBe('pass');
  });

  it('G5 fails what the 390 by 844 screen shows wrong on either face, and leaves taste and the other screens to advice', () => {
    for (const k of ['OFF_SCREEN', 'EMPTY_SCREEN', 'TEXT_CLIPPED', 'H_OVERFLOW', 'V_OVERFLOW'])
      expect(verdictOf({ html: HTML, look: look({ defects: [{ ...d(k, '8px'), selector: 'h1' }] }) }).g5, k).toBe('fail');
    expect(verdictOf({ html: HTML, look: look({ defects: [{ ...d('OFF_SCREEN', '8px'), at: 'Duo folded front, iPhone 16 back' }] }) }).g5).toBe('fail');
    const title = verdictOf({ html: HTML, look: look({ defects: [d('TEXT_OVERLAP', 'a heading crossed: 80×30px over "Block Down"')] }) });
    expect(title).toMatchObject({ g5: 'fail', says: [expect.stringMatching(/a heading crossed/)] });
    for (const x of [d('TEXT_OVERLAP', '80×30px over "caption"'), d('IMG_CROPPED', '40% of the picture'), d('LOW_CONTRAST', '2.1:1'), d('OFF_SCREEN', '8px', 'Duo folded front')])
      expect(verdictOf({ html: HTML, look: look({ defects: [x] }) }).g5, x.kind + ' ' + x.at).toBe('pass');
    expect(verdictOf({ html: HTML, look: look({ smoke: true, defects: [d('OFF_SCREEN', '8px')] }) }).g5).toBe('unchecked');
  });
});

describe('a person\'s own page is refused only for what does not play (12-21, Deep Time)', () => {
  // A canvas drawn at a low resolution and a heavy frame play: they are advice on someone's own page, never why it is refused.
  const scale = d('CANVAS_SCALE', 'main canvas: 682×1477 of buffer for 390×844 at dpr 2');
  it('keeps an under-buffered main canvas and a frame over budget, and still refuses a throw or a blank canvas', () => {
    for (const l of [look({ defects: [scale] }), look({ frameMs: 511.9 }), look({ defects: [scale], frameMs: 511.9 })]) {
      expect(keepable(verdictOf({ html: HTML, look: l }), l)).toBe(true);
    }
    for (const l of [look({ errors: ['boom'] }), look({ defects: [d('CANVAS_BLANK', 'x')] })]) expect(keepable(verdictOf({ html: HTML, look: l }), l)).toBe(false);
    // tiffin's own pages are held to the same and no more (one standard, 12-21): there is no second judge.
    const src = readFileSync(new URL('../src/make/verdict.ts', import.meta.url), 'utf8');
    expect(src.match(/export const \w*[kK]eepable/g)).toEqual(['export const keepable']);
    // The maker repairs toward all five before it uploads, and its upload is kept or refused at the same gate as anyone's.
    expect(readFileSync(new URL('../src/page/make.ts', import.meta.url), 'utf8')).toMatch(/fails: \(h, l\) => !clean\(verdictOf\(\{ html: h, look: l \}\)\)/);
    expect(readFileSync(new URL('../src/make/inspect.ts', import.meta.url), 'utf8')).not.toMatch(/strict/);
  });
  it('gives the canvas fix whole, for any canvas first, with three.js named as one way', () => {
    const line = oneLine(look({ defects: [{ ...scale, css: 'width:390px; height:844px; display:block; position:absolute; inset:0; touch-action:none; image-rendering:auto' }] }))!;
    expect(line).toMatch(/^set the canvas's width and height to its box times min\(devicePixelRatio, 2\)/);
    expect(line).toContain('renderer.setPixelRatio');
    expect(line.indexOf('layout defect')).toBeGreaterThan(line.indexOf('renderer.setSize'));
  });
  it('says the frame time is advice, measured without a GPU', () => {
    expect(machineFaults(look({ frameMs: 511.9 })).join('\n')).toMatch(/advice.*without a GPU/);
  });
});
