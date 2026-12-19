import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * D3 (the upload pivot, CONTENT_BOUNDARY.md): an upload opens in Focus, so a game's own bar and buttons stand clear of the
 * app's. The page a link names comes on stage once with the whole screen; turning to another page, or the talk or a
 * sheet over it, ends Focus as before.
 */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

describe('a page opened by its link opens in Focus', () => {
  it('goes into Focus when the linked page first comes on stage, and only then', () => {
    expect(app).toMatch(/const linkedIn = useRef\(Boolean\(sharedPage && sharedKey\)\);/);
    expect(app).toMatch(/useEffect\(\(\) => \{ const first = linkedIn\.current && page\?\.id === sharedPage; if \(first\) linkedIn\.current = false; setFocus\(first\); \}, \[page\?\.id, tab\]\);/);
    // Anything laid over it still ends Focus.
    expect(app).toMatch(/if \(curtain !== 'closed' \|\| more \|\| said \|\| profile\) setFocus\(false\);/);
  });
});
