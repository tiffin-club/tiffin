import { describe, expect, it } from 'vitest';
import { fileFaults, privateFaults } from '../src/make/private.js';
import { hygiene } from '../src/make/hygiene.js';
import { floorPage } from './floor.js';
import { twinWorld } from './twin-world.js';

// Built in pieces so that no scanner of the repository reads them as real.
const TOKEN = 'ghp_' + 'a'.repeat(36);
const RRN = '900101' + '-1234567';
const CARD = '4242 ' + '4242 4242 4242';

describe('data: a secret, a resident number or a card number refuses, and is not said back', () => {
  it('finds each, in values, keys and numbers', () => {
    for (const d of [{ k: TOKEN }, { [TOKEN]: 1 }, { OPENAI_API_KEY: 'x'.repeat(20) }, { who: ['a', RRN] }, { pay: CARD }, { pay: 4242424242424242 }, `card ${CARD}.`]) {
      const got = privateFaults(d);
      expect(got.length, JSON.stringify(d)).toBeGreaterThan(0);
      for (const f of got) for (const v of [TOKEN, RRN, CARD]) expect(f.says + f.at).not.toContain(v);
    }
  });
  it('passes what only looks alike', () => {
    expect(privateFaults({ at: 1798018864076, lat: 37.42424242424242, id: '1798018864076123456', phone: '010-1234-5678', date: '901331-1234567', note: 'sk-short', n: 4242424242424241, zero: '0000000000000000', path: 'M 4242 4242 L 4242 4242' })).toEqual([]);
  });
  it('reads a bare resident number only where words say what it is', () => {
    const n = '900101123456'; // the check digit is worked out below
    const sum = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5].reduce((a, w, i) => a + w * Number(n[i]), 0);
    const full = n + ((11 - (sum % 11)) % 10);
    expect(privateFaults({ 주민번호: full })).toHaveLength(1);
    expect(privateFaults({ id: full })).toEqual([]);
  });
  it('lets a refill keep what the page already had', () => {
    expect(privateFaults({ a: CARD, b: 2 }, { a: CARD })).toEqual([]);
  });
  it('reads data files, and leaves the html and code numbers alone', () => {
    expect(fileFaults('rows.csv', `name,card\nA,${CARD}`)[0]).toMatchObject({ at: 'rows.csv:2' });
    expect(hygiene('', [{ name: 'data/a.json', text: JSON.stringify({ r: RRN }) }]).refuse).toHaveLength(1);
    expect(hygiene(`<p>${CARD}</p>`, [{ name: 'app.js', text: `const n="${CARD}"` }]).refuse).toEqual([]);
  });
});

describe('publish, update and set_page_data all refuse it', () => {
  it('keeps nothing of a refused call', async () => {
    const w = await twinWorld();
    const no = await w.tool('staging', 'publish_page', { subject: 'S', title: 'T', html: floorPage('<p>x</p>'), data: { pay: CARD } });
    expect(JSON.stringify(no)).toContain('card number');
    expect(JSON.stringify(no)).not.toContain(CARD);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toMatchObject({ n: 0 });
    const p = await w.page('staging', 'S', 'T', { data: { a: 'ok' } });
    for (const [tool, args] of [['set_page_data', { id: p.id, data: { a: TOKEN } }], ['update_page', { id: p.id, html: floorPage('<p>y</p>'), data: { a: RRN }, change_description: 'c' }]] as const) {
      expect(JSON.stringify(await w.tool('staging', tool, args))).toMatch(/holds (a|an) /);
    }
    expect(JSON.parse(w.store.text(`pages/${p.id}/data.json`))).toEqual({ a: 'ok' });
  });
});
