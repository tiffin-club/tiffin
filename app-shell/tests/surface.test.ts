import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// What press.ts marks (it is a browser module, read here as text).
const PRESSABLE = /PRESSABLE = '([^']+)'/.exec(readFileSync(new URL('../web/src/press.ts', import.meta.url), 'utf8'))![1]!;
const CSS = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rule = (sel: string): string => { const i = CSS.indexOf('\n' + sel + ' {'); expect(i, sel).toBeGreaterThan(-1); return CSS.slice(i, CSS.indexOf('}', i)); };

describe('the common surfaces', () => {
  it('a dark card or sheet is edged by a hairline of light inside it; light keeps its own line', () => {
    expect(CSS).toMatch(/--hair: rgba\(255, 255, 255, \.10\);/);
    expect(CSS).toMatch(/:root\[data-look='light'\] \{[^}]*--hair: var\(--line\);/);
    for (const s of ['.more-menu', '.comments', '.making', '.out-link', '.card']) expect(rule(s)).toContain('inset 0 0 0 1px var(--hair)');
  });
  it('a press gives to .97 on the app easing, marked on the touch itself, and not for one who asked for less motion', () => {
    expect(CSS).toContain('--ease: cubic-bezier(.22, 1, .36, 1)');
    for (const s of ['.tap', '.btn', '.row', '.tile']) expect(PRESSABLE.split(', ')).toContain(s);
    expect(CSS).toContain(`:is(${PRESSABLE}):is(:active, [data-press]):not(:disabled) { transform: scale(.97);`);
    expect(CSS).toContain(`@media (prefers-reduced-motion: reduce) { :is(${PRESSABLE}):is(:active, [data-press]):not(:disabled) { transform: none; } }`);
    expect(readFileSync(new URL('../web/src/main.tsx', import.meta.url), 'utf8')).toContain('listenForPress()');
  });
  it('every number keeps one width per digit', () => {
    expect(CSS).toContain('html, body, #root { font-variant-numeric: tabular-nums; }');
  });
});
