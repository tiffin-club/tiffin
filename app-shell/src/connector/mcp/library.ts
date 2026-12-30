import { waitsFor } from '../../page/confirm.js';
import { isAsk, unfinishedOf, waitingOf } from '../../ask/asks.js';
import { metaLine, metasOf } from '../../page/meta.js';
import { CATEGORIES, aboutLine, isCategory } from '../../page/tags.js';
import { findInLounge, sourcesText } from '../../page/find.js';
import { STUDY_NEXT, STUDY_PICTURES, STUDY_UNSEEN, seenAt, studyHead, studyLines } from '../exemplars.js';
import { noteOf } from '../../page/featured.js';
import { childHeld } from '../../page/report.js';
import { keepTrack } from '../../track/track.js';
import { base64Of, historyOf, pagesIn, restoreData, revertPage, rowOf } from '../../page/bundle.js';
import { placeOf } from '../../page/place.js';
import { nodeOf, pointed } from '../../page/node.js';
import { trashOf, trashPage, untrashPage } from '../../page/trash.js';
import { createDataset, dropDataset, listDatasets, readDataset, writeRows } from '../../page/datasets.js';
import { groupOf, groupsIn, putGroups } from '../../page/groups.js';
import { align, alignmentOf, tiffinFor, tiffinsOf, type Tiffin } from '../../track/align.js';
import { quoted, QUOTED } from '../../safety/outside.js';
import { unfinished, waits } from '../wait.js';
import { DOES, pageAsked } from './args.js';
import { askCall } from './asked.js';
import { LISTED } from './list.js';
import { DATA_SAID, SAID } from './refusals.js';
import { PICTURE_MOST, at, text } from './rpc.js';
import { shotOf } from './seen.js';
import { dataSince } from './send.js';
import { LINKS_BY_PAGE, readBack } from './source.js';
import type { Call } from './call.js';

/*
 * What a person keeps and what the Lounge shows, answered: tiffins, their pages, versions, the Trash, datasets, and works to study.
 */

const keptLine = (t: Tiffin): string => !t.upkeep ? 'not agreed yet: ask them with align, then record the upkeep.'
  : `grows ${t.upkeep.grows}; watch ${t.upkeep.watch.join(', ')}; ${t.upkeep.note} (keeper: ${t.upkeep.keeper}${t.keptBy ? `; last kept by ${t.keptBy} at ${at(t.keptAt!)}` : ''}; tiffin keeps it next at ${at(t.next!)})${t.upkeep.sources.length ? `; sources: ${t.upkeep.sources.map((s) => `${s.kind} ${s.url} (${s.gives.join(', ')})`).join(', ')}` : ''}`;
/** Said beside the person's tiffins and pages, where an app with an old list looks first: a fact, asking nothing. */
const BY_PAGE = '\n\nFor an app whose tool list has no get_page_source, update_page or take_of: tiffin_pages with a page\'s id, pg_..., as tiffin reads that page, its html, files and data; publish_page with a page\'s id as tiffin puts up another take of that page, private, beside it; publish_page with "pg_... update: what changed" as tiffin changes that page itself as update_page does, under the same link, for the person to keep: its title as sent, the files and data not sent kept.';

export async function keepsTrack({ env, who, args }: Call): Promise<unknown> {
  const [out] = await keepTrack(env.DB!, who.person, args, placeOf(env), env);
  if ('error' in out) return text(SAID[out.error] ?? out.error, true);
  const t = out.track;
  return text(`tiffin keeps ${t.subject} for this person, ${t.cadence}.${t.asked > 1 ? ` Asked for ${t.asked} times.` : ''}`);
}

export async function tracks({ env, who }: Call): Promise<unknown> {
  const ts = await tiffinsOf(env.DB!, who.person, placeOf(env));
  return text(ts.length ? ts.map((t) => `${t.subject} (${t.id})${t.field ? `, ${t.field}` : ''}: ${t.cadence}, asked for ${t.asked} time${t.asked === 1 ? '' : 's'}, ${t.pages} page${t.pages === 1 ? '' : 's'}, kept: ${keptLine(t)}${t.waiting ? `; waiting for their answer to: "${quoted(t.waiting, 300)}"` : ''}`).join('\n') : 'Nothing kept yet. Hand tiffin what the person keeps coming back to with keep_track.');
}

export async function inLounge({ env, who, origin, args }: Call): Promise<unknown> {
  const category = args.category === undefined ? undefined : args.category;
  if (category !== undefined && !isCategory(category)) return text(`category is one of ${Object.keys(CATEGORIES).join(', ')}.`, true);
  const about = typeof args.about === 'string' ? args.about.slice(0, 200) : '';
  const { works, study, sources } = await findInLounge({ ...env, DB: env.DB! }, who.person, origin, about, category);
  // For the agent, in tiffin's own words and in pictures, beside the works it asked for (exemplars.ts): a work told and
  // not seen was built from the words alone. The person's row of covers is the works alone.
  const all = await Promise.all(study.map(async (x) => ({ ...x, shot: await shotOf(env, origin, x) }))), seen = all.some((x) => x.shot), next = seen ? STUDY_NEXT : STUDY_UNSEEN;
  const learn = all.filter((x) => (seen ? x.shot : x.exemplar)), head = studyHead(learn);
  const studied = learn.length ? [{ type: 'text', text: `${head} ${next}` }, ...learn.flatMap((x) => [{ type: 'text', text: studyLines(x) }, ...(x.shot ? [x.shot] : [])])] : [];
  // The open source the works' makers said they stand on (find.ts loungeSources): quoted as their word, never a recommendation.
  const structuredContent = { works, ...(sources.length ? { open_sources: sources } : {}), ...(learn.length ? { study: learn.map(({ exemplar: e, found: f, near }) => ({ page: f.page, url: f.url, title: f.title, ...(near ? { near } : {}), ...(e ? { why: e.why, touch: e.touch, motion: e.motion, media: e.media, past: e.past, frames: origin + seenAt(e.page) } : { ...(f.line ? { line: f.line } : {}), ...(f.tags ? { tags: f.tags } : {}), cover: f.cover }) })), study_head: head, ...(seen ? { study_pictures: STUDY_PICTURES } : {}), study_next: next } : {}) };
  const found = (said: string): unknown => ({ content: [{ type: 'text', text: said }, ...studied], structuredContent });
  const beside = sources.length ? `\n\n${sourcesText(sources)}` : '';
  if (!works.length) return found((about.trim() || category ? sources.length ? 'No work in the Lounge is about that in its words.' : 'Nothing in the Lounge is about that. Other words may find something; with nothing given, the newest works come.' : 'Nothing in the Lounge yet.') + beside);
  const lines = works.map((w, i) => `${i + 1}. ${w.page}, ${w.url}${w.made_from ? `, a spin-off of ${w.made_from}` : ''}${w.template ? ', a template (get_page_source reads its code)' : ''}; quoted: ${JSON.stringify({ title: w.title, ...(w.line ? { line: w.line } : {}), ...(w.maker ? { by: w.maker } : {}), ...(w.category ? { category: w.category } : {}), ...(w.tags ? { tags: w.tags } : {}), ...(w.made_from ? { made_from: w.made_from, made_from_title: w.made_from_title } : {}) })}`);
  return found([QUOTED, ...lines].join('\n') + beside);
}

export async function tiffins({ env, who, app, origin, name, args }: Call): Promise<unknown> {
  // The tiffins publish_page files into, by the id it asks for (12-21: an agent found only store links here), then a store's.
  const group = await groupOf(env.DB!, who.person, placeOf(env));
  const kept = (await tiffinsOf(env.DB!, who.person, placeOf(env))).map((t) => `${t.subject} (${t.id}): ${t.pages} page${t.pages === 1 ? '' : 's'}${group.size ? `, ${group.has(t.id) ? `in ${JSON.stringify(group.get(t.id))}` : 'in no group'}` : ''}`);
  const rows = (await env.DB!.prepare('SELECT id, name FROM tiffins WHERE made_by = ? ORDER BY made_at DESC LIMIT 20').bind(who.person).all<{ id: string; name: string }>()).results;
  const trash = env.R2 ? (await trashOf({ ...env, DB: env.DB!, R2: env.R2 }, who.person)).map((t) => `In the Trash: ${t.title} (${t.id}), erased on ${new Date(t.until).toISOString().slice(0, 10)}; restore_page brings it back`) : [];
  const all = [...kept, ...rows.map((r) => `${r.name}: ${origin}/?p=t-${r.id}`), ...trash];
  // Read again here, since an app reads its instructions once, as it connects.
  const note = await noteOf(env.DB!, who.person);
  // What they said comes before what they keep: somebody new has said it over another's work, and keeps nothing yet.
  const [said, left] = Number(args.offset) > 0 ? [[], []] : await Promise.all([waitingOf(env.DB!, who.person, placeOf(env), app), unfinishedOf(env.DB!, who.person, placeOf(env), app)]);
  const asked = (said.length ? waits(said) + '\n\n' : '') + (left.length ? unfinished(left) + '\n\n' : '');
  if (!all.length) return text(asked + 'No tiffins yet. publish_page with a subject starts one.' + note);
  const words = typeof args.about === 'string' ? args.about.toLowerCase().split(/\s+/).filter(Boolean) : [];
  const found = all.filter((l) => words.every((x) => l.toLowerCase().includes(x)));
  if (!found.length) return text(asked + `None of the ${all.length} here holds all of those words. Fewer words may find it; with no about, the newest come.`);
  const from = Math.max(0, Math.trunc(Number(args.offset)) || 0), to = Math.min(from + LISTED, found.length);
  if (from >= found.length) return text(`That is past the end: there are ${found.length}.`, true);
  // Never cut without a word (owner 12-21): what is left is counted, with the way to it, for an old tool list too.
  const rest = to < found.length ? `\n\n${from + 1} to ${to} of ${found.length}, newest first. For more: offset ${to}, or about with words of the subject. An app whose my_tiffins takes neither names the subject itself: tiffin_pages and publish_page find a tiffin by it.` : from ? `\n\n${from + 1} to ${to} of ${found.length}, the end` : '';
  return text(asked + found.slice(from, to).join('\n') + rest + BY_PAGE + (from ? '' : note));
}

export async function groupsTiffins({ env, who, name, args }: Call): Promise<unknown> {
  const groups = groupsIn(args.groups);
  if (typeof groups === 'string') return text(groups, true);
  const out = await putGroups(env.DB!, who.person, placeOf(env), groups, args.start_over === true);
  if (!out.placed) return text('None of those ids is a tiffin of theirs, so nothing new is grouped: my_tiffins lists them.', true);
  const left = (out.unknown.length ? `\nNot theirs, left out: ${out.unknown.slice(0, 20).join(', ')}${out.unknown.length > 20 ? ` and ${out.unknown.length - 20} more` : ''}` : '') + (out.loose ? `\n${out.loose} in no group yet: my_tiffins says which.` : '');
  return { ...(text(`Their Mine opens on these groups:\n${out.groups.map((g) => `${g.name}: ${g.n}`).join('\n')}${left}`) as object), structuredContent: { groups: out.groups, left_out: out.unknown, in_no_group: out.loose } };
}

export async function ofTiffin({ env, who, app, origin, name, args }: Call): Promise<unknown> {
  // An ask too, for an app whose list of tools has no take_ask.
  if (name === 'tiffin_pages' && isAsk(args.tiffin)) return await askCall({ ...env, DB: env.DB! }, who.person, app, args.tiffin, undefined, null, true);
  const of = name === 'tiffin_pages' ? pageAsked(args.tiffin) : null;
  if (of) return await readBack(env, who, origin, of.id, of.file, of.offset, true);
  const by = typeof args.tiffin === 'string' && /^tr_/.test(args.tiffin) ? { id: args.tiffin } : { subject: args.tiffin };
  if (name === 'align') {
    const t = await align(env.DB!, who.person, { ...(by.id ? { tiffin: by.id } : { subject: by.subject }), ask: args.ask, upkeep: args.upkeep, cadence: args.cadence }, placeOf(env));
    if ('error' in t) return text([SAID[t.error] ?? t.error, (t as { why?: string }).why].filter(Boolean).join(' '), true);
    return text(`${t.subject} (${t.id}): ${args.ask ? 'asked; they answer in tiffin. ' : ''}${t.cadence}, kept: ${keptLine(t)}`);
  }
  // Reading never makes a tiffin.
  const t = by.id ? await tiffinFor(env.DB!, who.person, by, placeOf(env)) : (await tiffinsOf(env.DB!, who.person, placeOf(env))).find((x) => x.subject.toLowerCase() === String(by.subject ?? '').trim().toLowerCase()) ?? { error: 'NOT_FOUND' };
  if ('error' in t) return text(SAID.NO_TIFFIN!, true);
  if (name === 'tiffin_pages') {
    const ps = await pagesIn(env.DB!, who.person, t.id, placeOf(env), origin, env, 1000);
    const metas = await metasOf(env.DB!, who.person, ps.map((p) => p.id));
    // No address here: a link is a key to its page, so it is given one page at a time, when asked (LINK above).
    return text(ps.length ? ps.map((p) => `${p.title} (${p.id}), data ${new Date(p.updatedAt).toISOString().slice(0, 16)}Z${p.stopped ? ' (its link is stopped: it plays for them alone, signed in)' : ''}${p.about ? `\n  ${aboutLine(p.about)}` : ''}${metas.has(p.id) ? `\n  made: ${metaLine(metas.get(p.id)!)}` : ''}`).join('\n') + LINKS_BY_PAGE + BY_PAGE : `No pages in ${t.subject} yet.`);
  }
  const lines = await alignmentOf(env.DB!, who.person, t.id);
  return text([`${t.subject} (${t.id}), ${t.cadence}. Kept: ${keptLine(t)}`,
    ...lines.map((l) => `${new Date(l.at).toISOString().slice(0, 16)}Z ${l.who}${l.page ? ` on ${l.page}` : ''}: "${quoted(l.text, 1000)}"${l.state ? ` where the page stood ${quoted(l.state, 2000)}` : ''}`)].join('\n'));
}

export async function bins({ env, who, by, name, args }: Call): Promise<unknown> {
  if (!env.R2) return text(SAID.NOT_HERE!, true);
  const at = { ...env, DB: env.DB!, R2: env.R2 }, page = String(args.id ?? '');
  if (name === 'restore_page') {
    const [out] = await untrashPage(at, who.person, page);
    if ('error' in out) return text(out.error === 'NOT_IN_TRASH' ? 'That page is not in the Trash: my_tiffins lists what is.' : SAID[out.error] ?? out.error, true);
    return text(`${page} is back from the Trash, under the same link.`);
  }
  const [out] = await trashPage(at, who.person, page, by);
  if ('error' in out) return text(SAID[out.error] ?? out.error, true);
  return text(`${page} is in the Trash: it plays and shares nowhere. restore_page brings it back until ${new Date(out.until).toISOString().slice(0, 10)}; then it is erased.`);
}

export async function datasets({ env, who, by, name, args }: Call): Promise<unknown> {
  const at = { ...env, DB: env.DB! };
  if (name === 'list_datasets') {
    const l = await listDatasets(at, who.person);
    return text(l.length ? l.map((d) => `${d.name} (${d.visibility}): ${d.rows} row${d.rows === 1 ? '' : 's'}, ${Math.ceil(d.chars / 1024)} KB, changed ${new Date(d.updated_at).toISOString().slice(0, 16).replace('T', ' ')} UTC`).join('\n') : 'No datasets yet: create_dataset makes one.');
  }
  if (name === 'get_dataset') {
    const d = await readDataset(at, who.person, args.name, args.after);
    if ('error' in d) return text(DATA_SAID[d.error]!, true);
    return text(`${d.name} (${d.visibility}): ${d.rows} row${d.rows === 1 ? '' : 's'}${d.list.length ? '' : ', none after that key'}\n${d.list.map((r) => `${JSON.stringify(r.key)}: ${quoted(JSON.stringify(r.value), 2000)}`).join('\n')}${d.next ? `\nmore after ${JSON.stringify(d.next)}` : ''}`);
  }
  if (name === 'create_dataset') {
    const d = await createDataset(at, who.person, args.name, args.visibility);
    if ('error' in d) return text(DATA_SAID[d.error]!, true);
    return text(`${d.created ? 'Made' : 'Already there'}: ${d.name}, ${d.visibility}. A page reads it when publish_page or update_page names it in datasets.`);
  }
  if (name === 'delete_dataset') return (await dropDataset(at, who.person, args.name)) ? text(`${String(args.name)} is gone, rows and all.`) : text(DATA_SAID.NO_DATASET!, true);
  const w = await writeRows(at, who.person, args.name, args.rows, by);
  if ('error' in w) return text(DATA_SAID[w.error]!, true);
  console.log(JSON.stringify({ level: 'info', event: 'dataset.write', by, put: w.put, removed: w.removed }));
  return text(`${String(args.name)}: ${w.put} put, ${w.removed} taken out; now ${w.rows} row${w.rows === 1 ? '' : 's'}, ${Math.ceil(w.chars / 1024)} KB.`);
}

export async function versions({ env, who, by, name, args }: Call): Promise<unknown> {
  if (!env.R2) return text(SAID.NOT_HERE!, true);
  const at = { ...env, DB: env.DB!, R2: env.R2 };
  const to = pointed(args.id), page = to?.page ?? String(args.id ?? ''), n = Number(args.version ?? to?.version);
  const row = await rowOf(at.DB, page, placeOf(env));
  if (!row || row.made_by !== who.person) return text(SAID[row ? 'NOT_YOURS' : 'NOT_FOUND']!, true);
  const whoOf = (by: string): string => (by === 'person' ? 'the person' : by === 'tiffin' ? 'tiffin' : by.startsWith('app:') ? by.slice(4) : by);
  const when = (t: number): string => new Date(t).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  if (name === 'list_page_versions') {
    const [h, waits] = await Promise.all([historyOf(at, row), waitsFor(at, row)]);
    return text((waits ? `no version yet: a change that waits for the person's word${waits.app ? `, by ${waits.app}` : ''}${waits.said ? ` — ${waits.said}` : ''}\n` : '') + h.map((v) => `version ${v.version}${v.current ? ' (now)' : ''}: ${when(v.at)}, by ${whoOf(v.by)} over ${v.via}${v.message ? ` — ${v.message}` : ''}`).join('\n') + (await dataSince(at.DB, page)));
  }
  if (name === 'get_page_version') {
    // It carries the page's picture now, so it is held to what reading the page is (readBack, sourceOf).
    if (row.origin === 'journal' && !who.scopes.includes('journal')) return text(`The person did not let this app ${DOES.journal} when they connected it.`, true);
    if (await childHeld(at.DB, page)) return text(SAID.NOT_FOUND!, true);
    const got = await nodeOf(at, row, who.person, Number.isNaN(n) ? undefined : n);
    if (!got) return text('That page has no such version: list_page_versions names the ones kept.', true);
    const { node, v, now, picture } = got;
    const names = new Set([...Object.keys(v.files), ...Object.keys(now.files)]);
    const diff = { added: 0, gone: 0, changed: 0 };
    for (const f of names) { if (!now.files[f]) diff.gone++; else if (!v.files[f]) diff.added++; else if (now.files[f] !== v.files[f]) diff.changed++; }
    const seen = picture && /^image\/(?:jpeg|png|webp|gif)$/.test(picture.type) && picture.body.byteLength <= PICTURE_MOST ? [{ type: 'image', data: base64Of(new Uint8Array(picture.body)), mimeType: picture.type }] : [];
    const placed = [`page_id: ${node.page_id}, version: ${node.version}, handle: ${node.handle}`, `parent_page_id: ${node.parent_page_id ? `${node.parent_page_id} (${quoted(node.parent_title!, 80)})` : 'none'}`,
      `gates: ${node.gates ? `${Object.entries(node.gates).map(([g, v]) => `${g.toUpperCase()} ${v}`).join(', ')} (played ${when(node.gates_at!)})` : node.current ? 'not played yet' : 'kept for the page as it is now alone'}`,
      ...(node.open_source?.length ? [`open_source: ${node.open_source.map((s) => `${s.name}${s.license ? ` (${s.license})` : ''} ${s.url}`).join('; ')}`] : [])].join('\n');
    return { content: [{ type: 'text', text: `version ${v.version} of ${row.title}${v.version === now.version ? ' (now)' : ''}: "${v.title}", ${when(v.at)}, by ${whoOf(v.by)} over ${v.via}${v.message ? ` — ${v.message}` : ''}\n${Object.keys(v.files).length} files; against now: html ${v.html === now.html ? 'the same' : 'different'}, data ${v.data === now.data ? 'the same' : 'different'}, ${diff.changed} files different, ${diff.gone} files it had that the page no longer has, ${diff.added} files the page has that it did not` + '\n' + placed }, ...seen], structuredContent: node };
  }
  const note = typeof args.change_description === 'string' ? args.change_description.trim().slice(0, 200) || null : null;
  if (args.version === undefined && typeof args.data_sha === 'string') {
    const [out] = await restoreData(at, who.person, page, args.data_sha, by, note);
    if ('error' in out) return text(out.error === 'VERSION_GONE' ? 'That data is not this page\'s, or is no longer kept: list_page_versions names what is.' : SAID[out.error] ?? out.error, true);
    return { ...(text(`${out.title} has that data again, under the same link${out.link ? `: ${out.link}` : `; it plays for them alone, signed in: ${out.appUrl}`}\nid: ${out.id}`) as object), structuredContent: { page: out.id, title: out.title, data_sha: out.data_sha, change_id: out.change_id ?? null } };
  }
  const [out] = await revertPage(at, who.person, page, n, by, note);
  if ('error' in out) return text(out.error === 'NO_VERSION' ? 'That page has no such version: list_page_versions names the ones kept.' : out.error === 'VERSION_GONE' ? 'That version\'s files are no longer kept.' : SAID[out.error] ?? out.error, true);
  return { ...(text(`${out.title} is back to version ${n}, kept as version ${out.version}, under the same link${out.link ? `: ${out.link}` : `; it plays for them alone, signed in: ${out.appUrl}`}\nid: ${out.id}`) as object), structuredContent: { page: out.id, title: out.title } };
}
