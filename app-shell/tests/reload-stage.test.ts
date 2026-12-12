import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addressOf, madeCard, staysOn } from '../web/src/stand.js';
import { inTurn } from '../web/src/turn.js';

/*
 * QA 12-12 (staging, external sign-in): Turn over was not one turn per tap, and a reload lost the page on stage and the card of
 * the page just made. Each is held here.
 */

describe('Turn over turns every time', () => {
  const run = () => {
    const log: string[] = [];
    let open = 0, most = 0;
    const turn = async () => { open++; most = Math.max(most, open); log.push('flip'); await new Promise((r) => setTimeout(r, 5)); open--; };
    return { log, turn, most: () => most };
  };
  it('ten taps in a row are ten turns, one after the other and never two in the air', async () => {
    const t = run(), q = inTurn(t.turn);
    for (let i = 0; i < 10; i++) q.ask();
    await new Promise((r) => setTimeout(r, 120));
    expect(t.log).toHaveLength(10);
    expect(t.most()).toBe(1);
  });
  it('a page change drops the turns that wait, and a turn asked after goes at once', async () => {
    const t = run(), q = inTurn(t.turn);
    q.ask(); q.ask(); q.ask(); q.drop();
    await new Promise((r) => setTimeout(r, 60));
    expect(t.log).toHaveLength(1);
    q.ask();
    await new Promise((r) => setTimeout(r, 30));
    expect(t.log).toHaveLength(2);
  });
  it('a turn that throws does not stop the next', async () => {
    let n = 0;
    const q = inTurn(async () => { n++; if (n === 1) throw new Error('gone'); });
    q.ask();
    await new Promise((r) => setTimeout(r, 10));
    q.ask();
    await new Promise((r) => setTimeout(r, 10));
    expect(n).toBe(2);
  });
});

describe('a reload gives back what was on stage', () => {
  it('the address names the page on stage; the gallery, or nothing, is the bare address', () => {
    expect(addressOf('pg_2', 'page')).toBe('/?p=pg_2');
    expect(addressOf('pg_2', null)).toBe('/?p=pg_2');
    expect(addressOf('pg_2', 'gallery')).toBe('/');
    expect(addressOf(undefined, 'page')).toBe('/');
  });
  it('a list asked for again keeps the page that was on stage, not the first (the second ask comes once who is signed in is known)', () => {
    const ids = ['pg_0', 'pg_1', 'pg_2'];
    expect(staysOn(ids, null, 'pg_2', null)).toBe(2);
    expect(staysOn(ids, 'pg_1', 'pg_2', null)).toBe(-1);
    expect(staysOn(ids, null, 'pg_2', 0)).toBe(-1);
    expect(staysOn(ids, null, 'pg_9', null)).toBe(-1);
    expect(staysOn(ids, null, undefined, null)).toBe(-1);
  });
  it('the app asks for the pages again with the page it was told to open still wanted, until it is found', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/const want = opening\.current \?\? sharedLeft\.current/);
    expect(app).toMatch(/sharedLeft\.current = null/);
    // A page of the other tab: that tab is asked once, and the answer for the tab being left does not take the stage meanwhile.
    expect(app).toMatch(/if \(hop\.current && hop\.current !== tab\) return;/);
    expect(app).toMatch(/hop\.current = o; opening\.current = want; setTab\(o\)/);
  });
  const run = (o: Record<string, unknown> = {}) => ({ id: 'run_1', kind: 'make', state: 'made', steps: [], tiffin: { name: 'Sea', fresh: false }, startedAt: 1000, endedAt: 61_000 as number | null, page: { id: 'pg_7', title: 'Tide table', color: '#123', tiffin: 'Sea' }, link: 'https://staging.tiffin.club/?p=pg_7' as string | null, ...o });
  it('the card of a page made before the reload keeps its link, title and time', () => {
    expect(madeCard(run(), 5)).toMatchObject({ id: 5, run: 'run_1', tiffin: { name: 'Sea' }, made: { id: 'pg_7', title: 'Tide table', link: 'https://staging.tiffin.club/?p=pg_7', took: 60_000 } });
    expect(madeCard(run({ state: 'failed' }), 5)).toBeNull();
    expect(madeCard(run({ link: null }), 5)).toBeNull();
  });
});

