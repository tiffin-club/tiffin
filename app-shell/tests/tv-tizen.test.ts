import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TIZEN_REGISTER } from '../web/src/tv/tvKeys.js';

/*
 * The Tizen widget's own start file (tv/tizen/): it is a LOCAL bundle now (Step 3) — tv.html and its ./assets/ built from
 * web/tv.html by app-shell `npm run build:tv-wgt` (scripts/build-tv-wgt.mjs), packed into an unsigned .wgt. `config.xml`
 * starts at tv.html (a file of the package, not a remote URL), whose own script registers the remote's extra keys on the
 * widget's privileged origin (registerTvKeys, web/src/tv/main.tsx) before its first render. The build keeps the app's
 * origin baked in (tvData.ts API_ORIGIN) and every address relative, so the bundle runs from file://.
 */
const tizen = new URL('../../tv/tizen/', import.meta.url);
const read = (f: string): string => readFileSync(new URL(f, tizen), 'utf8');
const repo = new URL('../../', import.meta.url);
const text = (p: string): string => readFileSync(new URL(p, repo), 'utf8');

describe('the Tizen widget is a local bundle: config.xml starts at tv.html inside the package', () => {
  const config = read('config.xml');

  it('answers <content src="tv.html"/>, a file in the package, not a remote URL', () => {
    const live = config.replace(/<!--[\s\S]*?-->/g, '');
    expect(live).toMatch(/<content\s+src="tv\.html"\s*\/>/);
    expect(live).not.toMatch(/<content\s+src="https?:/);
    expect(live).not.toContain('<tizen:content');
  });

  it('keeps the Tizen privileges and the app origins it may reach', () => {
    expect(config).toContain('http://tizen.org/privilege/internet');
    expect(config).toContain('http://tizen.org/privilege/tv.inputdevice');
    expect(config).toContain('screen-orientation="auto-rotation"');
    expect(config).toContain('https://staging.tiffin.club');
  });

  it('no longer carries the hosted bootstrap index.html', () => {
    expect(existsSync(new URL('index.html', tizen))).toBe(false);
    expect(existsSync(new URL('icon.png', tizen))).toBe(true);
  });
});

describe('the local bundle is built by `npm run build:tv-wgt`', () => {
  it('builds the TV shell alone for file://: relative base, no public dir, the app origin baked in, one entry tv', () => {
    const vite = text('app-shell/vite.config.ts');
    expect(vite).toContain("mode === 'tvwgt'");
    expect(vite).toContain("base: './'");
    expect(vite).toContain('publicDir: false');
    expect(vite).toContain('__TV_API_ORIGIN__');
    expect(vite).toContain("'https://staging.tiffin.club'");
    expect(vite).toMatch(/outDir: '\.\.\/dist-tvwgt'/);
    expect(vite).toMatch(/input: \{ tv: 'tv\.html' \}/);
    expect(JSON.parse(text('app-shell/package.json')).scripts['build:tv-wgt']).toBe('node scripts/build-tv-wgt.mjs');
  });

  it('copies tv.html and assets/ into tv/tizen/ and packs an unsigned .wgt from them', () => {
    const script = text('app-shell/scripts/build-tv-wgt.mjs');
    expect(script).toContain("'--mode', 'tvwgt'");
    expect(script).toContain("'tv/tizen'");
    expect(script).toContain("'TiffinTV-unsigned.wgt'");
    expect(script).toContain('crc32');
    // The bundle's own files must stay inside the package: a root-absolute address would point at the disk's root.
    expect(script).toContain('root-absolute');
  });

  it('registers the remote\'s extra keys as the widget\'s own origin (before the first render)', () => {
    const main = text('app-shell/web/src/tv/main.tsx');
    expect(main).toContain('registerTvKeys(tizenOf(window))');
    expect(main.indexOf('registerTvKeys(tizenOf(window))')).toBeLessThan(main.indexOf('createRoot(root)'));
    expect(TIZEN_REGISTER).toContain('MediaPlayPause');
    expect(TIZEN_REGISTER).toContain('ChannelUp');
  });

  it('the built bundle, where it has been built here, is relative and small', () => {
    // tv/tizen/tv.html is a build product (gitignored): where the workspace built it, it names no root-absolute file and
    // carries none of the app's index bundle.
    if (!existsSync(new URL('tv.html', tizen))) return;
    const html = read('tv.html');
    expect(html).not.toMatch(/(?:src|href)="\/(?!\/)/);
    expect(html).toContain('./assets/');
    expect(html).not.toContain('main-');
  });
});
