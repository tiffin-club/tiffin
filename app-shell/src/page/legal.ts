import { count, networkOf, REPORT_WANTS } from './report.js';

/*
 * The desk for what the law gives a time for: an intimate image shared without consent, someone's work used without
 * permission, a child's safety. Anyone asks, with no account and no script: a form at /report/request, then a page of its
 * own that says how the request stands. A person answers each within TIME_MS (removal, its copies and what is kept as
 * evidence are the operator's, outside this app). Closed until it is opened by its setting (LEGAL_DESK): it answers 404.
 *
 * A request by itself stops nothing at first, as a visitor's report does not (report.ts COUNTED). One still open shortly before
 * its time does: the page stops playing until a person answers, by the operator's clock, outside this app too.
 */
export interface LegalEnv { DB?: D1Database; LEGAL_DESK?: string }

const HOUR = 3_600_000;
export const TIME_MS = 48 * HOUR;
/** An open request asks for a person from this long before its time; a child's safety from the start. */
export const SOON_MS = 24 * HOUR;
/** One network's requests a day. */
export const REQUESTS_A_NETWORK = 30;

const KINDS = {
  intimate: { is: 'An intimate image shared without consent', self: 'I am the person shown', other: 'I act for the person shown',
    sworn: 'I believe in good faith that this was shared without the consent of the person shown.' },
  copyright: { is: 'My work, used without permission', self: 'I own the work', other: 'I act for its owner',
    sworn: 'I believe in good faith that this use is not allowed by the owner, their agent or the law. What I say here is accurate and, under penalty of perjury, I own the work or may act for its owner.' },
  child: { is: 'A child’s safety', self: null, other: null, sworn: null },
} as const;
export type Kind = keyof typeof KINDS;
const kindOf = (v: unknown): Kind | null => (typeof v === 'string' && Object.hasOwn(KINDS, v) ? v as Kind : null);

const ID = /^lr_[a-z0-9]{24}$/;
const newId = (): string => 'lr_' + Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => 'abcdefghjkmnpqrstvwxyz0123456789'[b % 32]).join('');
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const lines = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '');

/** The page a link opens: the app's own link, a play link, or the page's id alone. */
export function pageIn(link: string): string | null {
  const ok = (id: string | null | undefined): string | null => (id && /^pg_[a-z0-9]{12,32}$/.test(id) ? id : null);
  if (ok(link)) return link;
  try { const u = new URL(link); return ok(u.searchParams.get('p')) ?? ok(/^\/play\/([^/]+)/.exec(u.pathname)?.[1]); } catch { return null; }
}

const CSS = `:root{color-scheme:light dark;--bg:#fafaf8;--panel:#fff;--fg:#141414;--dim:#5f5f63;--line:#8a8a8f;--bad:#b3261e}@media(prefers-color-scheme:dark){:root{--bg:#0f0f10;--panel:#19191b;--fg:#ededed;--dim:#a1a1a6;--line:#77777d;--bad:#ffb4ab}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/24px system-ui,sans-serif}main{max-width:480px;margin:0 auto;padding:max(32px,env(safe-area-inset-top)) 20px max(40px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:20px}
h1{margin:0;font-size:24px;line-height:32px;font-weight:500}p{margin:0;color:var(--dim)}form{display:flex;flex-direction:column;gap:20px}label.f{display:flex;flex-direction:column;gap:6px}
input:not([type=radio],[type=checkbox]),textarea{width:100%;min-height:48px;padding:11px 14px;border:1px solid var(--line);border-radius:12px;background:var(--panel);color:var(--fg);font:inherit}textarea{min-height:112px;resize:vertical}
label.t{display:flex;gap:12px;min-height:44px;padding:10px 0;align-items:flex-start}label.t input{width:22px;height:22px;margin:1px 0 0;flex:none;accent-color:var(--fg)}.set{border:0;margin:0;padding:0}
button,a.go{min-height:48px;padding:12px 20px;border:0;border-radius:24px;background:var(--fg);color:var(--bg);font:500 16px/24px system-ui,sans-serif;text-align:center;text-decoration:none;cursor:pointer}a.go.q{background:var(--panel);color:var(--fg);box-shadow:inset 0 0 0 1px var(--line);text-align:left;border-radius:16px;padding:14px 18px}
.bad{color:var(--bad)}code{font:15px/22px ui-monospace,monospace;color:var(--fg);overflow-wrap:anywhere}a{color:inherit}:focus-visible{outline:2px solid var(--fg);outline-offset:2px}nav{display:flex;flex-direction:column;gap:12px}`;
const page = (title: string, body: string, status = 200): Response => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><title>${esc(title)}</title><style>${CSS}</style></head><body><main><h1>${esc(title)}</h1>${body}</main></body></html>`,
  { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" } });

const AT = '/report/request';
const choose = (): Response => page('Ask for a page to be removed', `<nav>${Object.entries(KINDS).map(([k, v]) => `<a class="go q" href="${AT}?kind=${k}">${esc(v.is)}</a>`).join('')}</nav>`);

type Given = Partial<Record<'url' | 'says' | 'work' | 'acting' | 'name' | 'email' | 'sworn', string>>;
function form(kind: Kind, g: Given = {}, bad: Partial<Record<keyof Given, string>> = {}, status = 200): Response {
  const k = KINDS[kind], child = kind === 'child', v = (n: keyof Given): string => esc(g[n] ?? '');
  const said = (n: keyof Given): string => (bad[n] ? `<span class="bad" id="bad-${n}">${esc(bad[n]!)}</span>` : ''), told = (n: keyof Given): string => (bad[n] ? ` aria-invalid="true" aria-describedby="bad-${n}"` : '');
  const text = (n: keyof Given, label: string, more = ''): string => `<label class="f">${label}<input name="${n}" value="${v(n)}" ${more}${told(n)}>${said(n)}</label>`;
  const area = (n: keyof Given, label: string): string => `<label class="f">${label}<textarea name="${n}" maxlength="2000" required${told(n)}>${v(n)}</textarea>${said(n)}</label>`;
  const who = (to: string, label: string): string => `<label class="t"><input type="radio" name="acting" value="${to}" required${g.acting === to ? ' checked' : ''}><span>${esc(label)}</span></label>`;
  return page(k.is, `<form method="post" action="${AT}"><input type="hidden" name="kind" value="${kind}">
${text('url', 'Link to the page on tiffin', 'inputmode="url" autocapitalize="off" autocomplete="off" maxlength="600" required')}
${kind === 'copyright' ? area('work', 'Your work, and where it can be seen') : ''}${area('says', child ? 'What is in the page' : 'What to remove, and where in the page it is')}
${child ? '' : `<fieldset class="set">${who('self', k.self!)}${who('for', k.other!)}${said('acting')}</fieldset>`}
${text('name', child ? 'Your name (optional)' : 'Your full name, as your signature', `autocomplete="name" maxlength="200"${child ? '' : ' required'}`)}
${text('email', child ? 'Your email (optional)' : 'Your email', `type="email" autocomplete="email" maxlength="254"${child ? '' : ' required'}`)}
${k.sworn ? `<div><label class="t"><input type="checkbox" name="sworn" value="yes" required${g.sworn ? ' checked' : ''}><span>${esc(k.sworn)}</span></label>${said('sworn')}</div>` : ''}
<button>Send</button></form>`, status);
}

const when = (t: number): string => new Date(t).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC';
async function stands(db: D1Database, id: string): Promise<Response> {
  const r = ID.test(id) ? await db.prepare('SELECT due_at, state, decided_at, why, (SELECT p.disabled_at FROM pages p WHERE p.id = page_id) AS stopped FROM legal_requests WHERE id = ?').bind(id).first<{ due_at: number; stopped: number | null; state: 'open' | 'removed' | 'refused'; decided_at: number | null; why: string | null }>() : null;
  if (!r) return page('No such request', `<p>Check the address, or <a href="${AT}">send a request</a>.</p>`, 404);
  const number = `<p>Request number<br><code>${id}</code></p>`;
  if (r.state === 'removed') return page('The page was removed', `<p>${when(r.decided_at!)}</p>${number}`);
  if (r.state === 'refused') return page('The page was not removed', `<p>${esc(r.why ?? '')}</p><p>${when(r.decided_at!)}</p>${number}`);
  return page('Your request was received', `<p>A person answers it by ${when(r.due_at)}. ${r.stopped === null ? 'If nobody has shortly before that, the page stops playing until somebody does.' : 'The page does not play while it waits.'}</p><p>Keep this page’s address: the answer appears here.</p>${number}`);
}

export async function legal(request: Request, env: LegalEnv, now = Date.now()): Promise<Response | null> {
  const url = new URL(request.url), at = url.pathname;
  // Whether a person is wanted at the desk now: true or false, and nothing of what waits there (.github/workflows/watch.yml).
  if (at === '/api/desk') return Response.json({ ok: !(env.DB && await wanted(env.DB, now)) }, { headers: { 'cache-control': 'no-store' } });
  if (at !== AT && !at.startsWith(AT + '/')) return null;
  if (env.LEGAL_DESK !== 'open' || !env.DB) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  if (request.method === 'GET' || request.method === 'HEAD') {
    if (at !== AT) return stands(env.DB, at.slice(AT.length + 1));
    const kind = kindOf(url.searchParams.get('kind'));
    return kind ? form(kind) : choose();
  }
  if (request.method !== 'POST' || at !== AT) return new Response('Method not allowed', { status: 405 });
  const f = await request.formData().catch(() => null), kind = kindOf(f?.get('kind'));
  if (!f || !kind) return choose();
  const child = kind === 'child', acting = f.get('acting');
  const g: Given = { url: lines(f.get('url'), 600), says: lines(f.get('says'), 2000), work: lines(f.get('work'), 2000), name: lines(f.get('name'), 200), email: lines(f.get('email'), 254), ...(acting === 'self' || acting === 'for' ? { acting } : {}), ...(f.get('sworn') === 'yes' ? { sworn: 'yes' } : {}) };
  const id = pageIn(g.url!), bad: Partial<Record<keyof Given, string>> = {};
  if (!id || !(await env.DB.prepare('SELECT 1 FROM pages WHERE id = ?').bind(id).first())) bad.url = 'There is no tiffin page at this link.';
  if (!g.says) bad.says = 'Say what is in the page.';
  if (kind === 'copyright' && !g.work) bad.work = 'Name your work.';
  if (g.email ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.email) : !child) bad.email = 'Enter an email address.';
  if (!child) { if (!g.name) bad.name = 'Enter your name.'; if (!g.acting) bad.acting = 'Choose one.'; if (!g.sworn) bad.sworn = 'This is needed to send the request.'; }
  if (Object.keys(bad).length) return form(kind, g, bad, 400);
  const net = await networkOf(request);
  if (net && (await count(env.DB, 'legalnet:' + net)) > REQUESTS_A_NETWORK) return page('Too many requests today', '<p>Send the rest tomorrow.</p>', 429);
  const receipt = newId();
  await env.DB.prepare('INSERT INTO legal_requests (id, kind, page_id, url, says, work, acting, name, email, at, due_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(receipt, kind, id, g.url!, g.says!, kind === 'copyright' ? g.work! : null, child ? null : g.acting!, g.name || null, g.email || null, now, now + TIME_MS).run();
  return new Response(null, { status: 303, headers: { location: `${AT}/${receipt}`, 'cache-control': 'no-store' } });
}

/** Whether an open request is near its time, or is about a child; and the same of what somebody signed in reports. */
const wanted = async (db: D1Database, now: number): Promise<boolean> =>
  Boolean(await db.prepare("SELECT 1 FROM legal_requests WHERE state = 'open' AND (due_at <= ? OR kind = 'child') LIMIT 1").bind(now + SOON_MS).first()
    ?? await db.prepare(REPORT_WANTS).bind(now + SOON_MS - TIME_MS).first());
