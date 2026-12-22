import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

/*
 * Settings in four groups: Agent & Gateway, My Tiffins, Appearance, Account & Legal. The tone chips are not spread over
 * the profile: one row, Look & Tone, opens a page of its own with Light/Dark and the chips. Nothing that was there goes.
 */
Object.assign(globalThis, { localStorage: { getItem: () => 'dark' }, matchMedia: () => ({ matches: false }) });
const { Profile } = (await import(/* @vite-ignore */ new URL('../web/src/Profile.tsx', import.meta.url).href)) as { Profile: unknown };
const source = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');
const none = () => undefined, later = async () => undefined;
const person = { name: 'Mina', googleName: 'Mina', email: 'm@x.co', picture: 'https://x.co/p.jpg', topics: ['yarn'] };
const html = (signedIn: boolean, agents = true, kept = ['a']): string => renderToStaticMarkup(createElement(Profile as never, {
  me: { person: signedIn ? person : null, joining: null, age: null, google: true, test: false, agents },
  marks: { like: kept, favorite: kept, report: [] },
  hermes: { seats: [{ name: 'MacBook', live: true, working: false }] }, onHermesOff: later, onHermesOn: none,
  onBack: none, onOpen: none, covers: [], onCover: none, onMineChanged: none, onNewTiffin: none, onChanged: later,
  onLogout: none, onDelete: none, onSay: none, onTest: none,
} as never));
const at = (out: string, s: string): number => { const i = out.indexOf(s); expect(i, s).toBeGreaterThanOrEqual(0); return i; };

describe('settings, in four groups', () => {
  it('reads Agent & Gateway, My Tiffins, Appearance, Account & Legal, in that order', () => {
    const out = html(true);
    const groups = ['Agent &amp; Gateway', 'My Tiffins', 'Appearance', 'Account &amp; Legal'].map((g) => at(out, `<h2>${g}</h2>`));
    expect(groups).toEqual([...groups].sort((a, b) => a - b));
  });
  it('keeps every row the profile had, each in its group', () => {
    const out = html(true);
    const bounds = ['Agent &amp; Gateway', 'My Tiffins', 'Appearance', 'Account &amp; Legal'].map((g) => at(out, `<h2>${g}</h2>`)).concat(out.length);
    const rows: [number, string[]][] = [
      [0, ['Hermes', 'AI apps']],
      [1, ['Mine', 'Favorites', 'Liked', 'Trash', 'Hidden']],
      [2, ['Look &amp; Tone', 'Page turn']],
      // About you is gone (P0-1, 12-21): it opened a curtain step that no longer exists.
      [3, ['Forget what I told', 'Privacy', 'Terms', 'Remove photo', 'Log out', 'Delete my data']],
    ];
    for (const [g, labels] of rows) for (const l of labels) {
      const i = at(out, `>${l}<`);
      expect(i > bounds[g]! && i < bounds[g + 1]!, `${l} in group ${g}`).toBe(true);
    }
  });
  it('has no switch that changes nothing: Play the next one worked only outside Focus, where no page plays any more (12-22)', () => {
    expect(html(true)).not.toContain('Play the next one');
    expect(readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8')).not.toContain('autoNext');
  });
  it('shows an empty Favorites or Liked as leading nowhere: no chevron, no press; one with works opens (owner 12-22)', () => {
    const row = (out: string, l: string): string => out.slice(out.lastIndexOf('<button', at(out, `>${l}<`)), out.indexOf('</button>', at(out, `>${l}<`)));
    for (const l of ['Favorites', 'Liked']) {
      expect(row(html(true, true, []), l)).toMatch(/disabled=""/);
      expect(row(html(true, true, []), l)).not.toContain('pf-chev');
      expect(row(html(true), l)).toContain('pf-chev');
      expect(row(html(true), l)).not.toContain('disabled');
    }
  });
  it('names each tone under its card', () => {
    expect(readFileSync(new URL('../web/src/Tones.tsx', import.meta.url), 'utf8')).toMatch(/<span key=\{t\} aria-hidden="true" data-on=\{on === t \|\| undefined\}>\{TONE_NAMES\[t\]\}<\/span>/);
  });
  it('on staging, the product without agents, the first group is Your agents, with no Hermes (owner 2026-12-21)', () => {
    const out = html(true, false);
    expect(out).toContain('<h2>Your agents</h2>');
    expect(out).not.toContain('Agent &amp; Gateway');
    expect(out).not.toContain('>Hermes<');
    at(out, '>AI apps<');
  });
  it('has no ChatGPT plan: running tiffin\'s own agent on a person\'s plan is not a row (agents.ts), and no host sets it up', () => {
    expect(html(true)).not.toContain('>ChatGPT<');
    expect(source).not.toContain('Run my agent on ChatGPT');
    expect(source).not.toContain("'plan'");
  });
  it('spreads no tone chips on the profile: Look & Tone opens them, with Light and Dark', () => {
    expect(html(true)).not.toContain('class="tones"');
    expect(source).toMatch(/label="Look & Tone" onClick=\{\(\) => setPage\('appearance'\)\}/);
    const page = source.slice(source.indexOf("{page === 'appearance' && <>"), source.indexOf("{page === 'tiffins'"));
    for (const s of ["['light', 'Light']", "['dark', 'Dark']", '<Tones />']) expect(page).toContain(s);
  });
  it('lists the tiffins inside Mine, not on the profile: each tiffin, New tiffin, and the way to all pages', () => {
    expect(html(true)).not.toContain('New tiffin');
    expect(source).toMatch(/label="Mine" value=\{p\.covers\.length\} onClick=\{\(\) => setPage\('tiffins'\)\}/);
    const page = source.slice(source.indexOf("{page === 'tiffins' && <>"), source.indexOf("{page === 'apps'"));
    for (const s of ['label="All pages" onClick={() => p.onOpen(\'mine\')}', 'p.covers.map(coverRow)', '{newTiffin}']) expect(page).toContain(s);
  });
  it('signed out, keeps what needs no one in its group, and nothing of a person', () => {
    const out = html(false);
    for (const l of ['Look &amp; Tone', 'Page turn', 'Privacy', 'Terms']) at(out, l);
    for (const l of ['Agent &amp; Gateway', 'Hermes', 'My Tiffins', 'Favorites', 'Log out']) expect(out).not.toContain(l);
  });
});

describe('the header’s glass', () => {
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  it('is on the tabs only, blurred and saturated, with the webkit twin and a solid fallback', () => {
    const rule = css.match(/^\.header \.tabs \{([^}]*)\}/m)?.[1] ?? '';
    // The app's one glass (tests/light-glass.test.ts): blurred and saturated through --glass-filter.
    expect(rule).toContain('-webkit-backdrop-filter: var(--glass-filter)');
    expect(rule).toMatch(/[^-]backdrop-filter: var\(--glass-filter\)/);
    expect(css).toMatch(/--glass-filter: blur\(\d+px\) saturate\(1\.\d+\)/);
    expect(css).toMatch(/@supports not \(\(-webkit-backdrop-filter: blur\(1px\)\) or \(backdrop-filter: blur\(1px\)\)\) \{ \.header \.tabs \{ background: #141415; \}/);
  });
});
