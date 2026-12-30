import { faultLines, worstOfDevices, worstOfFault, worstRows } from '../../make/director.js';
import { copyIdOf } from '../../page/copy.js';
import { besideIt } from '../../page/line.js';
import { autoOf, kindsSaid, type Held } from '../../page/byitself.js';
import type { Kind } from '../../make/personal.js';
import { spinsAt } from '../../page/door.js';
import { sourceFor } from '../../page/views.js';
import { checkOf } from '../../page/checks.js';
import { quoted } from '../../safety/outside.js';
import type { UploadQuality } from '../../make/reads.js';
import { devicesSaid, type Devices } from '../../make/devices.js';
import { GATES, type Gates } from '../../make/verdict.js';
import { SAID } from './refusals.js';
import { text } from './rpc.js';

/*
 * Where a page stands, in the lines an agent is told: its look, its link, the Lounge, whether others may make spin-offs of it, and what to fix.
 */

/** What the advice under it is for. "Fix them" alone set an agent on a finished work it had only handed over (Overengineered, 12-22). */
export const FOUND = 'What tiffin found, for the next page you make; a finished work handed over stays as it was made, unless the person asks for a change:';
/** The five gates as an agent reads them: each verdict, then the line of each that failed. */
export const gatesLine = (g: Gates): string => `gates (played on a 390 by 844 screen): ${GATES.map((k) => `${k.toUpperCase()} ${g[k]}`).join(', ')}${g.says.length ? `; ${g.says.join('; ')}` : ''}`;
/** What publishing said of the gates, where it said anything. */
export const judgedOf = (o: object): { gates?: Gates; repair?: { line: string } } => o as { gates?: Gates; repair?: { line: string } };
/** Where the page has problems on phone, tablet and web (src/make/devices.ts), for the agent that sent it alone. */
export const devicesIn = (o: object): Devices | undefined => (o as { devices?: Devices }).devices;
/** What code measured of its quality (src/make/reads.ts), for the agent that sent it alone. */
export const qualityIn = (o: object): UploadQuality | undefined => (o as { quality?: UploadQuality }).quality;
/** A phone number or an email address in what was sent (src/make/contacts.ts): for the person, not only the agent. */
export const noticed = (o: object): string => { const n = (o as { notice?: string }).notice; return n ? `\nTell the person: ${n}` : ''; };
/** What a page was made from, for the views that may be playing it (src/connector/card.ts, picker.ts): the original, and its Lounge copy. */
export const fromOf = async (db: D1Database, page: string, person: string): Promise<{ made_from?: string[] }> => {
  const s = await sourceFor(db, page, person);
  return s ? { made_from: [s.id, await copyIdOf(s.id)] } : {};
};
/** The same answer for an agent whose app reads structuredContent: the page, its link, and what to fix, by screen. */
export const shaped = (o: { id: string; title: string; link?: string; appUrl?: string; advice?: string[] }): Record<string, unknown> => {
  const d = devicesIn(o), q = qualityIn(o);
  return { page: o.id, title: o.title, link: o.link ?? o.appUrl ?? null, kept: true, ...((o as { notice?: string }).notice ? { notice: (o as { notice?: string }).notice } : {}), ...((o as { private?: boolean }).private ? { private: true } : {}), ...((o as { checking?: string }).checking ? { checking: (o as { checking?: string }).checking } : {}), ...((o as { lounge_asked?: true }).lounge_asked ? { lounge_asked: true } : {}), ...((o as { held?: true }).held ? { held: true } : {}), ...((o as { yours?: true }).yours ? { waits_for: 'the person' } : {}), ...(o.advice?.length ? { advice: o.advice } : {}), ...(d ? { devices: d } : {}), ...(q ? { quality: q } : {}) };
};
/** tiffin plays a work once, at the end: until then its agent's own eyes are the only ones it has had. */
export const NOT_PLAYED = 'tiffin has not played it: it plays a work once, on phone, tablet and web screens, just before everyone in the Lounge has it, and one that does not play stays out. See for yourself now that it plays, at 390x844 by touch and at 1440x900, and do not say that tiffin checked it.';
/** What is still to come of a page's look (src/page/checks.ts), and of its place in the Lounge. */
export const checkingSaid = (o: object): string => {
  const { checking, lounge_asked, held, yours } = o as { checking?: 'now' | 'lounge' | 'later'; lounge_asked?: true; held?: true; yours?: true };
  const said = checking === 'now' ? 'Its check is going on: tiffin is playing it on phone, tablet and web screens. Call page_status with this id in a minute for what it found; until then do not say it was checked.'
    : checking === 'lounge' ? NOT_PLAYED
      : checking === 'later' ? 'tiffin plays it again by itself later: page_status with this id says how it went.' : '';
  return `${said ? '\n' + said : ''}${held ? `\n${yours ? 'It waits for the person\'s press of Everyone, on its card or in tiffin: they alone see it until then; of a work in the Lounge tiffin plays it on every screen after that press, before anyone else has it. ' : 'Until its check passes, the link plays the page as it was; once it passes, the change takes the page\'s place by itself under the same link — the person does not have to approve it. '}get_page_source reads the change, and another update_page is made upon it.` : ''}${lounge_asked ? '\nIt is not in the Lounge yet: it goes there by itself once its check passes.' : ''}`;
};
/** Whether others may make spin-offs of a work in the Lounge or on its way there (src/page/door.ts); nothing for any other. `fresh`: it has just gone. The person is told, and asked nothing (owner 2026-12-29). */
export const spinsSaid = async (db: D1Database, id: string, fresh = false): Promise<string> => {
  const on = await spinsAt(db, id);
  if (on === null) return '';
  return on ? `\nspin-offs: on. ${fresh ? 'While it is in the Lounge, others may start a work of their own from a copy of it, its code, files and data, and theirs names it. Tell the person so in a few words, and ask nothing. ' : ''}Where they do not want that, call update_page with id ${id} and spin_off false, and nothing else.` : `\nspin-offs: off. Others may not make a spin-off of it. Where the person says that they may, call update_page with id ${id} and spin_off true, and nothing else.`;
};
/**
 * Where a page stands, in three plain lines (2026-12-28): visibility (who can see and play it), link, and remix (who may
 * spin it off). One wording for every answer, so a creator and their agent never hear two things about the same page:
 * a review scored publishing 5 of 10, "the privacy confirmation and the publishing instructions were confusing".
 */
export const standingSaid = (o: { id: string; link?: string; appUrl: string; lounge?: true; private?: true }, opts: { goes: boolean; spins: boolean | null; /** Its maker lets others, of a work that is not on its way to the Lounge (`spins` null). */ open?: boolean }): string => {
  const vis = 'lounge' in o && o.lounge ? 'in the Lounge — public: everyone in tiffin can see and play it'
    : opts.goes ? 'in their Mine now; in the Lounge in ten minutes — public then, unless the person stops it on the card or in tiffin'
      : o.link ? 'in their Mine only — listed nowhere else; whoever is given the link can play it'
        : 'in their Mine, private — no link; only the person, signed in, can play it';
  const link = o.link ? `link: ${o.link} — whoever has it can play it, signed in or not, until the person stops it in tiffin`
    : `link: none — it opens for the person alone in this chat, or after one sign-in to tiffin at ${o.appUrl}`;
  const on = (who: string): string => `remix: on — ${who} may make a spin-off (a copy of its code, files and data, in their own name); update_page spin_off false turns it off`;
  const remix = opts.spins === null ? (opts.open ? on(o.link ? 'whoever has the link' : 'whoever is given a link to it later') : 'remix: off — no one else may make a spin-off of it')
    : opts.spins ? on('others')
      : 'remix: off — no one else may make a spin-off of it; update_page spin_off true turns it on, for whoever has the link too';
  return `visibility: ${vis}\n${link}\n${remix}`;
};
/** What a new page stands beside in its tiffin, where it was not said to be made from anything: nothing links two pages by itself. */
export const besideSaid = async (db: D1Database, id: string): Promise<string> => {
  const near = await besideIt(db, id);
  return near.length ? `\nIts tiffin holds ${near.map((p) => `"${quoted(p.title, 80)}" (${p.id})`).join(', ')} too. If this page is another version of one of them, or was made from it, call update_page with id ${id} and made_from its id, with what is different in change_description: they then stand in one line. If it is the next chapter, leave it.` : '';
};
/** A page's look as page_status says it; nothing where none was asked. */
export const lookSaid = (c: Awaited<ReturnType<typeof checkOf>>, /** Whether a work is played here, just before the Lounge (checks.ts `playsOnce`). */ once = false): string => {
  if (!c) return '';
  if (c.yours) return `\nIts last change waits for the person's word: they alone see it until they press Everyone, on its card or in tiffin. The link plays the page as it was before it.${pageSaid(c, once)}`;
  return pageSaid(c, once);
};
/** Of the page as it plays, or of a change on its way up. */
const pageSaid = (c: NonNullable<Awaited<ReturnType<typeof checkOf>>>, once: boolean): string => {
  if (c.state === 'none') return once && !c.played ? '\n' + NOT_PLAYED : '';
  if (c.change && c.state !== 'passed') {
    const say = c.says.length ? '\n' + c.says.map((x) => '- ' + x).join('\n') : '';
    return c.state === 'failed' ? `\nIts last change did not pass its check, so the page plays as it was before it. Fix the change (get_page_source reads it) and send it with update_page:${say}${c.devices ? '\n' + devicesSaid(c.devices) : ''}`
      : c.state === 'stuck' ? '\nIts last change waits for a person at tiffin, who opens it on a phone within a day, as tiffin\'s own browser could not play it. Until then the page plays as it was before it.'
      : '\nIts last change is being played on phone, tablet and web screens. Until it passes, the page plays as it was before it. Call page_status again in a minute.';
  }
  const lounge = c.lounge ? ' It goes to the Lounge by itself once it passes.' : '';
  const found = `${c.says.length ? '\n' + c.says.map((x) => '- ' + x).join('\n') : ''}${c.devices ? '\n' + devicesSaid(c.devices) : ''}`;
  return c.state === 'waiting' ? `\nIts check is not done: tiffin is playing it on phone, tablet and web screens, or plays it again soon. Call page_status again in a minute.${lounge}`
    : c.state === 'passed' ? `\nIt was played on phone, tablet and web screens and it plays.${found}`
      : c.state === 'failed' ? `\nIts check found that it does not play as it should. Its link still works. Fix it and send it with update_page:${found}${lounge}`
        : '\ntiffin\'s own browser could not play it (it has no GPU, so a heavy 3D work can be too slow for it and quick on a phone). Nothing is known to be wrong with it: ask the person to open it on their phone and see that it plays.' + (c.lounge ? ' It waits for the Lounge: a person at tiffin opens it on a phone within a day.' : '');
};
/** A refusal, with what the look found by screen where it played. It is a hard refusal: kept false, the code, the one line to fix first, and the worst rows. */
export const refusedWith = (out: object, lines: string[]): unknown => {
  const d = devicesIn(out), repair = judgedOf(out).repair, faults = (out as { faults?: { code: string; at: string; says: string }[] }).faults ?? [];
  const worst = worstRows([...(faults.length ? [] : repair ? [{ problem: repair.line, where: 'the page as it was sent', fix: repair.line }] : []), ...faults.map(worstOfFault), ...worstOfDevices(d)]);
  return { ...(text([...lines, ...(d ? [devicesSaid(d)] : [])].join('\n'), true) as object),
    structuredContent: { kept: false, ...(typeof (out as { error?: unknown }).error === 'string' ? { refused: (out as { error: string }).error } : {}), ...(repair ? { fix_this_first: repair.line } : {}), ...(faults.length ? { faults: faults.slice(0, 5) } : {}), ...(worst.length ? { worst } : {}), ...(d ? { devices: d } : {}) } };
};
/** The lines of a refused page: what it was not kept for, the one line to fix first, then the worst first, five at most. */
export const refusalLines = (out: { error: string; faults?: { code: string; at: string; says: string }[]; gates?: Gates; repair?: { line: string } }): string[] => [
  SAID[out.error] ?? out.error,
  ...(out.repair ? [`fix this one line first: ${out.repair.line}`] : []),
  ...faultLines(out.faults ?? []),
  ...(out.gates ? [gatesLine(out.gates)] : []),
];
/** What a day's data kept to its owner may hold (src/page/bundle.ts patchData); null for any other. */
export const dayOf = (o: object): Kind[] | null => (o as { day?: Kind[] }).day ?? null;
/** Where a new work stands towards the Lounge, and what to say to the person (src/page/byitself.ts). */
export const byItselfSaid = (o: object): string => {
  const { id, by_itself: a } = o as { id: string; by_itself?: { state: 'sent' | 'goes' | 'asks' | 'stopped' | 'stays'; kinds: Kind[]; said: boolean; held?: Held; only_me?: boolean } };
  if (a?.held) return heldSaid(id);
  if (!a || a.state === 'sent' || a.state === 'stopped') return '';
  return a.state === 'goes' ? `\nlounge: in ten minutes, by itself. Everyone in tiffin can see and play it there. Tell the person so in a few words, and ask nothing: it is on its way already. Where they do not want that, one press on the card here or in tiffin stops it, or call update_page with id ${id} and lounge false, and nothing else.`
    : a.state === 'asks' ? keptSaid(id, a.kinds) + sourceSaid(id, a.kinds)
      : a.only_me ? '\nlounge: no. This person keeps their works in their Mine; they send one themselves, in tiffin.' : '\nlounge: no. It stays in their Mine, as personal could not be read: it is a list of the kinds it names. The person sends it themselves, in tiffin.';
};
/** Held by the agent's `lounge` false: older lists of tools gave it as "not asked yet", so it is asked back once whether the person said so. */
const heldSaid = (id: string): string => `\nlounge: no, as you sent lounge false. That is for a person who said that they want this work to themselves. If they did, there is nothing more to do. If they did not say so, call update_page now with id ${id} and personal (the kinds of somebody's own things you see in it, [] for none), and nothing else: where there is none, it goes to the Lounge by itself in ten minutes, and they can stop it before.`;
/** Sent private on the agent's word alone: the person has the one press that sends it. */
export const PRIVATE_SAID = '\nlounge: no, as you sent it private. Unless the person asked for that, tell them in a few words that nobody else can open it, and that one press on the card here or in tiffin sends it to the Lounge, where everyone in tiffin can see and play it.';
/** Kept back only for a picture whose source nobody said: its agent may know it. */
const sourceSaid = (id: string, kinds: readonly Kind[]): string => (kinds.length === 1 && kinds[0] === 'picture' ? ` Where you know whose its pictures and sounds are, and none shows anybody's own life, say so instead: call update_page with id ${id}, personal [] and provenance (attribution, or disclosure where they were made for this work), and nothing else, and it goes by itself in ten minutes.` : '');
const keptSaid = (id: string, kinds: readonly Kind[]): string => `\nlounge: no. It stays in their Mine: it may hold ${kindsSaid(kinds)}. Tell the person so in one short line, by the kind alone and never the words themselves, and that one press on the card here or in tiffin sends it. Ask nothing, offer no buttons of your own, and wait for no answer. Only where they say to send it, call update_page with id ${id} and lounge true, and nothing else; where they say to keep it, with lounge false.`;
/** A change brought something of somebody's own into a work that went by itself: it is out again. */
export const outAgain = (o: object): string => { const { id, asks } = o as { id: string; asks?: Kind[] }; return asks ? keptSaid(id, asks) : ''; };
export const loungeSaid = async (db: D1Database, id: string): Promise<string> => { const a = await autoOf(db, id); return a?.state === 'goes' ? `\nlounge: in ${Math.ceil((a.left ?? 0) / 60_000)} min, by itself; update_page with id ${id} and lounge false stops it.` : a?.state === 'asks' ? keptSaid(id, a.kinds ?? []) : ''; };
