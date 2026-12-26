import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

const { Named } = (await import(/* @vite-ignore */ new URL('../web/src/Named.tsx', import.meta.url).href)) as { Named: (p: { t: string }) => null };

/*
 * A name is kept whole word by word (`word-break: keep-all`), and Safari's engine then takes no hyphen for a place to
 * break: at 375 px a card read "Motionsites-A / I". The place is named for it.
 */
const html = (t: string): string => renderToStaticMarkup(createElement(Named, { t }));

describe('where a name breaks', () => {
  it('may break after a hyphen between letters, in any script', () => {
    expect(html('Motionsites-AI 오픈소스')).toBe('Motionsites-<wbr/>AI 오픈소스');
    expect(html('a-b-c')).toBe('a-<wbr/>b-<wbr/>c');
    expect(html('웹-앱')).toBe('웹-<wbr/>앱');
  });
  it('is left as it is anywhere else: a date, a dash of its own, a hyphen at an end', () => {
    for (const t of ['2026-12-26', 'v-2', 'ORBIT - SHIELD', '-Zero-', 'Corner Signal', '']) expect(html(t)).toBe(t);
  });
  it('is how every name kept whole is written: a card of Mine, a tile of a maker, a work in the Lounge, a step of a line', () => {
    const src = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
    expect(src('CoverGrid.tsx')).toMatch(/className="cover-name"><Named t=/);
    expect(src('Maker.tsx')).toMatch(/className="card-name"><Named t=/);
    expect(src('Strip.tsx')).toMatch(/className="work-words"><b><Named t=/);
    expect(src('LineView.tsx')).toMatch(/<h1 [^>]*><Named t=/);
  });
});
