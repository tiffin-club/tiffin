import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cubeAngle, faceAngle, slotOf } from '../web/src/cube.js';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const line = (re: RegExp): string => css.split('\n').find((l) => re.test(l)) ?? '';

// Owner 12-10: Lounge and Mine are two faces of a cube; a tap on the tab turns it a quarter.
describe('the tabs are a cube', () => {
  it('Lounge is on the front, Mine a quarter turn to its right, and the cube turns the other way to show it', () => {
    expect(faceAngle('lounge')).toBe(0);
    expect(faceAngle('mine')).toBe(90);
    expect(cubeAngle('lounge')).toBe(0);
    expect(cubeAngle('mine')).toBe(-90);
    expect(slotOf('like')).toBe('mine');
    expect(slotOf('favorite')).toBe('mine');
  });
  it('the cube is pushed back half its width under a 1200px perspective, and turns in 450ms on the app\'s ease', () => {
    expect(line(/^\.stage \{/)).toMatch(/perspective: 1200px/);
    expect(line(/^\.cube \{/)).toMatch(/transform-style: preserve-3d/);
    expect(line(/^\.cube \{/)).toMatch(/transition: transform 450ms var\(--ease\)/);
    expect(app).toContain('translateZ(-50cqw) rotateY(');
  });
  it('the face turned away takes no touch, hides once turned, and holds its pages', () => {
    expect(line(/^\.face \{/)).toMatch(/pointer-events: none/);
    expect(line(/^\.face\[data-on\]/)).toMatch(/pointer-events: auto/);
    expect(app).toMatch(/inert=\{!on\}/);
    expect(app).toMatch(/covered=\{!on \|\|/);
  });
  it('the header stays outside the cube, and nothing turns under reduced motion', () => {
    const scene = app.slice(app.indexOf('<div className="stage">'));
    expect(scene.indexOf('</div></div>')).toBeLessThan(scene.indexOf('<Header '));
    expect(css).toMatch(/prefers-reduced-motion[\s\S]*\.cube, \.face \{ transition: none; \}/);
  });
});
