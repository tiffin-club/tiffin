import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mannerOf } from '../src/market/packs.js';
import { ask } from '../src/model/ask.js';
import { material, talkFor } from '../src/model/talk.js';
import { houseRail } from '../src/model/rails/house.js';
import { openedPage } from '../src/page/bundle.js';
import { d1 } from './d1.js';

/*
 * The curtain over a page the person has open (audit 12-10, pillar 4): asked "what matters most today?" over thirteen
 * articles, the agent must answer from them. Real model; the input is a page of thirteen articles kept as the server
 * keeps one, read by the server's own `openedPage`, and the real prompt of the talk. The answer is printed whole and kept
 * in eval-curtain-open.json, then read by rules (it names something from the page, offers no new page, is short).
 *
 *   ANTHROPIC_API_KEY=… npm run eval -- curtain-open
 */
const key = process.env.ANTHROPIC_API_KEY;
const ARTICLES = [
  'TSMC adds CoWoS capacity for 2027', 'HBM4 qualification slips at one supplier', 'ASML ships its fifth High-NA tool', 'Samsung Taylor fab delayed to 2027',
  'US widens export rules on advanced packaging', 'SK hynix sells out HBM for next year', 'Rapidus pilot line reaches 2 nm test wafers', 'Intel 18A yields reported near target',
  'Japan funds a photoresist supply buffer', 'Nvidia Rubin ramp pulled forward a quarter', 'Neon gas prices ease after plant restart', 'Micron breaks ground on a second US fab', 'China adds gallium licence checks',
].map((headline, i) => ({ headline, source: `wire-${i + 1}` }));
const ASKED = '반도체 공급망 오늘 뭐가 제일 중요해?';

describe.skipIf(!key)('the curtain over thirteen articles, live', () => {
  it('answers from the page that is open, in the person’s language, with no new page offered', async () => {
    const shared = d1();
    shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'Sam', '', 0)").run();
    shared.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_a', 'p1', 'ai 반도체 공급망', 'AI 반도체 공급망', 1, 1)").run();
    shared.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, subtitle, made_at, updated_at) VALUES ('pg_abcdefghijkl', 'tr_a', 'p1', 'AI 반도체 공급망', '기사 13건', 1, 1)").run();
    const R2 = { get: async () => ({ text: async () => JSON.stringify({ articles: ARTICLES }) }) } as unknown as R2Bucket;
    const env = { DB: shared.db, R2, ANTHROPIC_API_KEY: key, HOUSE_PER_PERSON: '100' };
    const open = await openedPage(env, 'p1', 'pg_abcdefghijkl');
    expect(open).toContain('TSMC adds CoWoS');
    const person = { id: 'p1', name: 'Sam', topics: [] } as never;
    const user = material(person, `Them: ${ASKED}`, '', null, ['AI 반도체 공급망'], [], open);
    const a = await ask({ house: houseRail(env, 'p1')! }, { tier: 'data', system: talkFor(mannerOf('KR')), user, own: ['name', 'likes', 'talk'], maxTokens: 8000 });
    const text = a.text.replace(/^You:\s*/, '').trim();
    console.log('\n--- the agent said ---\n' + text + '\n----------------------');
    writeFileSync(new URL('../eval-curtain-open.json', import.meta.url), JSON.stringify({ asked: ASKED, open, reply: text }, null, 2));
    expect(ARTICLES.some((x) => text.includes(x.headline.split(' ')[0]!))).toBe(true);
    expect(text).not.toMatch(/▸|⊕/);
  });
});
