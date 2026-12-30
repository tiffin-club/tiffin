import { ring, type BellEnv } from './bell.js';
import { CALL, calledOf, dropCall, keepCall, WHEN_CALLED } from './calls.js';
import { vaultOn, type VaultEnv } from '../model/vault.js';
import { deviceCookie, personOf } from '../account/auth.js';
import { randomId } from '../account/google.js';
import { hold, take } from '../account/held.js';
import { appMark, appName, knownApp, signInPage, verifiedMark } from './consent.js';
import { allowMore, holds, SCOPE, SCOPES, sha, switchOne, type Scope } from './oauth.js';

/*
 * The doctor (CONTEXT.md; owner 2026-12-23): a person's AI app says tiffin is connected and has no tool to call. An app
 * with no tools can call nothing here, so this is a page the person opens, /mcp/doctor, never a tool. Each connection is
 * read by itself, not by its name: an old one that works would hide the new one that does not.
 *
 * What it reads is kept as it happens (table app_steps): allowed, renewed, hello (initialize), list (tools/list), done and
 * bad (tools/call), events (events/list), away (a key turned away). A time, a count and a word; never what was sent.
 */
export type Step = 'allowed' | 'renewed' | 'hello' | 'list' | 'done' | 'bad' | 'away' | 'events';
type Kept = { at: number; n: number; note: string };
export interface Seen { live: boolean; on: boolean; steps: Partial<Record<Step, Kept>>; /** What its key holds, as kept; not given, what it was refused is still refused. */ scopes?: string }
export type State = 'well' | 'off' | 'ended' | 'away' | 'unasked' | 'unused' | 'short' | 'granted' | 'erring' | 'unknown';

const KEEP = 'INSERT INTO app_steps (person_id, app_id, origin, step, at, n, note) VALUES (?, ?, ?, ?, ?, 1, ?) ON CONFLICT(person_id, app_id, origin, step) DO UPDATE SET at = excluded.at, n = n + 1, note = excluded.note';
/** Keeps a step. An app is answered whether or not it could be kept. */
export async function keepStep(db: D1Database, who: { person: string; app: string }, origin: string, step: Step, note = '', now = Date.now()): Promise<void> {
  try { await db.prepare(KEEP).bind(who.person, who.app, origin, step, now, note.slice(0, 60)).run(); } catch { /* the answer matters more */ }
}

/** A request turned away with 401: whose key it was, while its row is still there; else counted on one row, once a minute at most. */
export async function keepAway(db: D1Database, request: Request, origin: string, now = Date.now()): Promise<void> {
  const t = (request.headers.get('authorization') ?? '').match(/^Bearer ([A-Za-z0-9_-]{20,100})$/)?.[1];
  if (!t) return; // no key sent: how every app first asks where to sign in
  try {
    const r = await db.prepare("SELECT person_id, app_id, expires_at, audience FROM app_tokens WHERE hash = ? AND kind = 'access'").bind(await sha(t)).first<{ person_id: string; app_id: string; expires_at: number; audience: string | null }>();
    if (r) await keepStep(db, { person: r.person_id, app: r.app_id }, origin, 'away', r.expires_at <= now ? 'expired' : r.audience && r.audience !== origin ? 'elsewhere' : 'off', now);
    else await db.prepare(KEEP + ' WHERE excluded.at - app_steps.at > 60000').bind('', '', origin, 'away', now, 'unknown').run();
  } catch { /* the answer matters more */ }
}

/** What its last refused call needed, any one of them, while its key still holds none of them; [] once it does. */
const lacking = ({ steps: s, scopes = '' }: Seen): Scope[] => {
  const need = s.bad?.note.startsWith('scope:') ? SCOPES.filter((x) => s.bad!.note.slice(6).split(' ').includes(x)) : [], held = scopes.split(' ');
  return need.some((x) => holds(held, x)) ? [] : need;
};

/** The first step missing. `reached`: how many of the page's four marks it has (allowed, hello, list, call). */
export function diagnose(l: Seen): { state: State; reached: number } {
  const { live, on, steps: s } = l;
  const at = (...k: Step[]): number => Math.max(0, ...k.map((x) => s[x]?.at ?? 0));
  const reached = at('done') ? 4 : at('list', 'bad') ? 3 : at('hello') ? 2 : 1;
  // Turned away while switched off says nothing of its key: once on again, it is only `expired` that needs a new connection.
  const state: State = !live ? 'ended' : !on ? 'off'
    : s.away?.note === 'expired' && at('away') > at('allowed', 'renewed', 'hello', 'list', 'done', 'bad') ? 'away'
    : at('bad') > at('done') && lacking(l).length ? 'short' : at('bad') > at('done') ? (s.bad!.note.startsWith('scope:') ? 'granted' : 'erring')
    : at('done') ? 'well' : at('list') ? 'unused' : at('allowed', 'hello') ? 'unasked' : 'unknown';
  return { state, reached };
}

/** `back`: the callback that says whose app it is (src/connector/consent.ts): one that is not a known product's, when it registered any. */
/** `app`: what it is called; one that came by a pairing line (src/connector/pair.ts) has no callback, and is called as its person's own agent named itself. */
interface Link extends Seen { id: string; name: string; app: string; paired: boolean; host: string; back: string; made: number; scopes: string }
const ENDED_KEPT = 30 * 86_400_000;

/** Every connection of this person's at this origin, one per registration, newest first. */
async function linksOf(db: D1Database, person: string, origin: string, now = Date.now()): Promise<Link[]> {
  const rows = (await db.prepare(`SELECT a.id, a.name, a.redirects, a.made_at,
      (SELECT COUNT(*) FROM app_paused p WHERE p.person_id = ?1 AND p.app_id = a.id) AS off,
      (SELECT COALESCE(t.scope, '${SCOPE}') FROM app_tokens t WHERE t.person_id = ?1 AND t.app_id = a.id AND t.kind = 'refresh' AND t.used_at IS NULL AND t.expires_at > ?3 AND (t.audience IS NULL OR t.audience = ?2) ORDER BY t.expires_at DESC LIMIT 1) AS scope
    FROM apps a WHERE a.id IN (SELECT app_id FROM app_tokens WHERE person_id = ?1 AND (audience IS NULL OR audience = ?2) UNION SELECT app_id FROM app_steps WHERE person_id = ?1 AND origin = ?2)
    ORDER BY a.made_at DESC`).bind(person, origin, now).all<{ id: string; name: string; redirects: string; made_at: number; off: number; scope: string | null }>()).results;
  const steps = (await db.prepare('SELECT app_id, step, at, n, note FROM app_steps WHERE person_id = ? AND origin = ?').bind(person, origin).all<Kept & { app_id: string; step: Step }>()).results;
  return rows.map((r) => { const backs = JSON.parse(r.redirects) as string[], back = backs.find((x) => !knownApp(x)) ?? backs[0] ?? origin, paired = !backs.length; return {
    id: r.id, name: r.name, app: paired ? r.name : appName(back), paired, host: paired ? 'paired' : new URL(back).host, back, made: r.made_at, scopes: r.scope ?? '', live: r.scope !== null, on: !r.off,
    steps: Object.fromEntries(steps.filter((s) => s.app_id === r.id).map(({ step, at, n, note }) => [step, { at, n, note }])) as Seen['steps'],
  }; }).filter((l) => l.live || Math.max(l.made, ...Object.values(l.steps).map((s) => s.at)) > now - ENDED_KEPT);
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const MAY: Record<string, string> = { 'pages:create': 'add pages', 'pages:edit': 'change pages', 'pages:trash': 'use the Trash', datasets: 'keep data', journal: 'open your journal', comments: 'comment under your name' };

/** What is so, and the one thing to do about it. */
function said(l: Link, state: State): [string, string] {
  const app = l.app, again = l.paired ? `Make a new pairing line in tiffin and paste it to ${app}.` : `In ${app}, disconnect tiffin and connect it again.`;
  // OpenAI's help, "Connecting custom MCP servers in ChatGPT" (read 2026-12-23): a new conversation, @, and per message.
  const chat = l.paired ? again : verifiedMark(l.back) === 'openai' ? 'On ChatGPT’s website, start a new chat, type @ and pick tiffin. Pick it again for each request.' : `Start a new chat in ${app} and turn tiffin on in it.`;
  switch (state) {
    // Never "working": a call that once came through says nothing of the chat in front of them.
    case 'well': return ['Last used', `No tiffin tools in a chat? ${chat}`];
    case 'off': return ['Switched off', ''];
    case 'ended': return ['This connection has ended', again];
    case 'away': return ['Its access ran out and it did not renew', again];
    case 'unasked': return ['It has not asked for its tools', l.paired ? again : `${again} ${chat}`];
    case 'unused': return ['It was given its tools and has used none', chat];
    case 'short': return [`It may not ${lacking(l).map((x) => MAY[x]).join(' or ')}`, ''];
    // What it was refused has been allowed since, on this page or as it connected again: nothing to reconnect (12-24).
    case 'granted': return ['Allowed', `Go back to ${app} and ask again.`];
    case 'erring': return [`tiffin turned down its last call, ${l.steps.bad!.note}`, 'Ask your chat what tiffin answered.'];
    case 'unknown': return ['Not seen lately', `${chat} Then look here again.`];
  }
}

const stamp = (t: number): string => new Date(t).toISOString().slice(0, 16).replace('T', ' ') + 'Z';
/** For whoever helps: every step with its time, and nothing that opens anything. No email, and the app by the start of its id. */
function report(links: Link[], origin: string, tools: string, now: number): string {
  return [`tiffin doctor, ${origin}, ${stamp(now)}, tools now ${tools}`, ...(links.length ? links.map((l) => [
    `${l.name} (${l.host}) ${l.id.slice(0, 8)}: ${diagnose(l).state}`, `  registered ${stamp(l.made)}; allowed: ${l.scopes || 'nothing now'}`,
    ...(['allowed', 'renewed', 'hello', 'list', 'done', 'bad', 'away'] as const).flatMap((k) => { const s = l.steps[k]; return s ? [`  ${k} ${stamp(s.at)} x${s.n}${s.note ? ` ${s.note}` : ''}`] : []; })].join('\n')) : ['No AI app is connected to this account.'])].join('\n');
}

const CSS = `*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;background:#0f0f10;color:#ededed;font:15px/20px -apple-system,system-ui,sans-serif;padding:calc(24px + env(safe-area-inset-top)) 24px calc(32px + env(safe-area-inset-bottom));-webkit-tap-highlight-color:transparent}
main{width:100%;max-width:400px;margin:0 auto;display:flex;flex-direction:column;gap:24px}header{display:flex;align-items:center;justify-content:space-between}header a{display:grid;place-items:center;width:44px;height:44px;margin:-8px -12px -8px 0;color:#a1a1a6;border-radius:22px}.mark{display:block;width:40px;height:auto}
h1{margin:0;font-size:24px;line-height:32px;font-weight:500;overflow-wrap:anywhere}h2{margin:0;font-size:16px;line-height:24px;font-weight:500;overflow-wrap:anywhere}p{margin:0;color:#a1a1a6;overflow-wrap:anywhere;text-wrap:pretty}
ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:16px}li{border-radius:16px;background:#19191b;padding:16px;display:flex;flex-direction:column;gap:16px}
.app{display:flex;align-items:center;gap:12px}.app svg{flex:none}.app b{width:24px;text-align:center}.app div{min-width:0}.app time{display:block;font-size:13px;color:#85858b}
.way{display:flex;align-items:center}.way i{flex:none;width:12px;height:12px;border-radius:6px;background:#ededed}.way i+i{margin-left:0}.way span{flex:1;height:2px;background:#ededed}.way .no{background:none;box-shadow:inset 0 0 0 2px #ff6961}.way .far{background:none;box-shadow:inset 0 0 0 2px #48484b}.way .cut{background:#2c2c2f}
.say{display:flex;flex-direction:column;gap:4px}form{margin:0}button,summary{display:grid;place-items:center;width:100%;height:44px;border:0;border-radius:12px;background:#2c2c2f;color:#ededed;font:500 15px system-ui;cursor:pointer;touch-action:manipulation;transition:transform 140ms cubic-bezier(.22,1,.36,1)}
summary{list-style:none;background:none;color:#a1a1a6}summary::-webkit-details-marker{display:none}details[open] summary{display:none}.go{background:#ededed;color:#0f0f10}.end{background:#ff6961;color:#0f0f10}
textarea{width:100%;resize:none;border:0;border-radius:12px;padding:12px;background:#0f0f10;color:#ededed;font:16px/22px system-ui;margin:0 0 8px}form.say button+button{margin-top:4px}button:active,summary:active{transform:scale(.98)}:focus-visible{outline:2px solid #ededed;outline-offset:2px}@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;
const JS = `for(const t of document.querySelectorAll('time'))t.textContent=new Date(t.dateTime).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
for(const b of document.querySelectorAll('[data-copy]'))b.onclick=()=>navigator.clipboard.writeText(b.dataset.copy).then(()=>{b.textContent='Copied'});`;

const NAMES = ['Allowed', 'Reached tiffin', 'Given its tools', 'Used one'];
function row(l: Link, csrf: string, /** Where it can be called (calls.ts): not yet, asked to be, or it has been. */ call: 'no' | 'set' | 'got' | null): string {
  const { state, reached } = diagnose(l), [what, todo] = said(l, state), ok = state === 'well', more = lacking(l); // still offered after a later call that only read
  // The mark it stopped at: the first one missing, or the last one reached where that one is what failed.
  const stop = ok || state === 'unknown' || state === 'granted' ? 4 : ['off', 'ended', 'away', 'short', 'erring'].includes(state) ? Math.min(reached, 3) : reached;
  const act = (a: string, cls: string, word: string, scope = ''): string => `<form method="post" action="/mcp/doctor"><input type="hidden" name="csrf" value="${esc(csrf)}"><input type="hidden" name="app" value="${esc(l.id)}">${scope && `<input type="hidden" name="scope" value="${esc(scope)}">`}<button class="${cls}" name="act" value="${a}">${word}</button></form>`;
  // An app that starts work when its address is called: the two that it shows, pasted together, and what it is to do then.
  const calls = !call || !l.live || !l.on ? '' : call === 'no' ? `<details><summary>Call it when I speak</summary><form method="post" action="/mcp/doctor" class="say"><input type="hidden" name="csrf" value="${esc(csrf)}"><input type="hidden" name="app" value="${esc(l.id)}"><textarea name="call" rows="3" required aria-label="Its webhook address and key" placeholder="Its webhook address and key" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea><button class="go" name="act" value="call">Call it</button><button type="button" data-copy="${esc(WHEN_CALLED)}">Copy what it should do</button></form></details>`
    : `<div class="say"><h2>${call === 'got' ? 'Called when you speak' : 'Called the next time you speak'}</h2></div><details><summary>Stop calling it</summary>${act('uncall', 'end', 'Stop calling it')}</details>`;
  const way = NAMES.map((_, i) => `${i ? `<span${i > Math.min(reached - 1, stop) ? ' class="cut"' : ''}></span>` : ''}<i${i === stop ? ' class="no"' : i >= reached ? ' class="far"' : ''}></i>`).join('');
  return `<li data-state="${state}"><div class="app">${appMark(l.name, l.back)}<div><h2>${esc(l.app)}</h2><time datetime="${new Date(l.made).toISOString()}"></time></div></div>
<div class="way" role="img" aria-label="${NAMES.map((n, i) => `${n}: ${i < reached && i !== stop ? 'yes' : 'no'}`).join(', ')}">${way}</div>
<div class="say"><h2>${esc(what)}${ok ? ` <time datetime="${new Date(l.steps.done!.at).toISOString()}"></time>` : ''}</h2>${todo ? `<p>${esc(todo)}</p>` : ''}</div>
${state === 'off' ? act('on', 'go', 'Switch on') : l.live && more.length ? act('allow', 'go', `Let it ${more.map((x) => MAY[x]).join(' and ')}`, more.join(' ')) : ''}${calls}<details><summary>Disconnect</summary>${act('disconnect', 'end', 'Disconnect this one')}</details></li>`;
}

/** GET: the page. POST: the person's own tap on one connection, switched on, let do what it was refused, or disconnected. `tools`: the list as it stands (mcp/list.ts listStamp). */
export async function doctor(request: Request, env: { DB: D1Database; APP_ORIGIN?: string } & BellEnv & VaultEnv, tools: string): Promise<Response> {
  const db = env.DB, origin = env.APP_ORIGIN ?? '', person = await personOf(request, db);
  if (request.method === 'POST') {
    const f = await request.formData().catch(() => null), act = String(f?.get('act') ?? '');
    const c = await take<{ person: string }>(db, 'dcsrf:' + String(f?.get('csrf') ?? ''));
    if (!c || !person || c.person !== person.id) return new Response('Open the page again', { status: 403 });
    if (act === 'on' || act === 'disconnect') await switchOne(db, person.id, String(f?.get('app') ?? ''), act);
    if (act === 'disconnect') await ring(env, person.id);
    if (act === 'uncall') await dropCall(db, person.id, String(f?.get('app') ?? ''));
    if (act === 'call') { const way = calledOf(String(f?.get('call') ?? '')); if (!way) return new Response('That holds no https address and key. Go back and paste both, as your app shows them.', { status: 400 }); await keepCall(env, person.id, String(f?.get('app') ?? ''), way); }
    if (act === 'allow') { const add = String(f?.get('scope') ?? '').split(' '); await allowMore(db, person.id, String(f?.get('app') ?? ''), SCOPES.filter((x) => add.includes(x)), origin); }
    return new Response(null, { status: 303, headers: { location: '/mcp/doctor', 'cache-control': 'no-store' } });
  }
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { allow: 'GET, POST' } });
  if (!person) {
    const { device, set } = deviceCookie(request);
    await hold(db, 'then:' + device, '/mcp/doctor', 600);
    return signInPage(set, 'Sign in to check your AI apps', 'You’ll come back here.', new URL(request.url).searchParams.get('auth_error'));
  }
  const called = (await db.prepare('SELECT app_id, checked_at FROM event_subs WHERE person_id = ? AND name = ?').bind(person.id, CALL).all<{ app_id: string; checked_at: number }>()).results;
  const callOf = (l: Link): 'no' | 'set' | 'got' | null => { const c = called.find((x) => x.app_id === l.id); return c ? c.checked_at ? 'got' : 'set' : vaultOn(env) && !l.steps.events ? 'no' : null; };
  const links = await linksOf(db, person.id, origin), csrf = randomId(24), nonce = crypto.randomUUID();
  if (links.length) await hold(db, 'dcsrf:' + csrf, { person: person.id }, 3600);
  const none = `<div class="say"><h2>No AI app is connected to this account</h2><p>In your AI app, disconnect tiffin and connect it again. The screen that asks you to allow it must name the account above.</p></div><button class="go" type="button" data-copy="${esc(origin)}/mcp">Copy tiffin’s address</button>`;
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#0f0f10">
<title>Your AI apps on tiffin</title><style>${CSS}</style></head><body><main><header><img class="mark" src="/wordmark.png" alt="tiffin"><a href="/" aria-label="Close"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></a></header>
<h1>${esc(person.email)}</h1>${links.length ? `<ul>${links.map((l) => row(l, csrf, callOf(l))).join('')}</ul>` : none}
<button type="button" data-copy="${esc(report(links, origin, tools, Date.now()))}">Copy report</button></main><script nonce="${nonce}">${JS}</script></body></html>`, { headers: {
    'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer',
    'content-security-policy': `default-src 'none'; img-src 'self'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`,
  } });
}
