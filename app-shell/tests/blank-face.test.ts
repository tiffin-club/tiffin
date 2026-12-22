import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { faceOf } from '../web/src/badge.js';

const read = (f: string) => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

// P0-2 (audit 12-21): 19 of 60 Mine covers were plain tiles of one colour, five of them black and one white, none told
// apart. Until the upload check's picture is there, a face with no picture carries its title, large, in the ink that
// reads on its colour.
describe('a face with no picture', () => {
  it('shows its title in the ink that reads on its colour, on white and on black', () => {
    expect(faceOf({ color: '#ffffff' }, 'Words for grown-ups')).toEqual({ look: { background: '#ffffff', color: '#1c1c1e' }, title: 'Words for grown-ups' });
    expect(faceOf({ color: '#000000' }, 'Space station overhead')).toEqual({ look: { background: '#000000', color: '#fff' }, title: 'Space station overhead' });
  });
  it('shows the picture alone where there is one', () => {
    expect(faceOf({ color: '#000000', cover: '/play/pg_1/assets/tiffin-front.jpg' }, 'Kinetic')).toEqual({ look: { backgroundImage: 'url("/play/pg_1/assets/tiffin-front.jpg")' } });
  });
  it('is the one face of Mine covers, Received, and the Chapters sheet, whose faces were black', () => {
    for (const f of ['MineCovers.tsx', 'ChapterSheet.tsx']) expect(read(f)).toMatch(/faceOf\(/);
    expect(read('ChapterSheet.tsx')).not.toMatch(/chapter-face" style=\{cardLook/);
    expect(read('styles.css')).toMatch(/\.face-title \{/);
  });
});
