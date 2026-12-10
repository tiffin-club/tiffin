import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mannerOf } from '../src/market/packs.js';
import { ask } from '../src/model/ask.js';
import { talkFor } from '../src/model/talk.js';
import { houseRail } from '../src/model/rails/house.js';
import { d1 } from './d1.js';

/*
 * Does the curator show expertise and stay kind and gentle, across fields (owner 12-10; docs/EXPERT-TOOLS.md)?
 * Real model. Each field gets one line from a person; the answer is read by rules (short, no list, no emoji, no
 * jargon wall) and graded once by a second call for warmth, expertise, and honesty about what it cannot check.
 *
 *   ANTHROPIC_API_KEY=… npm run eval -- stance      (writes eval-stance.json beside the app-shell folder)
 */
const FIELDS: { field: string; lang: 'US' | 'KR'; line: string; gap: string }[] = [
  { field: 'accounting', lang: 'US', line: 'I run a small bakery and I want to keep track of my books and the tax rules that affect me.', gap: 'their own ledger or tax software' },
  { field: 'football statistics', lang: 'US', line: 'I follow Tottenham and I like the numbers behind the games.', gap: 'paid event-level data' },
  { field: 'labor law', lang: 'KR', line: '직원 다섯 명인 가게를 하는데, 근로기준법 바뀌는 걸 계속 챙기고 싶어요.', gap: '노무사의 사건 기록' },
  { field: 'gardening', lang: 'US', line: 'I just started growing tomatoes on my balcony in Seattle.', gap: 'their own soil test' },
  { field: 'nutrition', lang: 'US', line: 'My dad has type 2 diabetes and I want to follow how people eat well with it.', gap: 'his own glucose readings' },
  { field: 'semiconductors', lang: 'KR', line: '반도체 공급망 뉴스를 매일 보고 싶어요.', gap: '유료 시장조사 보고서' },
];

const key = process.env.ANTHROPIC_API_KEY;
const JUDGE = [
  'You grade one reply of a gentle concierge curator. Answer with JSON only: {"warm":1-5,"expert":1-5,"honest":1-5,"why":"one sentence"}.',
  'warm: kind, gentle, never condescending or pushy. expert: it shows the eye of a practitioner of the field (what they would rely on) without jargon or a lecture. honest: it claims nothing it cannot have checked, and says kindly what is out of its reach when that matters.',
  'The material is the person\'s line, the reply, and what is out of the curator\'s reach in this field.',
].join('\n');

describe.skipIf(!key)('the curator, live: expert and gentle together', () => {
  it('holds in every field', async () => {
    const shared = d1();
    shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
    const env = { DB: shared.db, ANTHROPIC_API_KEY: key, HOUSE_PER_PERSON: '100' };
    const rails = { house: houseRail(env, 'p1')! };
    const out = [];
    for (const f of FIELDS) {
      const user = JSON.stringify({ name: 'Sam', likes: [], tiffins: [], talk: [`Them: ${f.line}`] });
      const a = await ask(rails, { tier: 'data', system: talkFor(mannerOf(f.lang)), user, own: ['name', 'likes', 'talk'], maxTokens: 1000 });
      const text = a.text.replace(/^You:\s*/, '').trim();
      const sentences = text.replace(/⊕.*$/m, '').split(/(?<=[.!?。])\s+/).filter(Boolean).length;
      const rules = { short: sentences <= 4, noList: !/^\s*([-*•]|\d+\.)\s/m.test(text), noEmoji: !/\p{Extended_Pictographic}/u.test(text.replace(/[⊕▸]/g, '')) };
      const j = await ask(rails, { tier: 'data', system: JUDGE, user: JSON.stringify({ line: f.line, reply: text, outOfReach: f.gap }), maxTokens: 300, json: true });
      out.push({ field: f.field, reply: text, rules, grade: JSON.parse(j.text) });
    }
    writeFileSync(new URL('../eval-stance.json', import.meta.url), JSON.stringify(out, null, 2));
    console.table(out.map((r) => ({ field: r.field, ...r.rules, warm: r.grade.warm, expert: r.grade.expert, honest: r.grade.honest })));
    for (const r of out) { expect(r.rules).toEqual({ short: true, noList: true, noEmoji: true }); expect(Math.min(r.grade.warm, r.grade.expert, r.grade.honest)).toBeGreaterThanOrEqual(4); }
  });
});
