import { readFileSync } from 'node:fs';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';
import { linkKey } from '../src/page/link.js';
import { linkedOf } from '../web/src/reach.js';
import { d1 } from './d1.js';

// The app's own .tsx, read as it runs: the server's tsconfig has no JSX.
type JSX = ReactElement;
const PLACE = '../web/src/Place.js', MORE = '../web/src/More.js';
const { Place } = (await import(PLACE)) as { Place: (p: never) => JSX }, { DetailsView } = (await import(MORE)) as { DetailsView: (p: never) => JSX };

/*
 * Review 12-23: a link opened by someone signed out showed the work and nothing of what it was or who made it; 50 of the
 * Lounge's 53 works had a line of their own that only a link's preview carried.
 */
const ORIGIN = 'https://staging.tiffin.club', SECRET = btoa(String.fromCharCode(...new Uint8Array(32).fill(5)));
const read = (f: string): string => readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8');
function world(lounge: boolean, line: string | null = 'Fold it seven times by hand.') {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p1', 'a@b.c', 'Kiwon Cha', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_a', 'p1', 'paper', 'Paper', 1, 1)").run();
  raw.prepare("INSERT INTO pages (id, track_id, made_by, title, subtitle, made_at, updated_at, lounge_at) VALUES ('pg_abcdefghijkl', 'tr_a', 'p1', 'One sheet', ?, 1, 1, ?)").run(line, lounge ? 1 : null);
  return { DB: db, R2: {} as R2Bucket, APP_ORIGIN: ORIGIN, VAULT_SECRET: SECRET };
}
const get = async (path: string, env: ReturnType<typeof world>) => (await handle(new Request(ORIGIN + path), env as never)).json() as Promise<Record<string, any>>;

describe('a work carries what it is and who made it to where it is opened', () => {
  it('in the Lounge\'s list and by its own link, to anyone', async () => {
    const env = world(true);
    expect((await get('/api/feed?tab=lounge', env)).pages.find((p: { id: string }) => p.id === 'pg_abcdefghijkl')).toMatchObject({ subtitle: 'Fold it seven times by hand.', maker: { name: 'Kiwon' } });
    const b = await get('/api/pages/pg_abcdefghijkl', env);
    expect(b.look).toMatchObject({ subtitle: 'Fold it seven times by hand.', maker: { name: 'Kiwon' } });
    expect(linkedOf('pg_abcdefghijkl', b as never)!.page).toMatchObject({ subtitle: 'Fold it seven times by hand.', maker: { name: 'Kiwon' } });
  });
  it('a private work\'s link tells its line and names no one; without the key it tells nothing', async () => {
    const env = world(false), k = (await linkKey({ VAULT_SECRET: SECRET }, 'pg_abcdefghijkl'))!;
    const b = await get(`/api/pages/pg_abcdefghijkl?k=${k}`, env);
    expect(b.look.subtitle).toBe('Fold it seven times by hand.');
    expect(b.look.maker).toBeUndefined();
    expect(JSON.stringify(b)).not.toContain('Kiwon');
    expect(await get('/api/pages/pg_abcdefghijkl', env)).toEqual({ error: 'NOT_PUBLIC' });
  });
  it('a work with no line leaves it out', async () => {
    expect((await get('/api/pages/pg_abcdefghijkl', world(true, null))).look).not.toHaveProperty('subtitle');
  });
});

const page = { id: 'pg_a', title: 'One sheet', tiffin: 'One sheet', color: '#222222', likes: 0 };
const place = (p: object, more: object = {}): string => renderToStaticMarkup(createElement(Place, { page: { ...page, ...p }, at: -1, n: 1, prev: null, next: null, onTurn: () => undefined, onMaker: () => undefined, ...more } as never) as unknown as ReactElement);

describe('the foot of Focus says it', () => {
  it('its name, its line and its maker, also for a link to a work with nothing beside it', () => {
    const h = place({ subtitle: 'Fold it.', maker: { name: 'Kiwon', picture: '' } });
    expect(h).toMatch(/<b>One sheet<\/b>[\s\S]*<p class="place-say">Fold it\.<\/p>/);
    expect(h).toMatch(/<button class="place-maker tap"[^>]*>@Kiwon<\/button>/);
    expect(h).not.toMatch(/place-way/);
  });
  it('says its name once: its tiffin only where that is another name, and nothing in place of what is missing', () => {
    expect(place({}).match(/One sheet/g)).toHaveLength(1);
    expect(place({}, { at: 1, n: 4 })).toMatch(/<b>One sheet<\/b><span><span>2\/4<\/span><\/span>/);
    expect(place({ tiffin: 'Paper' })).toMatch(/<em>Paper<\/em>/);
    expect(place({ maker: { name: 'Kiwon', picture: '' } })).not.toMatch(/place-say/);
  });
  it('is counted from when the work is there to be seen, and waits for a tap the first time a link brings someone', () => {
    const app = read('src/App.tsx');
    expect(app).toMatch(/up !== page\?\.id \? CHROME_WAIT : CHROME_FOR/);
    expect(app).toMatch(/if \(focus && !came\.current && !\(reel !== null && matchMedia\('\(max-width: 599px\)'\)\.matches\)\) setAround\(\(a\) => a \?\? 'told'\); \}, \[page\?\.tr\]\);/);
    expect(app).toMatch(/\{focus && page && !closed && !\(backed && lineUp && lineOn\.length > 0\) && <Place page=\{[^\n]*?toldOf\(page\)\}/);
  });
});

const details = (d: object): ReactElement => createElement(DetailsView, { d } as never) as unknown as ReactElement;
it('Details leads with the work\'s line', () => {
  const d = { saved: 0, likes: 0, comments: 0, files: { n: 1, bytes: 10 }, by: null };
  expect(renderToStaticMarkup(details({ ...d, subtitle: 'Fold it.' }))).toMatch(/<div class="about"><p class="says">Fold it\.<\/p>/);
  expect(renderToStaticMarkup(details(d))).not.toMatch(/says/);
});

describe('tiffin tells someone new what it is, once', () => {
  it('in its own words, signed out only, and it goes with the first touch', () => {
    const app = read('src/App.tsx');
    expect(app).toMatch(/const greets = Boolean\(me && !me\.person\) && !closed[^\n]*&& sharedPage === null;/);
    expect(app).toMatch(/passing: true, title: 'Hello people\.', line: 'Upload your things to share with the others via MCP\.'/);
    expect(app).toMatch(/localStorage\.setItem\(GREETED, '1'\); notify\(/);
  });
  it('says the name once: the header steps back while it stands, and is there again as it folds', () => {
    const css = read('src/styles.css');
    expect(css).toMatch(/body:has\(> \.notice:not\(\[data-leaving\]\) > \.notice-mark\) \.header \{ opacity: 0; \}/);
    // Led by the mark, it hangs from the body (Notice.tsx): where that rule looks.
    expect(read('src/Notice.tsx')).toMatch(/note\.mark \? createPortal\(drop, document\.body\) : drop/);
  });
  it('and in the preview of tiffin\'s own link', () => {
    expect(read('index.html')).toMatch(/<meta property="og:description" content="Hello people\. Upload your things to share with the others via MCP\.">/);
  });
});
