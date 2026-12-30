import { arrived, isAsk, movedOn } from '../../ask/asks.js';
import { cameTo, notSent, sending, sentKey, wasSent, type Came } from '../../ask/sent.js';
import { idsSaid, underIt } from '../../marks/answered.js';
import { madeSaid, sourceOf } from '../../page/meta.js';
import { aboutLine } from '../../page/tags.js';
import { wasPreviewed } from '../../page/previewed.js';
import { cameFrom, joinsLine } from '../../page/line.js';
import { byItselfOn, kindsSaid, resay, saidOf } from '../../page/byitself.js';
import { isFeatured } from '../../page/featured.js';
import { spinsAt } from '../../page/door.js';
import { allowRemix, remixAllowed } from '../../page/remix.js';
import { sayAlone, termsOf } from '../../page/terms.js';
import type { Fetch } from '../../store/read.js';
import { needOf } from '../more.js';
import { namedBy } from '../filein.js';
import { appMay } from '../oauth.js';
import { askedPrivate, loungeWord, newId, patchData, publishPage, putTranslations, rowOf, saysKeep, updatePage } from '../../page/bundle.js';
import { placeOf } from '../../page/place.js';
import { changesOf } from '../../page/changes.js';
import { FULL, dropPipe, hasRoom, keepAsked, setPipe, type PipeSaid } from '../../page/pipe.js';
import { edited, editsOf } from '../../page/edits.js';
import { strayLine } from '../../page/groups.js';
import { quoted } from '../../safety/outside.js';
import { forApp } from '../../make/meter.js';
import type { Polish } from '../../make/polish.js';
import { howPeopleRead } from '../../make/kept.js';
import { uploadSaid } from '../../make/reads.js';
import { devicesSaid, type Devices } from '../../make/devices.js';
import { HANDOVER, SLOW, WHOLE } from '../handover.js';
import { dropUploads, fromUploads, type Finish, type May } from '../uploads.js';
import { BEST } from '../frame.js';
import { eachTime } from '../directives.js';
import { brandKitErrors } from '../brand.js';
import { buildSaid } from '../buildmeta.js';
import { NEED, inPlace, lacksOf } from './args.js';
import { answering, cameSaid, listenSaid, saidToIt } from './asked.js';
import type { McpEnv } from './env.js';
import { ASK_SAID, EDITS_SAID, SAID, SENT_BACK } from './refusals.js';
import { text } from './rpc.js';
import { namesOf, openSourceSaid, spunOf, translationsSaid, unlistedSaid } from './source.js';
import { FOUND, PRIVATE_SAID, besideSaid, byItselfSaid, checkingSaid, dayOf, devicesIn, fromOf, gatesLine, judgedOf, noticed, outAgain, qualityIn, refusalLines, refusedWith, shaped, spinsSaid, standingSaid } from './standing.js';

/*
 * A page put up, changed, or given new data, by a tool call or by the put_url of an upload that carries one.
 */

/**
 * What an upload asks of its page's pipe, judged before the page is written (src/page/pipe.ts): null for nothing asked, the
 * refusal its agent reads, or what to do once the page is up, with the words to add and the pipe as it stands.
 */
async function pipeAsked(env: Parameters<typeof setPipe>[0], person: string, by: string, args: Record<string, unknown>, get: Fetch, id?: string): Promise<null | { refused: string } | ((out: { id: string; tiffin: string; title: string }) => Promise<{ said: string; keep: PipeSaid | null }>)> {
  const asked = keepAsked(args, id), undone = `The page was not ${id ? 'changed' : 'published'}.`;
  if (!asked) return null;
  if ('why' in asked) return { refused: `keep is not valid: ${asked.why}. ${undone}` };
  if ('off' in asked) return async (out) => ({ said: `\nkeep: ${(await dropPipe(env.DB, person, out.id, out.tiffin)) ? 'off; its data stays as it is and moves no more' : 'off; it had no pipe'}`, keep: null });
  const take = args.take_of ?? (typeof args.tiffin === 'string' && /^\s*pg_/.test(args.tiffin) ? args.tiffin : undefined);
  const into = id ? { page: id } : take !== undefined ? { page: take } : { tiffin: args.tiffin, subject: args.subject };
  if (!(await hasRoom(env.DB, person, into, placeOf(env), asked.source, id))) return { refused: `keep is not valid: ${FULL}. ${undone}` };
  const { kind: _, page: __, ...keep } = asked.source;
  return async (out) => { const r = await setPipe(env, person, out.id, out.tiffin, out.title, keep, get, by); return r.ok ? { said: r.text, keep: r.source } : { said: `\nNot kept from its API: ${r.why}.`, keep: null }; };
}
/**
 * What to do where the sandbox cannot reach tiffin, told with every put_url. It was "the person adds that host in Claude's
 * settings": a person with tiffin connected met it as a wall, their work made and nowhere to go (12-23).
 */
export const blocked = (host: string, a: Record<string, unknown>): string => {
  const tool = (a.then as { tool?: unknown } | undefined)?.tool;
  return `If the sandbox cannot reach ${host} (a proxy's 403, or no such host), it still goes up now, and nobody has to change a setting: `
    + (a.kind === 'html' ? 'html of up to about 60 KB goes in the call itself as html, with nothing for the person to do; otherwise ' : '')
    + `give the person the file to download and the put_url as a link to tap. It opens a page with one place to put the file${tool ? ', and from there it goes up by itself and opens' : ''}. When they say it is sent, ${tool === 'update_page' ? 'look with list_page_versions' : tool ? 'look with tiffin_pages' : 'call publish_page with this upload_id'}${tool ? `; if it came back, call ${String(tool)} with this upload_id and you are told why` : ''}.`;
};
/** What start_page_upload answers. Html and a small file: the pieces first, and the put_url after them for what they cannot carry (handover.ts PIECES). A zip: whole to the put_url. */
export const startSaid = (r: { id: string; key: string }, a: Record<string, unknown>, origin: string): string => {
  const then = a.then ? String((a.then as { tool?: unknown }).tool) : '', put = `put_url: ${origin}/mcp/upload/${r.id}?k=${r.key}`, stuck = blocked(new URL(origin || 'https://tiffin.club').host, a);
  const makes = (answer: string): string => `When the file arrives, the put_url makes the ${then} call itself, and ${answer} says how it went (then.said), with the link: give that to the person.`;
  if (a.kind === 'bundle') return `upload_id: ${r.id}\n${put}\nWhere the file is in your code sandbox, send it whole to put_url, as it is, without retyping it: curl -sS --fail-with-body -T <file> '<put_url>'. It answers its bytes and sha256: check them against the file. ${then ? SLOW + ' ' : ''}${stuck} ${then ? makes('curl\'s answer') : 'Then give upload_id to publish_page.'}\n${HANDOVER}`;
  const asset = a.kind === 'asset';
  return `upload_id: ${r.id}\nSend it with append_page_chunk, 40 to 50 KB a piece, from index 0: ${asset ? 'the file as its base64' : 'html as its own text'}. Each answer gives the bytes and sha256 of what arrived: check them against what you sent. `
    + `${then ? `Then call ${then} yourself with those arguments and this upload_id` : 'Then give upload_id to publish_page'}${asset ? ', on the asset' : ''}.\n${put}\n${WHOLE} Send the file to it as the body of one PUT; it answers its bytes and sha256. ${then ? `${makes('its answer')} ${SLOW} ` : ''}${stuck}${asset ? '' : `\n${HANDOVER}`}`;
};
/**
 * publish_page, update_page and set_page_data, as the tool call answers them. A put_url whose upload was started with
 * `then` runs the same call once its file arrives (src/connector/uploads.ts), so one approval publishes the page.
 */
export async function pageCall(env: McpEnv, person: string, by: string, name: string, asked: Record<string, unknown>, get: Fetch = fetch, app?: string, /** A direct tool call of the app: a put_url's `then` (finishWith) is not, as its file is sent after the agent could last preview it. */ direct = true): Promise<unknown> {
  let args = await inPlace(env, name, asked);
  // A Brand Kit sent with the page is judged against the same schema find_capabilities kind brand gives (src/connector/brand.ts): a bad one changes nothing.
  if (args.brand_kit !== undefined) {
    const bad = brandKitErrors(args.brand_kit), { brand_kit: _, ...rest } = args;
    if (bad.length) return text(`brand_kit is not valid: ${bad.join('; ')}. ${name === 'update_page' ? 'Nothing was changed.' : 'The page was not published.'}`, true);
    args = rest;
  }
  if (name === 'update_page') {
    if (!env.R2) return (text(SAID.NOT_HERE!, true));
    // Whether others may make spin-offs of it, said alone: the page itself is not sent again.
    if (typeof args.spin_off === 'boolean' && Object.keys(args).every((k) => ['id', 'spin_off', 'change_description', 'model', 'thinking'].includes(k))) {
      const id = String(args.id ?? '').trim();
      if (!(await allowRemix(env.DB!, person, id, args.spin_off))) return text(SAID.NOT_FOUND!, true);
      return text(`${id}: spin-offs are ${args.spin_off ? 'on' : 'off'}.${args.spin_off ? '' : ' Those already made stay with whoever made them.'}`);
    }
    // The repository it is built from (src/page/repo.ts), the open source it stands on and what it took to make (src/page/build.ts), said alone: the open source goes with a change that waits (src/page/terms.ts).
    if ((args.repo !== undefined || args.open_source !== undefined || args.slides !== undefined || args.build_meta !== undefined) && Object.keys(args).every((k) => ['id', 'repo', 'open_source', 'slides', 'build_meta', 'change_description', 'model', 'thinking'].includes(k))) {
      const id = String(args.id ?? '').trim(), terms = termsOf({ repo: args.repo, open_source: args.open_source, slides: args.slides, build_meta: args.build_meta });
      if ('error' in terms) return text(SAID[terms.error] ?? terms.error, true);
      const kept = await sayAlone({ DB: env.DB!, R2: env.R2 }, person, id, terms, undefined, get);
      if (!kept) return text(SAID.NOT_FOUND!, true);
      // What it names now: a spin-off's list is merged by address with its own, so it is the list it has, not the one sent.
      const named = kept.openSource, whose = kept.waits ? 'the change of it that is not up yet names' : 'its Details name';
      if (args.repo === undefined && args.open_source === undefined && args.slides === undefined) return text(`${id}:${buildSaid(args, id).replace('\n', ' ')} Nothing else of it is changed.`);
      return text(`${id}: ${[...(terms.slides === undefined ? [] : [terms.slides ? `it says it has ${terms.slides.count} slides, shown as slides once each has opened by its number` : 'it says it has no slides']), ...(terms.repo === undefined ? [] : [`its Details link to ${terms.repo ?? 'no repository'}`]), ...(terms.open_source === undefined ? [] : [`${whose} ${named ? `${named.length} open source: ${namesOf(named)}` : 'no open source'}${kept.waits ? ', and so do its Details once that change is up' : ''}`])].join(', and ')}. Nothing else of it is changed.${unlistedSaid(kept.unlisted, id)}${buildSaid(args, id)}`);
    }
    // Its words in other tongues, sent alone: the page itself is not sent again.
    if (args.translations !== undefined && Object.keys(args).every((k) => ['id', 'translations', 'change_description', 'model', 'thinking'].includes(k))) {
      const id = String(args.id ?? '').trim(), out = await putTranslations({ ...env, DB: env.DB!, R2: env.R2 }, person, id, args.translations);
      if ('error' in out) return out.error === 'BRINGS_OWN' ? text(`Not kept: these words may hold ${kindsSaid(out.brings as Parameters<typeof kindsSaid>[0])}, which the work itself does not. Send them without it.`, true) : out.faults ? refusedWith({ error: out.error, faults: out.faults }, out.faults.map((f) => f.says)) : text(SAID[out.error] ?? out.error, true);
      return text(`${id}: kept.${await translationsSaid(env, id, 'all')} Nothing else of it is changed.`);
    }
    // Its place in the Lounge, said alone, on the person's word (src/page/byitself.ts).
    if (byItselfOn(env) && typeof args.lounge === 'boolean' && Object.keys(args).every((k) => ['id', 'lounge', 'personal', 'change_description', 'model', 'thinking'].includes(k))) {
      const id = String(args.id ?? '').trim(), went = await loungeWord({ ...env, DB: env.DB!, R2: env.R2 }, person, id, args.lounge, 'agent');
      if ('error' in went) return text(went.error === 'ONLY_ME' ? 'This person keeps their works in their Mine: they send one to the Lounge themselves, in tiffin.' : SAID[went.error] ?? went.error, true);
      return text(went.lounge === 'out' ? `${id} stays in their Mine. It does not go to the Lounge by itself.` : went.lounge === 'no' ? `${id} is not in the Lounge: its check did not pass.\n${went.says.map((x) => '- ' + x).join('\n')}` : went.lounge === 'in' ? `${id} is in the Lounge, where everyone in tiffin can see and play it.${await spinsSaid(env.DB!, id, true)}` : `${id} goes to the Lounge once its check passes: tiffin plays it now, once, on phone, tablet and web screens. page_status with this id says how it went.`);
    }
    // What is in it, said after it went up and alone: one its agent held on its own goes by itself after all (src/page/byitself.ts).
    if (byItselfOn(env) && args.personal !== undefined && Object.keys(args).every((k) => ['id', 'personal', 'provenance', 'change_description', 'model', 'thinking'].includes(k))) {
      const id = String(args.id ?? '').trim(), kinds = saidOf(args.personal), terms = termsOf(args), row = await rowOf(env.DB!, id, placeOf(env));
      if (!row || row.made_by !== person) return text(SAID.NOT_FOUND!, true);
      if ('error' in terms) return text(SAID[terms.error] ?? terms.error, true);
      if (!kinds) return text('personal is a list of the kinds it names, [] for none.', true);
      const went = await resay({ ...env, DB: env.DB!, R2: env.R2 }, id, kinds, terms.provenance ?? null);
      return text(went ? `${id}: said.${byItselfSaid({ id, by_itself: { state: went.auto, kinds: went.kinds, said: true } })}` : `Nothing of ${id} is changed: where it stands is the person's to say, by one press on the card here or in tiffin.`);
    }
    // What it was made from, said after it went up: alone, or kept once the change sent with it is.
    const line = args.made_from === undefined ? null : await joinsLine({ ...env, DB: env.DB!, R2: env.R2 }, person, String(args.id ?? '').trim(), typeof args.made_from === 'string' ? args.made_from.trim() : args.made_from);
    if (line && 'error' in line) return text(SAID[line.error]!, true);
    if (line && Object.keys(args).every((k) => ['id', 'made_from', 'change_description', 'model', 'thinking'].includes(k))) {
      const reads = await line.keep(typeof args.change_description === 'string' ? args.change_description.trim().slice(0, 200) || null : null);
      const id = String(args.id).trim();
      return text(line.from ? `${id} was made from ${line.from.id}${line.from.version === null ? '' : `@${line.from.version}`}: they stand in one line in tiffin.${reads ? ` What is different reads "${quoted(reads, 200)}" there: where that is not it, send it again with change_description.` : ''} Nothing else of it is changed.` : `${id} stands on its own again. Nothing else of it is changed.`);
    }
    // The person reads what changed in the page's history (P0-2); a change with no word on it is not taken.
    const note = typeof args.change_description === 'string' ? args.change_description.trim().slice(0, 200) : '';
    if (!note) return (text('Say what you changed in change_description, in one line the person would read, and send it again.', true));
    const at = { ...env, DB: env.DB!, R2: env.R2 };
    // Sent before for the same ask, its answer lost: it is answered with what it came to, and nothing is changed twice (src/ask/sent.ts).
    const key = await sentKey('update_page', args), before = async (): Promise<Came | null> => { const c = by.startsWith('app:') ? await cameTo(at, person, by.slice(4), args.ask, key, note) : null; return c?.same && c.page === String(args.id ?? '').trim() ? c : null; };
    const came = await before(); if (came) return cameSaid(came, true);
    const up = await fromUploads(env.R2, person, args);
    if ('error' in up) return (text(up.missing ? `${SAID[up.error]} ${up.missing.join(', ')}.` : SAID[up.error]!, true));
    const made = madeSaid(up.args, sourceOf(by));
    const ask = await answering(at, person, by, String(args.id ?? '').trim(), args.ask);
    if (ask && 'refused' in ask) return text(ask.refused, true);
    const moved = ask && await movedOn(at, ask), since = moved !== null && await before();
    if (since) return cameSaid(since, true);
    if (moved !== null) return text(`Not changed: the page moved on since you took this ask${moved ? ` ("${quoted(moved, 200)}")` : ''}. Read it again with get_page_source, put your change upon it as it is now, and send it again.`, true);
    // Only what changes was sent: put into the page as the app read it, it goes on from here as the whole page would.
    if (args.edits !== undefined) {
      if (args.html !== undefined || args.upload_id !== undefined) return text(EDITS_SAID.BOTH, true);
      const edits = editsOf(args.edits), row = edits && await rowOf(at.DB, String(args.id ?? '').trim(), placeOf(env));
      if (!edits) return text(EDITS_SAID.BAD, true);
      if (!row || row.made_by !== person) return text(SAID.NOT_FOUND!, true);
      const whole = await edited(at, row, edits, ask?.from ?? null);
      if ('refused' in whole) return text(whole.refused, true);
      const { edits: _, ...rest } = up.args; up.args = { ...rest, html: whole.html, ...(whole.assets.length ? { assets: [...whole.assets, ...(Array.isArray(rest.assets) ? rest.assets : [])] } : {}) };
    }
    // The pipe it asks for is judged first: a keep that cannot be kept changes nothing.
    const pipe = await pipeAsked(at, person, by, up.args, get, String(args.id ?? ''));
    if (pipe && 'refused' in pipe) return text(pipe.refused, true);
    const asked = idsSaid(args.answers), answers = await underIt(at.DB, String(args.id ?? '').trim(), asked), none = asked.filter((x) => !answers.includes(x));
    if (ask && await sending(at, ask, key, null)) return text(`Not changed: what was sent for this ask a moment ago is being put in place now. Wait a minute, read the page again with get_page_source, and send only what it still lacks.`, true);
    const [out] = await updatePage(at, person, String(args.id ?? ''), { ...up.args, ...made, answers, ask: ask?.id, pipe: keepAsked(up.args, String(args.id ?? '')) }, get, by).catch(async (e: unknown) => { if (ask) await notSent(at.DB, ask, key); throw e; });
    if ('error' in out) { if (ask) await notSent(at.DB, ask, key); return refusedWith(out, refusalLines(out)); }
    if (ask) await wasSent(at.DB, ask, key);
    await line?.keep(null);
    await dropUploads(env.R2, person, up.used);
    console.log(JSON.stringify({ level: 'info', event: 'page.update', page: out.id, by, files: out.changed?.files ?? 0, data: out.changed?.data ?? false }));
    if (ask) await arrived(at.DB, by.slice(4), ask, { page: out.id, version: 'version' in out ? out.version ?? null : null, next: 'next' in out ? out.next as string : null, said: note }, made);
    const c = out.changed;
    // A page changed to keep up from an API keeps up from now on, as one published so does (12-21: Brent crude, put up with no keep, stopped).
    // Of a change kept apart, its pipe comes with it as it takes the page's place (src/page/bundle.ts landNext).
    const piped = pipe && 'held' in out ? { said: '\nkeep: as you set it, once the change is up', keep: null } : await pipe?.(out), from = await fromOf(env.DB!, out.id, person);
    // A part of it changed is answered in short: what the whole work could still be is not what they asked for now.
    const small = args.edits !== undefined;
    return ({ ...(text(`${out.title} ${(out as { held?: true }).held ? (out as { yours?: true }).yours ? `has your change, and they alone see it until they press Everyone, on its card or in tiffin: tell them it is there to look at, and not that it is up. Its link plays the change for them, signed in, and the page as it was for anyone else` : 'has your change, which takes the page\'s place by itself once its check passes, under the same link' : 'is changed under the same link'}${out.link ? `: ${out.link}` : `; it plays for them alone, signed in: ${out.appUrl}`}\nid: ${out.id}${'version' in out && out.version ? `\nversion: ${out.version} (list_page_versions; revert_page brings back an earlier one)` : ''}\nchanged: the html${c?.files ? `, ${c.files} file${c.files === 1 ? '' : 's'}` : ''}${c?.data ? ', its data' : ''}${c?.title ? ', its title' : ''}${answers.length ? `\nanswers: ${answers.length} comment${answers.length === 1 ? '' : 's'}, which say${answers.length === 1 ? 's' : ''} so under it ${'version' in out && out.version ? 'now' : 'once the change is up'}` : ''}${none.length ? `\nanswers: no comment of this page has the id ${none.join(', ')}` : ''}${noticed(out)}${!small && out.advice?.length ? `\nKept. ${FOUND}\n${out.advice.map((a) => '- ' + a).join('\n')}` : ''}` + (judgedOf(out).gates && (!small || judgedOf(out).gates!.says.length) ? `\n${gatesLine(judgedOf(out).gates!)}` : '') + (!small && devicesIn(out) ? `\n${devicesSaid(devicesIn(out)!)}` : '') + (!small && qualityIn(out) ? `\n${uploadSaid(qualityIn(out)!)}` : '') + checkingSaid(out) + outAgain(out) + await spinsSaid(env.DB!, out.id) + await openSourceSaid(env.DB!, out.id, args, out, false) + buildSaid(args, out.id, 'held' in out && out.held === true) + await translationsSaid(env, out.id, 'held' in out && out.held ? 'held' : !out.link || small && args.translations === undefined ? 'left' : 'all') + (piped?.said ?? '') + await listenSaid(env.DB!, person, by)) as object), structuredContent: { ...from, ...shaped(out), keep: piped?.keep ?? null } });
  }
  if (name === 'publish_page' || name === 'set_page_data') {
    if (!env.R2) return (text(SAID.NOT_HERE!, true));
    const at = { ...env, DB: env.DB!, R2: env.R2 };
    // An ask comes to one work: sent for again, its answer lost, it is answered with that one and its link, before anything is read of what it was made from (src/ask/sent.ts).
    const key = name === 'publish_page' && by.startsWith('app:') && isAsk(args.ask) ? await sentKey('publish_page', args) : null;
    const before = async (): Promise<Came | null> => (key ? await cameTo(at, person, by.slice(4), args.ask, key, typeof args.change_description === 'string' ? args.change_description : null) : null);
    const came = await before(); if (came) return cameSaid(came);
    // A page sent in pieces is put together first, then goes through the same door as one sent whole.
    const up = name === 'publish_page' ? await fromUploads(env.R2, person, args) : { args, used: [] };
    if ('error' in up) return (text(up.missing ? `${SAID[up.error]} ${up.missing.join(', ')}.` : SAID[up.error]!, true));
    // All it lacks is said at once, and before it is played: one refusal for each sent the same page again and again.
    const lacks = name === 'publish_page' && direct && by.startsWith('app:') ? lacksOf({ tool: name, arguments: args }) : [];
    if (lacks.length) return text(`Not kept yet: publish_page needs ${lacks.join(' and ')} too. Send the same page again with ${lacks.length > 1 ? 'them' : 'it'}.`, true);
    if (name === 'publish_page') { const whole = await spunOf(at, person, up.args); if ('refused' in whole) return text(whole.refused, true); up.args = whole.args; }
    // The page must have been played by preview_page first (src/page/previewed.ts): the same page, person and files, within
    // a day. Only where preview_page is listed (C-Side is bound) and on the app's own direct call; a person's upload, a
    // put_url's `then`, sent after the agent could last preview it, and a Featured account's are not held to it.
    if (name === 'publish_page' && direct && by.startsWith('app:') && env.CSIDE && env.DB && !(await wasPreviewed(env.DB, person, up.args)) && !(await isFeatured(env.DB, person))) {
      return refusedWith({ error: 'PREVIEW_FIRST' }, [SAID.PREVIEW_FIRST!]);
    }
    const made = name === 'publish_page' ? madeSaid(up.args, sourceOf(by)) : null;
    const given: Record<string, unknown> = { ...up.args, ...made };
    // A file the person put up themself says its own name, and is a tiffin of that name (src/connector/filein.ts).
    if (name === 'publish_page' && by === 'person' && given.title === undefined) { given.title = namedBy(String(given.html ?? ''), String(given.file ?? '')); given.subject ??= given.title; }
    // The pipe it asks for, by the keep argument or, where the agent's app lists none, declared in the page's head (sources.ts keepOfHtml).
    const pipe = name === 'publish_page' ? await pipeAsked(at, person, by, given, get) : null;
    if (pipe && 'refused' in pipe) return text(pipe.refused, true);
    // Of a work they asked something of, it is that work's spin-off, from the version the app read, even where its maker has changed it since.
    const asks = name === 'publish_page' && (given.ask !== undefined || given.made_from !== undefined), named = given.made_from === undefined ? null : await cameFrom(at, person, given.made_from);
    const ask = asks && (given.made_from === undefined || named) ? await answering(at, person, by, named?.id ?? null, given.ask) : null;
    if (ask && 'refused' in ask) return text(ask.refused, true);
    const parent = ask ? named && /@/.test(String(given.made_from)) ? named : (named ?? await cameFrom(at, person, ask.seen)) && { id: ask.page, version: ask.version } : named;
    if (ask && !parent) return text(ASK_SAID.SHUT, true);
    // The page it is to be is held for the ask, so one sent beside it makes no other.
    const id = newId(), hidden = askedPrivate(given.private), other = ask && key && await sending(at, ask, key, { id, hidden });
    if (other) { const c = await before(); return c ? cameSaid(c) : text(`This ask is being put up already: what was sent for it a moment ago is still playing on tiffin's phone screens. Do not send it again now.${other.link ? ` Its link, which plays once it is up: ${other.link}` : ''}${other.page ? `\nid: ${other.page}` : ''}\nSend it once more in a few minutes only if my_tiffins does not list it by then.`); }
    const letGo = async (): Promise<void> => { if (ask && key) await notSent(at.DB, ask, key); };
    const [out] = name === 'publish_page' ? await publishPage(at, person, given, get, by, undefined, parent, id).catch(async (e: unknown) => { await letGo(); throw e; }) : await patchData(at, person, String(args.id ?? ''), args.data, by, typeof args.change_description === 'string' ? args.change_description.trim().slice(0, 200) || null : null, undefined, saidOf(args.personal));
    if ('error' in out) await letGo(); else await dropUploads(env.R2, person, up.used);
    // A pipe (src/track/sources.ts): the page is kept from its API with no model, its tiffin read daily.
    const piped = pipe && !('error' in out) ? await pipe(out) : null;
    // The quiet return (src/make/polish.ts): between tiffin and the agent, once; the person's chat shows no card for it.
    const back = 'error' in out && out.error === 'POLISH' ? out as { polish?: Polish[]; shots?: string[]; devices?: Devices } : null;
    if (back?.polish) return { content: [
      { type: 'text', text: `${SENT_BACK} Before keeping a new page, tiffin looks at it on a phone and sends it back once to the agent that made it, when it shows something people read as broken or empty. This is a craft check between tiffin and you, not a failure: nothing was kept, counted or shown to the person, and the upload is still yours to send. What the phone saw:\n${back.polish.map((p) => `- ${p.code}: ${p.says}`).join('\n')}${back.devices ? `\n${devicesSaid(back.devices)}` : ''}\n\nHow people on tiffin read a page, from what they kept and what they left:\n${howPeopleRead()}\n\n${BEST}\n\nThen publish it again. If it is meant to be this way, send it again with keep_as_is (one line on why) and it is kept as it is.${back.shots?.length ? '\nThe page as the phone showed it, at 6 s and at its end:' : ''}` },
      ...(back.shots ?? []).map((data) => ({ type: 'image', data, mimeType: 'image/jpeg' })),
    ], ...(back.devices ? { structuredContent: { kept: false, devices: back.devices } } : {}) };
    if ('error' in out) return refusedWith(out, refusalLines(out));
    // The same upload sent again made nothing new (src/page/bundle.ts sameUpload): it is told so, with the link.
    const again = 'again' in out ? (out as { again: 'up' | 'checking' }).again : null;
    // Of a page that is up already, that is what the ask came to; of one another call is still playing, it is not known yet.
    if (again === 'checking') await letGo();
    else if (ask) await arrived(at.DB, by.slice(4), ask, { page: out.id, version: 1, said: typeof given.change_description === 'string' ? given.change_description : null }, made ?? {});
    // Which app put it up, kept as its origin. Any app the person let change pages may change it (owner 12-21).
    if (app && name === 'publish_page' && !again) await env.DB!.prepare('UPDATE pages SET made_app = ? WHERE id = ? AND made_app IS NULL').bind(app, out.id).run();
    if (again) return { ...(text(again === 'up'
      ? `${out.title} is already up: this is the html, data and files of a page in their Mine, so nothing new was made${typeof given.title === 'string' && given.title.trim() !== out.title ? ` (and nothing renamed or moved, though you sent it as "${given.title.trim().slice(0, 80)}")` : ''}.${given.lounge === true && !('lounge' in out && out.lounge) ? ' It is not in the Lounge: they send it there in tiffin.' : ''} ${out.link ? `Its link: ${out.link}${askedPrivate(given.private) ? '\nThat page has a live link, so it is not private; they can stop the link in its Details in tiffin.' : ''}` : `It has no link and plays for them alone, signed in: ${out.appUrl}`}\nid: ${out.id}\ntiffin: ${out.tiffin}\nTo change it, use update_page with this id, or publish_page with "${out.id} update: what changed" as tiffin.${checkingSaid(out)}`
      : `${out.title} is already being put up: the same html and files arrived a moment ago and tiffin is still playing them on phone screens. Do not send it again. ${out.link ? 'Its link' : 'Its address, for them alone'}, which plays once it is up: ${out.link ?? out.appUrl}\nid: ${out.id}\ntiffin: ${out.tiffin}\ntiffin_pages lists it once it is up.`) as object), structuredContent: { page: out.id, title: out.title, link: out.link ?? out.appUrl } };
    const goes = (out as { by_itself?: { state: string } }).by_itself?.state === 'goes';
    // The three plain lines that say where the page stands (visibility, link, remix), for a page just put up.
    const standing = name === 'publish_page' ? `\n${standingSaid(out, { goes, spins: await spinsAt(env.DB!, out.id), open: await remixAllowed(env.DB!, out.id) })}` : '';
    const where = out.link ? ('lounge' in out && out.lounge ? 'in their Mine and in the Lounge' : goes ? 'in their Mine, and goes to the Lounge in ten minutes' : 'in their Mine, listed nowhere else')
      : `in their Mine, ${goes ? 'and goes to the Lounge in ten minutes' : 'private, with no link'}`;
    const said = text(`${out.title} is ${name === 'publish_page' ? `${where}.` : `${dayOf(out) ? `kept as it was for everyone in the Lounge, and today's data is there for the person alone: it may hold ${kindsSaid(dayOf(out)!)}. Tell them so in one short line, by the kind alone and never the words themselves, and that Show everyone, on its card or in tiffin, shows it to everyone. Wait for no answer: the next data with none of it goes out by itself. Its link plays today's for them, signed in, and the last one for anyone else` : 'held' in out && out.held ? `to have this data with the change that waits for ${(out as { yours?: true }).yours ? 'the person\'s word' : 'its check'}` : 'up to date'}: ${out.link ?? out.appUrl}`}\nid: ${out.id}\ntiffin: ${out.tiffin}${standing}${noticed(out)}${out.cover ? `\ncover: ${out.cover}` : ''}${'about' in out && out.about ? `\n${aboutLine(out.about)}` : ''}${out.advice?.length ? `\nKept. ${FOUND}\n${out.advice.map((a) => '- ' + a).join('\n')}` : ''}` + (judgedOf(out).gates ? `\n${gatesLine(judgedOf(out).gates!)}` : '') + (devicesIn(out) ? `\n${devicesSaid(devicesIn(out)!)}` : '') + (qualityIn(out) ? `\n${uploadSaid(qualityIn(out)!)}` : '') + checkingSaid(out) + byItselfSaid(out) + ('private' in out && out.private && byItselfOn(env) && !saysKeep(given) ? PRIVATE_SAID : '') + outAgain(out) + (name === 'publish_page' ? await spinsSaid(env.DB!, out.id, true) + (by.startsWith('app:') ? await openSourceSaid(env.DB!, out.id, given, out, true) + buildSaid(given, out.id) : '') : '') + (by.startsWith('app:') ? await translationsSaid(env, out.id, name === 'publish_page' && out.link ? 'all' : 'left') : '') + (up.left?.length ? `\nLeft out of the zip, of kinds a page does not carry: ${up.left.slice(0, 20).join(', ')}${up.left.length > 20 ? ` and ${up.left.length - 20} more` : ''}.` : '') + (piped?.said ?? '') + (name === 'publish_page' ? await strayLine(env.DB!, person, placeOf(env), out.tiffin) + await listenSaid(env.DB!, person, by) + (given.data != null && !piped && by.startsWith('app:') ? `\n${eachTime(out.id)}` : '') : await saidToIt(env.DB!, person, placeOf(env), by, out.id)) + (name === 'publish_page' && by.startsWith('app:') && !parent ? await besideSaid(env.DB!, out.id) : '')) as object;
    // The card in the message reads which page it is; never the page itself (src/connector/card.ts).
    const from = await fromOf(env.DB!, out.id, person);
    return (name === 'publish_page' ? { ...said, structuredContent: { ...shaped(out), ...from, keep: piped?.keep ?? null } } : { ...said, structuredContent: { page: out.id, ...from, title: out.title, change_id: (out as { change_id?: number }).change_id ?? null, ...((out as { notice?: string }).notice ? { notice: (out as { notice?: string }).notice } : {}) } });
  }
  return text('Unknown tool', true);
}
/** The refills of a page's data that made no version, newest first, each named by the data it brought (revert_page data_sha). */
export const dataSince = async (db: D1Database, page: string): Promise<string> => {
  const refills = (await changesOf(db, page)).filter((c) => c.version === null && c.data_sha).slice(0, 10);
  return refills.length ? '\nIts data alone, refilled since (no version; revert_page with data_sha brings one back):\n' + refills.map((c) => `${new Date(c.at).toISOString().slice(0, 16).replace('T', ' ')} UTC: ${c.line}; data_sha ${c.data_sha}`).join('\n') : '';
};
/** An upload's `then`, run by its put_url (src/connector/routes.ts): the same call, answered to curl as text. */
export const finishWith = (all: McpEnv, get: Fetch = fetch): Finish => async (person, then) => {
  const env = then.by.startsWith('app:') ? forApp(all, then.by.slice(4)) : all;
  const r = await pageCall(env, person, then.by, then.tool, then.args, get, then.app, false) as { content?: { type?: string; text?: string }[]; isError?: boolean; structuredContent?: { link?: unknown } };
  const link = r.structuredContent?.link;
  const said = r.content?.map((c) => c.text ?? '').filter(Boolean).join('\n') ?? '';
  // Sent back by the quiet return, the page is not up: curl hears that, and where to see the pictures it cannot carry.
  if (said.startsWith(SENT_BACK)) return { ok: false, said: `${said}${r.content?.some((c) => c.type === 'image') ? ' Those pictures are not in this answer: preview_page with the same upload_id shows the page.' : ''}` };
  const today = r.isError && [SAID.TIFFIN_LIMIT, SAID.PAGE_LIMIT].includes(said);
  return { ok: !r.isError, said, ...(today ? { today } : {}), ...(!r.isError && typeof link === 'string' ? { link } : {}) };
};
/**
 * Whether the app that started an upload may still make its call (src/connector/uploads.ts): asked each time its put_url
 * is opened or given a file, for a put_url is the app's hand with no key in it, and ends when the person ends the app.
 */
export const mayStill = (env: McpEnv): May => async (person, app, tool) => appMay(env.DB!, person, app, needOf(env, NEED, tool) ?? []);
