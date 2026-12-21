import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { reportTap } from '../web/src/report.js';

// P1-3 and P1-19 (usability audit 12-21): in Focus, Share's "Link copied" and Delete's undo were never shown, and Delete went at once.
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const more = readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8');

describe('what a tap did, in Focus', () => {
  it('shows the notice in Focus as out of it', () => {
    expect(app).toMatch(/<Notice note=\{notes\[0\] \?\? null\}/);
    expect(app).not.toMatch(/note=\{focus \? null/);
  });
  it('asks two taps to delete: the first arms the row, the second moves the page to the Trash', async () => {
    expect(reportTap(false)).toBe('arm');
    expect(reportTap(true)).not.toBe('arm');
    expect(more).toMatch(/\{onDelete && <DeleteRow onDelete=\{onDelete\} \/>\}/);
    const { DeleteRow } = await import('../web/src/More.js');
    const html = renderToStaticMarkup(createElement(DeleteRow, { onDelete: () => undefined }));
    expect(html).toContain('data-danger=""');
    expect(html).not.toContain('data-armed');
    expect(html).toContain('Delete');
  });
});
