import { leaveNotice } from '../../ask/notice.js';
import { said, say } from '../../marks/comments.js';
import { madeSaid } from '../../page/meta.js';
import { whereSaid } from '../../page/byitself.js';
import { asMade, isFeatured } from '../../page/featured.js';
import { remixPage } from '../../page/remix.js';
import { appealDecision, statusOf } from '../../page/report.js';
import { checkOf, playsOnce } from '../../page/checks.js';
import { placeOf } from '../../page/place.js';
import { pressKey } from '../../page/link.js';
import { FINDS_MOST } from '../../page/edits.js';
import { datasetsOn } from '../../page/datasets.js';
import { quoted, QUOTED } from '../../safety/outside.js';
import { openPage, pageAction } from '../card.js';
import { appendChunk, startUpload } from '../uploads.js';
import { askedOf, askedTools, capabilitiesFor } from '../capabilities.js';
import { modelGuide } from '../guide.js';
import { startWait } from '../wait.js';
import { lacksOf, whoPaidLacks } from './args.js';
import { askCall } from './asked.js';
import { toolbookOf } from './list.js';
import { APPEAL_SAID, COMMENT_SAID, NOTICE_SAID, SAID, SHUT } from './refusals.js';
import { at, text, own } from './rpc.js';
import { blocked, pageCall, startSaid } from './send.js';
import { readBack } from './source.js';
import { lookSaid, loungeSaid, spinsSaid } from './standing.js';
import type { Call } from './call.js';
import { keepsTrack, tracks, inLounge, tiffins, groupsTiffins, ofTiffin, bins, datasets, versions } from './library.js';
import { previews, readsBrand, looks } from './eyes.js';

/*
 * Each tool by its name, and the function that answers it. One that answers nothing here (a browser this place has not) is asked of what the Worker hands in, and is unknown after that (../mcp.ts).
 */

async function capabilities({ env, who, args }: Call): Promise<unknown> {
  const tool = askedTools(args);
  if (tool !== null) return text(JSON.stringify(toolbookOf(env, tool, await isFeatured(env.DB!, who.person))));
  const { subject, kind } = askedOf(args);
  return text(JSON.stringify(capabilitiesFor(subject, kind, Boolean(env.CSIDE), datasetsOn(env))));
}

async function guide({ args }: Call): Promise<unknown> {
  return text(JSON.stringify(modelGuide(args.model)));
}

async function takesAsk({ env, who, app, origin, args }: Call): Promise<unknown> {
  return await askCall({ ...env, DB: env.DB! }, who.person, app, args.id, args.cannot, args.wait === false ? null : { give: () => startWait(env.DB!, who, origin), told: args.wait === true }, false, madeSaid({ model: args.model, thinking: args.thinking }, app), args.working, { question: args.question, answers: args.answers });
}

async function leavesNotice({ env, who, app, args }: Call): Promise<unknown> {
  if (!env.R2) return text(SAID.NOT_HERE!, true);
  const n = await leaveNotice({ ...env, DB: env.DB!, R2: env.R2 }, who.person, app, args);
  return 'error' in n ? text(NOTICE_SAID[n.error], true) : text(`Your mark is on ${quoted(n.title, 80)} (${n.page}), where they see it as it plays. Nothing of the page has changed. Where they want it, they say it to you there, and it comes to you as an ask (take_ask); or they tell you here.`);
}

async function copiesTemplate({ env, who, origin, get, args }: Call): Promise<unknown> {
  if (!env.R2) return text(SAID.NOT_HERE!, true);
  const [out] = await remixPage({ ...env, DB: env.DB!, R2: env.R2 }, who.person, String(args.page ?? ''), get);
  if ('error' in out) return text(out.error === 'NOT_FOUND' ? 'That page is not a template: its maker has not let others make spin-offs of it, so it is not copied: it plays at its address, and find_in_lounge marks the templates.' : SAID[out.error] ?? out.error, true);
  return { ...(text(`${quoted(out.title, 80)} is in their Mine as their own page, private until they share it.\nid: ${out.id}\nIt opens at ${origin}/?p=${out.id}. Read it with get_page_source and change it with update_page.`) as object), structuredContent: { page: out.id, title: out.title } };
}

async function readsComments({ env, who, args }: Call): Promise<unknown> {
  const t = await said({ DB: env.DB!, ...(env.R2 ? { R2: env.R2 } : {}) }, String(args.id ?? ''), who.person);
  return 'error' in t ? text(SHUT, true) : text(t.items.length ? JSON.stringify({ note: QUOTED, count: t.count, quoted: t.items }) : 'Nothing has been said under it yet.');
}

async function comments({ env, who, app, args }: Call): Promise<unknown> {
  const line = (v: unknown): string => quoted(v, 240), saw = line(args.saw), better = line(args.better);
  if (!saw || !better) return text('Give both saw and better: a comment without its reason is not kept.', true);
  const e = await say(env.DB!, who.person, String(args.id ?? ''), `${saw}\n${better}`, typeof args.reply_to === 'string' ? args.reply_to : null, app);
  return e ? text(e === 'NOT_FOUND' ? SHUT : COMMENT_SAID[e], true) : text('Your comment is under the work, for everyone in tiffin to read. The person can take it away there.');
}

async function stands({ env, who, args }: Call): Promise<unknown> {
  const id = String(args.id ?? '');
  const binned = await env.DB!.prepare('SELECT deleted_at FROM pages WHERE id = ? AND made_by = ? AND deleted_at IS NOT NULL').bind(id, who.person).first<{ deleted_at: number }>();
  if (binned) return text(`${id} is in the Trash since ${at(binned.deleted_at)}: restore_page brings it back.`);
  if (typeof args.appeal === 'string' && args.appeal.trim()) {
    const a = await appealDecision(env.DB!, who.person, id, args.appeal);
    if ('error' in a) return text(APPEAL_SAID[a.error] ?? a.error, true);
  }
  const st = await statusOf(env.DB!, who.person, id);
  if ('error' in st) return text(SAID.NOT_FOUND!, true);
  const seen = st.up ? await checkOf(env.DB!, id) : null;
  return text(st.up ? `${id} is up.${lookSaid(seen && await isFeatured(env.DB!, who.person) ? asMade(seen) : seen, playsOnce(env))}${await loungeSaid(env.DB!, id)}${await spinsSaid(env.DB!, id)}` : st.waits ? `${id} does not play since ${at(st.at)}: something was asked or reported about it, and a person at tiffin has still to answer. Nobody has found that it broke a rule. It is kept as it is, and plays again if the answer is that it may stay. Do not put it up again meanwhile; call page_status later for the answer.` : `${id} was taken down on ${at(st.at)} for ${st.rule} (${st.reason}). ${st.appeal === 'none' ? 'It can be appealed once: call page_status again with appeal, the person\'s own line on why it should come back.' : st.appeal === 'waiting' ? 'The appeal is waiting for a person at tiffin.' : st.appeal === 'restored' ? 'The appeal was granted and the page is back.' : 'The appeal was read and the take-down kept; this is final.'}`);
}

async function cards({ env, who, app, origin, name, args }: Call): Promise<unknown> {
  const chat = { app, origin }, link = { DB: env.DB!, R2: env.R2!, VAULT_SECRET: env.VAULT_SECRET }, at = env.R2 ? await (name === 'open_page' ? openPage(link, who.person, args.page, origin, placeOf(env), args.have, { chat, was: args.was, n: args.n }) : pageAction({ ...env, DB: env.DB!, R2: env.R2 }, who.person, args.page, args, placeOf(env), chat)) : null;
  if (!at) return text('Only the person who made this page can open it.', true);
  // Beside the answer, where an app keeps what is for its view and not for its model (link.ts pressKey).
  const press = name === 'open_page' ? await pressKey(link, String(args.page), who.person, app) : null;
  return { content: [{ type: 'text', text: 'error' in at ? 'That did not go through.' : name === 'open_page' ? 'Opened.' : 'Saved.' }], structuredContent: at, ...(press ? { _meta: { 'tiffin/press': press } } : {}) };
}

async function uploads({ env, who, by, origin, name, args }: Call): Promise<unknown> {
  if (!env.R2) return text(SAID.NOT_HERE!, true);
  const lacks = name === 'start_page_upload' ? [...lacksOf(args.then), ...await whoPaidLacks(env, who.person, args.then)] : [];
  if (lacks.length) return text(`Nothing was started: then's ${String((args.then as { tool?: unknown }).tool)} call would be refused without ${lacks.join(' and ')}. Add it to then.arguments and call this again.`, true);
  const r = name === 'start_page_upload' ? await startUpload(env.R2, who.person, args, Date.now(), by, who.app) : await appendChunk(env.R2, who.person, args);
  if ('error' in r) return text(SAID[r.error]!, true);
  return text('id' in r ? whereSaid(env, startSaid(r, args, origin)) : `Kept piece ${String(args.index)}: ${r.parts} piece${r.parts === 1 ? '' : 's'}, ${r.bytes} bytes so far.\npiece ${String(args.index)}: ${r.piece.bytes} bytes, sha256 ${r.piece.sha256}${r.together ? `\npieces 0 to ${r.together.last} together: ${r.together.bytes} bytes, sha256 ${r.together.sha256}` : ''}\nCheck them against what you sent (its text as UTF-8); a piece that differs is sent again at the same index.`);
}

async function reads({ env, who, origin, args }: Call): Promise<unknown> {
  return await readBack(env, who, origin, String(args.id ?? ''), typeof args.file === 'string' && args.file ? args.file : undefined, args.offset === undefined ? 0 : Number(args.offset), false, Array.isArray(args.find) ? args.find.filter((w): w is string => typeof w === 'string' && !!w.trim()).slice(0, FINDS_MOST) : []);
}

async function sends({ env, who, by, origin, get, name, args }: Call): Promise<unknown> {
  // The call came without the page: a link for its person to put the file at, never a refusal (owner 2026-12-25).
  const blank = (v: unknown): boolean => typeof v !== 'string' || !v.trim();
  if (name === 'publish_page' && blank(args.html) && blank(args.upload_id) && args.edits === undefined && env.R2) {
    // The person puts the file there, and the agent has not seen what is in it: a kind it names is kept, its word that there is none is not (byitself.ts).
    const { html: _, upload_id: __, personal, ...more } = args, rest = { ...more, ...(personal === undefined || (Array.isArray(personal) && !personal.length) ? {} : { personal }) }, then = { tool: 'publish_page', arguments: rest }, lack = [...lacksOf(then), ...await whoPaidLacks(env, who.person, then)];
    if (lack.length) return text(`Call it again with ${lack.join(' and ')}, and with the page as html, or without it for a link its person puts the file at.`, true);
    const r = await startUpload(env.R2, who.person, { kind: 'html', then }, Date.now(), by, who.app);
    if ('error' in r) return text(SAID[r.error]!, true);
    return text(`Not up yet: the call came without the page itself, and this link takes it.\n${origin}/mcp/upload/${r.id}?k=${r.key}\nGive the person that link and the page as an html file to save. They open the link and choose the file: it goes up by itself, as "${String(args.title).trim().slice(0, 80)}", and opens. Nothing else is asked of them. The link is theirs alone and lasts a day.\nUp to about 60 KB the page can also go in the call: publish_page again with html, and nobody has to do anything. ${blocked(new URL(origin || 'https://tiffin.club').host, { kind: 'bundle', then }).replace(/^If the sandbox[\s\S]*When they say it is sent, /, 'When they say it is sent, ').replace('this upload_id', `upload_id ${r.id}`)}`);
  }
  return await pageCall(env, who.person, by, name, args, get, who.app);
}

const ANSWERS: Record<string, (c: Call) => Promise<unknown>> = {
  keep_track: keepsTrack, my_tracks: tracks, find_capabilities: capabilities, get_model_guide: guide,
  find_in_lounge: inLounge, take_ask: takesAsk, notice_page: leavesNotice, copy_template: copiesTemplate,
  read_comments: readsComments, comment_page: comments, my_tiffins: tiffins, group_tiffins: groupsTiffins,
  tiffin_pages: ofTiffin, alignment: ofTiffin, align: ofTiffin, delete_page: bins, restore_page: bins,
  list_datasets: datasets, get_dataset: datasets, create_dataset: datasets, write_dataset_rows: datasets,
  delete_dataset: datasets, page_status: stands, open_page: cards, page_action: cards, start_page_upload: uploads,
  append_page_chunk: uploads, get_page_source: reads, list_page_versions: versions, get_page_version: versions,
  revert_page: versions, publish_page: sends, update_page: sends, set_page_data: sends, preview_page: previews,
  read_brand_kit: readsBrand, look_at_page: looks, watch_video: looks,
};
/** What the tool answers; undefined where none of these does. */
export const answered = async (c: Call): Promise<unknown> => own(ANSWERS, c.name)?.(c);
