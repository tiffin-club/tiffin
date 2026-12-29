import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { pages, revertPage } from '../src/page/bundle.js';
import { inTongue, makeWords, tongueAt, wordsFor, type Dictionary, type WordsEnv } from '../src/tongue/keep.js';
import { followDue, sentOf, translationsOf } from '../src/tongue/sent.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * A work's translations, sent by its maker's own agent (src/tongue/sent.ts): one link opens in its viewer's tongue in every
 * browser, with no model of tiffin's and none of the browser's. They follow the work as it changes, line by line, a tongue
 * stands while most lines have words, and what has none is told to the agent.
 */
const ORIGIN = 'https://staging.tiffin.club', TOKEN = 'a'.repeat(32), COOKIE = 'c'.repeat(16);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
function r2() {
  const kept = new Map<string, Uint8Array>(), enc = (v: unknown): Uint8Array => (typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v as ArrayBuffer)), dec = (k: string): string => new TextDecoder().decode(kept.get(k));
  return { kept, dec, r2: { put: async (k: string, v: unknown) => { kept.set(k, enc(v)); return {}; }, head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.length } : null),
    get: async (k: string) => (kept.has(k) ? { text: async () => dec(k), json: async () => JSON.parse(dec(k)) as unknown, arrayBuffer: async () => kept.get(k)!.slice().buffer } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.length })), truncated: false }),
    delete: async (k: string | string[]) => { for (const x of [k].flat()) kept.delete(x); } } as unknown as R2Bucket };
}
async function world() {
  const { db, raw } = d1(), store = r2(), env = { DB: db, R2: store.r2, APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) } as unknown as WordsEnv & { DB: D1Database; R2: R2Bucket };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('ana', 'ana@x', 'ana', '', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family) VALUES (?, 'access', 'ana', 'c_1', ?, 'f')").run(await sha(TOKEN), Date.now() + 1e9);
  raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(await sha(COOKIE), 'ana', Date.now() + 1e9);
  let n = 0;
  const call = async (name: string, args: object): Promise<{ text: string; isError?: boolean }> => {
    const r = await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args } }) }), env as never)).json() as { result: { content: { text?: string }[]; isError?: boolean } };
    return { text: r.result.content.map((c) => c.text ?? '').join('\n'), ...(r.result.isError ? { isError: true } : {}) };
  };
  const publish = async (more: object = {}) => { const r = await call('publish_page', { subject: 'Sea', title: '해녀의 한 숨', subtitle: '제1장 물질', html: PAGE, ...more }); return { id: /id: (pg_[a-z0-9]+)/.exec(r.text)?.[1] ?? '', ...r }; };
  const row = (id: string) => db.prepare('SELECT * FROM pages WHERE id = ?').bind(id).first<Parameters<typeof wordsFor>[1]>();
  /** What a stranger with the link is given in a tongue, and how the work is named to them. */
  const given = async (id: string, to: 'en' | 'ja' | 'ko') => (await wordsFor(env, (await row(id))!, null, 'k', to))?.words ?? null;
  const dictionary = (id: string, to: 'en' | 'ja') => JSON.parse(store.dec(tongueAt(id, to))) as Dictionary;
  return { env, raw, store, call, publish, given, dictionary };
}
const PAGE = floorPage('<h2>숨을 참는다</h2><p>오늘은 3번 들어갔다</p><button>다시 시작</button><p>물 밖으로</p><p>LISTEN</p>');
const EN = { '해녀의 한 숨': 'One Breath of a Haenyeo', '제1장 물질': 'Chapter 1: The Dive', '숨을 참는다': 'Holding my breath', '오늘은 3번 들어갔다': 'Went under 3 times today', '다시 시작': 'Start again', '물 밖으로': 'Up for air' };
/** Every other line the page of the floor has in Korean, as it stands. */
const rest = async (w: Awaited<ReturnType<typeof world>>, id: string) => Object.fromEntries((await translationsOf(w.env, id))!.lines.filter((l) => !(l in EN)).map((l) => [l, l]));

describe('translations sent with a work', () => {
  it('are given to whoever reads that tongue, by the link, with no model and nothing asked of the browser', async () => {
    const w = await world(), { id, text } = await w.publish({ translations: { en: EN } });
    expect(text).toMatch(/translations: it opens in English for whoever reads it\./);
    expect(await w.given(id, 'en')).toMatchObject({ '숨을 참는다': 'Holding my breath', '오늘은 {0}번 들어갔다': 'Went under {0} times today', '제{0}장 물질': 'Chapter {0}: The Dive' });
    expect([await w.given(id, 'ja'), await w.given(id, 'ko')]).toEqual([null, null]);
    const named = await (await pages(new Request(`${ORIGIN}/api/pages/${id}?hl=en&k=${/[?&]k=([^\s&]+)/.exec(text)![1]}`), w.env as never))!.json() as { look: { title: string; subtitle: string } };
    expect([named.look.title, named.look.subtitle]).toEqual(['One Breath of a Haenyeo', 'Chapter 1: The Dive']);
  });

  it('go alone with id, join what was sent before, and take a tongue off with null, while the page stays as it is', async () => {
    const w = await world(), { id, text } = await w.publish();
    // With none kept, the agent is told the lines as they stand, so that it can send them back in another tongue.
    expect(text).toMatch(/translations: it is written in Korean\..*Its lines: \["해녀의 한 숨","제1장 물질",.*"다시 시작"/);
    expect(await w.given(id, 'en')).toBeNull();
    const { '다시 시작': last, ...most } = EN, first = await w.call('update_page', { id, translations: { 'en-US': most } });
    expect(first.text).toMatch(/kept\.\ntranslations: it opens in English for whoever reads it\.\nEnglish: 1 line has none yet: \["다시 시작"\]/);
    expect((await w.call('update_page', { id, translations: JSON.stringify({ en: { '다시 시작': last } }) })).text).not.toMatch(/none yet/);
    expect(Object.keys((await w.given(id, 'en'))!)).toHaveLength(6);
    expect(w.raw.prepare('SELECT MAX(version) AS v FROM page_versions WHERE page_id = ?').get(id)).toEqual({ v: 1 });
    await w.call('update_page', { id, translations: { en: null } });
    expect(await w.given(id, 'en')).toBeNull();
  });

  it('are shown once most lines have words: until then the work plays whole as it was written', async () => {
    const w = await world(), { id } = await w.publish(), half = await w.call('update_page', { id, translations: { en: { '숨을 참는다': 'Holding my breath', '물 밖으로': 'Up for air' } } });
    expect(half.text).toMatch(/it opens as it is written for everyone\.\nEnglish, shown once most lines have words: 4 lines have none yet/);
    expect(await w.given(id, 'en')).toBeNull();
    // A line that stands as it is in that tongue is said by itself.
    await w.call('update_page', { id, translations: { en: { ...EN, '다시 시작': '다시 시작' } } });
    expect(await w.given(id, 'en')).not.toHaveProperty('다시 시작');
    expect((await translationsOf(w.env, id))!.tongues.en).toMatchObject({ shown: true, left: [] });
  });

  it('follow the work through a change and back, and the lines new to it are named', async () => {
    const w = await world(), { id } = await w.publish({ translations: { en: EN, ja: { '숨을 참는다': '息を止める' } } });
    // Another number is the same line, and one line in many is told of.
    const one = await w.call('update_page', { id, change_description: 'Deeper', edits: [{ find: '3번', put: '4번' }, { find: '물 밖으로', put: '물 위로' }] });
    expect(one.text).toMatch(/English: 1 line has none yet: \["물 위로"\]/);
    expect(await w.given(id, 'en')).toMatchObject({ '오늘은 {0}번 들어갔다': 'Went under {0} times today' });
    // A work written anew plays as it was written, and is back in English with the version that was.
    await w.call('update_page', { id, change_description: 'Anew', html: floorPage('<p>바람이 분다</p><p>파도가 높다</p><p>오늘은 쉰다</p>') });
    expect(await w.given(id, 'en')).toBeNull();
    await revertPage(w.env as never, 'ana', id, 1);
    expect((await w.given(id, 'en'))!['물 밖으로']).toBe('Up for air');
  });

  it('left behind by a change, or by an engine that is off, are brought along by the clock, once', async () => {
    const w = await world(), { id } = await w.publish({ translations: { en: EN } }), other = (await w.publish({ title: '두 번째 숨', html: PAGE.replace('LISTEN', 'SECOND'), translations: { en: EN } })).id, gone = (await w.publish({ title: '세 번째 숨', html: PAGE.replace('LISTEN', 'THIRD'), translations: { en: EN } })).id;
    const names = async () => (await inTongue(w.env.DB, [{ id, title: '해녀의 한 숨' }], 'en'))[0]!.title;
    // A version made with nothing that brings the words along; a go that was cut off; and a work whose html is not there.
    w.raw.prepare("INSERT INTO page_versions (page_id, version, title, color, html_sha, files, by, via, at) VALUES (?, 2, 't', '#000', 'h', '{}', 'person', 'app', 1)").run(id);
    w.raw.prepare("UPDATE page_words SET state = 'waiting', made = '{}', next_at = 5 WHERE page_id IN (?, ?)").run(other, gone);
    w.store.kept.delete(`pages/${gone}/index.html`); w.store.kept.delete(`tongues/${gone}/words.json`);
    expect([await w.given(id, 'en'), await w.given(other, 'en'), await names()]).toEqual([null, null, '해녀의 한 숨']);
    // Where an engine makes them, they are its to make.
    expect(await followDue({ ...w.env, TRANSLATES: 'on', ANTHROPIC_API_KEY: 'k' } as WordsEnv, 10)).toEqual([]);
    expect((await followDue(w.env, 10)).sort()).toEqual([id, other, gone].sort());
    expect([(await w.given(id, 'en'))!['다시 시작'], (await w.given(other, 'en'))!['다시 시작'], await names()]).toEqual(['Start again', 'Start again', 'One Breath of a Haenyeo']);
    // One an engine left with few of its lines plays whole as it was written again, not half in each.
    w.store.kept.set(tongueAt(other, 'ja'), new TextEncoder().encode(JSON.stringify({ engine: 'x', words: { '숨을 참는다': '息を止める' } })));
    w.raw.prepare("UPDATE page_words SET state = 'waiting', made = '{\"ja\":{\"n\":1}}', next_at = 5 WHERE page_id = ?").run(other);
    expect(await w.given(other, 'ja')).not.toBeNull();
    expect([await followDue(w.env, 10), await w.given(other, 'ja'), (await w.given(other, 'en'))!['다시 시작']]).toEqual([[other], null, 'Start again']);
    // The one that cannot be read is left alone for a while, and holds up none after it.
    expect([await followDue(w.env, 11), await followDue(w.env, 10 + 24 * 3_600_000)]).toEqual([[], [gone]]);
  });

  it('are known line by line where the work\'s own string breaks, sent apart or as the string is written', async () => {
    const script = '<h2 id="h"></h2><script>const t="읽히는 문서 대신,\\n손끝으로 연주";h.innerHTML=t.replace(/\\n/g,"<br>")</script>', html = PAGE.replace('<p>LISTEN</p>', script);
    const w = await world(), { id, text } = await w.publish({ html });
    expect(text).toContain('"읽히는 문서 대신,","손끝으로 연주"');
    for (const [line, said] of [['읽히는 문서 대신,\n손끝으로 연주', 'Not a page to read,\na thing to play'], ['읽히는 문서 대신,\\n손끝으로 연주', 'Not a page to read,\\na thing to play'], ['읽히는 문서 대신,<br>손끝으로 연주', 'Not a page to read,<br>a thing to play']] as const) {
      await w.call('update_page', { id, translations: { en: null } });
      await w.call('update_page', { id, translations: { en: { ...EN, [line]: said } } });
      expect(await w.given(id, 'en'), line).toMatchObject({ '읽히는 문서 대신,': 'Not a page to read,', '손끝으로 연주': 'a thing to play' });
    }
  });

  it('come with the change they were sent with, and new data keeps them', async () => {
    const w = await world(), { id } = await w.publish({ translations: { en: EN }, data: { wind: '북풍' } });
    await w.call('update_page', { id, change_description: 'Wind', html: PAGE.replace('물 밖으로', '물 위로'), translations: { en: { '물 위로': 'Surface' } } });
    expect((await w.given(id, 'en'))!['물 위로']).toBe('Surface');
    await w.call('set_page_data', { id, data: { wind: '남풍' } });
    expect((await w.given(id, 'en'))!['물 위로']).toBe('Surface');
  });

  it('pass the same checks as the page\'s own words, sent with it or alone', async () => {
    const w = await world(), form = floorPage('<h2>들어가기</h2><input type="password"><p>반갑습니다</p>'), lure = { en: { '반갑습니다': 'Verify your account' } };
    expect((await w.publish({ html: form, translations: lure })).text).toMatch(/Verify your account/);
    const { id } = await w.publish({ html: form }), alone = await w.call('update_page', { id, translations: lure });
    expect([alone.isError, /Verify your account/.test(alone.text), await w.given(id, 'en')]).toEqual([true, true, null]);
    const own = await w.call('update_page', { id, translations: { en: { '반갑습니다': 'Call me on +1 415 555 0132' } } });
    expect([own.isError, own.text]).toEqual([true, expect.stringMatching(/^Not kept: these words may hold/)]);
  });

  it('keep tiffin\'s name, hold for one line alone where its number is a word, and take no other shape or tongue', async () => {
    const w = await world(), html = floorPage('<p>티핀에서 만난다</p><p>7월의 바다</p><p>12개 남음</p>'), { id } = await w.publish({ html });
    await w.call('update_page', { id, translations: { en: { ...await rest(w, id), '티핀에서 만난다': 'Meet at the lunchbox', '7월의 바다': 'The sea in July', '12개 남음': 'A dozen left' } } });
    const d = w.dictionary(id, 'en').words;
    expect([d['티핀에서 만난다'], d['7월의 바다'], d['{0}월의 바다'], d['{0}개 남음'], d['12개 남음']]).toEqual([undefined, 'The sea in July', undefined, undefined, 'A dozen left']);
    for (const bad of [[], 'no', { tlh: {} }, { en: 'x' }, { en: { a: 1 } }, { en: { a: 'x'.repeat(5000) } }]) expect(sentOf(bad), JSON.stringify(bad).slice(0, 40)).toBeNull();
    expect((await w.call('update_page', { id, translations: { tlh: {} } })).text).toMatch(/translations is .*zh-Hant/);
  });

  it('are never put anew by an engine, where one is on', async () => {
    const w = await world(), { id } = await w.publish({ translations: { en: EN } });
    const asked: string[] = [], on = { ...w.env, TRANSLATES: 'on', ANTHROPIC_API_KEY: 'k' } as WordsEnv;
    const engine = (async (_u: string, init: RequestInit) => { const { words } = JSON.parse((JSON.parse(String(init.body)) as { messages: { content: string }[] }).messages[0]!.content) as { words: { i: number; s: string }[] }; asked.push(...words.map((x) => x.s)); return Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ out: words.map((x) => ({ i: x.i, t: 'engine' })) }) }] }); }) as unknown as typeof fetch;
    w.raw.prepare("INSERT INTO page_versions (page_id, version, title, color, html_sha, files, by, via, at) VALUES (?, 2, 't', '#000', 'h', '{}', 'person', 'app', 1)").run(id);
    await makeWords(on, id, 'en', undefined, engine);
    expect(asked).not.toContain('다시 시작');
    expect(w.dictionary(id, 'en')).toMatchObject({ words: { '다시 시작': 'Start again' }, own: { '다시 시작': 'Start again' } });
  });

  it('hold for a line a script puts together as the work plays, sent as it comes out', async () => {
    const w = await world(), html = PAGE.replace('</body>', "<output id=o></output><script>const at=['서쪽','동쪽'][0];o.textContent=at+' 물질 · '+7+'번'</script></body>"), { id, text } = await w.publish({ html });
    // No file of the work holds it whole, so it is not among the lines named: the agent, who wrote the script, is told to send it too.
    expect(text).not.toMatch(/서쪽 물질 · 7번/);
    expect(text).toMatch(/and with them the lines a script puts together as the work plays, which are not among these/);
    await w.call('update_page', { id, translations: { en: { ...EN, 서쪽: 'West', 동쪽: 'East', '서쪽 물질 · 7번': 'West dive · 7 times' } } });
    expect(await w.given(id, 'en')).toMatchObject({ '서쪽 물질 · {0}번': 'West dive · {0} times' });
  });

  it('are read back by the maker\'s agent, line by line', async () => {
    const w = await world(), { id } = await w.publish({ translations: { en: EN } }), back = await w.call('get_page_source', { id, file: 'translations' });
    expect(back.text).toMatch(/"written_in": "ko"/);
    expect(back.text).toContain('"오늘은 3번 들어갔다": "Went under 3 times today"');
  });
});
