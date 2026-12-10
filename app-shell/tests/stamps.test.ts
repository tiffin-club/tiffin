import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { STAMPS, Stamp } from '../web/src/stamps.js';

describe('the stamps are drawn in the app\'s one hand', () => {
  it('has a few, each drawn', () => {
    expect(STAMPS.length).toBeGreaterThanOrEqual(6);
    expect(STAMPS.length).toBeLessThanOrEqual(10);
    for (const id of STAMPS) {
      const svg = renderToStaticMarkup(createElement(Stamp, { id }));
      expect(svg).toContain(`data-stamp="${id}"`);
      expect(svg).toContain('stroke-width="1.7"');
      expect(svg).toContain('stroke="currentColor"');
    }
  });
  it('none is a phone emoji', () => {
    for (const id of STAMPS) expect(renderToStaticMarkup(createElement(Stamp, { id }))).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
  });
});
