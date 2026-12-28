import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

/*
 * Profile is the person and their works; what can be set stands behind its Settings button, in four groups: Agent & Gateway,
 * My Tiffins, Appearance, Account & Legal. The tone chips are not spread over it: one row, Look & Tone, opens a page of its own with Light/Dark and the chips. Nothing that was there goes.
 */
Object.assign(globalThis, { localStorage: { getItem: () => 'dark' }, matchMedia: () => ({ matches: false }) });
const { Profile } = (await import(/* @vite-ignore */ new URL('../web/src/Profile.tsx', import.meta.url).href)) as { Profile: unknown };
const source = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');
const none = () => undefined, later = async () => undefined;
const person = { name: 'Mina', googleName: 'Mina', email: 'm@x.co', picture: 'https://x.co/p.jpg', topics: ['yarn'] };
const html = (signedIn: boolean, agents = true, kept = ['a'], covers: unknown[] = []): string => renderToStaticMarkup(createElement(Profile as never, {
  me: { person: signedIn ? person : null, joining: null, age: null, google: true, test: false, agents },
  marks: { like: kept, favorite: kept, report: [] },
  hermes: { seats: [{ name: 'MacBook', live: true, working: false }] }, onHermesOff: later, onHermesOn: none,
  onBack: none, onMine: none, onOpen: none, covers, onCover: none, onMineChanged: none, onConnect: none, onChanged: later,
  onLogout: none, onDelete: none, onSay: none, onTest: none,
} as never));
/** What Settings holds signed in, read from the source: it is a page of the Profile, and a render here presses nothing. */
const settings = source.slice(source.indexOf('{settings && <>'), source.indexOf("{page === 'appearance' && <>"));
const at = (out: string, s: string): number => { const i = out.indexOf(s); expect(i, s).toBeGreaterThanOrEqual(0); return i; };

describe('settings, in four groups', () => {
  it('reads Agent & Gateway, My Tiffins, Appearance, Account & Legal, in that order', () => {
    const groups = ['Agent & Gateway', '<h2>My Tiffins', '<h2>Appearance', '<h2>Account &amp; Legal'].map((g) => at(settings, g));
    expect(groups).toEqual([...groups].sort((a, b) => a - b));
  });
  it('keeps every row, each in its group, and shows none of them on the profile', () => {
    const bounds = ['Agent & Gateway', '<h2>My Tiffins', '<h2>Appearance', '<h2>Account &amp; Legal'].map((g) => at(settings, g)).concat(settings.length), out = html(true);
    const rows: [number, string[]][] = [
      [0, ['Hermes', 'AI apps', 'Open journal', 'Tokens']],
      [1, ['Trash', 'Hidden']],
      [2, ['Look & Tone']],
      // About you is gone (P0-1, 12-21): it opened a curtain step that no longer exists.
      [3, ['Forget what I told', 'Privacy', 'Terms', 'Remove photo', 'Log out', 'Delete my data']],
    ];
    for (const [g, labels] of rows) for (const l of labels) {
      const i = at(settings, `label="${l}"`);
      expect(i > bounds[g]! && i < bounds[g + 1]!, `${l} in group ${g}`).toBe(true);
      expect(out).not.toContain(`>${l.replace('&', '&amp;')}<`);
    }
    at(settings, 'label={turnWord(p.ko)}');
    expect(out).toContain('aria-label="Settings"');
  });
  it('has no switch that changes nothing: Play the next one worked only outside Focus, where no page plays any more (12-22)', () => {
    expect(html(true)).not.toContain('Play the next one');
    expect(readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8')).not.toContain('autoNext');
  });
  it('gives Mine, Favorites and Liked a shelf of cards, and leaves out one with nothing on it', () => {
    const out = html(true), bare = html(true, true, []);
    for (const l of ['Mine', 'Favorites', 'Liked']) at(out, `aria-label="${l}"`);
    at(bare, 'aria-label="Mine"');
    for (const l of ['Favorites', 'Liked']) expect(bare).not.toContain(l);
  });
  it('shows six of a shelf, its name leading to the rest; six or fewer are all there, and the name leads nowhere', () => {
    const cards = (n: number): unknown[] => Array.from({ length: n }, (_, i) => ({ tr: `t${i}`, id: `p${i}`, at: 1, subject: `S${i}`, title: `S${i}`, own: true, count: 1, latest: 0, color: '#223344', faces: [], seen: 1, fresh: false, began: 0 }));
    const shelf = (n: number): string => { const out = html(true, true, [], cards(n)); return out.slice(at(out, 'aria-label="Mine"')); };
    expect(shelf(7).match(/data-key="t/g)).toHaveLength(6);
    expect(shelf(7)).toMatch(/<h2><button[^>]*>Mine<span class="cover-n">7<\/span>/);
    expect(shelf(6).match(/data-key="t/g)).toHaveLength(6);
    expect(shelf(6)).toMatch(/<h2>Mine<span/);
  });
  it('with nothing of theirs, Mine is one empty card that connects their agents', () => {
    expect(html(true)).toMatch(/class="cover pf-none tap"[^>]*><i class="cover-face">Connect<\/i>/);
  });
  it('names each tone under its card', () => {
    expect(readFileSync(new URL('../web/src/Tones.tsx', import.meta.url), 'utf8')).toMatch(/<span key=\{t\} aria-hidden="true" data-on=\{on === t \|\| undefined\}>\{TONE_NAMES\[t\]\}<\/span>/);
  });
  it('on staging, the product without agents, the first group is Your agents, with no Hermes (owner 2026-12-21)', () => {
    at(settings, "<h2>{p.me.agents ? 'Agent & Gateway' : 'Your agents'}</h2>");
    expect(settings).toMatch(/\{p\.me\.agents && <Row [^\n]*label="Hermes"/);
    // Nor the journal, whose tools and addresses are the agent version's alone.
    expect(settings).toMatch(/\{person && p\.me\.agents && <section className="pf-sec settings-journal">/);
    expect(settings).toMatch(/\n\s*<Row label="AI apps"/);
  });
  it('has no ChatGPT plan: running tiffin\'s own agent on a person\'s plan is not a row (agents.ts), and no host sets it up', () => {
    expect(html(true)).not.toContain('>ChatGPT<');
    expect(source).not.toContain('Run my agent on ChatGPT');
    expect(source).not.toContain("'plan'");
  });
  it('spreads no tone chips on the profile: Look & Tone opens them, with Light and Dark', () => {
    expect(html(true)).not.toContain('class="tones"');
    expect(source).toMatch(/label="Look & Tone" onClick=\{\(\) => setPage\('appearance'\)\}/);
    const page = source.slice(source.indexOf("{page === 'appearance' && <>"), source.indexOf("{page === 'journal'"));
    for (const s of ["['light', 'Light']", "['dark', 'Dark']", '<Tones />']) expect(page).toContain(s);
  });
  it('signed out, keeps what needs no one in its group, and nothing of a person', () => {
    const out = html(false);
    for (const l of ['Look &amp; Tone', 'Page turn', 'Privacy', 'Terms']) at(out, l);
    for (const l of ['Agent &amp; Gateway', 'Hermes', 'My Tiffins', 'Favorites', 'Log out']) expect(out).not.toContain(l);
  });
});
