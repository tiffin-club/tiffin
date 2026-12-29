import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';

/*
 * 12-22, measured on staging (Chromium, 390x844): a page with files of its own plays under <base href="/play/<id>/~<key>/">,
 * so its <a href="#colosseum"> pointed at that folder and not at the page. The tap went to a 404, the work loaded over from
 * its start, and none of the fifteen scenes of Living Cutaways could be opened. A #link moves within the page it is in.
 */
const src = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
const links = src.slice(src.search(/addEventListener\(["']click["'], function\s*\(e\) \{\s*if \(e\.defaultPrevented/), src.indexOf('// window.open has nowhere'));
const PAGE = 'https://staging.tiffin.club/play/pg_abc?k=1', FOLDER = 'https://staging.tiffin.club/play/pg_abc/~key/';

function tap(written: string, resolved: string, at = PAGE) {
  let click: (e: unknown) => void = () => {}, held = false;
  const said: unknown[] = [], location = { href: at };
  runInNewContext(links, { location, say: (m: unknown) => said.push(m), addEventListener: (_: string, f: typeof click) => { click = f; } });
  const a = { href: resolved, getAttribute: () => written };
  click({ button: 0, target: { closest: () => a }, preventDefault: () => { held = true; } });
  return { held, said, at: location.href };
}

describe('a link to a place in the page', () => {
  it('moves within the page where its files give it another base', () => {
    expect(tap('#colosseum', FOLDER + '#colosseum')).toEqual({ held: true, said: [], at: PAGE + '#colosseum' });
    expect(tap('#', FOLDER + '#', PAGE + '#colosseum')).toEqual({ held: true, said: [], at: PAGE + '#' });
  });
  it('is left to the browser where the page has no other base', () => {
    expect(tap('#two', PAGE + '#two')).toEqual({ held: false, said: [], at: PAGE });
    expect(tap('#two', PAGE + '#two', PAGE + '#one')).toEqual({ held: false, said: [], at: PAGE + '#one' });
  });
  it('still sends an https link out through the app', () => {
    expect(tap('https://example.com/', 'https://example.com/')).toEqual({ held: true, said: [{ tiffin: 'open', url: 'https://example.com/' }], at: PAGE });
  });
  it('is the bridge the worker serves', () => { expect(BRIDGE_CLIENT).toMatch(/location\.href=\w+\+\w+/); });
});
