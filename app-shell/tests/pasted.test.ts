import { describe, expect, it } from 'vitest';
import { pasted } from '../web/src/pasted.js';

const png = new File([new Uint8Array([1, 2, 3])], 'image.png', { type: 'image/png' });
const item = (f: File) => ({ kind: 'file', type: f.type, getAsFile: () => f });
const words = (type: string) => ({ kind: 'string', type, getAsFile: () => null });

describe('a paste into the line', () => {
  it('a copied screenshot comes along as a file', () => {
    expect(pasted({ items: [item(png)], files: [] })).toEqual({ files: [png], keepText: false });
  });
  it('words alone paste as words, nothing attached', () => {
    expect(pasted({ items: [words('text/plain')], files: [] })).toEqual({ files: [], keepText: true });
  });
  it('an image copied off a page brings its html too; only the image goes, the html does not land in the line', () => {
    expect(pasted({ items: [words('text/html'), item(png)], files: [] })).toEqual({ files: [png], keepText: false });
  });
  it('words and an image together keep both', () => {
    expect(pasted({ items: [words('text/plain'), item(png)], files: [] })).toEqual({ files: [png], keepText: true });
  });
  it('where the browser gives no items, the files list still works, and the same file is not taken twice', () => {
    expect(pasted({ files: [png] })).toEqual({ files: [png], keepText: false });
    expect(pasted({ items: [item(png)], files: [png] }).files).toEqual([png]);
  });
});
