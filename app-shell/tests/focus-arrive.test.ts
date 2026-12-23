import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * D3 (the upload pivot, CONTENT_BOUNDARY.md): an upload opens in Focus, so a game's own bar and buttons stand clear of the
 * app's. The page a link names comes on stage once with the whole screen; turning to another page, or the talk or a
 * sheet over it, ends Focus as before.
 */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

describe('a page opened by its link opens in Focus', () => {
  it('goes into Focus once the feeds have the page the address names, and only then (owner 2026-12-20)', () => {
    expect(app).toMatch(/const wanted = useRef<string \| null>\(sharedPage\);/);
    expect(app).toMatch(/if \(want\) \{\s*wanted\.current = null;\s*if \(!line\.some\(\(p\) => p\.id === want\)\) \{ notify\(\{ title: 'That page is gone' \}\); lift\.current\?\.now\(\); return; \}\s*const shelf = shelfOfOpened\(want\);\s*setFocused\(\{ line: shelf, id: want, mine: shelf !== 'lounge', linked: true \}\);/);
    // The curtain or the profile laid over it ends Focus; More and the comments are the page's own and keep it.
    expect(app).toMatch(/if \(\(curtain !== 'closed' && !over\) \|\| profile\) setFocused\(null\);/);
  });
});
