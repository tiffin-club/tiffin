import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

/*
 * Owner 12-09: before signing in, You did not go into the profile; it dropped the curtain, which said nothing the
 * person had asked for. You is a door either way: signed out, the profile opens with the way in on top and only what
 * needs no person (how the app opens, the papers); what is a person's own is not there.
 */
// The profile reads the phone's look when it renders; a render here has no phone.
Object.assign(globalThis, { localStorage: { getItem: () => null }, matchMedia: () => ({ matches: false }), location: { origin: 'https://x.co' } });
// The page is a component of the web build (its own tsconfig); here it is only rendered, so it is loaded by address.
const { Profile } = (await import(/* @vite-ignore */ new URL('../web/src/Profile.tsx', import.meta.url).href)) as { Profile: unknown };
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const none = () => undefined, later = async () => undefined;
type Me = Record<string, unknown>;
const props = (me: Me): Record<string, unknown> => ({
  me: { person: null, joining: null, age: null, google: true, test: false, ...me },
  marks: { like: [], favorite: [], report: [] }, hermes: null, onHermesOff: later, onHermesOn: none,
  onBack: none, onMine: none, onOpen: none, covers: [], onCover: none, onMineChanged: none, onConnect: none, onChanged: later, onPlan: later,
  onLogout: none, onDelete: none, onSay: none, onTest: none,
});
const html = (me: Me): string => renderToStaticMarkup(createElement(Profile as never, props(me) as never));

describe('You, signed out', () => {
  it('opens the profile, not the curtain', () => {
    expect(app).toMatch(/onPerson=\{\(\) => setProfile\(true\)\}/);
    expect(app).toMatch(/\{profile && me && <Profile /);
  });
  it('puts the way in on top, and the test person only where there is one', () => {
    const out = html({});
    expect(out).toContain('Continue with Google');
    expect(out).not.toContain('test person');
    expect(out.indexOf('Continue with Google')).toBeLessThan(out.indexOf('Page turn'));
    expect(html({ google: false, test: true })).toContain('Continue as a test person');
  });
  it('leaves out what is a person\'s own, and keeps what needs no one', () => {
    const out = html({});
    for (const own of ['Favorites', 'Liked', 'Your AIs', 'To the Lounge', 'AI apps', 'About you', 'Log out', 'Delete my data']) expect(out).not.toContain(own);
    for (const open of ['Page turn', 'Privacy', 'Terms']) expect(out).toContain(open);
  });
  it('signed in, the page is the person and what they can set, with no way in', () => {
    const out = html({ onlyMe: true, spins: true, person: { name: 'Mina', googleName: 'Mina', email: 'm@x.co', picture: '', topics: [] } });
    const order = ['@Mina', 'aria-label="Your page"', 'Your AIs', 'Paste to any agent', 'AI apps', 'Your works', 'To the Lounge', 'Spin-offs', 'Hidden', 'Trash', 'System', 'Glass, from clear to solid', 'Page turn', 'Tone', 'Account', 'Permissions', 'Log out', 'm@x.co', 'Delete my data', 'Privacy', 'Terms'];
    const at = order.map((x) => out.indexOf(x)); expect(at.every((x) => x > 0), String(at)).toBe(true); expect([...at].sort((a, b) => a - b)).toEqual(at);
    // What is only read is no row among what is set.
    expect(out).not.toMatch(/pf-label">(Privacy|Terms)/);
    expect(out).toMatch(/aria-checked="false"[^>]*><span class="pf-label">To the Lounge/);
    for (const no of ['Continue with Google', 'Scan', 'Hermes', 'journal']) expect(out).not.toContain(no);
    expect(html({ agents: true, person: { name: 'Mina', googleName: 'Mina', email: 'm@x.co', picture: 'https://x.co/p.jpg', topics: ['yarn'] } })).toMatch(/Hermes.*Plugins.*Open journal.*Journal tokens.*Forget what I told.*Remove photo/);
  });
  it('has the light of a work for its ground, under what is set', () => {
    const out = html({ person: { name: 'Mina', googleName: 'Mina', email: 'm@x.co', picture: '', topics: [] } });
    expect(out.indexOf('class="ambient"')).toBeGreaterThan(0); expect(out.indexOf('class="ambient"')).toBeLessThan(out.indexOf('pf-body'));
  });
});
