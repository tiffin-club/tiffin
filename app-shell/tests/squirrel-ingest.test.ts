import { describe, expect, it } from 'vitest';
import { sniff } from '../src/squirrel/ingest.js';
import { HEIC, JPEG, JPEG2, M4A, PNG, photo, seoulAt, voice, world } from './squirrel-world.js';

/*
 * Owner 2026-12-20, Phase 4 M0: a shortcut, a vault script or an agent drops photos, notes and memos into a person's
 * private journal with a token of their own. Kept once, checked by their bytes, never named by whom they are for.
 */
describe('ingest tokens', () => {
  it('are shown once, kept as a hash, listed without the token, and stopped for good', async () => {
    const w = await world();
    const r = await w.go('/api/ingest/tokens', 'POST', { name: 'iPhone 20:40 shortcut' });
    expect(r.status).toBe(201);
    const made = (await r.json()) as { id: string; token: string };
    expect(made.token).toMatch(/^tf_ing_[A-Za-z0-9_-]{43}$/);
    expect(JSON.stringify(w.raw.prepare('SELECT * FROM ingest_tokens').all())).not.toContain(made.token);
    const listed = (await (await w.go('/api/ingest/tokens')).json()) as { tokens: { id: string; name: string; lastSeenAt: number | null }[] };
    expect(listed.tokens).toEqual([{ id: made.id, name: 'iPhone 20:40 shortcut', createdAt: expect.any(Number), lastSeenAt: null }]);
    expect((await w.drop('/api/ingest/note', made.token, { capturedAt: seoulAt(9, 0), text: 'a line' })).status).toBe(201);
    expect(((await (await w.go('/api/ingest/tokens')).json()) as { tokens: { lastSeenAt: number | null }[] }).tokens[0]!.lastSeenAt).toEqual(expect.any(Number));
    await w.go('/api/ingest/tokens', 'DELETE', { id: made.id });
    const gone = await w.drop('/api/ingest/note', made.token, { capturedAt: seoulAt(9, 1), text: 'another' });
    expect(gone.status).toBe(401);
    expect(await gone.json()).toEqual({ error: 'BAD_TOKEN' });
  });
  it('are five at most, minted only from the app, and a drop with no token or a made-up one is refused alike', async () => {
    const w = await world();
    for (let i = 0; i < 5; i++) await w.mint('t' + i);
    expect((await w.go('/api/ingest/tokens', 'POST', { name: 'sixth' })).status).toBe(409);
    expect((await w.go('/api/ingest/tokens', 'POST', { name: 'x' }, { 'x-tiffin': '' })).status).toBe(403);
    expect((await w.drop('/api/ingest/note', 'tf_ing_' + 'A'.repeat(43), { capturedAt: seoulAt(9, 0), text: 'x' })).status).toBe(401);
  });
});

describe('a photo', () => {
  it('is kept in R2 under the person, in its Seoul day, and the same photo again is the same item', async () => {
    const w = await world(), t = await w.mint();
    const r = await w.drop('/api/ingest/photo', t, photo(JPEG, seoulAt(20, 41), { idem: 'u-1', caption: 'the line 2 home' }));
    expect(r.status).toBe(201);
    const got = (await r.json()) as { itemId: string; replay: boolean };
    expect(got.replay).toBe(false);
    expect([...w.bucket.kept.keys()]).toEqual([`squirrel/${w.person}/items/${got.itemId}/orig.jpg`]);
    expect(w.raw.prepare('SELECT day, kind, source, caption, status FROM squirrel_items').get()).toEqual({ day: seoulAt(0, 0).slice(0, 10), kind: 'photo', source: 'shortcut_photo', caption: 'the line 2 home', status: 'new' });
    // The shortcut sends it twice, by its idem or by its bytes: one item.
    const again = await w.drop('/api/ingest/photo', t, photo(JPEG, seoulAt(20, 41), { idem: 'u-1' }));
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({ itemId: got.itemId, replay: true });
    expect((await (await w.drop('/api/ingest/photo', t, photo(JPEG, seoulAt(20, 42), { idem: 'u-2' }))).json() as { itemId: string }).itemId).toBe(got.itemId);
    expect(w.bucket.kept.size).toBe(1);
  });
  it('is refused when its bytes say otherwise, when it is HEIC, too big, or has no time', async () => {
    const w = await world(), t = await w.mint();
    expect((await w.drop('/api/ingest/photo', t, photo(PNG, seoulAt(20, 41), {}, 'image/jpeg'))).status).toBe(400);
    const heic = await w.drop('/api/ingest/photo', t, photo(HEIC, seoulAt(20, 41), {}, 'image/heic'));
    expect(heic.status).toBe(415);
    expect(await heic.json()).toEqual({ error: 'UNSUPPORTED_MEDIA' });
    expect((await w.drop('/api/ingest/photo', t, photo(JPEG, 'yesterday'))).status).toBe(400);
    expect((await w.drop('/api/ingest/photo', t, { capturedAt: seoulAt(20, 41), photo: { base64: 'A'.repeat(15 * 1024 * 1024), type: 'image/jpeg' } })).status).toBe(413);
    expect((await w.drop('/api/ingest/photo', t, photo(JPEG, seoulAt(20, 41), { personId: 'p_someone' }))).status).toBe(400);
    expect((await w.drop('/api/ingest/photo', t, '{not json')).status).toBe(400);
    expect(w.bucket.kept.size).toBe(0);
  });
  it('comes as a multipart form too, as a shortcut may send it', async () => {
    const w = await world(), t = await w.mint(), form = new FormData();
    form.set('photo', new File([JPEG2], 'IMG_1234.JPG', { type: 'image/jpeg' }));
    form.set('capturedAt', seoulAt(20, 40)); form.set('caption', 'desk');
    const r = await w.drop('/api/ingest/photo', t, form);
    expect(r.status).toBe(201);
    expect(w.raw.prepare('SELECT media_type, media_bytes, caption FROM squirrel_items').get()).toEqual({ media_type: 'image/jpeg', media_bytes: 64, caption: 'desk' });
  });
});

describe('a note, a vault document and a voice memo', () => {
  it('keeps a note of 4000 characters at most, and a vault document with a path inside the vault', async () => {
    const w = await world(), t = await w.mint();
    expect((await w.drop('/api/ingest/note', t, { source: 'shortcut_note', capturedAt: seoulAt(9, 12), text: 'I said no, and the afternoon got lighter.' })).status).toBe(201);
    expect((await w.drop('/api/ingest/note', t, { capturedAt: seoulAt(9, 13), text: 'x'.repeat(4001) })).status).toBe(422);
    expect((await w.drop('/api/ingest/note', t, { capturedAt: seoulAt(9, 13), text: '   ' })).status).toBe(422);
    const doc = await w.drop('/api/ingest/note', t, { source: 'vault', capturedAt: seoulAt(23, 0), path: 'Daily/today.md', text: '# Today\n' + 'y'.repeat(9000) });
    expect(await doc.json()).toMatchObject({ kind: 'doc', replay: false });
    for (const path of ['/Users/k/vault/a.md', '../secrets.md', 'C:\\vault\\a.md', 'a/../../b.md'])
      expect((await w.drop('/api/ingest/note', t, { source: 'vault', capturedAt: seoulAt(23, 0), path, text: 'z' })).status).toBe(422);
  });
  it('keeps a voice memo as it came, waiting for words, and refuses one over three minutes', async () => {
    const w = await world(), t = await w.mint();
    const r = await w.drop('/api/ingest/voice', t, voice(M4A, seoulAt(9, 12), { ms: 12000 }));
    expect(r.status).toBe(202);
    const got = (await r.json()) as { itemId: string; status: string };
    expect(got.status).toBe('new');
    expect(w.raw.prepare('SELECT kind, status, error, media_key FROM squirrel_items').get()).toEqual({ kind: 'voice', status: 'new', error: 'STT_OFF', media_key: `squirrel/${w.person}/items/${got.itemId}/orig.m4a` });
    expect((await w.drop('/api/ingest/voice', t, voice(M4A, seoulAt(9, 13), { ms: 181000 }))).status).toBe(413);
    expect((await w.drop('/api/ingest/voice', t, voice(JPEG, seoulAt(9, 13)))).status).toBe(415);
  });
  it('stops at the day\'s most, counting what is new and not what is sent again', async () => {
    const w = await world({ INGEST_DAY_MAX: '2' }), t = await w.mint();
    expect((await w.drop('/api/ingest/note', t, { capturedAt: seoulAt(9, 0), text: 'one' })).status).toBe(201);
    expect((await w.drop('/api/ingest/note', t, { capturedAt: seoulAt(9, 0), text: 'one' })).status).toBe(200);
    expect((await w.drop('/api/ingest/note', t, { capturedAt: seoulAt(9, 1), text: 'two' })).status).toBe(201);
    const over = await w.drop('/api/ingest/note', t, { capturedAt: seoulAt(9, 2), text: 'three' });
    expect(over.status).toBe(429);
    expect(await over.json()).toEqual({ error: 'INGEST_LIMIT' });
  });
  it('reads its bytes, not its name', () => {
    expect(sniff(JPEG)).toBe('image/jpeg');
    expect(sniff(PNG)).toBe('image/png');
    expect(sniff(HEIC)).toBe('heic');
    expect(sniff(M4A)).toBe('audio/mp4');
    expect(sniff(new TextEncoder().encode('OggS....'))).toBe('audio/ogg');
    expect(sniff(new TextEncoder().encode('<html>'))).toBeNull();
  });
});

describe('what a person dropped in goes with their account', () => {
  it('leaves no file and no row once they delete it', async () => {
    const w = await world(), t = await w.mint();
    await w.drop('/api/ingest/photo', t, photo(JPEG, seoulAt(20, 41)));
    await w.drop('/api/ingest/note', t, { capturedAt: seoulAt(9, 0), text: 'one' });
    expect((await w.go('/api/delete', 'POST', {})).status).toBe(200);
    expect(w.bucket.kept.size).toBe(0);
    for (const table of ['squirrel_items', 'ingest_tokens', 'squirrel_issues']) expect(w.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()).toEqual({ n: 0 });
  });
});
