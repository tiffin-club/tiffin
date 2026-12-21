import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { titleParts } from '../web/src/titleparts.js';

describe("a work's title, broken where it means to break", () => {
  it('splits at its first separator', () => {
    expect(titleParts('ORBIT SHIELD — NASA JPL 실제 근지구 소행성 3D 요격')).toEqual({ name: 'ORBIT SHIELD', rest: 'NASA JPL 실제 근지구 소행성 3D 요격' });
    expect(titleParts('다낭, 바다에서 산으로 | 여행 기내지')).toEqual({ name: '다낭, 바다에서 산으로', rest: '여행 기내지' });
    expect(titleParts('Vignette – Photo editor')).toEqual({ name: 'Vignette', rest: 'Photo editor' });
    expect(titleParts('Kerr: a black hole')).toEqual({ name: 'Kerr', rest: 'a black hole' });
  });
  it('leaves a title with no separator, or one that leads or trails, whole', () => {
    expect(titleParts('Corner Signal')).toEqual({ name: 'Corner Signal' });
    expect(titleParts('— Zero')).toEqual({ name: '— Zero' });
    expect(titleParts('Hackathon HQ (Copy)')).toEqual({ name: 'Hackathon HQ (Copy)' });
    expect(titleParts('10:30 run')).toEqual({ name: '10:30 run' });
  });
  it("lays a maker's tile out by it: the name, then the rest in a quieter line", () => {
    const tsx = readFileSync(new URL('../web/src/Maker.tsx', import.meta.url), 'utf8');
    expect(tsx).toMatch(/titleParts\(p\.title\)/);
    expect(readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8')).toMatch(/\.maker-works \.card-rest \{[^}]*color: var\(--t3\)/);
  });
});
