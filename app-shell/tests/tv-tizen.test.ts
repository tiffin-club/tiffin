import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TIZEN_REGISTER } from '../web/src/tv/tvKeys.js';

/*
 * The Tizen widget's own start file (tv/tizen/): Samsung's Web Runtime resolves <content src> against the package
 * root, not to a remote URL. So config.xml starts at the local index.html (the widget's own privileged origin);
 * that file registers the remote's extra keys on Tizen (the live page at staging.tiffin.club/tv is another origin
 * and has no window.tizen) and then opens https://staging.tiffin.club/tv.
 */
const tizen = new URL('../../tv/tizen/', import.meta.url);
const read = (f: string): string => readFileSync(new URL(f, tizen), 'utf8');

describe('the Tizen widget starts at its own index.html, registers the remote keys, then opens /tv', () => {
  const config = read('config.xml');
  const index = read('index.html');

  it('answers <content src="index.html"/>, a file in the package, not a remote URL', () => {
    const live = config.replace(/<!--[\s\S]*?-->/g, '');
    expect(live).toMatch(/<content\s+src="index\.html"\s*\/>/);
    expect(live).not.toMatch(/<content\s+src="https?:/);
    expect(live).not.toContain('<tizen:content');
  });

  it('registers the same 11 keys as TIZEN_REGISTER on the widget origin before it opens the live page', () => {
    const list = /\[([^\]]*'MediaPlayPause'[^\]]*)\]/.exec(index)?.[1] ?? '';
    const keys = (list.match(/'([A-Za-z0-9]+)'/g) ?? []).map((k) => k.slice(1, -1));
    expect(keys).toEqual([...TIZEN_REGISTER]);
    expect(index).toContain('tvinputdevice');
    expect(index).toContain('registerKey');
    expect(index.indexOf('registerKey')).toBeLessThan(index.indexOf('location.replace'));
    expect(index).toContain("location.replace('https://staging.tiffin.club/tv')");
  });

  it('is a fallback too: the live page opens without the set knowing a key, and the button is there when it does not', () => {
    expect(index).toContain('try');
    expect(index).toContain('catch');
    expect(index).toContain('href="https://staging.tiffin.club/tv"');
  });
});
