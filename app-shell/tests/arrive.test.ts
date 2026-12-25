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

  it('with no answer (offline, a server fault) it leaves the app to open as it would', async () => {
    expect(await arrive('pg_2f416v716511605g1g', null, async () => { throw new TypeError('offline'); })).toBeNull();
    expect(await arrive('pg_2f416v716511605g1g', null, answer(500, {}))).toBeNull();
  });
});

// The app waits for that answer before any feed, and a page that does not open shuts the stage rather than play the weather.
describe('the app on a link that names a page', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('asks for no feed until the link is answered', () => {
    expect(app).toMatch(/const arriving = namesPage\(sharedPage\) \? arrive\(sharedPage, sharedKey\) : null;/);
    expect(app.match(/if \(!landed \|\| !asked\) return;/g)?.length).toBe(1);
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

// Owner 12-18: a key in the address is a link anyone can open. The address carries only the key its own link brought;
// the person's own page opens by their session, so its key is never written there (Share still hands one out, #647).
describe('the address of the page on stage', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('carries no key but the one the link came with', () => {
    expect(app).toMatch(/addressOf\(page\.id, 'page', page\.id === sharedPage \? sharedKey : null\)/);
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
    expect(css).toMatch(/\.tabs button:hover, \.tabs button\[aria-current\] \{ color: var\(--t1\); \}/);
  });
  it('shows no Lounge page behind its card', () => {
    expect(app).not.toMatch(/<Shut[^>]*behind=/);
    expect(shut).not.toMatch(/backgroundImage/);
    expect(css).toMatch(/\.shut-behind \{[^}]*background: none;/);
  });
});
