import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PREMADE_VOICE, costLoadOf, spokenOf, trimEssay, voiceIdOf, voiceMakerOf, whyOf } from '../src/squirrel/voice.js';
import { JPEG, photo, seoulAt, world } from './squirrel-world.js';

/*
 * Owner 2026-12-20, Phase 4 M1: the person's approval is the only way to the voice. Before it, no call to ElevenLabs is
 * made however often the essay changes; after it, one call, kept in R2 by what was said, and the same words again are free.
 */
const MP3 = (() => { const b = new Uint8Array(16_000); b.set([0x49, 0x44, 0x33]); return b; })();
type Call = { url: string; body: unknown };
function eleven(answer: () => Response = () => new Response(MP3, { headers: { 'content-type': 'audio/mpeg' } })) {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (String(url).includes('/v2/voices')) return Response.json({ voices: [{ voice_id: 'v_zed', name: 'Zed' }, { voice_id: 'v_ana', name: 'Ana' }] });
    calls.push({ url: String(url), body: JSON.parse(String(init?.body ?? 'null')) });
    return answer();
  });
  return calls;
}
afterEach(() => { vi.unstubAllGlobals(); });

async function drafted(extra: Record<string, string> = {}) {
  const w = await world({ ELEVENLABS_API_KEY: 'k', ...extra }), t = await w.mint();
  await w.drop('/api/ingest/photo', t, photo(JPEG, seoulAt(20, 41), { caption: 'the line 2 home' }));
  await w.drop('/api/ingest/note', t, { capturedAt: seoulAt(9, 12), text: 'I said no, and the afternoon got lighter.' });
  const day = seoulAt(0, 0).slice(0, 10);
  await w.go(`/api/issues/${day}/draft`, 'POST', { compile: true });
  const list = ((await (await w.go(`/api/issues/${day}/items`)).json()) as { issue: { id: string }; items: { id: string; kind: string; number: number }[] });
  const ref = (i: { id: string; kind: string; number: number }) => [{ kind: i.kind, itemId: i.id, number: i.number, label: `${i.kind} #0${i.number}`, at: seoulAt(9, 0) }];
  const r = await w.drop(`/api/issues/${day}/draft`, t, { title: 'The day I kept two things', decisions: list.items.map((i) => ({ itemId: i.id, intent: 'lead', category: 'A', reason: 'r', confidence: 1, sourceRefs: ref(i) })), essay: { draft: 'I said no in the morning [[#01]]. The ride home was quiet [[#02]].', lang: 'en' } });
  expect(r.status).toBe(200);
  const id = list.issue.id;
  let n = 0;
  const cmd = async (op: string, more: Record<string, unknown> = {}, rev?: number) => {
    const cur = ((await (await w.go(`/api/issues/${id}`)).json()) as { revision: number }).revision;
    return w.go(`/api/issues/${id}/command`, 'POST', { op, cid: `c${++n}`, rev: rev ?? cur, ...more });
  };
  return { w, id, cmd, items: list.items };
}

describe('the voice waits for the person', () => {
  it('is never asked for while the essay is drafted, sorted and edited, however often', async () => {
    const calls = eleven(), { w, cmd, items, id } = await drafted();
    await cmd('essay.save', { text: 'I said no [[#01]].' });
    await cmd('triage.set', { itemId: items[1]!.id, category: 'B' });
    await cmd('essay.save', { text: 'I said no, and it was lighter [[#01]].' });
    expect(calls).toEqual([]);
    const issue = (await (await w.go(`/api/issues/${id}`)).json()) as { state: string; revision: number; items: { category: string; humanCorrected: boolean }[]; costEstimateUsd: number };
    expect(issue.state).toBe('awaiting_approval');
    expect(issue.items[1]).toMatchObject({ category: 'B', humanCorrected: true });
    expect(issue.costEstimateUsd).toBeGreaterThan(0);
  });
  it('is made once on approval, kept in R2, played to its owner alone, by range too', async () => {
    const calls = eleven(), { w, cmd, id } = await drafted();
    const r = await cmd('issue.approve', { text: 'I said no in the morning [[#01]]. The ride home was quiet [[#02]].' });
    expect(r.status).toBe(200);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('https://api.elevenlabs.io/v1/text-to-speech/v_ana?output_format=mp3_44100_128');
    expect(calls[0]!.body).toEqual({ text: 'I said no in the morning. The ride home was quiet.', model_id: 'eleven_flash_v2_5', language_code: 'en' });
    const issue = (await (await w.go(`/api/issues/${id}`)).json()) as { state: string; audio: { url: string; durationSec: number; voiceId: string }; costActualUsd: number };
    expect(issue.state).toBe('ready');
    expect(issue.audio.voiceId).toBe('v_ana');
    expect(issue.audio.url).toMatch(new RegExp(`^/api/issues/${id}/audio\\?v=[0-9a-f]{16}$`));
    expect(issue.costActualUsd).toBeGreaterThan(0);
    const whole = await w.go(issue.audio.url);
    expect(whole.status).toBe(200);
    expect(whole.headers.get('content-type')).toBe('audio/mpeg');
    expect(whole.headers.get('cache-control')).toBe('private, max-age=31536000, immutable');
    const part = await w.go(issue.audio.url, 'GET', undefined, { range: 'bytes=0-99' });
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe(`bytes 0-99/${MP3.length}`);
    expect((await part.arrayBuffer()).byteLength).toBe(100);
    expect((await w.go(issue.audio.url.replace(/v=.*/, 'v=0000000000000000'))).status).toBe(404);
    // Anyone with the address but not the owner's session gets nothing.
    expect((await (await import('../src/squirrel/routes.js')).squirrel(new Request('https://staging.tiffin.club' + issue.audio.url), w.env))!.status).toBe(404);
    const log = w.raw.prepare('SELECT op, actor FROM squirrel_events ORDER BY n').all();
    expect(log).toEqual([{ op: 'compile', actor: 'worker' }, { op: 'draft', actor: 'agent' }, { op: 'issue.approve', actor: 'person' }, { op: 'tts.ready', actor: 'worker' }]);
  });
  it('speaks the same words again for nothing, after a reopen and a second approval', async () => {
    const calls = eleven(), { w, cmd, id } = await drafted();
    await cmd('issue.approve');
    await cmd('issue.reopen');
    const again = await cmd('issue.approve');
    expect(await again.json()).toMatchObject({ ok: true, cached: true, state: 'ready' });
    expect(calls).toHaveLength(1);
    expect(w.raw.prepare("SELECT SUM(n) AS n FROM spend WHERE key LIKE 'tts:%'").get()).toEqual({ n: 1 });
    expect(((await (await w.go(`/api/issues/${id}`)).json()) as { state: string }).state).toBe('ready');
  });
});

describe('approving is guarded', () => {
  it('refuses a stale revision with the issue as it is, and answers a command sent twice once', async () => {
    eleven();
    const { w, id, items } = await drafted();
    const stale = await w.go(`/api/issues/${id}/command`, 'POST', { op: 'triage.set', cid: 'x1', rev: 1, itemId: items[0]!.id, category: 'C' });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ ok: false, error: 'STALE', rev: 2, issue: { revision: 2 } });
    const first = await w.go(`/api/issues/${id}/command`, 'POST', { op: 'triage.set', cid: 'x2', rev: 2, itemId: items[0]!.id, category: 'C' });
    expect(first.status).toBe(200);
    const twice = await w.go(`/api/issues/${id}/command`, 'POST', { op: 'triage.set', cid: 'x2', rev: 2, itemId: items[0]!.id, category: 'C' });
    expect(await twice.json()).toMatchObject({ ok: true, replay: true, rev: 3 });
    expect((await w.go(`/api/issues/${id}/command`, 'POST', { op: 'triage.set', cid: 'x3', rev: 3, itemId: items[0]!.id, category: 'B' }, { 'x-tiffin': '' })).status).toBe(403);
  });
  it('is off with no money this month, and a long essay waits for a trim at a sentence end', async () => {
    const calls = eleven();
    const off = await drafted({ TTS_MONTH_MICROS: '0' });
    const r = await off.cmd('issue.approve');
    expect(r.status).toBe(402);
    expect(await r.json()).toMatchObject({ error: 'BUDGET_OFF', tier: 'off' });
    const low = await drafted({ TTS_MONTH_MICROS: '1000' });
    low.w.raw.prepare("INSERT INTO spend (key, day, n) VALUES (?, ?, 700)").run('tts_usd:' + low.w.person, new Date().toISOString().slice(0, 7));
    const long = 'A sentence about the day. '.repeat(50).trim() + ' [[#01]]';
    const over = await low.cmd('issue.approve', { text: long });
    expect(over.status).toBe(422);
    expect(await over.json()).toMatchObject({ error: 'OVER_LENGTH', tier: 'trim', maxChars: 1050 });
    const cut = await low.cmd('issue.approve', { text: long, trim: true });
    expect(cut.status).toBe(200);
    const spoken = calls.at(-1)!.body as { text: string };
    expect(spoken.text.length).toBeLessThanOrEqual(1050);
    expect(spoken.text.endsWith('day.')).toBe(true);
  });
  it('leaves the issue failed, readable as text, when the provider refuses for quota', async () => {
    eleven(() => new Response('{"detail":{"status":"quota_exceeded"}}', { status: 401 }));
    const { w, cmd, id } = await drafted();
    await cmd('issue.approve');
    expect(((await (await w.go(`/api/issues/${id}`)).json()) as { state: string; audio: { state: string; error: string } }).audio).toMatchObject({ state: 'failed', error: 'VOICE_QUOTA · quota_exceeded' });
    eleven(() => new Response('{"detail":{"status":"quota_exceeded"}}', { status: 429 }));
    await cmd('issue.approve');
    expect(((await (await w.go(`/api/issues/${id}`)).json()) as { audio: { error: string } }).audio.error).toBe('VOICE_QUOTA');
  });
});

describe('a person who writes their own issue', () => {
  it('sorts items no agent decided, writes the essay, and approves it', async () => {
    const calls = eleven(), w = await world({ ELEVENLABS_API_KEY: 'k' }), t = await w.mint();
    await w.drop('/api/ingest/note', t, { capturedAt: seoulAt(9, 12), text: 'A walk by the river.' });
    const day = seoulAt(0, 0).slice(0, 10);
    const c = (await (await w.go(`/api/issues/${day}/draft`, 'POST', { compile: true })).json()) as { issueId: string };
    const items = ((await (await w.go(`/api/issues/${day}/items`)).json()) as { items: { id: string }[] }).items;
    let rev = 1;
    const go = async (body: Record<string, unknown>) => { const r = await w.go(`/api/issues/${c.issueId}/command`, 'POST', { ...body, cid: 'p' + rev, rev }); const j = (await r.json()) as { rev: number }; rev = j.rev ?? rev; return r; };
    expect((await go({ op: 'issue.approve' })).status).toBe(409);
    expect((await go({ op: 'triage.set', itemId: items[0]!.id, category: 'A' })).status).toBe(200);
    expect((await go({ op: 'essay.save', title: 'River', text: 'I walked by the river [[#01]].' })).status).toBe(200);
    expect((await go({ op: 'issue.approve' })).status).toBe(200);
    expect(calls).toHaveLength(1);
    expect(w.raw.prepare('SELECT state, title, essay_draft FROM squirrel_issues').get()).toEqual({ state: 'ready', title: 'River', essay_draft: 'I walked by the river [[#01]].' });
    const ev = (await (await w.go(`/api/issues/${c.issueId}/events?after=0`)).json()) as { events: { op: string }[]; cursor: string };
    expect(ev.events.map((e) => e.op)).toEqual(['compile', 'triage.set', 'essay.save', 'issue.approve', 'tts.ready']);
    expect(((await (await w.go(`/api/issues/${c.issueId}/events?after=${ev.cursor}`)).json()) as { events: unknown[] }).events).toEqual([]);
  });
});

describe('the voice it speaks with', () => {
  // Staging, 2026-12-20: the owner's key was made for speech, so listing the voices was refused and approving failed silently.
  it('is the provider\'s premade voice when the key may not list voices, and the one set when there is one', async () => {
    const no = (async () => new Response('{}', { status: 401 })) as unknown as typeof fetch;
    expect(await voiceIdOf({ ELEVENLABS_API_KEY: 'k' }, no)).toBe(PREMADE_VOICE);
    expect(await voiceIdOf({ ELEVENLABS_API_KEY: 'k', TTS_VOICE_ID: 'v_mine' }, no)).toBe('v_mine');
    expect(await voiceIdOf({}, no)).toBeNull();
  });
  // Staging, 2026-12-20: the provider refused the speech with 401; its own reason says what to change on the key.
  it('keeps the provider\'s own short reason beside a refusal, and nothing it did not name', async () => {
    const say = (status: number, body: string) => (async () => new Response(body, { status })) as unknown as typeof fetch;
    const make = (g: typeof fetch) => voiceMakerOf({ ELEVENLABS_API_KEY: 'k' }, g)!({ text: 'hi', voiceId: 'v', model: 'eleven_flash_v2_5' });
    expect(await make(say(401, JSON.stringify({ detail: { status: 'missing_permissions', message: 'The API key you used is missing the permission text_to_speech' } })))).toEqual({ error: 'VOICE_AUTH', why: 'missing_permissions' });
    expect(await make(say(401, JSON.stringify({ detail: { status: 'quota_exceeded' } })))).toEqual({ error: 'VOICE_QUOTA', why: 'quota_exceeded' });
    expect(await make(say(403, 'nope'))).toEqual({ error: 'VOICE_AUTH' });
    expect(whyOf(JSON.stringify({ detail: { status: '<b>x</b>' } }))).toBeUndefined();
  });
  it('the journal shows why an ask was refused, beside the estimate, and draws the page again', () => {
    const page = readFileSync(new URL('../src/squirrel/page.ts', import.meta.url), 'utf8');
    expect(page).toContain("said = String(e && e.message || e || 'FAILED').slice(0, 40); failed(e);");
    expect(page).toContain("(said || D.audio.error ?");
  });
});

describe('the sums', () => {
  it('tiers the month by what is left, trims at a sentence, and speaks no marks', () => {
    expect([costLoadOf(100, 0), costLoadOf(100, 61), costLoadOf(100, 86), costLoadOf(100, 100), costLoadOf(0, 0)]).toEqual(['full', 'trim', 'brief', 'off', 'off']);
    expect(trimEssay('One two. Three four. Five six.', 20)).toEqual({ text: 'One two. Three four.', sentences: 2 });
    expect(spokenOf('A walk [[#01]]. Home [[#12]].')).toBe('A walk. Home.');
  });
});
