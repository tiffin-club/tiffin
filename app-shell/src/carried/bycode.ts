/*
 * A work's own code (carried.ts) given to one of tiffin's tools: on the host with no sign-in (open.ts), and to an app that is connected
 * and was handed the line. The code alone says what may be done. Nothing of the account the app is connected to is read or changed, and
 * what comes of a visit's line is the visit's draft still.
 */
import { held } from '../account/held.js';
import { openPage } from '../connector/card.js';
import { sha } from '../connector/oauth.js';
import { codeIn, shown } from '../connector/pair.js';
import { EDITS_MOST, editsOf, FINDS_MOST, lookedFor, placed } from '../page/edits.js';
import { playNow } from '../page/playing.js';
import { pieceOf } from '../page/source.js';
import { carried, type Carry, type Env } from './carried.js';
import { isVisit, keepAt } from './visit.js';

export interface Said { content: { type: 'text'; text: string }[]; isError?: true; structuredContent?: object }
export const says = (text: string, more: Omit<Said, 'content'> = {}): Said => ({ content: [{ type: 'text', text }], ...more });

/** The code a tool was given: twelve letters and digits, alone or in the address they stand in. An id of tiffin's own is none. */
export function codeOf(name: unknown, a: Record<string, unknown>): string | null {
  const v = name === 'take_ask' || name === 'get_page_source' ? a.id ?? a.ask : name === 'publish_page' || name === 'update_page' || name === 'open_page' ? a.ask : null;
  return typeof v === 'string' && !/^\s*[a-z]{2}_/i.test(v) ? codeIn(v) : null;
}

/** What `name` answers for `code`. */
export async function byCode(request: Request, env: Env, name: unknown, code: string, a: Record<string, unknown>): Promise<Said> {
  if (name === 'open_page') { const o = await opens(env, code, a.have); return o ? says('Opened.', { structuredContent: o }) : says('There is no work here now.', { isError: true }); }
  const at = `${new URL(request.url).origin}/c/${code}`, sends = name === 'publish_page' || name === 'update_page', headers = { 'content-type': 'application/json' };
  const ask = async (to: string, init: RequestInit = {}): Promise<{ ok: boolean; t: string }> => { const r = (await carried(new Request(to, init), env)) ?? new Response('', { status: 404 }), t = await r.text(); return { ok: r.ok, t: t || 'There is no such code here.' }; };
  const { edits: said, ...rest } = a; let sent = rest;
  if (sends && said !== undefined) {
    const edits = editsOf(said), now = await ask(at + '/page.html');
    if (!edits || edits.some((e) => e.file) || a.html !== undefined) return says(`Send the whole html, or edits: a list of {"find", "put"}, ${EDITS_MOST} at most, in its html alone.`, { isError: true });
    if (!now.ok) return says(now.t, { isError: true });
    let html = now.t; for (const [i, e] of edits.entries()) { const p = placed(html, e, `Edit ${i + 1}`); if ('refused' in p) return says(p.refused, { isError: true }); html = p.text; }
    sent = { ...rest, html };
  }
  const { ok, t } = await ask(name === 'get_page_source' ? at + '/page.html' : at, sends ? { method: 'POST', headers, body: JSON.stringify(sent) } : {});
  if (!ok) return says(t, { isError: true });
  if (name === 'take_ask') return says(t.replace(/1\. The work[\s\S]*?(?=\n4\.)/, `1. The work as it is now: get_page_source with id ${shown(code)}, and find for the parts you are after alone.\n2. Change what they said. Keep the rest as it is, and the names of its files (assets/...).\n3. Send it back: publish_page with ask ${shown(code)} and edits, only what changes, or html, the whole of it, where most is new. The answer says whether it is up, or what to fix; a refusal spends nothing.`).replace(/\nYou cannot send[^\n]*\n/, '\n'));
  if (!sends) {
    const find = Array.isArray(a.find) ? a.find.filter((w): w is string => typeof w === 'string' && !!w.trim()).slice(0, FINDS_MOST) : [];
    if (find.length) { const f = lookedFor({ what: 'its html', text: t, of: t.length }, find); return says(`${f.said}\n\n${f.at}`); }
    const p = pieceOf(t, Number(a.offset ?? 0)); if (!p) return says('That is past the end: start again without an offset.', { isError: true });
    return p.text === t ? says(t) : { content: [{ type: 'text', text: `Its html, characters ${p.from} to ${p.to} of ${p.of}${p.to < p.of ? `; call again with offset ${p.to} for the next` : ', the end'}.` }, { type: 'text', text: p.text }] };
  }
  const { page, keep } = JSON.parse(t) as { page: string; keep?: string };
  return says(t, { structuredContent: { page, ...(typeof a.title === 'string' ? { title: a.title } : {}), ...(keep ? { keep } : {}), ask: shown(code) } });
}

/**
 * The work a code made, for the card in the message it was made in: as it is now, and where Save keeps it. Once somebody has kept it
 * the code opens nothing of theirs, and the card is told where it is. Null where there is none, or it may not play.
 */
async function opens(env: Env, code: string, have: unknown): Promise<object | null> {
  const db = env.DB, origin = env.APP_ORIGIN!, c = await held<Carry>(db, 'carry:' + await sha(code)), id = c?.made?.page; if (!c || !id || c.until < Date.now()) return null;
  const now = await playNow(db, new Request(origin), id); if (!now || now.gone || now.held) return null;
  if (!isVisit(c.person)) return { kept: true, url: `${origin}/?p=${id}` };
  const p = await openPage(env, c.person, id, origin, env.PLACE ?? '', have), draft = { draft: true, ...(c.ask === null ? { keep: await keepAt(origin, id, code) } : {}) };
  if (!p || 'same' in p) return p && { same: p.same, ...draft };
  return { title: p.title, url: '', html: p.html, data: p.data, mine: p.mine, stamp: p.stamp, ...(p.version ? { version: p.version } : {}), ...(p.said ? { said: p.said } : {}), ...draft };
}
