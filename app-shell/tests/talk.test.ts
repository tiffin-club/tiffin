import { afterEach, describe, expect, it, vi } from 'vitest';
import { account } from '../src/account/auth.js';
import { filesOf, GLANCES_PER_DAY, rails, talkOf, TALK, talkFor, HOME_WAKES_PER_DAY, TIFFIN_WAKES_PER_DAY, WAKES_PER_DAY } from '../src/model/talk.js';
import { shownOf, unlabeled } from '../src/model/craft.js';
import { mannerOf } from '../src/market/packs.js';
import { open, seal } from '../src/model/vault.js';
import { forgetOld, keepLine, RESTORED, TALK_DAYS } from '../src/model/lines.js';
import worker from '../src/worker.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club';
const SECRET = btoa(String.fromCharCode(...new Uint8Array(32).map((_, i) => i + 1)));
type Env = Record<string, unknown> & { DB: D1Database };

/** A signed-in browser on a fresh database: the whole way in, through the staging test person. */
async function signedIn(extra: Record<string, unknown> = {}) {
  const { db, raw } = d1();
  const env: Env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase', ...extra };
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; body?: unknown; header?: boolean; country?: string; win?: string } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (init.method === 'POST' && init.header !== false) headers.set('x-tiffin', '1');
    if (init.win) headers.set('x-tiffin-window', init.win);
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body ? { body: JSON.stringify(init.body) } : {}) });
    if (init.country) Object.defineProperty(req, 'cf', { value: { country: init.country } });
    const r = (await account(req, env as never)) ?? (await rails(req, env as never))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me');
  await go('/auth/test', { method: 'POST' });
  await go('/api/age', { method: 'POST', body: { year: 1990 } });
  await go('/api/join', { method: 'POST', body: {} });
  await go('/api/about', { method: 'POST', body: { topics: ['food', 'travel'] } });
  const person = (raw.prepare('SELECT id FROM people').get() as { id: string }).id;
  return { env, go, raw, person, jar };
}

/** The network as the worker meets it: every call recorded, each answered by the given hand. */
function net(answer: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; body: unknown; headers: Headers }[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = input instanceof Request ? input.url : String(input);
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    calls.push({ url, body, headers: new Headers(init.headers) });
    return answer(url, init);
  });
  return calls;
}
const claude = (text: string, stop = 'end_turn') => Response.json({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text }], stop_reason: stop, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } });
/** A real JPEG's first bytes, and a PDF's: what the app sends once it has shrunk a photo. */
const JPEG = btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1));
const PDF = btoa('%PDF-1.7\n%âãÏÓ\n');
const PHOTO = { said: [{ who: 'agent', text: 'Say more' }, { who: 'me', text: 'What is this dish?', att: 2 }], files: [{ type: 'image/jpeg', data: JPEG, name: 'IMG_0001.jpg' }, { type: 'application/pdf', data: PDF, name: 'menu <1>.pdf' }] };
const SAID = { said: [{ who: 'agent', text: 'Hi, I’m your tiffin agent.' }, { who: 'me', text: 'What would you put in a page on ramen?' }] };

afterEach(() => vi.unstubAllGlobals());

/** Claude's answer as a stream of server-sent events, its text in the pieces given. */
const claudeStream = (pieces: string[]) => {
  const ev = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  const body = [
    ev('message_start', { message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } } }),
    ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
    ...pieces.map((text) => ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text } })),
    ev('content_block_stop', { index: 0 }),
    ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } }),
    ev('message_stop', {}),
  ].join('');
  return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
};
const linesOfStream = async (r: Response) => (await r.text()).trim().split('\n').map((l) => JSON.parse(l) as Record<string, unknown>);

describe('the agent’s emoji (allowed when quiet and always the same)', () => {
  it('a reply keeps one emoji of the house set and loses the others, in what is said and in what is kept', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('😂 Good grain 🔥 for the weekend ☕ and 🌿'));
    const r = await s.go('/api/talk', { method: 'POST', body: SAID });
    expect((await r.json() as { text: string }).text).toBe('Good grain for the weekend ☕ and');
    expect((s.raw.prepare("SELECT text FROM talk_lines WHERE who = 'agent'").get() as { text: string }).text).toBe('Good grain for the weekend ☕ and');
  });
});

describe('the talk, heard as it is written (as fast as ChatGPT)', () => {
  it('shows what is said as it comes, never a line that starts something or offers, and then the answer whole', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claudeStream(['You: Broth', ' first.\n\nThen the', ' noodle.\n', '▸ Ramen — broth', ' and noodle near you']));
    const r = await s.go('/api/talk', { method: 'POST', body: { ...SAID, stream: true } });
    expect(r.headers.get('content-type')).toMatch(/ndjson/);
    const got = await linesOfStream(r);
    const shown = got.filter((m) => 'd' in m || 'v' in m).reduce((a, m) => (typeof m.v === 'string' ? m.v : a + String(m.d)), '');
    expect(shown).toBe('Broth first.\n\nThen the noodle.');
    expect(got.some((m) => JSON.stringify(m).includes('▸'))).toBe(false);
    expect(got.at(-1)).toEqual({ done: { text: 'Broth first.\n\nThen the noodle.', make: { into: 'Ramen', brief: 'broth and noodle near you' }, rail: 'house' } });
  });

  it('sends a visual as it is written, apart from the words, and the whole of it with the answer', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claudeStream(['Your trip.\n\n```vis', 'ual\n<style>b{}</st', 'yle>\n<b>5</b>\n`', '``']));
    const got = await linesOfStream(await s.go('/api/talk', { method: 'POST', body: { ...SAID, stream: true } }));
    const words = got.filter((m) => 'd' in m || 'v' in m).reduce((a, m) => (typeof m.v === 'string' ? m.v : a + String(m.d)), '');
    const drawn = got.filter((m) => 'w' in m || 'wv' in m).reduce((a, m) => (typeof m.wv === 'string' ? m.wv : a + String(m.w)), '');
    expect(words).toBe('Your trip.');
    expect(drawn).toBe('<style>b{}</style>\n<b>5</b>');
    // The style came before the rest of it was written.
    expect(got.findIndex((m) => String(m.w ?? '').includes('<style>'))).toBeLessThan(got.findIndex((m) => String(m.w ?? '').includes('<b>5')));
    expect(got.at(-1)).toEqual({ done: { text: 'Your trip.', visual: '<style>b{}</style>\n<b>5</b>', rail: 'house' } });
  });

  it('ends on the same codes when no reply comes', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => Response.json({ type: 'error', error: { type: 'rate_limit_error', message: 'slow down' } }, { status: 429 }));
    expect(await linesOfStream(await s.go('/api/talk', { method: 'POST', body: { ...SAID, stream: true } }))).toEqual([{ error: 'MODEL_BUSY', status: 429 }]);
  });

  // Owner 12-10, staging: the curtain answered about the open page as "문장 1: ... 문장 2: ...". The count of sentences is
  // an instruction to the writer, never words to the person.
  it('never says the count of its sentences out loud', () => {
    expect(unlabeled('문장 1: 오늘은 이 기사가 중요합니다.\n문장 2: 환율도 함께 봅니다.')).toBe('오늘은 이 기사가 중요합니다.\n환율도 함께 봅니다.');
    expect(unlabeled('Sentence 1: A good grain.\nSentence 2) I will weave it in.')).toBe('A good grain.\nI will weave it in.');
    expect(unlabeled('- 문장 3 - 마지막입니다.')).toBe('마지막입니다.');
    expect(unlabeled('문장 1: 하나. 문장 2: 둘.')).toBe('하나. 둘.');
    expect(unlabeled('한 문장 1개로는 부족합니다.')).toBe('한 문장 1개로는 부족합니다.');
    expect(unlabeled('Sentence structure matters.')).toBe('Sentence structure matters.');
  });
  it('tells the agent not to number or label its sentences', () => {
    expect(TALK).toContain('Never number or label a sentence.');
    // Feedback on the open page is that page made again, never a visual: ▸ into its tiffin, the brief opening with ↻.
    expect(TALK).toMatch(/change the page they have open[\s\S]*never a visual[\s\S]*↻/);
  });
  it('does what the person asks of the form of a reply (length, bold, bullets, a link), and does not refuse it', () => {
    // 2026-12-10 staging: "5문단, 굵은 글씨, 글머리 기호" was refused because the default said no markdown, one to three sentences.
    expect(TALK).not.toMatch(/No lists, no markdown/);
    expect(TALK).toMatch(/by default/i);
    expect(TALK).toMatch(/asks for a length or a form[\s\S]*bold[\s\S]*bullets[\s\S]*do it/i);
    expect(TALK).toMatch(/form of a reply is never one to refuse/i);
  });
  it('does not show a label while it is still being written', () => {
    expect(shownOf('문장')).toBe('');
    expect(shownOf('문장 1')).toBe('');
    expect(shownOf('문장 1: 오늘은')).toBe('오늘은');
    expect(shownOf('Sure.\n문장 2:')).toBe('Sure.');
  });

  it('holds a line until it is plain it is said, not a sign', () => {
    expect(shownOf('You')).toBe('');
    expect(shownOf('You: Hi')).toBe('Hi');
    expect(shownOf('Sure.\n')).toBe('Sure.');
    expect(shownOf('Sure.\n⊕ track')).toBe('Sure.');
    expect(shownOf('Sure.\n» a | b')).toBe('Sure.');
    expect(shownOf('Sure.\nAnd')).toBe('Sure.\nAnd');
  });
});

describe('a visual comes with the reply', () => {
  const CAL = '<style>b{color:#e8b16a}</style><b>5</b>';
  it('comes beside the words, and is written by a model with room for it', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => claude(`Your trip, day by day.\n\n\`\`\`visual\n${CAL}\n\`\`\``));
    const r = await (await s.go('/api/talk', { method: 'POST', body: SAID })).json();
    expect(r).toEqual({ text: 'Your trip, day by day.', visual: CAL, rail: 'house' });
    expect((calls[0]!.body as { max_tokens: number }).max_tokens).toBeGreaterThanOrEqual(8000);
  });
  it('never comes with a page or a tiffin being started', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude(`On it.\n\`\`\`visual\n${CAL}\n\`\`\`\n▸ Ramen — broth and noodle`));
    expect(await (await s.go('/api/talk', { method: 'POST', body: SAID })).json()).toEqual({ text: 'On it.', make: { into: 'Ramen', brief: 'broth and noodle' }, rail: 'house' });
  });
});

/*
 * The curtain over a page the person has open (audit 12-10, pillar 4): asked "what matters most today?" over thirteen
 * articles, the agent answered in general and offered a new page, as it knew nothing of what was open. The app sends the
 * page's id only; the server reads the page itself, and only the person's own.
 */
describe('the page open under the curtain', () => {
  const ASKED = { said: [{ who: 'agent', text: 'Hi.' }, { who: 'me', text: 'What matters most today?' }] };
  const kept = (data: unknown) => ({ get: async () => ({ text: async () => JSON.stringify(data) }) }) as unknown as R2Bucket;
  async function withPage(by: 'me' | 'other') {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    s.raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p_other', 'o@x.test', 'Other', 1)").run();
    s.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_a', ?, 'ai chips', 'AI chip supply chain', 1, 1)").run(by === 'me' ? s.person : 'p_other');
    s.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, subtitle, made_at, updated_at) VALUES ('pg_abcdefghijkl', 'tr_a', ?, 'HBM supply tightens', 'Thirteen articles today', 1, 1)").run(by === 'me' ? s.person : 'p_other');
    s.env.R2 = kept({ articles: [{ headline: 'TSMC adds CoWoS capacity' }] });
    return s;
  }
  it('is named to the agent: its title, its tiffin and what its data says', async () => {
    const s = await withPage('me');
    const calls = net(() => claude('The HBM news first.'));
    await s.go('/api/talk', { method: 'POST', body: { ...ASKED, open: 'pg_abcdefghijkl' } });
    const sent = JSON.stringify(calls[0]!.body);
    for (const w of ['HBM supply tightens', 'AI chip supply chain', 'Thirteen articles today', 'TSMC adds CoWoS capacity']) expect(sent).toContain(w);
  });
  it('is never read for a page that is not the person’s, or that is not there', async () => {
    const s = await withPage('other');
    const calls = net(() => claude('Say more.'));
    await s.go('/api/talk', { method: 'POST', body: { ...ASKED, open: 'pg_abcdefghijkl' } });
    await s.go('/api/talk', { method: 'POST', body: { ...ASKED, open: 'pg_nope' } });
    await s.go('/api/talk', { method: 'POST', body: { ...ASKED, open: { title: 'PLANTED-TITLE-9' } } });
    for (const c of calls) { const sent = JSON.stringify(c.body); expect(sent).not.toContain('HBM supply tightens'); expect(sent).not.toContain('PLANTED-TITLE-9'); }
  });
  it('is also a store’s page in the Lounge, whoever holds the tiffin', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    s.raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p_other', 'o@x.test', 'Other', 1)").run();
    const store = { origin: 'https://yarn-a.example', host: 'yarn-a.example', name: 'Yarn A', mark: 'YARN-A', kit: { banners: [] }, videos: [], pieces: ['Nordic mohair'],
      items: [{ name: 'Nordic mohair', url: 'https://yarn-a.example/m', price: 18, currency: 'USD', available: true, images: [], scenes: [], colours: [], about: 'Brushed mohair for a light Nordic sweater.' }] };
    s.raw.prepare("INSERT INTO tiffins (id, origin, name, made_by, data, made_at) VALUES ('yarn-a-example', 'https://yarn-a.example', 'YARN-A', 'p_other', ?, 1)").run(JSON.stringify(store));
    const calls = net(() => claude('The mohair first.'));
    await s.go('/api/talk', { method: 'POST', body: { ...ASKED, open: 't-yarn-a-example.1' } });
    await s.go('/api/talk', { method: 'POST', body: { ...ASKED, open: 't-yarn-a-example' } });
    const [product, cover] = calls.map((c) => JSON.stringify(c.body));
    for (const w of ['YARN-A', 'Nordic mohair', '18 USD', 'Brushed mohair for a light Nordic sweater']) expect(product).toContain(w);
    expect(cover).toContain('Nordic mohair');
  });
  it('is told to the agent as a page to answer from, not an occasion for a new one', () => {
    expect(TALK).toMatch(/"open"/);
    expect(TALK).toMatch(/"open"[\s\S]*Answer from it first only when they ask about it/);
  });
});

/*
 * Owner 12-09: "챗 창이 여러개의 창에서 열려있을때 연동되지 않음", and the talk kept on the server ("B로 해야하는 의무가
 * 있을걸? 그리고 그것이 개선에 도움이 될걸?"). The server writes each line itself; every window reads them after its cursor.
 */
describe('the talk is one talk in every window', () => {
  const A = 'w_windowAAAAAAAA', B = 'w_windowBBBBBBBB';
  it('keeps the person\'s words and the agent\'s answer, with the window they were said in', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('Tonkotsu, then shoyu.\n» Where to eat it | How to make it | Its history'));
    const open = await (await s.go('/api/talk/lines')).json() as { lines: unknown[]; cursor: number };
    expect(open).toEqual({ lines: [], cursor: 0 });
    await s.go('/api/talk', { method: 'POST', body: SAID, win: A });
    const r = await (await s.go(`/api/talk/lines?after=${open.cursor}`)).json() as { lines: { n: number }[]; cursor: number };
    expect(r.lines).toMatchObject([
      { who: 'me', win: A, text: 'What would you put in a page on ramen?' },
      { who: 'agent', win: A, text: 'Tonkotsu, then shoyu.', offers: ['Where to eat it', 'How to make it', 'Its history'] },
    ]);
    expect(r.cursor).toBe(r.lines[1]!.n);
  });
  it('a window that opened before anything was said reads the first line said elsewhere', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('Tonkotsu, then shoyu.'));
    const open = await (await s.go('/api/talk/lines')).json() as { cursor: number };
    await s.go('/api/talk', { method: 'POST', body: SAID, win: B });
    expect((await (await s.go(`/api/talk/lines?after=${open.cursor}`)).json() as { lines: unknown[] }).lines).toHaveLength(2);
  });
  it('another window reads only what came after its cursor', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('Tonkotsu, then shoyu.'));
    await s.go('/api/talk', { method: 'POST', body: SAID, win: A });
    const first = await (await s.go('/api/talk/lines')).json() as { cursor: number };
    await s.go('/api/talk', { method: 'POST', body: { said: [...SAID.said, { who: 'agent', text: 'Tonkotsu, then shoyu.' }, { who: 'me', text: 'And in Seoul?' }] }, win: B });
    const next = await (await s.go(`/api/talk/lines?after=${first.cursor}`)).json() as { lines: { who: string; win: string; text: string }[] };
    expect(next.lines.map((l) => [l.who, l.win, l.text])).toEqual([['me', B, 'And in Seoul?'], ['agent', B, 'Tonkotsu, then shoyu.']]);
  });
  it('keeps the person\'s words even when no answer came', async () => {
    const s = await signedIn();
    await s.go('/api/talk', { method: 'POST', body: SAID, win: A });
    expect(s.raw.prepare('SELECT who, win, text FROM talk_lines').all()).toEqual([{ who: 'me', win: A, text: 'What would you put in a page on ramen?' }]);
  });
  it('a window opened later, or the app reloaded, gets the talk so far back, and reads on from its last line', async () => {
    // Owner 12-10 (staging): reloaded, the curtain showed only its greeting while the agent still held the talk.
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('Tonkotsu, then shoyu.'));
    await s.go('/api/talk', { method: 'POST', body: SAID, win: A });
    const later = await (await s.go('/api/talk/lines')).json() as { lines: { who: string; text: string }[]; cursor: number };
    expect(later.lines.map((l) => [l.who, l.text])).toEqual([['me', 'What would you put in a page on ramen?'], ['agent', 'Tonkotsu, then shoyu.']]);
    expect(later.cursor).toBe((s.raw.prepare('SELECT MAX(n) AS n FROM talk_lines').get() as { n: number }).n);
  });
  it('the talk with the person\'s Hermes comes back too, with the agent\'s, in the order it was said (QA 2026-12-11: a reload kept the older lines and lost the last two turns)', async () => {
    const s = await signedIn();
    const id = (s.raw.prepare('SELECT id FROM people').get() as { id: string }).id, t = Date.now();
    const talk = (text: string, at: number) => s.raw.prepare("INSERT INTO talk_lines (person_id, win, who, text, att, tap, shows, at) VALUES (?, ?, 'agent', ?, 0, 0, NULL, ?)").run(id, A, text, at);
    const hermes = (who: 'me' | 'hermes', text: string, at: number, next: string | null = null) => s.raw.prepare('INSERT INTO hermes_lines (person_id, who, win, seat, text, next, at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, who, who === 'me' ? A : '', who === 'hermes' ? 'my-mac' : null, text, next, at);
    talk('Older talk with the agent.', t - 3000);
    hermes('me', 'first question', t - 2000);
    hermes('hermes', 'first answer', t - 1500, JSON.stringify(['Go on']));
    hermes('me', 'second question', t - 1000);
    hermes('hermes', 'second answer', t - 500);
    s.raw.prepare("INSERT INTO hermes_lines (person_id, who, seat, text, page_id, at) VALUES (?, 'hermes', 'my-mac', '', 'pg_none', ?)").run(id, t - 400);
    const back = await (await s.go('/api/talk/lines')).json() as { lines: { who: string; text: string; offers?: string[] }[]; cursor: number };
    expect(back.lines.map((l) => [l.who, l.text])).toEqual([['agent', 'Older talk with the agent.'], ['me', 'first question'], ['agent', 'first answer'], ['me', 'second question'], ['agent', 'second answer']]);
    expect(back.lines[2]!.offers).toEqual(['Go on']);
    // Only the talk's own cursor: Hermes's lines are read on by its own listening, so nothing shows twice.
    expect(back.cursor).toBe((s.raw.prepare('SELECT MAX(n) AS n FROM talk_lines').get() as { n: number }).n);
  });
  it('gives back only the last lines of a long talk, oldest first', async () => {
    const s = await signedIn();
    const id = (s.raw.prepare('SELECT id FROM people').get() as { id: string }).id;
    for (let i = 1; i <= RESTORED + 5; i++) s.raw.prepare("INSERT INTO talk_lines (person_id, win, who, text, att, tap, shows, at) VALUES (?, ?, 'agent', ?, 0, 0, NULL, ?)").run(id, A, `line ${i}`, Date.now());
    const back = await (await s.go('/api/talk/lines')).json() as { lines: { text: string }[] };
    expect(back.lines).toHaveLength(RESTORED);
    expect(back.lines[0]!.text).toBe('line 6');
    expect(back.lines.at(-1)!.text).toBe(`line ${RESTORED + 5}`);
  });
  it('reads nobody else\'s talk, and nothing signed out', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('Tonkotsu, then shoyu.'));
    await s.go('/api/talk', { method: 'POST', body: SAID, win: A });
    s.raw.exec('PRAGMA foreign_keys = OFF');
    s.raw.prepare("UPDATE talk_lines SET person_id = 'someone-else'").run();
    expect(await (await s.go('/api/talk/lines')).json()).toEqual({ lines: [], cursor: 0 });
    expect((await (await s.go('/api/talk/lines?after=0')).json() as { lines: unknown[] }).lines).toEqual([]);
    s.jar.clear();
    expect((await s.go('/api/talk/lines')).status).toBe(401);
  });
});

describe('the talk in the curtain', () => {
  it('is only for someone signed in, and only from the app itself', async () => {
    const { db } = d1();
    const r = await rails(new Request(ORIGIN + '/api/talk', { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(SAID) }), { DB: db });
    expect(r!.status).toBe(401);
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    expect((await s.go('/api/talk', { method: 'POST', body: SAID, header: false })).status).toBe(403);
  });

  it('runs on the house Claude key: the current Haiku at low effort, refusals re-run on the fallback, the person and their words as fenced material', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => claude('Broth first, then the noodle, then who makes it best near you.'));
    const r = await s.go('/api/talk', { method: 'POST', body: SAID });
    expect(await r.json()).toEqual({ text: 'Broth first, then the noodle, then who makes it best near you.', rail: 'house' });
    const sent = calls[0]!;
    expect(sent.url).toMatch(/^https:\/\/api\.anthropic\.com\/v1\/messages/);
    expect(sent.headers.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01');
    // A quick turn of the talk runs on the small family (too slow beside other agent services); only a page written whole runs on the Opus.
    expect(sent.body).toMatchObject({ model: 'claude-haiku-5-5', fallbacks: 'default', output_config: { effort: 'low' } });
    // The instructions are the constant; who the person is and what they said go fenced, as material.
    const body = sent.body as { system: string; messages: { content: string }[] };
    expect(body.system.startsWith(TALK)).toBe(true);
    expect(body.system).not.toContain('food');
    expect(body.messages[0]!.content).toContain('food, travel');
    expect(body.messages[0]!.content).toContain('Them: What would you put in a page on ramen?');
  });

  it('counts the house key per person per day, and says so plainly when the share is used', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', HOUSE_PER_PERSON: '2' });
    net(() => claude('Sure.'));
    expect((await s.go('/api/talk', { method: 'POST', body: SAID })).status).toBe(200);
    expect((await s.go('/api/talk', { method: 'POST', body: SAID })).status).toBe(200);
    const r = await s.go('/api/talk', { method: 'POST', body: SAID });
    expect([r.status, await r.json()]).toEqual([429, { error: 'HOUSE_LIMIT' }]);
  });

  it('lifts the per-person house share where the config says so, for everyone (*) or for listed addresses, and keeps the whole-house day share', async () => {
    const everyone = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', HOUSE_PER_PERSON: '2', HOUSE_UNLIMITED: '*' });
    net(() => claude('Sure.'));
    for (let i = 0; i < 5; i++) expect((await everyone.go('/api/talk', { method: 'POST', body: SAID })).status).toBe(200);

    const listed = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', HOUSE_PER_PERSON: '2' });
    const email = (listed.raw.prepare('SELECT email FROM people').get() as { email: string }).email;
    listed.env.HOUSE_UNLIMITED = `someone@else.example, ${email.toUpperCase()}`;
    for (let i = 0; i < 5; i++) expect((await listed.go('/api/talk', { method: 'POST', body: SAID })).status).toBe(200);

    const other = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', HOUSE_PER_PERSON: '2', HOUSE_UNLIMITED: 'someone@else.example' });
    for (let i = 0; i < 2; i++) expect((await other.go('/api/talk', { method: 'POST', body: SAID })).status).toBe(200);
    expect(await (await other.go('/api/talk', { method: 'POST', body: SAID })).json()).toEqual({ error: 'HOUSE_LIMIT' });

    const full = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', HOUSE_UNLIMITED: '*', HOUSE_PER_DAY: '2' });
    for (let i = 0; i < 2; i++) expect((await full.go('/api/talk', { method: 'POST', body: SAID })).status).toBe(200);
    expect(await (await full.go('/api/talk', { method: 'POST', body: SAID })).json()).toEqual({ error: 'HOUSE_FULL' });
  });

  it('never stands in for a reply: no rail, a busy provider, a refused key or a refusal each come back as a code', async () => {
    const none = await signedIn();
    expect(await (await none.go('/api/talk', { method: 'POST', body: SAID })).json()).toEqual({ error: 'MODEL_OFF' });
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    for (const [answer, why] of [
      [() => Response.json({ type: 'error', error: { type: 'rate_limit_error', message: 'slow down' } }, { status: 429 }), 'MODEL_BUSY'],
      [() => Response.json({ type: 'error', error: { type: 'authentication_error', message: 'bad key' } }, { status: 401 }), 'MODEL_OFF'],
      [() => claude('', 'refusal'), 'MODEL_REFUSED'],
    ] as const) {
      net(answer);
      expect(await (await s.go('/api/talk', { method: 'POST', body: SAID })).json()).toEqual({ error: why });
    }
  });

  it('shows a photo and a document to Claude beside the fenced words', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => claude('A bowl of khao soi.'));
    expect(await (await s.go('/api/talk', { method: 'POST', body: PHOTO })).json()).toEqual({ text: 'A bowl of khao soi.', rail: 'house' });
    const content = (calls[0]!.body as { messages: { content: { type: string; source?: { media_type: string; data: string }; text?: string }[] }[] }).messages[0]!.content;
    expect(content.map((c) => c.type)).toEqual(['image', 'document', 'text']);
    expect(content[0]!.source).toEqual({ type: 'base64', media_type: 'image/jpeg', data: JPEG });
    expect(content[1]!.source).toMatchObject({ media_type: 'application/pdf', data: PDF });
    expect(content[2]!.text).toContain('Them: What is this dish? [2 attachments]');
  });

  it('refuses what is not a photo or a PDF, more than three, or a file that is not what it says', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => claude('no'));
    const img = PHOTO.files[0]!;
    for (const files of [[{ ...img, type: 'image/svg+xml' }], [img, img, img, img], [{ ...img, data: PDF }], [{ ...img, data: JPEG + '<' }], [{ ...img, data: 'A'.repeat(5_000_004) }], 'x']) {
      const r = await s.go('/api/talk', { method: 'POST', body: { ...PHOTO, files } });
      expect([r.status, await r.json()]).toEqual([400, { error: 'FILE_REFUSED' }]);
    }
    expect(calls).toHaveLength(0);
    expect(filesOf({ files: [{ ...PHOTO.files[1]!, name: '../../etc/passwd' }] })).toEqual([{ type: 'application/pdf', data: PDF, name: '....etcpasswd' }]);
    expect(filesOf({})).toEqual([]);
  });

  it('a line sent with only a photo still counts as the person speaking', () => {
    expect(talkOf({ said: [{ who: 'agent', text: 'Hi' }, { who: 'me', text: '', att: 1 }] })).toBe('You: Hi\nThem: [an attachment]');
  });

  it('sends the last turns only, each cut short, and only when the person spoke last', () => {
    expect(talkOf({ said: [{ who: 'agent', text: 'Hi' }, { who: 'me', text: 'a' }, { who: 'me', text: 'b' }] })).toBe('You: Hi\nThem: a\nThem: b');
    expect(talkOf({ said: [{ who: 'me', text: 'a' }, { who: 'agent', text: 'b' }] })).toBeNull();
    expect(talkOf({ said: [{ who: 'me', text: 'x'.repeat(5000) }] })).toHaveLength(6 + 1200);
    expect(talkOf({ said: Array.from({ length: 40 }, (_, i) => ({ who: 'me', text: String(i) })) })!.split('\n')).toHaveLength(16);
    expect(talkOf({})).toBeNull();
  });
});

describe('a ChatGPT plan as the rail', () => {
  const PLAN = { OPENAI_SIWC_CLIENT_ID: 'app_test', VAULT_SECRET: SECRET, ANTHROPIC_API_KEY: 'sk-ant-test' };
  async function connected() {
    const s = await signedIn(PLAN);
    const env = { VAULT_SECRET: SECRET };
    s.raw.prepare("INSERT INTO plans (person_id, sub, email, access_enc, refresh_enc, expires_at, models, connected_at) VALUES (?, 'oa_1', 'p@example.com', ?, ?, ?, ?, ?)")
      .run(s.person, JSON.stringify(await seal(env, s.person, 'chatgpt:access', 'at-1')), JSON.stringify(await seal(env, s.person, 'chatgpt:refresh', 'rt-1')), Date.now() + 3_600_000, JSON.stringify(['gpt-5.5', 'gpt-5.5-mini']), Date.now());
    return s;
  }
  const sse = (...events: object[]) => new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });

  it('comes before the house key once connected, and its token goes only to OpenAI', async () => {
    const s = await connected();
    const calls = net(() => sse({ type: 'response.output_text.delta', delta: 'Tonkotsu, ' }, { type: 'response.output_text.delta', delta: 'then shoyu.' }, { type: 'response.completed', response: {} }));
    expect(await (await s.go('/api/talk', { method: 'POST', body: SAID })).json()).toEqual({ text: 'Tonkotsu, then shoyu.', rail: 'plan' });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('https://api.openai.com/v1/responses');
    expect(calls[0]!.headers.get('authorization')).toBe('Bearer at-1');
    expect(calls[0]!.body).toMatchObject({ model: 'gpt-5.5-mini', store: false, stream: true });
    expect(s.raw.prepare("SELECT n FROM spend WHERE key = 'all'").get()).toBeUndefined();
  });

  it('shows the plan the same attachments, inline', async () => {
    const s = await connected();
    const calls = net(() => sse({ type: 'response.output_text.delta', delta: 'Khao soi.' }, { type: 'response.completed', response: {} }));
    expect((await (await s.go('/api/talk', { method: 'POST', body: PHOTO })).json() as { rail: string }).rail).toBe('plan');
    const content = (calls[0]!.body as { input: { content: { type: string; image_url?: string; file_data?: string; filename?: string }[] }[] }).input[0]!.content;
    expect(content.map((c) => c.type)).toEqual(['input_text', 'input_image', 'input_file']);
    expect(content[1]!.image_url).toBe('data:image/jpeg;base64,' + JPEG);
    expect(content[2]).toMatchObject({ filename: 'menu 1.pdf', file_data: 'data:application/pdf;base64,' + PDF });
  });

  it('a used-up plan hands the turn to the house key; set aside, the plan is not asked at all', async () => {
    const s = await connected();
    net((url) => url.includes('openai') ? Response.json({ error: { code: 'subscription_sharing_usage_limit_exceeded' } }, { status: 429 }) : claude('Here.'));
    expect(await (await s.go('/api/talk', { method: 'POST', body: SAID })).json()).toEqual({ text: 'Here.', rail: 'house' });
    expect(await (await s.go('/api/plan', { method: 'POST', body: { use: false } })).json()).toEqual({ chatgpt: { connected: true, email: 'p@example.com', status: 'ok', active: false } });
    const calls = net(() => claude('Here.'));
    expect((await (await s.go('/api/talk', { method: 'POST', body: SAID })).json() as { rail: string }).rail).toBe('house');
    expect(calls.every((c) => !c.url.includes('openai'))).toBe(true);
  });

  it('a session OpenAI ended waits for one tap to reconnect, and the house key answers meanwhile', async () => {
    const s = await connected();
    net((url) => url.includes('openai') ? Response.json({ error: { code: 'chatpass_v2_scope_not_authorized' } }, { status: 403 }) : claude('Here.'));
    expect((await (await s.go('/api/talk', { method: 'POST', body: SAID })).json() as { rail: string }).rail).toBe('house');
    expect(await (await s.go('/api/rail')).json()).toMatchObject({ chatgpt: { status: 'reconnect' } });
  });

  it('a callback link carried to another browser connects nothing', async () => {
    const a = await connected();
    a.raw.prepare("INSERT INTO held (key, value, expires_at) VALUES ('cgstate:s1', ?, ?)").run(JSON.stringify({ person: 'g_someone_else', verifier: 'v', nonce: 'n' }), Date.now() + 60_000);
    const r = await a.go('/auth/chatgpt/callback?state=s1&code=c');
    expect(r.headers.get('location')).toBe(ORIGIN + '/?chatgpt=STATE_INVALID');
  });

  it('is off without a client or the vault, and says so on the way back', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    expect((await s.go('/auth/chatgpt/start')).headers.get('location')).toBe(ORIGIN + '/?chatgpt=OFF');
    expect(await (await s.go('/api/rail')).json()).toEqual({ chatgpt: null, house: true });
  });

  it('sealed tokens open only for their own person and purpose', async () => {
    const env = { VAULT_SECRET: SECRET };
    const box = await seal(env, 'g_a', 'chatgpt:access', 'secret-token');
    expect(await open(env, 'g_a', 'chatgpt:access', box)).toBe('secret-token');
    expect(await open(env, 'g_b', 'chatgpt:access', box)).toBeNull();
    expect(await open(env, 'g_a', 'chatgpt:refresh', box)).toBeNull();
  });
});

describe('a store link opens its field, in the way the person’s country talks', () => {
  const YARN = '<html><head><title>YARN-A 얀에이</title><meta property="og:site_name" content="얀에이(YARN-A)"><meta name="description" content="뜨개실, 니팅 키트, 대바늘 코바늘 전문 쇼핑몰"></head><body></body></html>';
  const asked = (body: unknown): string => (body as { messages: { content: string }[] }).messages[0]!.content;

  it('looks once at what the store says it is and talks about the field, with three offers, the way out and the store a tap away', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net((url) => url.startsWith('https://m.yarn-a.com')
      ? new Response(YARN, { headers: { 'content-type': 'text/html' } })
      : claude('뜨개질에 관심이 많으시군요. 어떤 쪽부터 담아 볼까요?\n» 요즘 뜨개 트렌드 | 뜨개 유튜버 | 해외 니터들'));
    const r = await s.go('/api/talk', { method: 'POST', country: 'KR', body: { said: [{ who: 'agent', text: 'Hi' }, { who: 'me', text: 'm.yarn-a.com' }] } });
    expect(await r.json()).toEqual({
      text: '뜨개질에 관심이 많으시군요. 어떤 쪽부터 담아 볼까요?',
      offers: ['요즘 뜨개 트렌드', '뜨개 유튜버', '해외 니터들'],
      unsure: '잘 모르겠어요, 골라 주세요',
      store: { url: 'https://m.yarn-a.com/', name: '얀에이(YARN-A)' },
      rail: 'house',
    });
    // Only the front page is read: no product pages before the person has said what they want.
    expect(calls.filter((c) => c.url.includes('yarn-a.com'))).toHaveLength(1);
    const model = calls.find((c) => c.url.includes('anthropic'))!.body as { system: string };
    expect(asked(model)).toContain('뜨개실, 니팅 키트');
    expect(model.system.startsWith(talkFor(mannerOf('KR')))).toBe(true);
    expect(model.system).toContain('해요체');
  });

  it('reads no store when no rail can answer, and only so many a day for one person', async () => {
    const off = await signedIn({});
    const none = net(() => new Response(YARN, { headers: { 'content-type': 'text/html' } }));
    const r = await off.go('/api/talk', { method: 'POST', body: { said: [{ who: 'me', text: 'https://m.yarn-a.com' }] } });
    expect(r.status).toBe(503);
    expect(none).toHaveLength(0);

    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', HOUSE_PER_PERSON: '999' });
    const calls = net((url) => url.includes('yarn-a') ? new Response(YARN, { headers: { 'content-type': 'text/html' } }) : claude('뜨개질이군요.'));
    for (let i = 0; i < GLANCES_PER_DAY + 2; i++) await s.go('/api/talk', { method: 'POST', body: { said: [{ who: 'me', text: 'https://m.yarn-a.com' }] } });
    expect(calls.filter((c) => c.url.includes('yarn-a'))).toHaveLength(GLANCES_PER_DAY);
  });

  it('talks plainly where it does not know the country, and drops an offer that is not three', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => claude('Ramen it is.\n» Broth | Noodles'));
    const r = await s.go('/api/talk', { method: 'POST', country: 'JP', body: SAID });
    expect(await r.json()).toEqual({ text: 'Ramen it is.', rail: 'house' });
    const model = calls[0]!.body as { system: string };
    expect(model.system).toContain('plain, simple English');
    expect(model.system).not.toContain('해요체');
    expect(asked(model)).toContain('warm');
  });
});

/*
 * The talk is kept 30 days, then deleted: a window reads only the lines said since it opened, so nothing
 * older is needed (PIPA art. 21, GDPR 5(1)(e): delete once the purpose is done).
 */
describe('the talk is kept 30 days', () => {
  const DAY = 86_400_000;
  /** Two people, each with a line said 31 days ago and one said 29 days ago. */
  async function talked(now: number) {
    const { db, raw } = d1();
    for (const p of ['p1', 'p2']) {
      raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, '', '', 0)").run(p, `${p}@x`);
      await keepLine(db, p, '', { who: 'me', text: 'old' }, now - 31 * DAY);
      await keepLine(db, p, '', { who: 'agent', text: 'recent' }, now - 29 * DAY);
    }
    const left = () => raw.prepare('SELECT person_id, text FROM talk_lines ORDER BY n').all();
    return { db, left };
  }
  const kept = [{ person_id: 'p1', text: 'recent' }, { person_id: 'p2', text: 'recent' }];

  it('forgets every person\'s lines older than 30 days, and keeps the rest', async () => {
    expect(TALK_DAYS).toBe(30);
    const now = Date.UTC(2026, 11, 10);
    const { db, left } = await talked(now);
    await forgetOld(db, now);
    expect(left()).toEqual(kept);
  });
  it('the keeper\'s tick forgets them', async () => {
    const { db, left } = await talked(Date.now());
    const waits: Promise<unknown>[] = [];
    const env = { DB: db, RUNS: { send: async () => {} }, ASSETS: {} as Fetcher } as never;
    await worker.scheduled({} as ScheduledController, env, { waitUntil: (p: Promise<unknown>) => waits.push(p) } as never);
    await Promise.all(waits);
    expect(left()).toEqual(kept);
  });
});

describe('the curator takes the expert\'s stance (docs/EXPERT-TOOLS.md)', () => {
  const told = talkFor(mannerOf('US'));
  it('is told to be the practitioner of the field, think what the expert relies on, and say what it cannot check', () => {
    expect(told).toContain('be the practitioner who would be asked');
    expect(told).toContain('what that expert relies on');
    expect(told).toContain('never claim to have checked what you cannot');
  });
  it('offers the three angles only to a vague interest, never to someone who says what they need', () => {
    expect(told).toContain('Only when what they want is still vague');
    expect(told).toContain('offer no angles and no list');
    expect(told).toContain('the one or two things that matter most');
  });
  it('keeps the gentle voice: short, warm, no lists, no jargon or lecture', () => {
    expect(told).toContain('warm and exact');
    expect(told).toContain('one to three short sentences');
    expect(told).toContain('never in jargon or a lecture');
  });
});

/*
 * Owner 12-10: when a model is first connected, not only Hermes but ChatGPT, Claude or any app, the agent speaks first
 * from what the person likes, or onboarding is not finished. The server sets no rule for when or what; it hands over the
 * fact (which AI just came, from its own state, never the app's words) and the prompt leaves the judgment to the agent.
 */
describe('the agent speaks first when an AI has just been connected', () => {
  it('is handed what was connected and what they like, and keeps only its own line of it', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => claude('Food and travel, then. Which place first?'));
    const r = await s.go('/api/talk', { method: 'POST', body: { said: [], wake: 'plan' } });
    expect(r.status).toBe(200);
    expect((await r.json() as { text: string }).text).toContain('Which place first?');
    const sent = JSON.stringify(calls[0]!.body);
    expect(sent).toContain('wake');
    expect(sent).toContain('ChatGPT');
    expect(sent).toContain('food');
    const kept = s.raw.prepare('SELECT who FROM talk_lines').all() as { who: string }[];
    expect(kept.map((k) => k.who)).toEqual(['agent']);
  });
  it('takes the kind of connection only from a short list, so the app cannot put words in the prompt', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => claude('Hello.'));
    for (const wake of ['PLANTED-WAKE-7', { x: 1 }, 7]) {
      const r = await s.go('/api/talk', { method: 'POST', body: { said: [], wake } });
      expect(r.status).toBe(400);
    }
    expect(calls).toHaveLength(0);
  });
  it('is asked only so many times a day for one person', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', HOUSE_PER_PERSON: '999' });
    net(() => claude('Hello.'));
    const codes: number[] = [];
    for (let i = 0; i < WAKES_PER_DAY + 2; i++) codes.push((await s.go('/api/talk', { method: 'POST', body: { said: [], wake: 'app' } })).status);
    expect(codes.filter((c) => c === 200)).toHaveLength(WAKES_PER_DAY);
    expect(codes.at(-1)).toBe(429);
  });
  it('is told in the prompt to speak from what they like, the judgment being the agent’s', () => {
    expect(TALK).toMatch(/Where the material has "wake"/);
  });
});

/*
 * Spec 12-11 (baseline 2): the person turns to another of their tiffins and no talk is going on; the agent speaks first about
 * that tiffin, from its open page, with taps for what comes next. Code hands over which tiffin (read from the person's own
 * page by its id); what to propose is the agent's.
 */
describe('the agent speaks first when the person turns to one of their tiffins', () => {
  const mine = (s: Awaited<ReturnType<typeof signedIn>>): void => {
    s.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_f1', ?, 'f1 2026', 'F1 2026', 1, 1)").run(s.person);
    s.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES ('pg_f1f1f1f1f1f1', 'tr_f1', ?, 'Singapore GP', 1, 1)").run(s.person);
  };
  it('is handed the tiffin turned to, keeps its three taps, and leaves the talk as it was', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    mine(s);
    const calls = net(() => claude('Abu Dhabi is next.\n» Race preview | Title maths | Pit-stop times'));
    const r = await s.go('/api/talk', { method: 'POST', body: { said: [], wake: 'tiffin', open: 'pg_f1f1f1f1f1f1' } });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ offers: ['Race preview', 'Title maths', 'Pit-stop times'] });
    const sent = JSON.stringify(calls[0]!.body);
    expect(sent).toContain('turned to');
    expect(sent).toContain('F1 2026');
    expect(s.raw.prepare('SELECT COUNT(*) AS n FROM talk_lines').get()).toEqual({ n: 0 });
  });
  it('needs a tiffin of their own to turn to', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => claude('Hello.'));
    for (const open of [undefined, 'pg_nope0000000', { title: 'PLANTED' }]) expect((await s.go('/api/talk', { method: 'POST', body: { said: [], wake: 'tiffin', open } })).status).toBe(400);
    expect(calls).toHaveLength(0);
  });
  it('is asked only so many times a day, apart from the wakes for a connection', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', HOUSE_PER_PERSON: '999' });
    mine(s);
    net(() => claude('Hello.'));
    const codes: number[] = [];
    for (let i = 0; i < TIFFIN_WAKES_PER_DAY + 1; i++) codes.push((await s.go('/api/talk', { method: 'POST', body: { said: [], wake: 'tiffin', open: 'pg_f1f1f1f1f1f1' } })).status);
    expect(codes.filter((c) => c === 200)).toHaveLength(TIFFIN_WAKES_PER_DAY);
    expect(codes.at(-1)).toBe(429);
    expect((await s.go('/api/talk', { method: 'POST', body: { said: [], wake: 'app' } })).status).toBe(200);
  });
});

describe('the greeting on opening the app (spec 12-11, baseline 1)', () => {
  it('names the tiffins it keeps as a source, offers its page as a card, and keeps the greeting as the first line of the talk', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    s.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_f1', ?, 'f1 2026', 'F1 2026', 1, 1)").run(s.person);
    const calls = net(() => claude('F1 2026 has Abu Dhabi on Sunday.\n▸ F1 2026 — the title decider, what each driver needs'));
    const r = await (await s.go('/api/talk', { method: 'POST', body: { said: [], wake: 'home' } })).json() as Record<string, unknown>;
    expect(r).toMatchObject({ sources: ['tiffins'], card: { brief: expect.stringContaining('title decider') } });
    expect(r.make).toBeUndefined();
    expect(JSON.stringify(calls[0]!.body)).toContain('just opened');
    // Owner 12-11: the greeting is the first line of the talk, so a reload gives it back and nothing asks for it again.
    expect(s.raw.prepare('SELECT who, text FROM talk_lines').all()).toEqual([{ who: 'agent', text: expect.stringContaining('Abu Dhabi on Sunday') }]);
  });
  it('names no source when nothing was read', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('Tell me what you keep checking.'));
    expect(await (await s.go('/api/talk', { method: 'POST', body: { said: [], wake: 'home' } })).json()).toMatchObject({ sources: [] });
  });
  it('is asked only a few times a day', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test', HOUSE_PER_PERSON: '999' });
    net(() => claude('Hello.'));
    const codes: number[] = [];
    for (let i = 0; i < HOME_WAKES_PER_DAY + 1; i++) codes.push((await s.go('/api/talk', { method: 'POST', body: { said: [], wake: 'home' } })).status);
    expect(codes.at(-1)).toBe(429);
    expect(codes.filter((c) => c === 200)).toHaveLength(HOME_WAKES_PER_DAY);
  });
});

/*
 * Owner 12-10: Google is the agent's first mission, but no rule in code decides when ("after three turns", "held off
 * fourteen days"). The server hands over facts (connected or not, when it last asked) and the prompt leaves the sense
 * of it to the agent. What stays in code is deterministic: a line is honoured only where Google can be connected.
 */
describe('Google as the agent’s mission', () => {
  // Signed in first (the staging test person), then Google is configured: the sign-in is not the point here.
  const withGoogle = async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    Object.assign(s.env, { VAULT_SECRET: btoa('v'.repeat(32)), GOOGLE_CLIENT_ID: 'login-id', GOOGLE_CLIENT_SECRET: 's' });
    return s;
  };
  /** What the model was given as material, not its instructions (which name the part too). */
  const materialOf = (call: { body: unknown }): string => JSON.stringify((call.body as { messages: unknown }).messages);
  const ASK = { said: [{ who: 'me', text: 'I fly to Lisbon next month.' }] };
  const REPLY = 'Lisbon next month, then. I could read your calendar to fit the pages around the trip; it only reads, and it is yours to say.\n⊞ Connect Google | Not now';

  it('is handed as facts: not connected, and never asked', async () => {
    const s = await withGoogle();
    const calls = net(() => claude('Lisbon, then.'));
    await s.go('/api/talk', { method: 'POST', body: ASK });
    expect(materialOf(calls[0]!)).toContain('not connected; never asked');
  });
  it('is not handed over where Google cannot be connected', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => claude('Lisbon, then.'));
    await s.go('/api/talk', { method: 'POST', body: ASK });
    expect(materialOf(calls[0]!)).not.toContain('not connected');
  });
  it('comes as two taps in the agent’s own words, the line itself never said', async () => {
    const s = await withGoogle();
    net(() => claude(REPLY));
    const r = await (await s.go('/api/talk', { method: 'POST', body: ASK })).json() as { text: string; google?: string[] };
    expect(r.google).toEqual(['Connect Google', 'Not now']);
    expect(r.text).not.toContain('⊞');
    expect(r.text).toContain('Lisbon');
  });
  it('is remembered as asked, and handed over so the agent can step back', async () => {
    const s = await withGoogle();
    const calls = net(() => claude(REPLY));
    await s.go('/api/talk', { method: 'POST', body: ASK });
    await s.go('/api/talk', { method: 'POST', body: ASK });
    expect(materialOf(calls[1]!)).toContain('not connected; asked 0 days ago');
  });
  it('is dropped where Google is already connected, or cannot be, whatever the model wrote', async () => {
    const off = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude(REPLY));
    const a = await (await off.go('/api/talk', { method: 'POST', body: ASK })).json() as { text: string; google?: string[] };
    expect(a.google).toBeUndefined();
    expect(a.text).not.toContain('⊞');
  });
  it('takes only two short, distinct labels', async () => {
    const s = await withGoogle();
    for (const bad of ['⊞ Connect Google', '⊞ A | A', '⊞ ' + 'x'.repeat(60) + ' | Not now', '⊞ One | Two | Three']) {
      net(() => claude('Lisbon, then.\n' + bad));
      const r = await (await s.go('/api/talk', { method: 'POST', body: ASK })).json() as { text: string; google?: string[] };
      expect(r.google).toBeUndefined();
      expect(r.text).not.toContain('⊞');
    }
  });
  it('is told in the prompt as a mission to take up when it plainly helps, the judgment being the agent’s', () => {
    expect(TALK).toMatch(/Where "google" says not connected/);
    expect(TALK).not.toMatch(/\b(three|3) turns\b|fourteen|14 days/i);
  });
});

/*
 * While a page is made, the curtain shows pages of the person's own they have not opened, chosen by the agent for what
 * they like. The code builds the candidates and keeps only what was offered; these tests use a fake model, so they prove
 * the plumbing and not that the agent chooses well.
 */
describe('pages to look at while one is made', () => {
  const ASKED = { said: [{ who: 'agent', text: 'Hi.' }, { who: 'me', text: 'Make me a ramen page' }] };
  async function withPages() {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    s.raw.prepare("INSERT INTO people (id, email, name, created_at) VALUES ('p_other', 'o@x.test', 'Other', 1)").run();
    s.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_a', ?, 'games', 'Word games', 1, 1), ('tr_o', 'p_other', 'x', 'Theirs', 1, 1)").run(s.person);
    const page = (id: string, by: string, track: string, title: string, at: number) => s.raw.prepare('INSERT INTO pages (id, track_id, made_by, title, subtitle, color, made_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, track, by, title, 'sub ' + title, '#223344', at, at);
    page('pg_unseenaaaaaaa', s.person, 'tr_a', 'Daily crossword', 5);
    page('pg_unseenbbbbbbb', s.person, 'tr_a', 'Quiz of the week', 4);
    page('pg_seencccccccc', s.person, 'tr_a', 'Already read', 3);
    page('pg_reportdddddd', s.person, 'tr_a', 'Reported one', 2);
    page('pg_othereeeeeee', 'p_other', 'tr_o', 'Somebody else’s', 1);
    s.raw.prepare("INSERT INTO page_seen (page_id, person_id, items, at) VALUES ('pg_seencccccccc', ?, '[]', 1)").run(s.person);
    s.raw.prepare("INSERT INTO marks (page_id, person_id, kind, at) VALUES ('pg_reportdddddd', ?, 'report', 1)").run(s.person);
    return s;
  }
  it('offers the model only their own pages they have not opened or reported', async () => {
    const s = await withPages();
    const calls = net(() => claude('Ramen it is.\n▸ Ramen — broth'));
    await s.go('/api/talk', { method: 'POST', body: ASKED });
    const sent = JSON.stringify(calls[0]!.body);
    expect(sent).toContain('pg_unseenaaaaaaa');
    expect(sent).toContain('pg_unseenbbbbbbb');
    for (const out of ['pg_seencccccccc', 'pg_reportdddddd', 'pg_othereeeeeee']) expect(sent).not.toContain(out);
  });
  it('shows the ones the agent chose, in its order, and never the line that chose them', async () => {
    const s = await withPages();
    net(() => claude('Ramen it is.\n▹ pg_unseenbbbbbbb pg_unseenaaaaaaa\n▸ Ramen — broth'));
    const r = (await (await s.go('/api/talk', { method: 'POST', body: ASKED })).json()) as { text: string; meanwhile?: unknown; make?: unknown };
    expect(r.text).toBe('Ramen it is.');
    expect(r.meanwhile).toEqual([
      { id: 'pg_unseenbbbbbbb', title: 'Quiz of the week', tiffin: 'Word games', color: '#223344' },
      { id: 'pg_unseenaaaaaaa', title: 'Daily crossword', tiffin: 'Word games', color: '#223344' },
    ]);
  });
  it('drops an id it did not offer, however the model got it, and shows nothing when none is left', async () => {
    const s = await withPages();
    net(() => claude('Ramen it is.\n▹ pg_othereeeeeee pg_seencccccccc pg_madeup0000000\n▸ Ramen — broth'));
    const r = (await (await s.go('/api/talk', { method: 'POST', body: ASKED })).json()) as { meanwhile?: unknown; make?: unknown };
    expect(r.make).toEqual({ into: 'Ramen', brief: 'broth' });
    expect(r.meanwhile).toBeUndefined();
  });
  it('shows none when no page is being made', async () => {
    const s = await withPages();
    net(() => claude('Ramen is good.\n▹ pg_unseenaaaaaaa'));
    const r = await (await s.go('/api/talk', { method: 'POST', body: ASKED })).json();
    expect(r).toEqual({ text: 'Ramen is good.', rail: 'house' });
  });
  it('is never said while the reply is still coming, and the prompt no longer promises that they can look around', () => {
    expect(shownOf('On it.\n▹ pg_unseenaaaaaaa')).toBe('On it.');
    expect(TALK).toContain('▹');
    expect(TALK).not.toMatch(/look around/);
  });
});

describe('the in-app reply keeps the same floor as Hermes', () => {
  const ASK = { said: [{ who: 'agent', text: 'Hi.' }, { who: 'me', text: 'What is tiffin?' }] };
  it('takes out call-centre lines and the food box emoji', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('무엇을 도와드릴까요? 오늘 조수는 7시예요 🍱'));
    const r = (await (await s.go('/api/talk', { method: 'POST', body: ASK })).json()) as { text: string };
    expect(r.text).toBe('오늘 조수는 7시예요');
  });
  it('drops a sentence that calls tiffin a lunch box, and keeps the rest', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('tiffin is like a bento of pages. It keeps what you follow and brings it as it moves.'));
    const r = (await (await s.go('/api/talk', { method: 'POST', body: ASK })).json()) as { text: string };
    expect(r.text).toBe('It keeps what you follow and brings it as it moves.');
  });
  it('the agent answers about the open page only when asked, and never gives the same summary twice', () => {
    expect(String(TALK)).toMatch(/only when they ask about it/);
    expect(String(TALK)).toMatch(/never give the same summary twice/i);
  });
});

describe('the reply speaks the language of the last line, wherever the request comes from', () => {
  it('a Korean line from the US is answered in the Korean manner, with the way out in Korean', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => claude('좋아요.\n» 하나 | 둘 | 셋'));
    const r = (await (await s.go('/api/talk', { method: 'POST', country: 'US', body: { said: [{ who: 'agent', text: 'Hi' }, { who: 'me', text: '요즘 읽을 만한 거 있어요?' }] } })).json()) as { unsure?: string };
    expect(r.unsure).toBe('잘 모르겠어요, 골라 주세요');
    expect((calls[0]!.body as { system: string }).system.startsWith(talkFor(mannerOf('KR')))).toBe(true);
  });
  it('an English line from Korea is answered in English, with no Korean in the way out', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    const calls = net(() => claude('Sure.\n» One | Two | Three'));
    const r = (await (await s.go('/api/talk', { method: 'POST', country: 'KR', body: { said: [{ who: 'agent', text: 'Hi' }, { who: 'me', text: 'Anything good to read lately?' }] } })).json()) as { unsure?: string };
    expect(r.unsure).toBe('Not sure, you pick');
    expect((calls[0]!.body as { system: string }).system).not.toContain('해요체');
  });
});

describe('a page is not started while one is being made', () => {
  const ASKED = { said: [{ who: 'agent', text: 'Hi.' }, { who: 'me', text: 'Make me a ramen page' }] };
  it('answers with no make and says why, and tells the agent a page is being made', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    s.raw.prepare("INSERT INTO runs (id, person_id, kind, lock, asked, rules, state, started_at) VALUES ('run_open', ?, 'make', ?, ?, 'x', 'making', ?)").run(s.person, 'make:' + s.person, JSON.stringify({ brief: 'Tide tables', into: 'Sea' }), Date.now());
    const calls = net(() => claude('Ramen it is.\n▸ Ramen — broth'));
    const r = (await (await s.go('/api/talk', { method: 'POST', body: ASKED })).json()) as { text: string; make?: unknown; busy?: string };
    expect(r.make).toBeUndefined();
    expect(r.busy).toBe('MAKING');
    expect(r.text).toBe('Ramen it is.');
    expect(JSON.stringify(calls[0]!.body)).toContain('Tide tables');
  });
  it('starts it when nothing is being made', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('Ramen it is.\n▸ Ramen — broth'));
    const r = (await (await s.go('/api/talk', { method: 'POST', body: ASKED })).json()) as { make?: unknown; busy?: string };
    expect(r.make).toEqual({ into: 'Ramen', brief: 'broth' });
    expect(r.busy).toBeUndefined();
  });
  it('the agent points to More for how a page was made, and names no model', () => {
    expect(TALK).toMatch(/More on that page shows its maker how it was made[^']*never name a model/);
  });
  it('the agent is told a complaint or thanks is not a page to make', () => {
    expect(TALK).toMatch(/complaint or thanks is not a page/i);
  });
});

/**
 * Each tiffin keeps its own talk: a line said over one of the person's pages is kept in that page's tiffin, a window
 * reads back only the talk of the tiffin it stands in (none: Home), and the agent gets that talk with one line for each
 * other tiffin's, never their whole talk.
 */
describe('each tiffin keeps its own talk', () => {
  const A = 'w_windowAAAAAAAA';
  const rooms = (s: Awaited<ReturnType<typeof signedIn>>) => {
    for (const [t, subject] of [['tr_seaaaaaaaaaa', 'Sea tides'], ['tr_ramenaaaaaaa', 'Ramen nights']] as const) {
      s.raw.prepare('INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, ?, ?, ?, 1, 1)').run(t, s.person, subject.toLowerCase(), subject);
    }
    s.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES ('pg_seaaaaaaaaaa', 'tr_seaaaaaaaaaa', ?, 'Tides', 1, 1)").run(s.person);
    s.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES ('pg_ramenaaaaaaa', 'tr_ramenaaaaaaa', ?, 'Broth', 1, 1)").run(s.person);
    s.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES ('pg_seabbbbbbbbb', 'tr_seaaaaaaaaaa', ?, 'Swell', 2, 2)").run(s.person);
  };
  it('keeps a line said over a page in that page\'s tiffin, and one said elsewhere at Home', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    rooms(s);
    net(() => claude('Low tide at six.'));
    await s.go('/api/talk', { method: 'POST', body: { ...SAID, open: 'pg_seaaaaaaaaaa' }, win: A });
    await s.go('/api/talk', { method: 'POST', body: SAID, win: A });
    expect(s.raw.prepare('SELECT who, track_id, thread_page FROM talk_lines ORDER BY n').all()).toEqual([
      { who: 'me', track_id: 'tr_seaaaaaaaaaa', thread_page: 'pg_seaaaaaaaaaa' }, { who: 'agent', track_id: 'tr_seaaaaaaaaaa', thread_page: 'pg_seaaaaaaaaaa' },
      { who: 'me', track_id: null, thread_page: null }, { who: 'agent', track_id: null, thread_page: null },
    ]);
  });
  it('a page that is not the person\'s own keeps the line at Home', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    rooms(s);
    s.raw.exec('PRAGMA foreign_keys = OFF');
    s.raw.prepare("UPDATE pages SET made_by = 'someone-else' WHERE id = 'pg_seaaaaaaaaaa'").run();
    net(() => claude('Low tide at six.'));
    await s.go('/api/talk', { method: 'POST', body: { ...SAID, open: 'pg_seaaaaaaaaaa' }, win: A });
    expect(s.raw.prepare('SELECT DISTINCT track_id FROM talk_lines').all()).toEqual([{ track_id: null }]);
  });
  it('a window reads back only the talk of the tiffin it stands in, Hermes\'s with it', async () => {
    const s = await signedIn();
    rooms(s);
    const t = Date.now();
    const page = (track: string | null) => (track === 'tr_seaaaaaaaaaa' ? 'pg_seaaaaaaaaaa' : track === 'tr_ramenaaaaaaa' ? 'pg_ramenaaaaaaa' : null);
    const talk = (text: string, track: string | null, at: number) => s.raw.prepare("INSERT INTO talk_lines (person_id, win, who, text, att, tap, shows, at, track_id, thread_page) VALUES (?, ?, 'agent', ?, 0, 0, NULL, ?, ?, ?)").run(s.person, A, text, at, track, page(track));
    talk('home line', null, t - 4000);
    talk('sea line', 'tr_seaaaaaaaaaa', t - 3000);
    talk('ramen line', 'tr_ramenaaaaaaa', t - 2000);
    s.raw.prepare("INSERT INTO hermes_lines (person_id, who, win, seat, text, at, track_id, thread_page) VALUES (?, 'hermes', '', 'my-mac', 'hermes on sea', ?, 'tr_seaaaaaaaaaa', 'pg_seaaaaaaaaaa')").run(s.person, t - 1000);
    const read = async (q: string) => ((await (await s.go('/api/talk/lines' + q)).json()) as { lines: { text: string }[] }).lines.map((l) => l.text);
    expect(await read('?open=pg_seaaaaaaaaaa')).toEqual(['sea line', 'hermes on sea']);
    expect(await read('?open=pg_ramenaaaaaaa')).toEqual(['ramen line']);
    expect(await read('')).toEqual(['home line']);
    // Read on after a cursor, too: only that tiffin's new lines.
    const cur = (s.raw.prepare('SELECT MIN(n) AS n FROM talk_lines').get() as { n: number }).n;
    expect(await read(`?open=pg_ramenaaaaaaa&after=${cur}`)).toEqual(['ramen line']);
  });
  it('a page is a thread of its tiffin: a window over another page of the same tiffin reads none of it (owner spec 2026-12-13)', async () => {
    const s = await signedIn();
    rooms(s);
    const t = Date.now();
    const said = (text: string, page: string | null, at: number) => s.raw.prepare("INSERT INTO talk_lines (person_id, win, who, text, att, tap, shows, at, track_id, thread_page) VALUES (?, ?, 'me', ?, 0, 0, NULL, ?, 'tr_seaaaaaaaaaa', ?)").run(s.person, A, text, at, page);
    said('about the tides page', 'pg_seaaaaaaaaaa', t - 3000);
    said('about the swell page', 'pg_seabbbbbbbbb', t - 2000);
    said('kept before threads', null, t - 1000);
    s.raw.prepare("INSERT INTO hermes_lines (person_id, who, win, seat, text, at, track_id, thread_page) VALUES (?, 'hermes', '', 'my-mac', 'hermes on swell', ?, 'tr_seaaaaaaaaaa', 'pg_seabbbbbbbbb')").run(s.person, t - 500);
    const read = async (q: string) => ((await (await s.go('/api/talk/lines' + q)).json()) as { lines: { text: string }[] }).lines.map((l) => l.text);
    expect(await read('?open=pg_seaaaaaaaaaa')).toEqual(['about the tides page']);
    expect(await read('?open=pg_seabbbbbbbbb')).toEqual(['about the swell page', 'hermes on swell']);
  });
  it('the agent is given no other tiffin\'s or page\'s talk at all (owner spec 2026-12-13: nothing mixes into the prompt)', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    rooms(s);
    const t = Date.now();
    const talk = (text: string, track: string, at: number) => s.raw.prepare("INSERT INTO talk_lines (person_id, win, who, text, att, tap, shows, at, track_id) VALUES (?, ?, 'agent', ?, 0, 0, NULL, ?, ?)").run(s.person, A, text, at, track);
    talk('An older ramen thought that must not travel.', 'tr_ramenaaaaaaa', t - 3000);
    talk('Shoyu broth is the one to try first.\nSecond line that stays behind.', 'tr_ramenaaaaaaa', t - 2000);
    talk('Low tide at six.', 'tr_seaaaaaaaaaa', t - 1000);
    const calls = net(() => claude('Spring tides next week.'));
    await s.go('/api/talk', { method: 'POST', body: { ...SAID, open: 'pg_seaaaaaaaaaa' }, win: A });
    const sent = JSON.stringify(calls[0]!.body);
    expect(sent).not.toContain('Shoyu broth');
    expect(sent).not.toContain('other tiffins lately');
    expect(sent).not.toContain('Second line that stays behind');
    expect(sent).not.toContain('An older ramen thought');
    expect(sent).not.toContain('Sea tides: Low tide');
  });
});

/**
 * A rough ask is talked over first (owner spec 2026-12-13: "새로운 거 참신한 거" went straight to a two-minute make). The
 * agent sketches the page as a visual and asks; a reply that still asks them whether to go is never started on its own:
 * its page comes as a card to start or hide (staging 12-13: "이 분야로 티핀을 하나 만들어 볼까요?" carried a ⊕ and began).
 */
describe('a make is started only once they said yes', () => {
  it('a reply that asks whether to go offers its tiffin as a card, and starts nothing', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('디자인과 라이프스타일 흐름이 좋겠어요. 이 분야로 티핀을 하나 만들어 볼까요?\n⊕ tracking: 디자인과 라이프스타일 트렌드'));
    const body = await (await s.go('/api/talk', { method: 'POST', body: SAID })).json() as { make?: unknown; card?: unknown };
    expect(body.make).toBeUndefined();
    expect(body.card).toEqual({ keep: { character: 'tracking', subject: '디자인과 라이프스타일 트렌드' } });
    expect(s.raw.prepare('SELECT COUNT(*) AS n FROM runs').get()).toEqual({ n: 0 });
  });
  it('a page brief under a question is a card too', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('이런 구성으로 갈까요?\n▸ 새로운 것 — 이번 주 처음 나온 물건 다섯'));
    const body = await (await s.go('/api/talk', { method: 'POST', body: SAID })).json() as { make?: unknown; card?: unknown };
    expect(body.make).toBeUndefined();
    expect(body.card).toMatchObject({ brief: '이번 주 처음 나온 물건 다섯' });
  });
  it('a reply that says what it puts in, after their yes, starts it', async () => {
    const s = await signedIn({ ANTHROPIC_API_KEY: 'sk-ant-test' });
    net(() => claude('Ramen it is.\n▸ Ramen — broth'));
    const body = await (await s.go('/api/talk', { method: 'POST', body: SAID })).json() as { make?: unknown; card?: unknown };
    expect(body.make).toMatchObject({ brief: 'broth' });
    expect(body.card).toBeUndefined();
  });
  it('the agent is told to talk a rough ask over with a sketch before it briefs anything', () => {
    expect(TALK).toMatch(/rough/i);
    expect(TALK).toMatch(/sketch/i);
    expect(TALK).toMatch(/only (once|after) they (have )?said yes/i);
  });
});
