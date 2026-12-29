import { describe, expect, it } from 'vitest';
import { arrive, namesPage } from '../web/src/arrive.js';

/*
 * Owner 12-18: a link to "Marble Grand Prix" opened, signed out in ChatGPT's in-app browser, on the weather page with
 * "That page is gone". A link that names a page is answered before any feed: that page, or why it does not open.
 */
const look = { tiffin: 'Marbles', color: '#10161F', title: 'Marble Grand Prix' };
const answer = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });

describe('a link that names a page', () => {
  it('is only a page id the app keeps', () => {
    expect(namesPage('pg_2f416v716511605g1g')).toBe(true);
    for (const v of [null, '', 'weather', 't-yarn-a-com', 'pg_x']) expect(namesPage(v)).toBe(false);
  });

  it('opens the page it names, in the Lounge for someone else, in Mine for its maker, with the key it came with', async () => {
    expect(await arrive('pg_2f416v716511605g1g', null, answer(200, { look }))).toEqual({ page: { id: 'pg_2f416v716511605g1g', likes: 0, ...look }, own: false });
    expect(await arrive('pg_2f416v716511605g1g', 'k.1', answer(200, { look, own: look }))).toEqual({ page: { id: 'pg_2f416v716511605g1g', likes: 0, key: 'k.1', ...look }, own: true });
  });

  it('says it is not public, or that no page is there: it never stands in for another page', async () => {
    expect(await arrive('pg_2f416v716511605g1g', null, answer(403, { error: 'NOT_PUBLIC' }))).toEqual({ closed: 'private' });
    expect(await arrive('pg_2f416v716511605g1g', null, answer(404, { error: 'NOT_FOUND' }))).toEqual({ closed: 'missing' });
  });

  // Owner 12-28: a link to a page in someone's Mine opened the Lounge's first work when its request was cut or answered 5xx.
  it('with no answer (cut, a server fault) it asks twice more, and then holds the page\'s place: never another page', async () => {
    const id = 'pg_2f416v716511605g1g', now = [0, 0];
    let n = 0;
    expect(await arrive(id, null, async () => { n++; throw new TypeError('cut'); }, now)).toEqual({ closed: 'unanswered' });
    expect(n).toBe(3);
    for (const s of [500, 503, 429]) expect(await arrive(id, null, answer(s, {}), now)).toEqual({ closed: 'unanswered' });
    // A body cut on the way is no answer either.
    expect(await arrive(id, null, async () => new Response('{"look":{"ti'), now)).toEqual({ closed: 'unanswered' });
  });

  it('opens it, or says why not, as soon as one of them is answered', async () => {
    const id = 'pg_2f416v716511605g1g', then = (...all: (() => Promise<Response>)[]) => async () => all.shift()!();
    const cut = async (): Promise<Response> => { throw new TypeError('cut'); };
    expect(await arrive(id, null, then(cut, answer(200, { look })), [0, 0])).toMatchObject({ page: { id }, own: false });
    expect(await arrive(id, null, then(answer(503, {}), cut, answer(403, {})), [0, 0])).toEqual({ closed: 'private' });
  });
});

// The app waits for that answer before any feed, and a page that does not open shuts the stage rather than play the weather.
describe('the app on a link that names a page', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('asks for no feed until the link is answered', () => {
    expect(app).toMatch(/const arriving = namesPage\(sharedPage\) \? arrive\(sharedPage, toKeep\.key \?\? sharedKey\) : null;/);
    expect(app.match(/if \(!landed \|\| !asked\) return;/g)?.length).toBe(1);
  });
  it('with no answer asks for no feed, keeps the page wanted, and asks again at a press or as the network or the person comes back', () => {
    expect(app).toMatch(/if \(a\.closed === 'unanswered'\) return; wanted\.current = null; \}\s+setLanded\(true\);/);
    expect(app).toMatch(/again=\{closed === 'unanswered' \? \{ onTap: askAgain, going: asking \} : undefined\}/);
    expect(app).toMatch(/addEventListener\('online', back\); document\.addEventListener\('visibilitychange', back\);/);
    // Only their own way out leads to the Lounge.
    expect(app).toMatch(/const unshut = \(\): void => \{ setClosed\(null\); wanted\.current = null; setLanded\(true\); history\.replaceState\(null, '', '\/'\); \};/);
  });
  it('mounts no page while the stage is shut, and keeps the address it came by', () => {
    expect(app).toMatch(/\{focused && page && !closed && <div className="player-stage" data-torn=/);
    expect(app).toMatch(/if \(!loaded \|\| closed\) return;/);
    expect(app).toMatch(/\{closed && <Shut why=\{closed\}/);
  });
});

// Owner 12-18: a private page's link opened signed out offers one sign-in that comes back to that page.
describe('a private page\'s link, signed out', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  const shut = readFileSync(new URL('../web/src/Shut.tsx', import.meta.url), 'utf8');
  it('offers a sign-in only to someone signed out, and it carries the page\'s own address', () => {
    expect(app).toMatch(/signIn=\{closed === 'private' && me && !me\.person \? wayBack\(me, sharedPage!\) : undefined\}/);
    expect(app).toMatch(/'\/auth\/google\/start\?then=' \+ encodeURIComponent\(then\)/);
    expect(app).toMatch(/api\.testIn\(then\)/);
    expect(shut).toMatch(/<GoogleG \/><span>Sign in<\/span>/);
  });
});

describe('a shut stage', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('lifts the opening mark at once: it has no page frame to wait for', () => {
    expect(app).toMatch(/useEffect\(\(\) => \{ if \(closed\) lift\.current\?\.now\(\); \}, \[closed\]\);/);
  });
});

describe('the shut stage\'s sign-in', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  it('is a button to the eye, though it is a link to Google: no underline', () => {
    expect(css).toMatch(/\.shut a\.btn \{[^}]*text-decoration: none/);
  });
});

// Owner 12-18: a key in the address is a link anyone can open, so a page only its maker may see carries none. 12-30: a work
// anyone with its link can play carries the key of that link, so that what is copied from the address opens as Share's does.
describe('the address of the page on stage', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('carries the key of a link that is open, the one it came with or its maker\'s own, and none for a draft, a work of the Lounge or one whose link is closed', () => {
    expect(app).toMatch(/addressOf\(page\.id, 'page', keyIn\(page\.id\)\)/);
    expect(app).toMatch(/const keyIn = \(id: string \| null\): string \| null => \{ if \(id === sharedPage && sharedKey\) return sharedKey; const its = mine\.find\(\(x\) => x\.id === id\); return !its \|\| its\.draft \|\| placed\(id\) \? null : its\.key \?\? null; \};/);
    expect(app).not.toMatch(/addressOf\(page\.id, 'page', page\.key/);
  });
});

// Owner 12-21 ("이게 로그인하라는 표시로 맞냐"): signed out on a private page's link, the Lounge tab was lit and the Lounge blurred
// behind the lock, so the Lounge read as locked. The shut stage lights no tab and shows nothing of the Lounge.
describe('a shut stage is not the Lounge', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  const shut = readFileSync(new URL('../web/src/Shut.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  it('lights no tab while it shows', () => {
    expect(app).toMatch(/<Header tab=\{closed \? 'none' : tab as Tab\} /);
    expect(css).toMatch(/\.tabs\[data-tab='none'\] \.thumb \{ opacity: 0; \}/);
  });
  it('shows no Lounge page behind its card', () => {
    expect(app).not.toMatch(/<Shut[^>]*behind=/);
    expect(shut).not.toMatch(/backgroundImage/);
    expect(css).toMatch(/\.shut-behind \{[^}]*background: none;/);
  });
});
