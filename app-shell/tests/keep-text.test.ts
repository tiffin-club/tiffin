import { describe, expect, it } from 'vitest';
import { dated, pipeInto, readSource, sourceOf } from '../src/track/sources.js';

/*
 * Owner 2026-12-21: a page on Voyager could not be kept, as JPL Horizons answers its table as text inside JSON and is asked by
 * date. A pick names a word of the text by the marker before it, and an address may carry the day. No model, no expression.
 */
const URL_ = "https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND='-31'&START_TIME='{today}'&STOP_TIME='{today+1}'&STEP_SIZE='1d'&QUANTITIES='20,21'";
// As the service answered on 2026-12-21, its head cut.
const TABLE = ' Date__(UT)__HR:MN                delta      deldot  1-way_down_LT\n****\n$$SOE\n 2026-Dec-21 00:00     173.484990362418  11.6778332  1442.83066858\n 2026-Dec-22 00:00     173.491613600395  11.2594750  1442.88575237\n$$EOE\n';
const PICKS = ['result~$$SOE~1', 'result~$$SOE~3', 'result~$$SOE~5'];
const NOW = Date.UTC(2026, 11, 21, 12);
const raw = (more: object = {}) => ({ kind: 'api', url: URL_, gives: ['distance'], pick: PICKS, into: { day: PICKS[0], 'v1.au': PICKS[1], 'v1.lightMin': PICKS[2] }, page: 'pg_abc', ...more });

describe('a page kept from an API that answers in text', () => {
  it('asks for the day it is, and puts the words it picked into the page, numbers as numbers', async () => {
    const s = sourceOf(raw())!, asked: string[] = [];
    const get = async (u: string) => { asked.push(decodeURIComponent(u)); return Response.json({ signature: {}, result: TABLE }); };
    const read = await readSource(s, {}, get, NOW);
    expect(asked[0]).toContain("START_TIME='2026-12-21'&STOP_TIME='2026-12-22'");
    expect(pipeInto({ keep: 1 }, read.text!, s.into!)).toEqual({ keep: 1, day: '2026-Dec-21', v1: { au: 173.484990362418, lightMin: 1442.83066858 } });
    // Asked again with the same answer, nothing moved; the day after, the address is the next day's.
    expect((await readSource(s, read.mark, get, NOW)).same).toBe(true);
    await readSource(s, read.mark, get, NOW + 86_400_000);
    expect(asked[2]).toContain("START_TIME='2026-12-22'");
  });
  it('leaves the page as it was where the marker or the word is not there', async () => {
    const s = sourceOf(raw())!;
    for (const result of ['No ephemeris for target', '$$SOE\n', 7]) {
      const read = await readSource(s, {}, async () => Response.json({ result }), NOW);
      expect(pipeInto({ v1: { au: 1 } }, read.text!, s.into!)).toBeNull();
    }
  });
  it('reads an answer that is text whole as body, and only when every pick says so', async () => {
    const pick = ['body~2026-12,~1'], s = sourceOf(raw({ pick, into: { ppm: pick[0] } }))!;
    const csv = async () => new Response('month,ppm\n2026-11,428.1\n2026-12,429.4\n');
    expect(pipeInto({}, (await readSource(s, {}, csv, NOW)).text!, s.into!)).toEqual({ ppm: 429.4 });
    expect((await readSource(sourceOf(raw())!, {}, csv, NOW)).text).toBeNull();
  });
  it('sends no etag of another day\'s address, and refuses a pick or an address that breaks the rules', async () => {
    const sent: (HeadersInit | undefined)[] = [];
    await readSource(sourceOf(raw())!, { etag: 'x' }, async (_, i) => { sent.push(i?.headers); return Response.json({ result: TABLE }); }, NOW);
    expect(sent[0]).not.toHaveProperty('if-none-match');
    for (const p of ['result~~3', 'result~a~0', 'result~a~b', 'result~a', 'result~a~1~2', 'result~a\nb~1']) expect([p, sourceOf(raw({ pick: [p], into: { a: p } }))]).toEqual([p, null]);
    expect(sourceOf(raw({ url: 'https://x.example/?token={today}' }))).toBeNull();
  });
  it('writes the day in UTC, before and after', () => {
    expect(dated('a/{today-21}/{today}/%7Btoday+11%7D/{other}', NOW)).toBe('a/2026-11-30/2026-12-21/2027-01-01/{other}');
  });
});
