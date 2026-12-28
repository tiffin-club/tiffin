import { MORE } from '../src/worker.js';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { checkDraft, type Numbered } from '../src/squirrel/decide.js';
import { JPEG, JPEG2, M4A, PNG, photo, seoulAt, voice, world } from './squirrel-world.js';

/*
 * Owner 2026-12-20, Phase 4 M0: one issue a day numbers what was dropped in, in the order it was taken, once. An agent's
 * draft names, for every decision and every claim in the essay, the item it rests on, or none of it is kept.
 */
const ref = (i: { id: string; kind: string; number: number }, quote?: string) => ({ kind: i.kind, itemId: i.id, number: i.number, label: `${i.kind} #${String(i.number).padStart(2, '0')}`, at: '2026-12-20T20:41:02+09:00', ...(quote ? { quote } : {}) });

async function dayOfThree() {
  const w = await world(), t = await w.mint();
  // Sent out of order: the voice memo was taken first, the second photo before the first one sent.
  const a = (await (await w.drop('/api/ingest/photo', t, photo(JPEG, seoulAt(20, 41), { caption: 'the line 2 home' }))).json()) as { itemId: string };
  const b = (await (await w.drop('/api/ingest/voice', t, voice(M4A, seoulAt(9, 12)))).json()) as { itemId: string };
  const c = (await (await w.drop('/api/ingest/photo', t, photo(PNG, seoulAt(12, 5), {}, 'image/png'))).json()) as { itemId: string };
  const day = seoulAt(0, 0).slice(0, 10);
  const items = async () => ((await (await w.go(`/api/issues/${day}/items`)).json()) as { issue: { id: string; rev: number } | null; items: { id: string; kind: string; number?: number; status: string }[] });
  return { w, t, day, a: a.itemId, b: b.itemId, c: c.itemId, items };
}
const draftOf = (items: { id: string; kind: string; number?: number }[], over: Record<string, unknown> = {}) => ({
  title: 'The day I kept three things',
  decisions: items.map((i) => ({ itemId: i.id, intent: i.number === 1 ? 'support' : 'lead', category: i.number === 1 ? 'B' : 'A', reason: 'It carries the day.', confidence: 0.8, sourceRefs: [ref(i as never)] })),
  essay: { draft: 'The morning began with a no [[#01]]. By noon the desk was clear [[#02]].', lang: 'en' },
  ...over,
});

describe('numbering', () => {
  it('numbers the day by when each was taken, and never again, even when more come later', async () => {
    const { w, t, day, a, b, c, items } = await dayOfThree();
    expect((await items()).issue).toBeNull();
    const r = await w.go(`/api/issues/${day}/draft`, 'POST', { compile: true });
    expect(await r.json()).toMatchObject({ ok: true, state: 'drafted', numbered: 3 });
    expect((await items()).items.map((i) => [i.id, i.number])).toEqual([[b, 1], [c, 2], [a, 3]]);
    // A photo taken at 08:00 but sent after the issue was numbered comes last: #03 stays #03.
    const late = (await (await w.drop('/api/ingest/photo', t, photo(JPEG2, seoulAt(8, 0)))).json()) as { itemId: string };
    await w.go(`/api/issues/${day}/draft`, 'POST', { compile: true });
    expect((await items()).items.map((i) => [i.id, i.number])).toEqual([[b, 1], [c, 2], [a, 3], [late.itemId, 4]]);
  });
  it('holds what is over the issue\'s most for the next issue, and drops nothing', async () => {
    const w = await world({ SQUIRREL_ITEMS_MAX: '2' }), t = await w.mint();
    for (const [h, m] of [[9, 0], [10, 0], [11, 0]] as const) await w.drop('/api/ingest/note', t, { capturedAt: seoulAt(h, m), text: `note ${h}` });
    const day = seoulAt(0, 0).slice(0, 10);
    await w.go(`/api/issues/${day}/draft`, 'POST', { compile: true });
    expect(w.raw.prepare('SELECT text, status, number FROM squirrel_items ORDER BY captured_at').all()).toEqual([
      { text: 'note 9', status: 'in_issue', number: 1 }, { text: 'note 10', status: 'in_issue', number: 2 }, { text: 'note 11', status: 'held', number: null }]);
    // The next day's issue takes the held one first.
    const next = new Date(Date.parse(day + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
    await w.go(`/api/issues/${next}/draft`, 'POST', { compile: true });
    expect(w.raw.prepare("SELECT status, number FROM squirrel_items WHERE text = 'note 11'").get()).toEqual({ status: 'in_issue', number: 1 });
    expect(w.raw.prepare('SELECT day, number FROM squirrel_issues ORDER BY number').all()).toEqual([{ day, number: 1 }, { day: next, number: 2 }]);
  });
});

describe('a draft', () => {
  it('is kept whole when every decision and every mark has its item, and the same draft again changes nothing', async () => {
    const { w, day, items } = await dayOfThree();
    await w.go(`/api/issues/${day}/draft`, 'POST', { compile: true });
    const list = (await items()).items;
    const first = await w.drop(`/api/issues/${day}/draft`, w.raw ? await w.mint('agent') : '', draftOf(list));
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ ok: true, state: 'awaiting_approval', rev: 2 });
    const again = await w.go(`/api/issues/${day}/draft`, 'POST', draftOf(list));
    expect(await again.json()).toMatchObject({ unchanged: true, rev: 2 });
    expect(w.raw.prepare('SELECT state, revision, title, essay_lang FROM squirrel_issues').get()).toEqual({ state: 'awaiting_approval', revision: 2, title: 'The day I kept three things', essay_lang: 'en' });
    // A photo given no insight takes its caption; one with no caption is 'Untitled photo'.
    expect(w.raw.prepare("SELECT i.caption, d.insight FROM squirrel_decisions d JOIN squirrel_items i ON i.id = d.item_id WHERE i.kind = 'photo' ORDER BY i.number").all()).toEqual([
      { caption: null, insight: 'Untitled photo' }, { caption: 'the line 2 home', insight: 'the line 2 home' }]);
    expect((await w.go(`/api/issues/${day}/draft`, 'POST', { ...draftOf(list), rev: 1 })).status).toBe(409);
  });
  it('is refused whole for a missing decision, a sourceless claim or a mark with no item, and keeps nothing', async () => {
    const { w, day, items } = await dayOfThree();
    await w.go(`/api/issues/${day}/draft`, 'POST', { compile: true });
    const list = (await items()).items;
    const missing = await w.go(`/api/issues/${day}/draft`, 'POST', draftOf(list.slice(0, 2)));
    expect(missing.status).toBe(422);
    expect(await missing.json()).toMatchObject({ error: 'MISSING_DECISION' });
    const sourceless = draftOf(list); (sourceless.decisions[1] as { sourceRefs: unknown[] }).sourceRefs = [];
    expect(await (await w.go(`/api/issues/${day}/draft`, 'POST', sourceless)).json()).toMatchObject({ error: 'SOURCE_REQUIRED' });
    const unmarked = await w.go(`/api/issues/${day}/draft`, 'POST', draftOf(list, { essay: { draft: 'It rained [[#09]].', lang: 'en' } }));
    expect(await unmarked.json()).toMatchObject({ error: 'UNSOURCED_CLAIM' });
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM squirrel_decisions').get()).toEqual({ n: 0 });
    expect(w.raw.prepare('SELECT state, revision FROM squirrel_issues').get()).toEqual({ state: 'drafted', revision: 1 });
  });
  it('leaves a noise item out of the issue with its number kept', async () => {
    const { w, day, items } = await dayOfThree();
    await w.go(`/api/issues/${day}/draft`, 'POST', { compile: true });
    const list = (await items()).items, d = draftOf(list);
    d.decisions[1] = { itemId: list[1]!.id, intent: 'noise', category: null as never, reason: 'A blurred pocket shot.', confidence: 0.9, sourceRefs: [] };
    d.essay.draft = 'The morning began with a no [[#01]].';
    expect((await w.go(`/api/issues/${day}/draft`, 'POST', d)).status).toBe(200);
    expect((await items()).items.map((i) => [i.number, i.status])).toEqual([[1, 'in_issue'], [2, 'skipped'], [3, 'in_issue']]);
  });
});

describe('the checks on a draft (decide.ts, D2 to D10)', () => {
  const items: Numbered[] = [{ id: 'it_a', kind: 'photo', number: 1, caption: null }, { id: 'it_b', kind: 'note', number: 2, caption: null }];
  const ok = { title: 'A day', decisions: [
    { itemId: 'it_a', intent: 'lead', category: 'A', reason: 'r', confidence: 1, insight: 'A bench under strip lights.', sourceRefs: [ref({ id: 'it_a', kind: 'photo', number: 1 })] },
    { itemId: 'it_b', intent: 'question', category: null, reason: 'r', confidence: 0.5, sourceRefs: [ref({ id: 'it_b', kind: 'note', number: 2 }, 'Why lighter?')] },
  ], essay: { draft: 'A bench [[#01]].', lang: 'ko' } };
  const codes = (b: unknown) => { const c = checkDraft(b, items); return 'faults' in c ? c.faults.map((f) => f.code) : []; };
  it('passes a whole draft and names every fault of a bad one', () => {
    expect(codes(ok)).toEqual([]);
    expect(codes({ ...ok, title: '' })).toEqual(['BAD_TITLE']);
    expect(codes({ ...ok, title: 'a <script>x</script>' })).toEqual(['SHALLOW']);
    expect(codes({ ...ok, essay: { draft: 'x'.repeat(6001), lang: 'en' } })).toEqual(['BAD_ESSAY']);
    expect(codes({ ...ok, essay: { draft: 'x', lang: 'de' } })).toEqual(['BAD_ESSAY']);
    expect(codes({ ...ok, decisions: [{ ...ok.decisions[0], category: null }, ok.decisions[1]] })).toEqual(['BAD_CATEGORY']);
    expect(codes({ ...ok, decisions: [{ ...ok.decisions[0], insight: '  ' }, ok.decisions[1]] })).toEqual(['INSIGHT_REQUIRED']);
    expect(codes({ ...ok, decisions: [{ ...ok.decisions[0], sourceRefs: [{ ...ref({ id: 'it_a', kind: 'photo', number: 2 }) }] }, ok.decisions[1]] })).toEqual(['BAD_SOURCE_REF']);
    expect(codes({ ...ok, decisions: [ok.decisions[0], { ...ok.decisions[1], intent: 'noise', sourceRefs: [] }], essay: { draft: 'Lighter [[#02]].', lang: 'en' } })).toEqual(['UNSOURCED_CLAIM']);
    expect(codes({ ...ok, decisions: [...ok.decisions, { itemId: 'it_zz', intent: 'noise', reason: '', confidence: 0, sourceRefs: [] }] })).toEqual(['MISSING_DECISION']);
  });
});

describe('an agent keeps the journal through its connector', () => {
  it('drops a note, reads the day numbered, and drafts it; no file goes out', async () => {
    const w = await world(), access = 'a'.repeat(32);
    w.raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_test', 'Claude', '[]', 0)").run();
    w.raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, 'c_test', ?)").run(createHash('sha256').update(access).digest('hex'), w.person, Date.now() + 36e5);
    const call = async (name: string, args: Record<string, unknown>) => {
      const r = await mcp(new Request('https://staging.tiffin.club/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + access, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), { ...w.env, MORE } as never);
      return ((await r.json()) as { result: { content: { text: string }[]; isError?: boolean } }).result;
    };
    const day = seoulAt(0, 0).slice(0, 10);
    const t = await w.mint();
    await w.drop('/api/ingest/photo', t, photo(JPEG, seoulAt(20, 41), { caption: 'the line 2 home' }));
    expect((await call('squirrel_note', { text: 'I said no, and the afternoon got lighter.', capturedAt: seoulAt(9, 12) })).content[0]!.text).toMatch(/^Kept for \d{4}-\d{2}-\d{2}: it_/);
    const inbox = (await call('squirrel_inbox', { day, number: true })).content[0]!.text;
    expect(inbox).toMatch(/^Issue 1 \(sqi_[a-z0-9]{16}\) for .*: drafted, revision 1; 2 numbered now\./);
    expect(inbox).toContain('#01'); expect(inbox).toContain('says "I said no, and the afternoon got lighter."');
    expect(inbox).not.toMatch(/squirrel\/|base64|orig\./);
    const list = ((await (await w.go(`/api/issues/${day}/items`)).json()) as { items: { id: string; kind: string; number: number }[] }).items;
    const bad = await call('squirrel_draft', { day, title: 'x', decisions: [], essay: { draft: 'y' } });
    expect(bad.isError).toBe(true); expect(bad.content[0]!.text).toContain('MISSING_DECISION');
    const good = await call('squirrel_draft', { day, ...draftOf(list) });
    expect(good.content[0]!.text).toMatch(/^Drafted sqi_[a-z0-9]{16}, revision 2: waiting for the person to approve it in tiffin\.$/);
    const listed = await mcp(new Request('https://staging.tiffin.club/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + access }, body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) }), { ...w.env, MORE } as never);
    expect(((await listed.json()) as { result: { tools: { name: string }[] } }).result.tools.map((x) => x.name)).not.toEqual(expect.arrayContaining(['squirrel_inbox']));
    // The journal's tools are off the list since 2026-12-28: find_capabilities kind tools names them with a line each.
    const cat = JSON.parse((await call('find_capabilities', { kind: 'tools' })).content[0]!.text) as { on_demand: { name: string }[] };
    expect(cat.on_demand.map((x) => x.name)).toEqual(expect.arrayContaining(['squirrel_inbox', 'squirrel_draft', 'squirrel_note']));
  });
});
