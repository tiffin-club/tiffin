import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isTwin } from '../src/gate.js';
import { makesADay, spendMake } from '../src/store/routes.js';
import { pagesADay, spendPage } from '../src/page/bundle.js';
import { roomForTiffin, spendUpload, tiffinsADay, uploadsADay } from '../src/track/quota.js';
import { tiffinFor } from '../src/track/align.js';
import { d1 } from './d1.js';

/*
 * #597: staging's testing ran out of makes at 12 a day (a make answered MAKE_LIMIT in half a second), and 40 pages a day
 * would have stopped it again at the 41st. A twin's day is its own, set in wrangler.toml's env vars; production's day is
 * the code's own 12 and 40, and no env var reaches it.
 *
 * 12-16: the same for a person's own uploads, which staging ran out of at 20 while a page was being published there. The
 * constant stays 20; a twin reads UPLOADS_PER_DAY from its env vars.
 */
const PRODUCTION = 'https://app.tiffin.club';
const TWIN = 'https://staging.tiffin.club';
const HERMES = 'https://hermes.tiffin.club';

/** `n` spends in a row: what each answered. */
async function spent(spend: (env: never, person: string) => Promise<boolean>, env: Record<string, unknown>, person: string, n: number): Promise<boolean[]> {
  const out: boolean[] = [];
  const { db } = d1();
  for (let i = 0; i < n; i++) out.push(await spend({ DB: db, ...env } as never, person));
  return out;
}
const allowed = (out: boolean[]): number => out.findIndex((ok) => !ok) === -1 ? out.length : out.findIndex((ok) => !ok);

describe('the day a make and a page come out of', () => {
  it('is 12 makes and 40 pages in production', async () => {
    expect(allowed(await spent(spendMake, { APP_ORIGIN: PRODUCTION }, 'p1', 13))).toBe(12);
    expect(allowed(await spent(spendPage, { APP_ORIGIN: PRODUCTION }, 'p1', 41))).toBe(40);
  });

  it('is a twin’s own count: 100 makes and 120 pages where its env says so', async () => {
    expect(makesADay({ APP_ORIGIN: TWIN, MAKES_PER_DAY: '100' })).toBe(100);
    expect(pagesADay({ APP_ORIGIN: HERMES, PAGES_PER_DAY: '120' })).toBe(120);
    expect(allowed(await spent(spendMake, { APP_ORIGIN: TWIN, MAKES_PER_DAY: '100' }, 'p1', 101))).toBe(100);
    expect(allowed(await spent(spendPage, { APP_ORIGIN: HERMES, PAGES_PER_DAY: '120' }, 'p1', 121))).toBe(120);
  });

  it('stays 12 and 40 in production, whatever a variable says: production never reads them', async () => {
    expect(makesADay({ APP_ORIGIN: PRODUCTION, MAKES_PER_DAY: '100' })).toBe(12);
    expect(pagesADay({ APP_ORIGIN: PRODUCTION, PAGES_PER_DAY: '120' })).toBe(40);
    expect(allowed(await spent(spendMake, { APP_ORIGIN: PRODUCTION, MAKES_PER_DAY: '100' }, 'p1', 13))).toBe(12);
    expect(allowed(await spent(spendPage, { APP_ORIGIN: PRODUCTION, PAGES_PER_DAY: '120' }, 'p1', 41))).toBe(40);
  });

  it('is 12 and 40 when the variable is not a count', () => {
    for (const v of ['abc', '0', '-5', '1e9', '', '2.5', '1001']) {
      expect(makesADay({ APP_ORIGIN: TWIN, MAKES_PER_DAY: v }), v).toBe(12);
      expect(pagesADay({ APP_ORIGIN: HERMES, PAGES_PER_DAY: v }), v).toBe(40);
    }
  });

  it('is 20 of a person’s own uploads in production, 100 where a twin says so', async () => {
    expect(uploadsADay({ APP_ORIGIN: PRODUCTION })).toBe(20);
    expect(uploadsADay({ APP_ORIGIN: TWIN, UPLOADS_PER_DAY: '100' })).toBe(100);
    expect(uploadsADay({ APP_ORIGIN: HERMES, UPLOADS_PER_DAY: '100' })).toBe(100);
    expect(allowed(await spent(spendUpload, { APP_ORIGIN: PRODUCTION }, 'p1', 21))).toBe(20);
    expect(allowed(await spent(spendUpload, { APP_ORIGIN: TWIN, UPLOADS_PER_DAY: '100' }, 'p1', 101))).toBe(100);
    expect(allowed(await spent(spendUpload, { APP_ORIGIN: HERMES, UPLOADS_PER_DAY: '100' }, 'p1', 101))).toBe(100);
    // The staging page test's own case: a twin with no variable set keeps production's 20.
    expect(allowed(await spent(spendUpload, { APP_ORIGIN: TWIN }, 'p1', 21))).toBe(20);
  });

  it('stays 20 in production whatever a variable says, and 20 when it is not a count', async () => {
    expect(uploadsADay({ APP_ORIGIN: PRODUCTION, UPLOADS_PER_DAY: '100' })).toBe(20);
    expect(allowed(await spent(spendUpload, { APP_ORIGIN: PRODUCTION, UPLOADS_PER_DAY: '100' }, 'p1', 21))).toBe(20);
    for (const v of ['abc', '0', '-5', '1e9', '', '2.5', '1001']) {
      expect(uploadsADay({ APP_ORIGIN: TWIN, UPLOADS_PER_DAY: v }), v).toBe(20);
    }
  });

  it('tells a twin from production the way the gate does', () => {
    expect(isTwin({ APP_ORIGIN: PRODUCTION })).toBe(false);
    expect(isTwin({})).toBe(false);
    expect(isTwin({ APP_ORIGIN: TWIN })).toBe(true);
    expect(isTwin({ APP_ORIGIN: HERMES })).toBe(true);
  });
});

describe('a twin that says off', () => {
  // Owner 12-21: "The staging should be allowed to upload it as much as it wants." A person's day's caps are an abuse
  // barrier for production; on a twin they stopped the development (TIFFIN_LIMIT on staging at the 31st Explore copy).
  it('has no day\'s cap on a person\'s uploads, new tiffins or pages; production never reads it', async () => {
    for (const o of [TWIN, HERMES]) {
      expect(uploadsADay({ APP_ORIGIN: o, UPLOADS_PER_DAY: 'off' })).toBe(Infinity);
      expect(tiffinsADay({ APP_ORIGIN: o, TIFFINS_PER_DAY: 'off' })).toBe(Infinity);
      expect(pagesADay({ APP_ORIGIN: o, PAGES_PER_DAY: 'off' })).toBe(Infinity);
    }
    expect(uploadsADay({ APP_ORIGIN: PRODUCTION, UPLOADS_PER_DAY: 'off' })).toBe(20);
    expect(tiffinsADay({ APP_ORIGIN: PRODUCTION, TIFFINS_PER_DAY: 'off' })).toBe(10);
    expect(pagesADay({ APP_ORIGIN: PRODUCTION, PAGES_PER_DAY: 'off' })).toBe(40);
    expect(allowed(await spent(spendUpload, { APP_ORIGIN: TWIN, UPLOADS_PER_DAY: 'off' }, 'p1', 300))).toBe(300);
    expect(allowed(await spent(spendPage, { APP_ORIGIN: HERMES, PAGES_PER_DAY: 'off' }, 'p1', 300))).toBe(300);
    const { db } = d1(); const out: boolean[] = [];
    for (let i = 0; i < 200; i++) out.push(await roomForTiffin(db, 'p1', 'k' + i, { APP_ORIGIN: TWIN, TIFFINS_PER_DAY: 'off' }));
    expect(allowed(out)).toBe(200);
    // Making spends the house's model money, and keeps its count.
    expect(makesADay({ APP_ORIGIN: TWIN, MAKES_PER_DAY: 'off' })).toBe(12);
  });
});

describe('wrangler.toml', () => {
  const root = new URL('../../', import.meta.url);
  const toml = readFileSync(new URL('app-shell/wrangler.toml', root), 'utf8');
  const m = /^\[vars\]$/m.exec(toml);
  const vars = m ? toml.slice(m.index + m[0].length).split(/^\[/m)[0]! : '';
  /** The lines of one [env.x] section of wrangler.toml, its sub-tables included. */
  const env = (name: string): string => {
    const from = toml.indexOf(`[env.${name}]`);
    const next = toml.slice(from + 1).search(/^\[env\.(?!\w+\.)\w+\]/m);
    return next < 0 ? toml.slice(from) : toml.slice(from, from + 1 + next);
  };

  it('opens the day on staging and Hermes only: 100 makes, and no day\'s cap on pages or uploads', () => {
    // The comment above production's vars names all three, to say they are never set there; what matters is no assignment.
    const set = vars.replace(/^\s*#.*$/gm, '');
    expect(set).not.toMatch(/^MAKES_PER_DAY\s*=/m);
    expect(set).not.toMatch(/^PAGES_PER_DAY\s*=/m);
    expect(set).not.toMatch(/^UPLOADS_PER_DAY\s*=/m);
    for (const name of ['staging', 'hermes']) {
      expect(env(name), name).toContain('MAKES_PER_DAY = "100"');
      expect(env(name), name).toContain('PAGES_PER_DAY = "off"');
      expect(env(name), name).toContain('UPLOADS_PER_DAY = "off"');
    }
  });

  it('opens the day\'s new tiffins on staging and Hermes only: 30, production keeps 10', async () => {
    // 12-20: content uploaded through the connector to staging stopped at TIFFIN_LIMIT once other sessions had started ten
    // tiffins that UTC day, though uploads were opened to 100. A twin reads TIFFINS_PER_DAY as it reads UPLOADS_PER_DAY.
    expect(tiffinsADay({ APP_ORIGIN: PRODUCTION })).toBe(10);
    expect(tiffinsADay({ APP_ORIGIN: PRODUCTION, TIFFINS_PER_DAY: '30' })).toBe(10);
    expect(tiffinsADay({ APP_ORIGIN: TWIN, TIFFINS_PER_DAY: '30' })).toBe(30);
    expect(tiffinsADay({ APP_ORIGIN: TWIN, TIFFINS_PER_DAY: 'abc' })).toBe(10);
    const room = async (env: Record<string, string>, n: number): Promise<number> => {
      const { db } = d1(); const out: boolean[] = [];
      for (let i = 0; i < n; i++) out.push(await roomForTiffin(db, 'p1', 'k' + i, env));
      return allowed(out);
    };
    expect(await room({ APP_ORIGIN: PRODUCTION, TIFFINS_PER_DAY: '30' }, 11)).toBe(10);
    expect(await room({ APP_ORIGIN: TWIN, TIFFINS_PER_DAY: '30' }, 31)).toBe(30);
    // The upload's own way in: publish_page names a subject, and the twin's env reaches the count.
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at, agreed_at) VALUES ('p1', 'p1@example.com', 'P', '', 0, 0)").run();
    for (let i = 0; i < 10; i++) expect('error' in await tiffinFor(db, 'p1', { subject: 'subject ' + i }, '', { APP_ORIGIN: TWIN, TIFFINS_PER_DAY: '30' })).toBe(false);
    expect(await tiffinFor(db, 'p1', { subject: 'the eleventh' }, '', { APP_ORIGIN: TWIN, TIFFINS_PER_DAY: '30' })).not.toHaveProperty('error');
    expect(await tiffinFor(db, 'p1', { subject: 'in production' }, '', { APP_ORIGIN: PRODUCTION })).toEqual({ error: 'TIFFIN_LIMIT' });
    for (const name of ['staging', 'hermes']) expect(env(name), name).toContain('TIFFINS_PER_DAY = "off"');
    expect(vars.replace(/^\s*#.*$/gm, '')).not.toMatch(/^TIFFINS_PER_DAY\s*=/m);
  });
});
