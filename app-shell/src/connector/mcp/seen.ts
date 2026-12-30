import { worstLines } from '../../make/director.js';
import { faceOf } from '../../page/card.js';
import { findInLounge, type StudyWork } from '../../page/find.js';
import { BESIDE_NEXT, isExemplar, seenAt, studyLines } from '../exemplars.js';
import { inShort } from '../../page/featured.js';
import { brandDriftSaid } from '../../make/branddrift.js';
import { base64Of } from '../../page/bundle.js';
import { quoted } from '../../safety/outside.js';
import { WIDE } from '../../make/critic.js';
import { WIDE_ASKS } from '../../make/stages.js';
import { apartData, apartSaid } from '../../tongue/apart.js';
import { stoppedLines, type Abroad, type Frame, type Preview } from '../../page/preview.js';
import { qualitySaid } from '../../make/reads.js';
import { devicesSaid } from '../../make/devices.js';
import type { McpEnv } from './env.js';

/*
 * What tiffin's browser saw of a page, as pictures under their lines, beside a work to study.
 */

/** A picture goes back to the agent itself only when it is small enough to read in a tool result. */
export const SMALL = 200_000;
export const clock = (t: number): string => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
/** Which frame it is, in a line: when, or what the finger did, and what changed. */
const frameAt = (f: Frame): string => {
  const p = (q: readonly number[]): string => q.map(Math.round).join(',');
  const what = f.touch ? (f.touch.length === 1 ? `after a tap at ${p(f.touch[0]!)}` : `after a drag from ${p(f.touch[0]!)} to ${p(f.touch.at(-1)!)}`)
    : f.sought ? `${f.at} s, by the page's own clock` : `${f.at} s${f.played !== null && Math.abs(f.played - f.at!) >= 0.5 ? `, seen at ${f.played} s` : ''}`;
  return `${what}${f.moved === null ? '' : `: ${Math.round(f.moved * 1000) / 10}% of the screen changed`}${f.flat ? '; the screen is one colour' : ''}`;
};
const frameLine = (f: Frame): string => `${frameAt(f)}. Words: ${f.words ? `"${quoted(f.words, 600)}"` : 'none'}`;
/** The work a page stands beside: the one it was made against, or tiffin's pick nearest its words; none where its picture is not here. */
type Beside = StudyWork & { shot: Shot };
/** `missed`: a work was named, and it is not one that can be shown. */
export async function besideOf(env: McpEnv & { DB: D1Database }, person: string, origin: string, against: unknown, about: string): Promise<{ beside: Beside | null; missed: boolean }> {
  const asked = typeof against === 'string' ? against.trim() : '', { picks, at } = await findInLounge(env, person, origin, about.slice(0, 400));
  const named = asked ? await at(asked) : undefined, shown = named && await shotOf(env, origin, named);
  if (named && shown) return { beside: { ...named, shot: shown }, missed: false };
  const shot = picks[0] && await shotOf(env, origin, picks[0]);
  return { beside: shot ? { ...picks[0]!, shot } : null, missed: asked !== '' };
}
/** The web's picture beside the phone's (src/page/preview.ts wide). */
const WIDE_SHOT = `yours, on a computer's screen, ${WIDE.width} by ${WIDE.height}`;
/** How the page holds its words where it is read in another tongue (src/page/preview.ts Abroad). */
const ABROAD_SHOT = 'yours, its words as wide as German, Spanish or French ones';
const abroadSaid = ({ cut }: Abroad): string => (cut.length
  ? `Read in another language: a viewer's browser may translate a work, and in German, Spanish or French its words come out wider. With words that wide in place of yours, ${cut.length === 1 ? 'this' : `these ${cut.length}`} did not fit:\n${cut.map((c) => `- ${c.where}: ${c.measured}${c.css ? ` (${c.css})` : ''}`).join('\n')}`
  : 'Read in another language: with words as wide as German, Spanish or French ones in place of yours, everything on this screen still fits.');
/** What a preview says, each picture under its line: the picky art director's worst-first rows, what was seen, and the work it stands beside. */
export const previewSaid = (v: Preview, { beside, missed }: { beside: Beside | null; missed: boolean } = { beside: null, missed: false }): { content: unknown[]; structuredContent: Record<string, unknown> } => {
  // A row that repeated unchanged since the last preview is not told its exact fix again (src/page/delta.ts loopOf): the
  // loop guard says in one line to change the approach or go on as it is. The first line steps aside for it too.
  const repeated = new Set(v.loop?.repeated_worst ?? []);
  const rows = v.worst.map((r) => (repeated.has(r.problem.slice(0, 44).toLowerCase()) ? { ...r, fix: 'unchanged since your last preview (loop guard): try a different approach rather than the same fix' } : r));
  return { content: [
  { type: 'text', text: [...(v.first && !v.loop ? [`Fix this first: ${v.first}`] : []), ...worstLines(rows), ...(v.delta ? [v.delta.said] : []), ...(v.brand ? [brandDriftSaid(v.brand)] : []), ...(v.loop ? [v.loop.said] : []), 'Seen on one phone screen, as tiffin plays it, and its layout on a tablet and a wide screen. Nothing was published or kept.',
    v.refused ? `publish_page would send it back: ${v.refused}` : v.once.length ? `publish_page sends a new page back once for this, and keeps it when it is sent again, or the first time with keep_as_is: ${v.once.join('; ')}` : v.measured ? 'Nothing here that publish_page sends a page back for.' : 'Not measured: the time ran out first, so whether publish_page would keep it is not known.',
    ...(v.cut ? ['The time ran out before everything asked was seen; what follows is what was.', ...(v.stopped ? stoppedLines(v.stopped) : [])] : []),
    ...(v.untouchable ? ['Nothing on the screen takes a drag (no canvas, range or touch-action: none), so none was made; name a path in touch to tap or drag somewhere.'] : []),
    ...(v.devices ? [devicesSaid(v.devices)] : []), qualitySaid(v.quality)].join('\n') },
  ...v.frames.flatMap((f) => [{ type: 'text', text: frameLine(f) }, { type: 'image', data: f.shot, mimeType: 'image/jpeg' }]),
  ...(v.wide ? [{ type: 'text', text: `${WIDE_SHOT}. ${WIDE_ASKS}` }, { type: 'image', data: v.wide, mimeType: 'image/jpeg' }] : []),
  ...(v.abroad ? [{ type: 'text', text: abroadSaid(v.abroad) }, ...(v.abroad.shot ? [{ type: 'image', data: v.abroad.shot, mimeType: 'image/jpeg' }] : [])] : []),
  ...(v.apart.length ? [{ type: 'text', text: apartSaid(v.apart) }] : []),
  ...(missed ? [{ type: 'text', text: againstMissed(beside !== null) }] : []),
  ...(beside ? [{ type: 'text', text: `Beside yours, ${facesOf(beside)}, not to use as an asset:\n${studyLines(beside)}` }, beside.shot, { type: 'text', text: BESIDE_NEXT(Boolean(v.first)) }] : []),
], structuredContent: { first: v.first, ...(v.pacing ? { pacing: v.pacing.issues } : {}), ...(beside ? { next: BESIDE_NEXT(Boolean(v.first)) } : {}),
  // An app may hand its model the pictures and this, with no text between them: which picture is whose is said here too.
  pictures: [...v.frames.map((f) => `yours, ${frameAt(f)}`), ...(v.wide ? [WIDE_SHOT] : []), ...(v.abroad?.shot ? [ABROAD_SHOT] : []), ...(beside ? [`not yours: ${beside.found.title}, from the Lounge, ${facesOf(beside)}`] : [])],
  ...(missed ? { against: againstMissed(beside !== null) } : {}),
  ...(beside ? { beside: { page: beside.found.page, url: beside.found.url, title: beside.found.title, ...(beside.exemplar ? { why: beside.exemplar.why, touch: beside.exemplar.touch, motion: beside.exemplar.motion, past: beside.exemplar.past } : {}) } } : {}),
  kept: v.refused === null, refused: v.refused, once: v.once, worst: v.worst, ...(v.delta ? { delta: v.delta } : {}), ...(v.brand ? { brand: v.brand } : {}), ...(v.loop ? { loop_guard: v.loop } : {}), ...(v.frameMs !== null ? { frame_ms: v.frameMs } : {}), ...(v.stopped ? { stopped: v.stopped } : {}), ...(v.abroad ? { abroad: v.abroad.cut } : {}), ...(v.apart.length ? { apart: apartData(v.apart) } : {}), ...(v.slop ? { slop: v.slop.code } : {}), ...(v.found.length ? { advice: v.found } : {}), ...(v.devices ? { devices: v.devices } : {}), quality: v.quality } };
};
/** The same for a Featured account: whether it would go up as it is, what the look saw to know, and its pictures. */
export const finishedSaid = (v: Preview): { content: unknown[]; structuredContent: Record<string, unknown> } => {
  const line = inShort(v.devices);
  return { content: [{ type: 'text', text: [v.stops ? `publish_page would not keep it: ${v.stops}` : v.measured ? 'Nothing here that publish_page refuses.' : 'Not measured: the time ran out first.', ...(line ? [line] : []), 'Nothing was published or kept.'].join('\n') },
    ...v.frames.flatMap((f) => [{ type: 'text', text: frameLine(f) }, { type: 'image', data: f.shot, mimeType: 'image/jpeg' }]), ...(v.wide ? [{ type: 'text', text: WIDE_SHOT }, { type: 'image', data: v.wide, mimeType: 'image/jpeg' }] : [])], structuredContent: { kept: v.stops === null, refused: v.stops } };
};
type Shot = { type: 'image'; data: string; mimeType: string };
/** A work to study as a picture in an answer: an exemplar's two kept frames, any other's cover; none where it is not here. No browser runs. */
export async function shotOf(env: McpEnv, origin: string, { found, exemplar }: StudyWork): Promise<Shot | null> {
  const shot = (b: ArrayBuffer): Shot => ({ type: 'image', data: base64Of(new Uint8Array(b)), mimeType: 'image/jpeg' });
  if (!exemplar) { const cover = found.cover?.split('/assets/')[1], face = cover && env.R2 ? await faceOf({ ...env, R2: env.R2 }, found.page, decodeURI(cover)) : null; return face && shot(face); }
  const r = await env.ASSETS?.fetch(new Request(origin + seenAt(exemplar.page))).catch(() => null);
  return r?.ok && /^image\//.test(r.headers.get('content-type') ?? '') ? shot(await r.arrayBuffer()) : null;
}
/** What the picture of a work to study shows. */
const facesOf = (x: StudyWork): string => (x.exemplar ? 'as it opens and after a finger' : 'its cover');
const againstMissed = (other: boolean): string => `The work named in against is not one tiffin can show: it is not in the Lounge now, or has no picture.${other ? ' Another of the Lounge\'s stands beside yours in its place.' : ''}`;
/** The exemplar a tiffin address plays, where it is one of this host's; undefined for any other page. */
export const exemplarAt = (origin: string, url: unknown): ReturnType<typeof isExemplar> => {
  try { const u = new URL(String(url)); return u.origin === origin ? isExemplar(u.searchParams.get('p') ?? /^\/play\/(pg_\w+)/.exec(u.pathname)?.[1] ?? '') : undefined; } catch { return undefined; }
};
