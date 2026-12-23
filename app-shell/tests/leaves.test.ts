import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { foldAlong, foldOf, mirrorOf, reflectOf, type Pt } from '../web/src/fold.js';
import { leafPose, letGo, restOf, stayOn } from '../web/src/leaf.js';
import { SLOP, pressOf } from '../web/src/shield.js';

/*
 * The Lounge's turn from one work to the next (owner 2026-12-20: "위아래 양옆 선택권은 줘 기본효과 동의하는데 지금
 * 페이지넘김은 좀 싸구려틱함"): paper by default, across by default; the turn follows the finger and settles with weight.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const W = 390, H = 844;
const apply = (m: string, [x, y]: Pt): Pt => {
  const [a, b, c, d, e, f] = /matrix\(([^)]+)\)/.exec(m)![1]!.split(',').map(Number) as [number, number, number, number, number, number];
  return [a * x + c * y + e, b * x + d * y + f];
};

describe('paper, across and up and down', () => {
  it('across, the corner goes right to left; up and down, the same fold with the sides swapped', () => {
    expect(foldAlong(W, H, .4, 'across')).toEqual(foldOf(W, H, .4));
    const down = foldAlong(W, H, .4, 'down'), side = foldOf(H, W, .4);
    expect(down.visible).toEqual(side.visible.map(([x, y]) => [y, x]));
    expect(down.m).toEqual([side.m[1], side.m[0]]);
  });
  it('the leaf\'s back is its own print mirrored over the fold: the matrix is the fold\'s mirror', () => {
    for (const way of ['across', 'down'] as const) {
      const f = foldAlong(W, H, .35, way);
      for (const p of [[0, 0], [W, H], [120, 300]] as Pt[]) {
        const [x, y] = apply(mirrorOf(f), p), [rx, ry] = reflectOf(f, p);
        expect(x).toBeCloseTo(rx, 1); expect(y).toBeCloseTo(ry, 1);
      }
    }
  });
});

describe('where each work stands in a turn', () => {
  it('paper: on, the work on stage folds over the next, which lies under it in shade; back, the one behind folds back over', () => {
    expect(leafPose('paper', 1, 0, 'across', W, H)).toBeNull();
    const on = leafPose('paper', 0, .3, 'across', W, H)!;
    expect(on.fold?.visible.length).toBeGreaterThan(2);
    expect(leafPose('paper', 1, .3, 'across', W, H)).toMatchObject({ under: true });
    const back = leafPose('paper', -1, -.3, 'across', W, H)!;
    expect(back.fold).toEqual(foldAlong(W, H, .7, 'across'));
    expect(leafPose('paper', 0, -.3, 'across', W, H)).toMatchObject({ under: true });
  });
  it('push: edge to edge along the way chosen', () => {
    expect(leafPose('push', 1, .25, 'across', W, H)!.style.transform).toBe('translateX(292.5px)');
    expect(leafPose('push', 0, .25, 'down', W, H)!.style.transform).toBe('translateY(-211px)');
    expect(leafPose('push', 1, 0, 'down', W, H)).toBeNull();
  });
  it('fade: the next shows as much as it has come, over the one on stage', () => {
    expect(leafPose('fade', 1, .4, 'across', W, H)!.style.opacity).toBe(.4);
    expect(leafPose('fade', -1, -.6, 'across', W, H)!.style.opacity).toBe(.6);
    expect(leafPose('fade', 1, 0, 'across', W, H)).toBeNull();
  });
});

describe('how it is played', () => {
  const leaves = read('Leaves.tsx'), css = read('styles.css');
  it('follows the finger along the way only, past the slop; a drag across it is the card\'s own', () => {
    // At exactly the slop both the press and the turn had the finger, and a slow drag broke into Focus (12-22).
    expect(pressOf(100, SLOP, false)).toBe('hold');
    expect(leaves).toMatch(/if \(Math\.hypot\(dx, dy\) <= SLOP\) return;\n      q\.lock = Math\.abs\(along\) > Math\.abs\(cross\);/);
  });
  it('paper settles at its own pace, slow where its way is long; a push or a fade leaves at the finger\'s own speed and comes to rest without swinging past', () => {
    expect(leaves).toMatch(/const ease = \(t: number\): number => t \* t \* \(3 - 2 \* t\);/);
    expect(leaves).toMatch(/const ms = settleMs\(Math\.min\(1, dist\), v, ext\)/);
    expect(restOf(-.7, .004, 0)).toBe(-.7);
    // Its first step is the finger's: .004 of a turn a ms.
    expect((restOf(-.7, .004, .01) - restOf(-.7, .004, 0)) / .01).toBeCloseTo(.004, 3);
    for (const v of [-.004, 0, .004, .2]) for (let t = 0; t < 600; t += 16) expect(restOf(-.7, v, t)).toBeLessThanOrEqual(0);
    expect(Math.abs(restOf(-.7, .004, 260)) * 876).toBeLessThan(4);
    expect(restOf(.7, -.004, 100)).toBeCloseTo(-restOf(-.7, .004, 100), 10);
    expect(css).not.toMatch(/\.strip\[data-pager\][^{]*\{[^}]*scroll-snap/);
  });
  // Owner 12-23: "소비가 빠르지가 않다". Three quick flicks turned two works: a turn still settling took the next flick into itself.
  it('lays the work reached on stage as the finger lets go, so the next flick turns on from it', () => {
    expect(leaves).toMatch(/atRef\.current = next; setAt\(next\);\n    \}\n    const from = clamp\(sRef\.current - to, -far, far\)/);
    // The same picture either side of that step: what stood .6 on its way on stands .4 short of the next.
    for (const kind of ['push', 'fade', 'paper'] as const) for (const [rel, s] of [[0, .6], [1, .6], [0, -.6], [-1, -.6]] as const) {
      const was = leafPose(kind, rel, s, 'down', W, H)!, on = Math.sign(s), is = leafPose(kind, rel - on, s - on, 'down', W, H)!;
      if (kind === 'push') expect(is.style.transform).toBe(was.style.transform);
      if (kind === 'paper') { expect(is.under).toBe(was.under); if (was.fold) for (const [k, p] of was.fold.visible.entries()) { expect(is.fold!.visible[k]![0]).toBeCloseTo(p[0], 6); expect(is.fold!.visible[k]![1]).toBeCloseTo(p[1], 6); } }
    }
    // A fade: .6 of the next over the work left is .4 of the work left over the next.
    expect(leafPose('fade', 1, .6, 'down', W, H)!.style.opacity).toBeCloseTo(1 - Number(leafPose('fade', -1, -.4, 'down', W, H)!.style.opacity), 6);
  });
  it('a let-go is judged by what this finger did, never by where the turn stood', () => {
    expect(letGo(.3, 0)).toBe(1); expect(letGo(-.3, 0)).toBe(-1); expect(letGo(.1, 0)).toBe(0);
    expect(letGo(.1, -.8)).toBe(1); expect(letGo(-.1, .8)).toBe(-1);
    expect(letGo(.4, .8)).toBe(0); // drawn on, flicked back: taken back, not turned to the one before
    expect(leaves).toMatch(/letGo\(sRef\.current - q\.s0, v\)/);
  });
  it('while a turn moves, the works that stood stay as they are and a new one loads only at rest', () => {
    expect(leaves).toMatch(/if \(s === 0\) \{ beside\.current = new Set/);
    expect(leaves).toMatch(/parent \+ \(left\.current\.has\(leaf\.id\) \? 1 : 2\)/);
  });
  it('the folded part lifts off with its own shadow, the fold casts one on the work beneath, which waits in shade', () => {
    expect(css).toMatch(/\.leaf-lift \{ filter: drop-shadow\(/);
    expect(leaves).toMatch(/className="leaf-back" style=\{\{ \.\.\.leaf\.look, transform: mirrorOf\(open\), clipPath: clipOf\(open\.revealed\) \}\}/);
    expect(leaves).toMatch(/className="leaf-shade"/);
    expect(read('Pages.tsx')).toMatch(/<div className="lift" aria-hidden="true"/);
  });
  it('has no way setting: each axis has a meaning now, up and down between tiffins, across along a tiffin\'s chapters (owner 12-20)', () => {
    const app = read('App.tsx');
    expect(app).not.toMatch(/WAY_KEY|setWay/);
    const strip = read('Strip.tsx');
    expect(strip).toMatch(/<Leaves turn=\{turn\} way="down" axisOnly onMove=\{onTurn\}/);
    expect(strip).toMatch(/<Leaves turn=\{turn\} way="across" axisOnly onMove=\{onTurn\} start=\{m\.at\}/);
  });
  it('keeps the work on stage when the list changes under it (12-23: the feed came in and another work stood there)', () => {
    expect(stayOn(['a', 'b', 'c'], ['x', 'y', 'c', 'b', 'a'], 1)).toBe(3);
    expect(stayOn(['a', 'b', 'c'], ['a', 'b', 'c', 'd'], 2)).toBe(2);
    // Gone from the list: what stands in its place, or the last.
    expect(stayOn(['a', 'b', 'c'], ['a', 'c'], 1)).toBe(1);
    expect(stayOn(['a', 'b', 'c'], ['a'], 2)).toBe(0);
    expect(stayOn(['a'], [], 0)).toBe(0);
    expect(stayOn([], ['a'], 0)).toBe(0);
    // Worked out from the list before, as it renders: kept in a ref written in that same render it was always the new list's own.
    expect(leaves).toMatch(/if \(was\.join\(' '\) !== ids\.join\(' '\)\) \{ setWas\(ids\); const to = stayOn\(was, ids, at\);/);
  });
  it('puts back a drag the system took away, and never turns on it (#570)', () => {
    expect(leaves).toMatch(/onPointerCancel=\{cancel\}/);
    expect(leaves).toMatch(/const cancel = [^\n]*hand\.current = null; settle\(0\); \};/);
  });
  it('under Focus, a sheet or the curtain it turns for no key, no wheel and no finger still down (12-22: ↓ in Focus turned the Lounge, and the page in Focus went with it)', () => {
    expect(read('Strip.tsx').match(/<Leaves [^>]*covered=\{quiet\}/g)).toHaveLength(2);
    expect(leaves).toMatch(/if \(covered && hand\.current\) \{ hand\.current = null; settle\(0\); \} \}, \[covered\]\);/);
    expect(leaves).toMatch(/const onWheel = [^\n]*\n    if \(covered\) return;/);
    expect(leaves).toMatch(/if \(covered \|\| e\.ctrlKey/);
  });
  it('the pager fills the face as the strip does: nothing sets its own position, so the leaves have the whole screen', () => {
    const rule = css.match(/\.strip\[data-pager\] \{[^}]*\}/)?.[0] ?? '';
    expect(rule).not.toMatch(/position:/);
    expect(css).toMatch(/\.strip \{ position: absolute; inset: 0;/);
    expect(css).toMatch(/\.leaves \{ position: absolute; inset: 0;/);
  });
  it('a neighbour is kept, unseen, so its picture is there when the turn begins', () => {
    expect(leaves).toMatch(/style=\{\{ zIndex: 0, visibility: 'hidden' \}\}/);
  });
});
