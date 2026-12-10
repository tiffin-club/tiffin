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
Object.assign(globalThis, { localStorage: { getItem: () => null }, matchMedia: () => ({ matches: false }) });
// The page is a component of the web build (its own tsconfig); here it is only rendered, so it is loaded by address.
const { Profile } = (await import(/* @vite-ignore */ new URL('../web/src/Profile.tsx', import.meta.url).href)) as { Profile: unknown };
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const none = () => undefined, later = async () => undefined;
type Me = Record<string, unknown>;
const props = (me: Me): Record<string, unknown> => ({
  me: { person: null, joining: null, age: null, google: true, test: false, ...me },
  marks: { like: [], favorite: [], report: [] }, plan: null, hermes: null, onHermesOff: later, onHermesOn: none,
  opensOn: 'lounge', onOpensOn: none, autoNext: false, onAutoNext: none,
  onBack: none, onAbout: none, onOpen: none, onTiffin: none, onNewTiffin: none, onChanged: later, onPlan: later,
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
    expect(out.indexOf('Continue with Google')).toBeLessThan(out.indexOf('Opens on'));
    expect(html({ google: false, test: true })).toContain('Continue as a test person');
  });
  it('leaves out what is a person\'s own, and keeps what needs no one', () => {
    const out = html({});
    for (const own of ['Favorites', 'Liked', 'New tiffin', 'AI apps', 'About you', 'Log out', 'Delete my data']) expect(out).not.toContain(own);
    for (const open of ['Opens on', 'Play the next one', 'Privacy', 'Terms']) expect(out).toContain(open);
  });
  it('signed in, the page is the whole profile with no way in', () => {
    const out = html({ person: { name: 'Mina', googleName: 'Mina', email: 'm@x.co', picture: '', topics: [] } });
    for (const own of ['Favorites', 'New tiffin', 'AI apps', 'Log out']) expect(out).toContain(own);
    expect(out).not.toContain('Continue with Google');
  });
});
