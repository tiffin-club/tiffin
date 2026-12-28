import { describe, expect, it } from 'vitest';
import { erasePage } from '../src/page/bundle.js';
import { BOX } from '../src/tongue/hear.js';
import { CALLS_A_DAY, HOLD_MS, isWords, sendWords, wordsAt, wordsDue } from '../src/tongue/keep.js';
import { ENGINE } from '../src/tongue/translate.js';
import worker from '../src/core.js';
import { HTML, NOW, world, put } from './tongue-world.js';

/*
 * A work's translations, kept beside it (src/tongue/keep.ts): made once in each tongue somebody opens it in, only of what is new when
 * it changes, never of a work in its owner's Mine alone, and gone with the page.
 */
describe('the translations of a work', () => {
  it('are made of a work in the tongue it is opened in, once, and in no other', async () => {
    const w = world(); w.page('pg_a', { lounge: true });
    expect([await w.make('pg_a'), await wordsDue(w.env, NOW), w.calls, w.heard, w.row('pg_a')]).toEqual(['idle', [], [], [], undefined]);
    expect(await w.make('pg_a', 'ja')).toBe('ready');
    expect(w.heard).toEqual([BOX]);
    expect(w.dictionary('pg_a', 'ja')).toEqual({ '해녀의 한 숨': put('Ja', '해녀의 한 숨'), '다시 시작': put('Ja', '다시 시작'), LISTEN: put('Ja', 'LISTEN'), '깊이 {0} m': put('Ja', '깊이 {0} m'), '남은 숨': put('Ja', '남은 숨') });
    // Its files' words first, then what only playing it told.
    expect(w.calls.map((c) => [c.into, c.words])).toEqual([['Japanese', ['해녀의 한 숨', '다시 시작', 'LISTEN', '남은 숨']], ['Japanese', ['깊이 {0} m']]]);
    const r = w.row('pg_a')!;
    expect([r.state, r.version, r.engine, r.goes, r.next_at, r.asked]).toEqual(['ready', 1, ENGINE, 0, null, '[]']);
    expect(JSON.parse(r.made)).toEqual({ ja: { n: 5, title: put('Ja', '해녀의 한 숨') } });
    expect([await w.make('pg_a', 'ja'), w.calls.length, w.heard.length]).toEqual(['idle', 2, 1]);
    // Its own tongue asks for nothing; another is made when somebody opens it in that one, without playing the work again.
    expect([await w.make('pg_a', 'ko'), w.calls.length, w.dictionary('pg_a', 'ko')]).toEqual(['ready', 2, null]);
    expect([await w.make('pg_a', 'en'), w.calls.length, w.heard.length]).toEqual(['ready', 3, 1]);
    expect(Object.keys(w.dictionary('pg_a', 'en')!)).not.toContain('LISTEN');
  });

  it('are never made of a work nobody else can open, and its words go nowhere', async () => {
    const w = world(); w.page('pg_mine', { link: 0 }); w.page('pg_link'); w.page('pg_gone', { lounge: true });
    w.raw.prepare("UPDATE pages SET deleted_at = 1 WHERE id = 'pg_gone'").run();
    for (const [id, to] of [['pg_mine', undefined], ['pg_mine', 'ja'], ['pg_link', undefined], ['pg_gone', 'ja'], ['pg_none', 'ja']] as const) expect(await w.make(id, to), id).toBe('idle');
    expect([w.calls, w.heard, [...w.kept.keys()].filter((k) => k.startsWith('tongues/'))]).toEqual([[], [], []]);
  });

  it('are made of a work opened by its link in the tongues it was opened in', async () => {
    const w = world(); w.page('pg_link');
    expect(await w.make('pg_link', 'ja')).toBe('ready');
    expect(await w.make('pg_link', 'ja')).toBe('idle');
    expect(await w.make('pg_link', 'en')).toBe('ready');
    expect([w.heard.length, w.calls.map((c) => c.into)]).toEqual([1, ['Japanese', 'Japanese', 'American English']]);
  });

  it('keep what they had when the work changes, and ask only for what is new, in the tongue it is opened in next', async () => {
    const w = world(); w.page('pg_a', { lounge: true }); await w.make('pg_a', 'ja'); await w.make('pg_a', 'en');
    w.calls.length = 0; w.version('pg_a', 2); w.kept.set('pages/pg_a/index.html', HTML.replace('다시 시작', '한 번 더'));
    expect([await wordsDue(w.env, NOW), await w.make('pg_a')]).toEqual([[], 'idle']);
    expect(await w.make('pg_a', 'ja')).toBe('ready');
    expect(w.calls.map((c) => [c.into, c.words])).toEqual([['Japanese', ['한 번 더']]]);
    expect(Object.keys(w.dictionary('pg_a', 'ja')!)).not.toContain('다시 시작');
    expect([w.row('pg_a')!.version, Object.keys(JSON.parse(w.row('pg_a')!.made))]).toEqual([2, ['ja']]);
  });

  it('stand as they were made when the engine stops answering, and only the rest is asked for again', async () => {
    const w = world(), many = Array.from({ length: 100 }, (_, i) => `<p>${String.fromCodePoint(0xac00 + i * 30)}말</p>`).join('');
    w.page('pg_link', { html: `<html><body>${many}</body></html>` }); w.box.said = [];
    const says = w.engine.says; let n = 0;
    w.engine.says = (s, into) => { if (++n === 80) w.engine.down = true; return says(s, into); };
    expect(await w.make('pg_link', 'ja')).toBe('later');
    expect([w.row('pg_link')!.state, Object.keys(w.dictionary('pg_link', 'ja')!).length]).toEqual(['waiting', 80]);
    w.engine.down = false; w.calls.length = 0;
    expect(await w.make('pg_link', 'ja', NOW + 1000)).toBe('ready');
    expect([w.calls.flatMap((c) => c.words).length, w.heard.length]).toEqual([21, 1]);
  });

  it('go on ten minutes after the engine answers nobody, however long that was, and nothing asked in vain is counted', async () => {
    const w = world(); w.page('pg_a', { lounge: true }); w.engine.down = true;
    const spent = () => (w.raw.prepare("SELECT n FROM spend WHERE key = 'words'").get() as { n: number }).n;
    expect(await w.make('pg_a', 'ja')).toBe('later');
    // The clock takes it up with no tongue named: the row has whose it waits for.
    for (let i = 1; i < 12; i++) expect(await w.make('pg_a', undefined, NOW + i * 10 * 60_000)).toBe('later');
    expect([w.row('pg_a')!.state, w.row('pg_a')!.goes, w.row('pg_a')!.next_at, spent()]).toEqual(['waiting', 0, NOW + 12 * 10 * 60_000, 0]);
    w.engine.down = false;
    expect([await wordsDue(w.env, NOW + 12 * 10 * 60_000), await w.make('pg_a', undefined, NOW + 12 * 10 * 60_000), w.heard.length, [...new Set(w.calls.map((c) => c.into))]]).toEqual([['pg_a'], 'ready', 1, ['Japanese']]);
  });

  it('have what the engine read and wrote counted by the day, a second asking and the ones before a failure too', async () => {
    const w = world(), used = () => Object.fromEntries((w.raw.prepare("SELECT key, n FROM spend WHERE day = '2026-12-27' AND key LIKE 'words%'").all() as { key: string; n: number }[]).map((r) => [r.key, r.n]));
    w.engine.usage = { input_tokens: 1600, output_tokens: 800 };
    w.page('pg_link', { html: '<html><body><p>MIT 코드</p></body></html>' }); w.box.said = [];
    const says = w.engine.says; w.engine.says = (s) => s;
    await w.make('pg_link', 'ja');
    // Every string came back unread: asked for twice, in one go.
    expect([w.calls.length, used()]).toEqual([2, { words: 1, 'words:made': 1, 'words:in': 3200, 'words:out': 1600 }]);
    w.engine.says = says; w.engine.down = true; await w.make('pg_link', 'en');
    expect(used()).toEqual({ words: 1, 'words:made': 1, 'words:in': 3200, 'words:out': 1600 });
  });

  it('are asked for once more where a reader could not read them, and the better of the two is kept', async () => {
    const w = world(), html = '<html><body><p>치주물루 섬</p><p>친테체 팀</p><p>MIT 코드</p><p>He was right. Is Jun watching us now?</p><p>Copperline Gym</p></body></html>';
    w.page('pg_link', { html }); w.box.said = [];
    const first: Record<string, string> = { '치주물루 섬': '치주물루島', '친테체 팀': '친테체チーム' }, second: Record<string, string> = { '치주물루 섬': 'チズムル島', 'He was right. Is Jun watching us now?': '彼は正しかった。ジュンは今も見ている？' };
    w.engine.says = (s) => (w.calls.length < 2 ? first[s] : second[s]) ?? s;
    await w.make('pg_link', 'ja');
    expect(w.calls.map((c) => [c.again, c.words])).toEqual([[undefined, expect.arrayContaining(['Copperline Gym'])], [true, expect.not.arrayContaining(['Copperline Gym'])]]);
    expect(w.dictionary('pg_link', 'ja')).toMatchObject({ '치주물루 섬': 'チズムル島', '친테체 팀': '친테체チーム', 'MIT 코드': '', 'He was right. Is Jun watching us now?': '彼は正しかった。ジュンは今も見ている？', 'Copperline Gym': '' });
  });

  it('spell a name the same all through a work', async () => {
    const w = world(), many = Array.from({ length: 90 }, (_, i) => `<p>${String.fromCodePoint(0xac00 + i * 30)}말</p>`).join('');
    w.page('pg_link', { html: `<html><body><p>치주물루</p>${many}<p>치주물루 섬으로 간다</p></body></html>` }); w.box.said = [];
    await w.make('pg_link', 'en');
    expect(w.calls[0]!.known).toBeUndefined();
    expect(w.calls.at(-1)!.known).toMatchObject({ '치주물루': put('Am', '치주물루') });
    expect(Object.keys(w.calls.at(-1)!.known!)).not.toContain('가말');
  });

  it('are asked for again without the numbers they were seen with, where those were written for their places', async () => {
    const w = world(); w.page('pg_link', { html: '<html><body><p>깊이 30 m</p><p>17,600석</p></body></html>' }); w.box.said = [];
    w.engine.says = (s) => ({ '깊이 {0} m': w.calls.at(-1)!.eg.length ? '30 m deep' : '{0} m deep', '{0}석': w.calls.at(-1)!.eg.length ? '17,600 seats' : '{0} seats' })[s] ?? 'said';
    await w.make('pg_link', 'en');
    expect(w.calls.map((c) => c.eg)).toEqual([['깊이 30 m', '17,600석'], []]);
    expect(w.dictionary('pg_link', 'en')).toMatchObject({ '깊이 {0} m': '{0} m deep', '{0}석': '{0} seats' });
  });

  it('leave a piece of the work\'s name as its translated title has it', async () => {
    const w = world(); w.page('pg_link', { title: 'Copperline Gym — Tea House (Walk-In)', html: '<html><body><b>COPPERLINE</b><b>Gym</b><p>Gym floor access</p><p>Tea House</p><p>Gymnast</p><p>(Walk-In)</p></body></html>' }); w.box.said = [];
    w.engine.says = (s) => ({ 'Copperline Gym — Tea House (Walk-In)': 'Copperline Gym — 찻집 (Walk-In)', COPPERLINE: '코퍼라인', Gym: '짐', 'Gym floor access': '운동 공간 이용', 'Tea House': '찻집', Gymnast: '체조 선수', '(Walk-In)': '(예약 없이)' })[s] ?? null;
    await w.make('pg_link', 'ko');
    expect(w.dictionary('pg_link', 'ko')).toEqual({ 'Copperline Gym — Tea House (Walk-In)': 'Copperline Gym — 찻집 (Walk-In)', COPPERLINE: '', Gym: '', 'Gym floor access': '운동 공간 이용', 'Tea House': '찻집', Gymnast: '체조 선수', '(Walk-In)': '' });
  });

  it('leave a string as it is where none came back, asked for twice', async () => {
    const w = world(); w.page('pg_link'); w.engine.says = (s) => (s === '다시 시작' ? null : s === '깊이 {0} m' ? 'deep' : 'said');
    await w.make('pg_link', 'en');
    expect(w.dictionary('pg_link', 'en')).toMatchObject({ '다시 시작': '', '깊이 {0} m': '', '남은 숨': 'said' });
    expect(w.calls.map((c) => c.words.length)).toEqual([3, 1, 1, 1]);
  });

  it('are made from the work\'s files where no box plays it, and it is played another time', async () => {
    const w = world(); w.page('pg_a', { lounge: true }); w.box.said = null;
    expect(await w.make('pg_a', 'ja')).toBe('later');
    expect(Object.keys(w.dictionary('pg_a', 'ja')!)).toEqual(['해녀의 한 숨', '다시 시작', 'LISTEN', '남은 숨']);
    const next = w.row('pg_a')!.next_at!;
    expect(await wordsDue(w.env, next - 1)).toEqual([]);
    expect(await wordsDue(w.env, next)).toEqual(['pg_a']);
    w.box.said = ['깊이 3 m']; w.calls.length = 0;
    expect(await w.make('pg_a', undefined, next)).toBe('ready');
    expect(w.calls.find((c) => c.into === 'Japanese')!.words).toEqual(['깊이 {0} m']);
  });

  it('are made by one go at a time; one that died is taken up again', async () => {
    const w = world(); w.page('pg_link');
    w.raw.prepare("INSERT INTO page_words (page_id, version, engine, state, next_at, at) VALUES ('pg_link', 1, ?, 'making', ?, 1)").run(ENGINE, NOW + HOLD_MS);
    expect(await w.make('pg_link', 'ja')).toBe('idle');
    expect([w.calls, JSON.parse(w.row('pg_link')!.asked)]).toEqual([[], ['ja']]);
    expect(await w.make('pg_link', 'en', NOW + HOLD_MS)).toBe('ready');
    expect([...new Set(w.calls.map((c) => c.into))].sort()).toEqual(['American English', 'Japanese']);
  });

  it('wait for the next day where the day\'s are all asked for', async () => {
    const w = world(); w.page('pg_a', { lounge: true });
    w.raw.prepare("INSERT INTO spend (key, day, n) VALUES ('words', '2026-12-27', ?)").run(CALLS_A_DAY);
    expect(await w.make('pg_a', 'ja')).toBe('later');
    expect([w.calls, w.row('pg_a')!.next_at, await wordsDue(w.env, Date.UTC(2026, 11, 28))]).toEqual([[], Date.UTC(2026, 11, 28), ['pg_a']]);
  });

  it('are gone with the page', async () => {
    const w = world(); w.page('pg_a', { lounge: true }); await w.make('pg_a', 'ja');
    expect([...w.kept.keys()].some((k) => k.startsWith(wordsAt('pg_a')))).toBe(true);
    await erasePage(w.env as never, 'p1', 'pg_a');
    expect([[...w.kept.keys()], w.row('pg_a')]).toEqual([[], undefined]);
  });

  it('are not there, and nothing else changes, where there is no key', async () => {
    const w = world({ ANTHROPIC_API_KEY: undefined }); w.page('pg_a', { lounge: true });
    await sendWords(w.env, 'pg_a', 'ja');
    expect([await w.make('pg_a', 'ja'), await wordsDue(w.env, NOW), w.sent, w.heard, w.row('pg_a')]).toEqual(['idle', [], [], [], undefined]);
  });

  it('are asked for through a queue of their own', async () => {
    const w = world(); w.page('pg_mine', { link: 0 });
    expect([isWords({ words: 'pg_a' }), isWords({ look: 'pg_a' }), isWords(null)]).toEqual([true, false, false]);
    const done: string[] = [];
    await worker.queue({ messages: [{ body: { words: 'pg_mine' }, attempts: 1, ack: () => done.push('ack'), retry: () => done.push('retry') }] } as never, w.env as never);
    expect(done).toEqual(['ack']);
  });
});
