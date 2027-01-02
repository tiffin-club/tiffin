import { startMs, started, startTold } from './starts.js';
import { featOf, featRead, type Feat } from './feat.js';
import { audioAdvice, isRealAudioDataUri } from '../make/audio.js';
import { genreOf } from '../make/genre.js';
import { shownName, shownPicture } from '../account/shown.js';
import { aboutOf, type About } from './tags.js';
import { changeOf, dropLook, dropNext, keepLook, namesOf, nextAsset, nextData, nextFile, nextIndex, nextName, nextOf, NEXT_PATH, putNext, readNext, shownOf, uponOf, WAITS_FOR_WORD, type Look } from './next.js';
import { goesOn, RESTS, asks as asksFor, begin, bringsOwn, broughtBy, DAY, byItselfOn, creditOf, first as firstWord, onlyMe, reread, saidOf, sends, stoppedBefore, stops, type ByItselfEnv } from './byitself.js';
import { change as onChange, changesWait, forgetUndone, heldPicture, needsWord, UPON_MAX } from './confirm.js';
import { became, waitsAgain } from '../ask/asks.js';
import { noticesStay } from '../ask/notice.js';
import { forgetGiven } from '../ask/says.js';
import { dropPipe, pipeOf, setPipe, type KeepAsked } from './pipe.js';
import { askCheck, checkOf, foundOf, keepLooking, leaveNext, passedNow, playedLater, playsOnce, PUT_S, restNext, sendLook, wishLounge, type Found, type LookMsg } from './checks.js';
import { COVER_NAME, coverNow, FRONT_AS, frontIsNow, frontIsOld, putFront, shotByTiffin, wantsFront } from './covers.js';
import { slidesDue, slidesFor } from './slides.js';
import { DARK_NAME, houseShot, LOOP_FILE } from './shots.js';
import { answered, answeredSince, idsSaid, openAgain } from '../marks/answered.js';
import { bytesOf, current, keepBefore, keepShot, keepVersion, latest, record, shaOf, versionOf, versionsOf, viaOf, type Files, type Version } from './versions.js';
import { dictionaryOf, frontAt, inTongue, wordsAt, wordsFor } from '../tongue/keep.js';
import { follow, followed, joined, saidIn, sentOf, type Sent } from '../tongue/sent.js';
import { tongueOf } from '../tongue/which.js';
import { withTongue } from '../play/tongue.js';
import { CHANGES_PER_READ, LINES, changeOfVersions, changesOf, keysOf, movedOf, noted, oneLine } from './changes.js';
import { SHARED, copyIdOf, copyTakes, madeAt, originalOf, shareCopy } from './copy.js';
import { seenNow, subscribe } from './subscriptions.js';
import { policy, rewritten } from './maintainer.js';
import { eraseTrashed, trashOf, trashPage, untrashPage } from './trash.js';
import { hiddenOf } from './chapters.js';
import { same } from '../safety/same.js';
import { canSee, playsFor, filesAt, filesOpen, filesOpenToAll, linkKey, linkOpens, sourceKey, wasKey, type LinkEnv } from './link.js';
import { live, type LiveEnv } from './live.js';
import { opened, detailsOf, view, VISITOR, type ViewMsg } from './views.js';
import { sentFiles, zip, zipName } from './export.js';
import { SOURCE_FILE, sourceHtml } from './source.js';
import { weigh } from './weight.js';
import { fileOf, kindOf, rooted } from './paths.js';
export { kindOf, rooted };
import { playedLately, playNow, type PlayNow } from './playing.js';
import { tvFrameViewer } from '../tv/frame.js';

const newVisitor = (): string => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
import { withOwnImports } from '../play/imports.js';
import { ownThree, pinnedThree } from '../play/three.js';
import { withChain } from '../play/chain.js';
import { THREE_OWN } from '../make/gate.js';
import { codeOf, phoneAdvice, startAdvice } from '../make/phonefloor.js';
import { withFloor } from '../make/safe.js';
import { freshFor, looked, seenOf, withoutFresh } from './fresh.js';
import { bake, cookieOf, personOf } from '../account/auth.js';
import { draftKey, framesDraft, isVisit, madeHere } from '../carried/visit.js';
import { withBridge } from '../play/bridge.js';
import { askTicket } from '../ask/ticket.js';
import { withCanvas } from '../play/canvas.js';
import { withFonts } from '../play/fonts.js';
import { withGoogleHome, withPresets } from '../play/googlefonts.js';
import { withSound } from '../play/sound.js';
import { withWorkers } from '../play/workers.js';
import { playHeaders, privateHost } from '../play/serve.js';
import { publicGet, readUpTo } from '../safety/get.js';
import { COMPRESS, PAGE_ALL_MAX, PAGE_ASSET_MAX, PAGE_FILES_MAX, PAGE_HTML_MAX } from './limits.js';
import type { Fetch } from '../store/read.js';
import { ANY_PLACE, placeOf, type InPlace } from './place.js';
import { say, tiffinFor } from '../track/align.js';
import { dataFaults, htmlFaults, shapeFaults, type Fault } from '../track/character.js';
import { pipedInto } from '../track/sources.js';
import { heldBy, inspect, known, noRoom, played, playedBy, unlooked, type Played } from '../make/inspect.js';
import { POLISH_S, type Polish } from '../make/polish.js';
import { slopFix, slopOf } from '../make/slop.js';
import { held, hold as holdFor } from '../account/held.js';
import { hygiene } from '../make/hygiene.js';
import { privateFaults } from '../make/private.js';
import { besides, listable, type LeftOut } from './listed.js';
import { loadsOf, unnamed } from './loads.js';
import { inShort, isFeatured, saidOver, saysWhoPaid } from './featured.js';
import { carriedFrom, dropTerms, keepTerms, paidFor, sayAlone, saysSlides, shownTerms, standsOn, termsOf, type Terms } from './terms.js';
import { isSpinOff, mergeOpenSource, stoodOn } from './opensource.js';
import { copyFault, dropPrints, earlier, keepPrint, printOf, printsOf, madeOf, type Print } from './origin.js';
import { personalIn, type Kind } from '../make/personal.js';
import { contactNotice } from '../make/contacts.js';
import { stripGps, stripGpsInline } from '../make/gps.js';
import { purpose } from '../make/purpose.js';
import { appealed } from './appeal.js';
import { childHeld, LISTED, UNDER_REVIEW } from './report.js';
import { type Gates } from '../make/verdict.js';
import { devicesOf, type Devices } from '../make/devices.js';
import { uploadQualityOf, type UploadQuality, type UploadSeen } from '../make/reads.js';
import { kept, storedUpkeep } from '../track/upkeep.js';
import { take } from '../make/held.js';
import { briefKitOf, withKit, withoutKit } from '../make/briefkit.js';
import { cameFrom, lineOf, type From } from './line.js';
import { madeFrom, madeWithOf, metaOf, recordChanger, recordGate, recordReported, reportedOf, type MadeWith } from './meta.js';
import { audit } from './audit.js';
import { bindingOf, datasetsFor, datasetsOn } from './datasets.js';
import { leftOf, opens, shuts, spinsAt, turnAll } from './door.js';
import { allowRemix, remixPage, startersOf } from './remix.js';
import { dayCap, spendChange, spendUpload } from '../track/quota.js';
import { can } from '../authz/judge.js';
import { CARD_FILE, cardOf, ICON_FILE, iconOf, LIGHT_FILE, LIGHT_FROM, lightOf, showsCover } from './card.js';
import { edgeAt, heldFile, holdFile, HOLD_S } from './edge.js';
import { pinOf } from './maker.js';

/*
 * The page runtime. A page the curator makes is a bundle: its own index.html, its own files (pictures,
 * clips, fonts, data) and its data, kept in R2 under pages/{id}/. It is made once and then plays straight from there,
 * the way a static site does: nothing is built, and no server stands between the edge and the page.
 *
 * - Its pictures are brought home when it is made, never linked: a page plays with no other site to reach, so it is
 *   never broken by someone else's server, and it shows only what was checked when it was made.
 * - Its data is in it from the first frame (window.__INITIAL_DATA__), read from data.json as it is served, so the data
 *   can change without the page being made again (PATCH .../data).
 * - It belongs to one tiffin (a track's board, like a thread in a channel) and is shared on its own.
 * - What a person does on it is kept per person (load / action), and what its person tells the curator from inside it
 *   joins the tiffin's alignment (feedback, src/track/align.ts). A page reaches these only through the bridge, by way of the app, which knows who
 *   the person is; the page itself still cannot call any server.
 * - Libraries come from the CDNs every page may use (src/play/serve.ts), never as a page's own files: Pickle's maker
 *   spent minutes checking a 590 KB engine uploaded with one page (owner's screenshots, 12-09).
 */
export interface PageEnv extends LinkEnv, Partial<Omit<LiveEnv, 'DB'>> { DB?: D1Database; /** Where views wait to be written (views.ts). */ VIEWS?: Queue<ViewMsg>; R2?: R2Bucket; APP_ORIGIN?: string; /** Which Worker on a shared D1 this is (wrangler.toml): 'hermes' on hermes.tiffin.club; none elsewhere. */ PLACE?: string; /** A twin's Lounge start, ms (loungeSince). */ LOUNGE_SINCE?: string; CSIDE?: Fetcher; /** Cloudflare Images: the picture a link carries (card.ts). */ IMAGES?: ImagesBinding; /** A twin's own day's pages, from wrangler.toml's env vars (#597). Production never sets it. */ PAGES_PER_DAY?: string; /** A twin's own day's uploads (UPLOADS_PER_DAY, src/track/quota.ts). Production never sets it. */ UPLOADS_PER_DAY?: string; /** The looks queue (src/page/checks.ts); without it a page is played as it is sent. */ LOOKS?: Queue<LookMsg>; /** "on" shows datasets (src/page/datasets.ts datasetsOn); hidden otherwise. */ DATASETS?: string }

/** The card a feed shows before the page is opened. */
/** `advice`: what the gate found in a page it kept all the same (a connected app's), for its agent to fix on the next page. */
export interface Manifest { /** Its look is still to come (src/page/checks.ts): it is played now; when the Lounge is wanted for it; or no box answered and it is tried later. */ checking?: 'now' | 'lounge' | 'later'; /** Goes to the Lounge once its look passes. */ lounge_asked?: true; /** A change kept apart until its look passes (src/page/next.ts). */ held?: true; /** What it is about, as kept at upload (tags.ts). */ about?: About; id: string; tiffin: string; title: string; subtitle: string | null; cover: string | null; appUrl: string; updatedAt: number; advice?: string[]; /** Where it has problems on phone, tablet and web, for the agent that sent it alone (src/make/devices.ts). */ devices?: Devices; /** What code measured of its quality, for a connected agent alone (src/make/reads.ts). */ quality?: UploadQuality; /** Its shared link, for whoever it is sent to (src/page/link.ts); none without the secret. */ link?: string }

// A single rich scene (three.js, shaders, an inline field of data) runs to several megabytes (QA #514 item 6: 2.6 MB refused at 2).
const MAX_HTML = PAGE_HTML_MAX;
/** A page's data, apart from its html. */
const MAX_DATA = 6 * 1024 * 1024;
const MAX_ASSET = PAGE_ASSET_MAX;
const MAX_ASSETS = PAGE_FILES_MAX;
/** A text file sent on its own is read whole to be checked: its scripts and styles, past this, are refused. */
const MAX_TEXT_PUT = 16 * 1024 * 1024;
/** The kinds read as text, and so checked as one sent with the page is (S1 hygiene, and S3 purpose for scripts). */
const TEXT_KINDS: ReadonlySet<string> = new Set(['text/javascript', 'text/css', 'image/svg+xml', 'application/json', 'model/gltf+json']);
const MAX_STATE = 16 * 1024;
const MAX_NOTE = 1000;
/** The day's pages: 40. A twin opens it in wrangler.toml's [env.staging]/[env.hermes] vars (PAGES_PER_DAY, #597); production keeps 40. */
const PAGES_PER_DAY = 40;

const ID = 'pg_[a-z0-9]{12,32}';

const key = (id: string, file: string): string => `pages/${id}/${file}`;
/** Base64 of bytes, 32 KB at a time: one string per byte (Array.from) held hundreds of MB for a 16 MB file. */
export const base64Of = (b: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};

/**
 * The files a page has and an update does not send, which stay on it: the look plays the page with them, as the phone
 * will (12-22: html alone sent to change Living Cutaways, 248 files up, was refused for the script "missing" beside it).
 * Null where they and what was sent pass what one page may carry: too much to read and play before it is kept.
 */
async function keptBeside(r2: R2Bucket, id: string, sent: readonly Asset[]): Promise<Asset[] | null> {
  const under = key(id, 'assets/'), have = new Set([...sent.map((a) => a.name), COVER_NAME, DARK_NAME]);
  const rest: { name: string; key: string }[] = [];
  let bytes = sent.reduce((n, a) => n + a.bytes.length, 0);
  for (let cursor: string | undefined, more = true; more;) {
    const l = await r2.list({ prefix: under, ...(cursor ? { cursor } : {}) });
    for (const o of l.objects) {
      const name = o.key.slice(under.length);
      if (have.has(name)) continue;
      if ((bytes += o.size) > PAGE_ALL_MAX) return null;
      rest.push({ name, key: o.key });
    }
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  return (await Promise.all(rest.map(async (f) => {
    const o = await r2.get(f.key);
    return o ? { name: f.name, type: kindOf(f.name) ?? 'application/octet-stream', bytes: new Uint8Array(await o.arrayBuffer()) } : null;
  }))).filter((a) => a !== null);
}

/**
 * Whether files about to go onto a page would take it past PAGE_ALL_MAX with those it keeps. A page already past it (from
 * before every way in counted them all, 2026-12-25) is still changed, while its files do not grow.
 */
async function tooHeavy(r2: R2Bucket, id: string, html: number | null, sent: readonly { name: string; size: number }[]): Promise<boolean> {
  const under = key(id, 'assets/'), had = new Map<string, number>();
  for (let cursor: string | undefined, more = true; more;) {
    const l = await r2.list({ prefix: under, ...(cursor ? { cursor } : {}) });
    for (const o of l.objects) if (!houseShot(o.key.slice(under.length))) had.set(o.key.slice(under.length), o.size);
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  const sum = (m: Map<string, number>): number => [...m.values()].reduce((n, s) => n + s, 0);
  const now = (await r2.head(key(id, 'index.html')))?.size ?? 0, before = sum(had);
  for (const f of sent) had.set(f.name, f.size);
  return sum(had) + (html ?? now) > PAGE_ALL_MAX && (before + now <= PAGE_ALL_MAX || sum(had) > before);
}

/**
 * A link to an http:// address made https:// (owner 12-21: a credit link to http:// refused a whole page). A page leaves
 * only by https (src/play/bridge.ts), so an http link would do nothing; most sites answer both. Said back to its maker.
 */
export function httpsLinks(html: string): { html: string; advice: string[] } {
  const changed = new Set<string>();
  const out = html.replace(/(<a\b[^>]*?\bhref\s*=\s*["']?)http:\/\/(?=[a-z0-9])/gi, (all, head: string, at: number) => {
    changed.add(html.slice(at + head.length, at + head.length + 60).split(/["'\s>]/)[0]!);
    return head + 'https://';
  });
  return { html: out, advice: changed.size ? [`links to http:// were made https:// so they open from tiffin (${[...changed].slice(0, 3).join(', ')}); check each still opens`] : [] };
}

export const newId = (): string => 'pg_' + Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, '0')).join('');
const text = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.replace(/\s+/g, ' ').trim();
  return s && [...s].length <= max ? s : null;
};

const INLINE_EXT: Readonly<Record<string, string>> = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'video/mp4': 'mp4', 'video/webm': 'webm' };

/**
 * Files written into the html as data: addresses, taken out into assets (an agent sent a 3.4 MB album page
 * with its twelve photos inline and had to split it by hand). Each distinct file becomes inline-N.ext, once.
 * Only from the markup and its styles: in a <script> a data: address is a value the code may decode itself, and a path in
 * its place broke it (Lit Room 12-22: atob() of 'assets/inline-9.webp', and the room never loaded). A page over MAX_HTML
 * with its scripts' files left in is still lifted whole, as before, rather than refused.
 */
export function liftInline(html: string): { html: string; assets: { name: string; base64: string }[] } {
  const kept = lift(html, false);
  return kept.html.length > MAX_HTML ? lift(html, true) : kept;
}
function lift(html: string, scripts: boolean): { html: string; assets: { name: string; base64: string }[] } {
  const seen = new Map<string, string>(), assets: { name: string; base64: string }[] = [];
  let n = 0;
  const files = (part: string): string => part.replace(/data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+?)(?=["')\s>])/gi, (all, type: string, b64: string) => {
    const ext = INLINE_EXT[type.toLowerCase()];
    if (!ext) return all;
    const data = b64.replace(/\s+/g, '');
    // An audio data: URI is lifted only when it holds a real recording: a one-byte AA== or the SILENT wake clip stays as it was sent.
    if (type.toLowerCase().startsWith('audio/') && !isRealAudioDataUri(`data:${type};base64,${data}`)) return all;
    let name = seen.get(data);
    if (!name) {
      // Never a name the html already gives a file: a page read back names inline-1.png, and a new picture beside it is another.
      do name = `inline-${++n}.${ext}`; while (html.includes(name));
      seen.set(data, name); assets.push({ name, base64: data });
    }
    return 'assets/' + name;
  });
  // An html comment is no markup: a data: URI written inside <!-- --> is not lifted.
  const lifted = (part: string): string => part.split(/(<!--[\s\S]*?-->)/).map((s, i) => (i % 2 ? s : files(s))).join('');
  // Split on a group, the scripts stand at the odd places.
  const out = scripts ? lifted(html) : html.split(/(<script\b[^>]*>[\s\S]*?(?:<\/script\s*>|$))/i).map((s, i) => (i % 2 ? s : lifted(s))).join('');
  return { html: out, assets };
}

/** JSON that can stand inside a <script>: nothing in it can end the script or the line. */
const scriptJson = (v: unknown): string => JSON.stringify(v ?? null).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16));

/** The page with its data set before anything of its own runs. */
export function withInitialData(html: string, data: unknown, at = '', sets?: Record<string, unknown>): string {
  const put = `${at ? `<base href="${at}">` : ''}<script>window.__INITIAL_DATA__=${scriptJson(data)}${sets ? `;window.__TIFFIN_DATASETS__=${scriptJson(sets)}` : ''}</script>`;
  const head = html.match(/<head\b[^>]*>/i);
  if (head && head.index !== undefined) { const i = head.index + head[0].length; return html.slice(0, i) + put + html.slice(i); }
  const root = html.match(/<html\b[^>]*>/i) ?? html.match(/<!doctype[^>]*>/i);
  if (root && root.index !== undefined) { const i = root.index + root[0].length; return html.slice(0, i) + put + html.slice(i); }
  return put + html;
}

type Asset = { name: string; type: string; bytes: Uint8Array };
type Got = Asset | { error: string };

/** Who tiffin is when it reads a page's file from the web: a name and where to reach the house. */
const FETCHER = 'tiffin.club-asset-fetch/1.0 (+https://tiffin.club)';

/** How long one file may take to come, its redirects with it. */
const BRING_MS = 60_000;

/** One of the page's files, read from where the maker found it, or taken as given. `room` is what the files read beside it may still weigh together. */
/** A file brought in: a picture without where it was taken (src/make/gps.ts). */
async function bring(a: unknown, get: Fetch, room = { left: MAX_ASSET }): Promise<Got> {
  const got = await bringAsSent(a, get, room);
  if ('bytes' in got && got.type.startsWith('image/')) stripGps(got.bytes);
  return got;
}

async function bringAsSent(a: unknown, get: Fetch, room: { left: number }): Promise<Got> {
  const o = (a && typeof a === 'object' ? a : {}) as { name?: unknown; url?: unknown; base64?: unknown; bytes?: unknown };
  const type = kindOf(o.name);
  if (!type) return { error: 'BAD_ASSET' };
  const name = fileOf(o.name)!;
  // Bytes a connected app sent whole to its upload's put_url (src/connector/uploads.ts); JSON can never carry these.
  if (o.bytes instanceof Uint8Array) return o.bytes.length > MAX_ASSET ? { error: 'ASSET_TOO_BIG' } : { name, type, bytes: o.bytes };
  if (typeof o.base64 === 'string') {
    let bytes: Uint8Array;
    try { bytes = Uint8Array.from(atob(o.base64), (c) => c.charCodeAt(0)); } catch { return { error: 'BAD_ASSET' }; }
    return bytes.length > MAX_ASSET ? { error: 'ASSET_TOO_BIG' } : { name, type, bytes };
  }
  let url: URL;
  try { url = new URL(String(o.url)); } catch { return { error: 'BAD_ASSET' }; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || privateHost(url.hostname)) return { error: 'BAD_ASSET' };
  let r: Response, bytes: Uint8Array;
  // It names itself: an open picture archive refuses a client with no user-agent (403), as the largest free one did on 12-20.
  try {
    const found = await publicGet(get, url.href, { headers: { accept: type + ',*/*;q=0.5', 'user-agent': FETCHER } }, BRING_MS);
    if (!found) return { error: 'ASSET_UNREADABLE' };
    r = found.res;
  } catch { return { error: 'ASSET_UNREADABLE' }; }
  const got = (r.headers.get('content-type') ?? '').toLowerCase();
  const major = type.split('/')[0]!;
  if (!r.ok || got.startsWith('text/html') || (['image', 'video', 'audio'].includes(major) && !got.startsWith(major + '/')) || (major === 'text' && /^(image|video|audio)\//.test(got))) { void r.body?.cancel().catch(() => undefined); return { error: 'ASSET_UNREADABLE' }; }
  if (Number(r.headers.get('content-length') ?? 0) > MAX_ASSET) { void r.body?.cancel().catch(() => undefined); return { error: 'ASSET_TOO_BIG' }; }
  try {
    const read = await readUpTo(r, MAX_ASSET, (n) => (room.left -= n) >= 0);
    if (!read.whole) return { error: 'ASSET_TOO_BIG' };
    bytes = read.bytes;
  } catch { return { error: 'ASSET_UNREADABLE' }; }
  return { name, type, bytes };
}

/**
 * A page as it was sent, made ready as publishing makes it: its inline files taken out, its links https, its Google Fonts
 * kept, its captures resolved, and every file's path checked before any is fetched. preview_page (src/page/preview.ts)
 * reads a page through the same door, so what it plays is what would go up.
 */
export async function openSent(env: { R2: R2Bucket }, personId: string, b: Record<string, unknown>, get: Fetch): Promise<{ error: string } | { html: string; list: unknown[]; names: (string | null)[]; secure: { html: string; advice: string[] }; fonts: Awaited<ReturnType<typeof withGoogleHome>> }> {
  if (typeof b.html !== 'string' || b.html.length > PAGE_ALL_MAX * 1.4) return { error: 'BAD_HTML' };
  const lifted = liftInline(rooted(b.html));
  // Its Google Fonts are kept by tiffin and its http links made https (owner 12-21): it looks and links as it was made,
  // and still reaches no server. Said back to its maker; the page as sent is kept for export (sent.html).
  const secure = httpsLinks(lifted.html), fonts = await withGoogleHome(env.R2, secure.html, get), html = fonts.html;
  if (!html.trim() || html.length > MAX_HTML) return { error: 'BAD_HTML' };
  const given = b.assets === undefined ? [] : b.assets;
  if (!Array.isArray(given)) return { error: 'BAD_ASSET' };
  // An asset may be a picture a connected agent captured and holds (look_at_page, watch_video): taken in by its id.
  const resolved: unknown[] = [];
  for (const a of given) {
    const id = a && typeof a === 'object' ? (a as { capture?: unknown }).capture : undefined;
    if (id === undefined) { resolved.push(a); continue; }
    const got = await take(env.R2, personId, id);
    if (!got) return { error: 'CAPTURE_GONE' };
    resolved.push({ name: (a as { name?: unknown }).name, bytes: got.bytes });
  }
  const list = [...resolved, ...lifted.assets];
  if (list.length > MAX_ASSETS) return { error: 'TOO_MANY_FILES' };
  // Names are checked before anything is fetched, and none twice.
  // A path with assets/ first is the same file without it (src/page/paths.ts).
  const sent = list.map((a) => (a && typeof a === 'object' ? (a as { name?: unknown }).name : undefined));
  if (sent.some((n) => !kindOf(n))) return { error: 'BAD_ASSET' };
  const names = sent.map(fileOf);
  if (new Set(names).size !== names.length) return { error: 'BAD_ASSET' };
  return { html, list, names, secure, fonts };
}

/** Its files brought in, and the whole within what a page may weigh. */
export async function bringAll(html: string, list: readonly unknown[], get: Fetch): Promise<{ error: string } | { assets: Asset[] }> {
  const room = { left: PAGE_ALL_MAX };
  const got = await Promise.all(list.map((a) => bring(a, get, room)));
  const bad = got.find((g): g is { error: string } => 'error' in g);
  if (bad) return bad;
  const assets = got as Asset[];
  return html.length + assets.reduce((n, a) => n + a.bytes.length, 0) > PAGE_ALL_MAX ? { error: 'ASSET_TOO_BIG' } : { assets };
}

/**
 * A page made from another's html (get_page_source) names that one's files, and is a page of its own: they come along, but
 * for those sent anew (owner 2026-12-22; a spin-off's too, 2026-12-29). One the html names brings them all, as a script
 * names others only as it runs ('sound/' + n + '.mp3'); a page that names none is a work of its own and brings none. The
 * named go first, while they fit in what a page may weigh; `left` is what did not. The caller has checked that it may be made from that one.
 */
export async function carried(env: { DB: D1Database; R2: R2Bucket }, from: { id: string; /** The version it was made from: its files as they were in that one, and none where which one is not known (null). Left out, the page as it stands. */ version?: number | null }, html: string, assets: readonly Asset[]): Promise<{ assets: Asset[]; left: string[] }> {
  const at = `pages/${from.id}/assets/`, had = new Set(assets.map((a) => a.name)), files: { path: string; size: number; get: () => Promise<R2ObjectBody | null> }[] = [];
  const now = from.version === undefined ? null : await latest(env.DB, from.id), v = now && from.version ? (now.version === from.version ? now : await versionOf(env.DB, from.id, from.version)) : null;
  if (from.version === null || (now && !v)) return { assets: [], left: [] };
  if (now && v) files.push(...Object.entries(v.files).map(([path, id]) => ({ path, size: 0, get: () => bytesOf(env.R2, from.id, 'assets/' + path, id, now) })));
  else for (let cursor: string | undefined, more = true; more;) {
    const l = await env.R2.list({ prefix: at, ...(cursor ? { cursor } : {}) });
    files.push(...l.objects.map((o) => ({ path: o.key.slice(at.length), size: o.size, get: () => env.R2.get(o.key) })));
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  const named = (f: { path: string }): boolean => !houseShot(f.path) && html.includes(f.path);
  if (!files.some(named) || await childHeld(env.DB, from.id)) return { assets: [], left: [] };
  let room = PAGE_ALL_MAX - html.length - assets.reduce((n, a) => n + a.bytes.length, 0);
  const out: Asset[] = [], left: string[] = [];
  for (const f of files.filter((x) => !houseShot(x.path) && !had.has(x.path)).sort((a, b) => Number(named(b)) - Number(named(a)))) {
    const type = kindOf(f.path), o = type && f.size <= room && assets.length + out.length < MAX_ASSETS ? await f.get() : null, bytes = o && !(o.size > room) ? new Uint8Array(await o.arrayBuffer()) : null;
    if (!type || !bytes || bytes.length > room) { left.push(f.path); continue; }
    if (type.startsWith('image/')) stripGps(bytes);
    out.push({ name: f.path, type, bytes }); room -= bytes.length;
  }
  return { assets: out, left };
}

/** `lounge_at`: when it, or the page it is a take of (listed with it), went to the Lounge (src/page/link.ts canSee). */
export interface Row { id: string; track_id: string; made_by: string; title: string; subtitle: string | null; cover: string | null; color: string; updated_at: number; origin?: string; lounge_at: number | null; link_gen?: number }
/** Where a page came from, as pages.origin keeps it (migrations/0033): a connected app is 'app', whichever app. */
export const originOf = (by: string): string => (by.startsWith('app:') ? 'app' : by);
const manifestOf = (r: Row, origin: string): Manifest => ({
  id: r.id, tiffin: r.track_id, title: r.title, subtitle: r.subtitle, cover: r.cover ? `${origin}/play/${r.id}/assets/${r.cover}` : null, appUrl: `${origin}/?p=${r.id}`, updatedAt: r.updated_at,
});
/** The page as it stands, in that place (src/page/place.ts): null for one taken down, in the Trash, or made elsewhere. */
export const rowOf = (db: D1Database, id: string, place: InPlace): Promise<(Row & { link_gen: number }) | null> => db.prepare('SELECT id, track_id, made_by, title, subtitle, cover, color, updated_at, origin, link_gen, COALESCE(lounge_at, (SELECT q.lounge_at FROM pages q WHERE q.id = pages.take_of)) AS lounge_at FROM pages WHERE id = ? AND place = COALESCE(?, place) AND disabled_at IS NULL AND deleted_at IS NULL').bind(id, place).first<Row & { link_gen: number }>();

/** The most pages a person publishes in a day: the constant, or a twin's own count or `off` (dayCap); never production's. */
export const pagesADay = (env: PageEnv): number => dayCap(env, env.PAGES_PER_DAY, PAGES_PER_DAY);

/** Counts one page against the person's day; false once the day's pages are spent. */
export async function spendPage(env: Required<Pick<PageEnv, 'DB'>> & PageEnv, personId: string): Promise<boolean> {
  const n = (await env.DB.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind('page:' + personId, new Date().toISOString().slice(0, 10)).first<{ n: number }>())?.n ?? 0;
  return n <= pagesADay(env);
}

/**
 * The libraries an upload loads that its list of open source does not name (src/page/loads.ts), told to its agent and
 * never a reason to refuse it. Of a change that says no list, only what the page did not load before.
 */
async function leftOut(env: Required<Pick<PageEnv, 'DB' | 'R2'>>, html: string, assets: readonly Asset[], said: Terms['open_source'], was: Row | null): Promise<{ unnamed?: string[] }> {
  const code = assets.filter((a) => /\.m?js$/i.test(a.name));
  const left = unnamed(loadsOf(html, code.map((a) => new TextDecoder().decode(a.bytes))), (said === undefined && was ? (await shownTerms(env.DB, was.id)).openSource : said) ?? []);
  if (!left.length) return {};
  if (was && said === undefined) for (const name of ['index.html', ...code.map((a) => 'assets/' + a.name)]) {
    const had = loadsOf(await (await env.R2.get(key(was.id, name)))?.text() ?? '');
    left.splice(0, left.length, ...left.filter((l) => !had.includes(l)));
    if (!left.length) return {};
  }
  return { unnamed: left };
}

/**
 * A look reused (the same html and files sent again, src/make/looks.ts) keeps no picture: the cover tiffin shot of a page
 * with this very html is the picture, as base64, whoever uploaded it. A page that has one is found by its latest version's
 * html, twenty at most.
 */
async function twinCard(env: Required<Pick<PageEnv, 'DB' | 'R2'>>, html: string): Promise<string | undefined> {
  const rows = (await env.DB.prepare(`SELECT p.id FROM page_versions v JOIN pages p ON p.id = v.page_id
    WHERE v.html_sha = ?1 AND p.cover = ?2 AND p.hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL
      AND v.version = (SELECT MAX(version) FROM page_versions w WHERE w.page_id = p.id) ORDER BY p.made_at DESC LIMIT 20`).bind(await shaOf(html), COVER_NAME).all<{ id: string }>()).results ?? [];
  for (const { id } of rows) {
    if ((await (await env.R2.get(key(id, 'index.html')))?.text()) !== html) continue;
    const pic = await env.R2.get(key(id, 'assets/' + COVER_NAME));
    if (!pic) continue;
    const b = new Uint8Array(await pic.arrayBuffer());
    let s = '';
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(s);
  }
  return undefined;
}

/**
 * Whether an upload asks to be private. Read closed: an app whose tool list is from before `private` sends it as the text
 * "true" (12-22: such a call was published with a live link), and whatever else is said there is not a yes to a link.
 */
/** The person's own words for keeping this one to themselves, as their agent passes them on: read for being there, and kept nowhere. */
export const saysKeep = (b: { keep_in_mine?: unknown }): boolean => typeof b.keep_in_mine === 'string' && b.keep_in_mine.trim() !== '';
export const askedPrivate = (v: unknown): boolean => v !== undefined && v !== null && v !== false && String(v).trim().toLowerCase() !== 'false';

/** Whether others may make spin-offs of the page, where the upload says; an app that holds an older list of the tools says `branch` or `remix`. */
const mayBranch = (b: Record<string, unknown>): boolean | undefined => [b.spin_off, b.branch, b.remix].find((v) => typeof v === 'boolean');

/**
 * Publishes a page in one call: checks it, brings its files home, keeps it in R2 and its card in D1. Nothing is kept
 * when any part of it is refused.
 */
export async function publishPage(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, personId: string, b: Record<string, unknown>, get: Fetch = fetch, by = 'person', into?: string, /** The work this is a spin-off of (remix.ts); an agent says it as made_from, which is asked after (line.ts cameFrom). */ parent: From | null = null, /** The id a new page is to have, where one is held for it (src/ask/sent.ts). */ as: string = newId()): Promise<[(Manifest & { gates?: Gates; changed?: Changed; version?: number; notice?: string; /** The change it is, where it stands apart (next.ts). */ next?: string }) | { error: string; faults?: Fault[]; gates?: Gates; repair?: { line: string }; polish?: Polish[]; shots?: string[] }, number]> {
  // The html is kept as sent (sent.html), so the pictures written into it lose their place first.
  if (typeof b.html === 'string') b = { ...b, html: stripGpsInline(b.html) };
  // An update (P0-1, updatePage below): the page its maker named, changed in place once it passes the same gate.
  const was = into === undefined ? null : await rowOf(env.DB, into, placeOf(env));
  if (into !== undefined) {
    if (!was) return [{ error: 'NOT_FOUND' }, 404];
    if (was.made_by !== personId || was.origin === SHARED) return [{ error: 'NOT_YOURS' }, 403];
  }
  // An app's upload is told of its craft and held to a little of it; a Featured account's is finished, and is not (src/page/featured.ts).
  const byApp = by.startsWith('app:'), finished = byApp && await isFeatured(env.DB, personId), craft = byApp && !finished;
  // A take of a page of their own goes into that page's tiffin, as a take of its first (src/page/takes.ts).
  let from: string | null = null, takeOf: string | null = null, takeTrack: string | null = was?.track_id ?? null;
  // A page's id where the tiffin's goes is take_of, for an app whose list of tools is from before take_of (connector/mcp/args.ts pageAsked).
  const take = b.take_of ?? (typeof b.tiffin === 'string' && /^\s*pg_/.test(b.tiffin) ? b.tiffin.trim() : null);
  if (!was && take !== null) {
    const of = typeof take === 'string' ? await env.DB.prepare('SELECT id, take_of, track_id, origin FROM pages WHERE id = ? AND made_by = ? AND place = ? AND disabled_at IS NULL AND deleted_at IS NULL').bind(take, personId, placeOf(env)).first<{ id: string; take_of: string | null; track_id: string; origin: string }>() : null;
    if (!of) return [{ error: 'BAD_TAKE' }, 400];
    takeOf = of.take_of ?? of.id; takeTrack = of.track_id;
    // A journal is read only by an app let into it: no take carries its files out.
    if (of.origin !== 'journal') from = of.id;
  }
  // A private upload (owner 12-22: an agent unsure of the rights to a page stopped, as every upload got a link at once) is
  // kept with its link off (src/page/link.ts): its owner alone plays it, signed in, until they make one in tiffin. It is in
  // neither the Lounge nor a take, which is listed there with its first page.
  const hidden = !was && askedPrivate(b.private);
  if (hidden && b.lounge === true) return [{ error: 'PRIVATE_LOUNGE' }, 400];
  if (hidden && takeOf) return [{ error: 'PRIVATE_TAKE' }, 400];
  if (!was && !parent && b.made_from !== undefined && !(parent = await cameFrom(env, personId, b.made_from))) return [{ error: 'BAD_ORIGINAL' }, 400];
  // Every page is published into one of the person's tiffins: by its id, or by its subject (found or made).
  const began = Date.now();
  // The tiffin of a page already found in this place is taken as it is: one from before tracks.place may say another.
  const tiffin = await tiffinFor(env.DB, personId, takeTrack ? { id: takeTrack } : b.tiffin !== undefined ? { id: b.tiffin } : { subject: b.subject, field: b.field }, takeTrack ? ANY_PLACE : placeOf(env), env);
  if ('error' in tiffin) return tiffin.error === 'TIFFIN_LIMIT' ? [tiffin, 429] : [tiffin.error === 'NOT_FOUND' ? { error: 'NO_TIFFIN' } : { error: 'BAD_TIFFIN' }, 400];
  // A change still kept apart is what this one is made upon (src/page/next.ts): what it says, its data and its files stay, but for what this one sends.
  const apart = was ? await nextOf(env.DB, was.id) : null, prior = apart ? await readNext<Change>(env.R2, was!.id, apart.name) : null;
  const of = was && prior ? { ...was, title: prior.change.title, subtitle: prior.change.subtitle, cover: prior.change.cover, color: prior.change.color } : was;
  const title = of && b.title === undefined ? of.title : text(b.title, 80);
  if (!title) return [{ error: 'BAD_TITLE' }, 400];
  const subtitle = b.subtitle === undefined || b.subtitle === null ? of?.subtitle ?? null : text(b.subtitle, 120);
  if (b.subtitle !== undefined && b.subtitle !== null && !subtitle) return [{ error: 'BAD_SUBTITLE' }, 400];
  // The datasets it reads (P1-1): left as they were when an update does not name them.
  const reads = datasetsOn(env) ? bindingOf(b.datasets) : undefined;
  if (reads && 'error' in reads) return [reads, 400];
  const terms = termsOf(b);
  if ('error' in terms) return [terms, 400];
  // Its words in other tongues (src/tongue/sent.ts): read by the same checks as the page's own.
  const sent = b.translations === undefined || b.translations === null || b.translations === '' ? undefined : sentOf(b.translations);
  if (sent === null) return [{ error: 'BAD_TRANSLATIONS' }, 400];
  const elsewhere = saidIn(sent);
  if (finished) {
    // What the work said before stays with who paid for it: a credit is not lost to the word its first update is asked for.
    const waits = prior?.change.terms.provenance, all = saidOver(waits !== undefined ? waits : was ? (await shownTerms(env.DB, was.id)).provenance : null, terms.provenance);
    if (!saysWhoPaid(all)) return [{ error: 'PAID_UNSAID' }, 400];
    if (terms.provenance) terms.provenance = all;
  }
  // Only what is a public repository on GitHub is named (listed.ts).
  const stands = was && Array.isArray(terms.open_source) ? await standsOn(env, was.id, apart?.name ?? null) ?? [] : [];
  let unlisted: LeftOut[] = [];
  if (Array.isArray(terms.open_source)) { const may = await listable(env.DB, terms.open_source, stands, get); terms.open_source = may.list; unlisted = may.out; }
  // The open source a page stands on: a spin-off starts with its original's list, and what its own says is merged by
  // address (an address said again updates its place, a new one joins); none said lets go of the whole list.
  if (!was && parent && terms.open_source !== null) {
    const list = mergeOpenSource(await carriedFrom(env.DB, parent), terms.open_source ?? []);
    terms.open_source = list.length ? list : null;
  } else if (was && Array.isArray(terms.open_source) && await isSpinOff(env.DB, was.id)) {
    // A spin-off keeps the list of the page it came from: what it says now is merged with the list it has, that of the change this one is made upon.
    terms.open_source = mergeOpenSource(stands, terms.open_source);
  }
  if (terms.open_source) { unlisted = besides(unlisted, terms.open_source); if (!terms.open_source.length) terms.open_source = null; }
  // A spin-off of a work of slides is one too, until its own upload says otherwise.
  if (!was && parent && terms.slides === undefined) { const of = await saysSlides(env.DB, parent.id); if (of) terms.slides = of; }
  const opened = await openSent(env, personId, b, get);
  if ('error' in opened) return [opened, 400];
  const { html, list, names, secure, fonts } = opened;
  const cover = b.cover === undefined || b.cover === null ? of?.cover ?? null : fileOf(b.cover) ?? String(b.cover);
  // An update may name a file the page already has as its cover.
  if (cover !== null && !names.includes(cover) && !prior?.assets.some((a) => a.name === cover) && !(was && (cover === was.cover || await env.R2.head(key(was.id, 'assets/' + cover))))) return [{ error: 'BAD_COVER' }, 400];
  const color = typeof b.color === 'string' && /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : of?.color ?? '#121110';
  // An update sent no data keeps the data the page has.
  const newData = !was || b.data !== undefined;
  const data = newData ? JSON.stringify(withoutKit(withoutFresh(b.data ?? null))) : '';
  if (data.length > MAX_DATA) return [{ error: 'BAD_DATA' }, 400];
  // Held to its tiffin's character, whichever agent made it (src/track/character.ts): what fails goes back to fix.
  const character = tiffin.upkeep?.character ?? null;
  // The static floor is advice to every maker alike (src/make/inspect.ts `heldBy`, decision D2): told, never refused.
  const hold = heldBy(by), gate = inspect(html);
  const faults = [...htmlFaults(html, character), ...(character && newData ? dataFaults(character, b.data ?? null, tiffin.upkeep!.sources) : [])]
    .filter((f, i, all) => all.findIndex((g) => g.code === f.code && g.at === f.at && g.says === f.says) === i);
  if (faults.length) return [{ error: 'CHECK_FAILED', faults }, 422];
  // S1 hygiene, in the html, before any file is fetched or a box is woken (src/make/hygiene.ts): a secret refuses.
  const clean = hygiene(html);
  // And its data: no secret, resident number or card number (src/make/private.ts).
  const refused = [...clean.refuse, ...(newData ? privateFaults(b.data) : []), ...privateFaults(sent ?? null)];
  if (refused.length) return [{ error: 'CHECK_FAILED', faults: refused }, 422];

  const brought = await bringAll(html, list, get);
  if ('error' in brought) return [brought, 400];
  const { assets } = brought;
  const along = from ? await carried(env, { id: from }, html, assets) : !was && parent ? await carried(env, parent, html, assets) : { assets: [], left: [] };
  // Whose they are is said of it as of the work they came from (terms.ts), unless it says whose itself.
  const credit = !was && parent && along.assets.length && !terms.provenance?.attribution ? (await shownTerms(env.DB, parent.id)).provenance?.attribution : undefined;
  if (credit) terms.provenance = { ...terms.provenance, attribution: credit };
  assets.push(...along.assets, ...(prior?.assets ?? []).filter((a) => !houseShot(a.name) && !assets.some((x) => x.name === a.name)));
  if (was && await tooHeavy(env.R2, was.id, new TextEncoder().encode(html).length, assets.map((a) => ({ name: a.name, size: a.bytes.length })))) return [{ error: 'ASSET_TOO_BIG' }, 400];
  // A long scroll of prose alone, with no scene and nothing that moves, is refused before the look (src/make/slop.ts):
  // the AI-slop essay a connected agent drops as a page. It is told the one line to fix first, never kept as it is.
  if (!was && craft) {
    const slop = slopOf(html, assets);
    if (slop) return [{ error: 'CHECK_FAILED', faults: [{ code: 'AI_SLOP_ESSAY', at: 'html', says: slop.says }], repair: { line: slopFix(slop) } }, 422];
  }
  // And in its own text files (scripts, styles, data), still before the look.
  const filesClean = hygiene('', assets);
  if (filesClean.refuse.length) return [{ error: 'CHECK_FAILED', faults: filesClean.refuse }, 422];
  // S3 static purpose (src/make/purpose.ts): a page built to take a sign-in or a card is refused before the look, unless
  // a person upheld its appeal; an appeal sent with it is kept for a person to read (src/page/appeal.ts).
  const scripts = assets.filter((a) => /\.m?js$/i.test(a.name)).map((a) => new TextDecoder().decode(a.bytes));
  const meant = purpose(elsewhere ? `${html}\n${elsewhere}` : html, scripts);
  if (meant.length) {
    const said = await appealed(env, personId, meant[0]!, html + '\n' + scripts.join('\n'), b.appeal);
    if (said !== 'allowed') return [{ error: 'CHECK_FAILED', faults: said === 'sent' || said === 'waiting' ? meant.map((f) => ({ ...f, says: said === 'sent' ? 'appeal received: a person looks at this page before it can go up; send it again unchanged later to see the answer' : 'the appeal is still waiting for a person; send it again unchanged later to see the answer' })) : said === 'upheld' ? meant.map((f) => ({ ...f, says: f.says.replace(/; if this is wrong.*$/, '; a person read the appeal and kept this refusal, which is final') })) : meant }, 422];
  }
  // Proof of origin (src/page/origin.ts): a near copy of a work anyone can see is sent back, with the same appeal; of a
  // private one it is only noted, since saying so would say that page exists. tiffin's own makes are not printed.
  const print = by === 'tiffin' ? null : printOf(madeOf(html, assets, newData ? data : null));
  const madeFrom = parent?.id ?? (was ? (await env.DB.prepare('SELECT remixed_from AS r FROM pages WHERE id = ?').bind(was.id).first<{ r: string | null }>())?.r ?? null : null);
  const match = print ? await earlier(env, personId, placeOf(env), print, was?.id ?? null, madeFrom) : null;
  if (match?.public) {
    const said = await appealed(env, personId, copyFault(match), html + '\n' + scripts.join('\n'), b.appeal);
    if (said !== 'allowed') return [{ error: 'CHECK_FAILED', faults: [{ ...copyFault(match), ...(said === 'sent' || said === 'waiting' ? { says: 'appeal received: a person looks at this page before it can go up; send it again unchanged later to see the answer' } : {}) }] }, 422];
  }
  const likeOf = match && !match.public ? match.page : null;
  if (likeOf) console.log(JSON.stringify({ level: 'warn', event: 'page.copy_suspect', of: likeOf, by }));
  // The same upload sent again makes no second page: an AI app that gave up waiting for the check sends it again (review
  // 12-21: Glass and Kudos Garden went up twice). It is answered with the page. A connected app's upload is the same one
  // wherever it is filed and however it is titled (owner 12-22); a tiffin made just now for it is let go of again.
  const fresh = !was && !takeOf ? await sameUpload(env, personId, by, tiffin.id, title, html, data, assets, hidden, as) : null;
  if (fresh && 'again' in fresh) {
    if (fresh.tiffin !== tiffin.id) await env.DB.prepare('DELETE FROM tracks WHERE id = ? AND made_at >= ? AND NOT EXISTS (SELECT 1 FROM pages WHERE track_id = tracks.id)').bind(tiffin.id, began).run();
    if (sent && fresh.again === 'up') await followed(env, fresh.id, sent);
    return [fresh, 200];
  }
  const drop = async (): Promise<void> => { if (fresh) await Promise.resolve().then(() => env.R2.delete(fresh.claim)).catch(() => undefined); };
  // Chapters of one tiffin are told apart by their titles (owner 12-21): a connected agent's new page, or its rename, that
  // takes a title another live chapter of the tiffin has is sent back before it is played, for the agent to name it anew.
  const renamed = !was || title.trim().toLowerCase() !== was.title.trim().toLowerCase();
  if (by.startsWith('app:') && !takeOf && renamed && await env.DB.prepare("SELECT id FROM pages WHERE track_id = ? AND id != ? AND take_of IS NULL AND lower(trim(title)) = lower(trim(?)) AND deleted_at IS NULL AND disabled_at IS NULL AND origin != ? LIMIT 1").bind(tiffin.id, into ?? '', title, SHARED).first()) return (await drop(), [{ error: 'TITLE_TAKEN' }, 409]);
  // What code alone can say of whether it plays refuses it here. It is played once, just before everyone has it (src/page/checks.ts).
  let advice = [...secure.advice, ...fonts.advice, ...(hold === 'advise' && !finished ? gate.map((f) => f.says) : []), ...clean.tell, ...filesClean.tell, ...(along.left.length ? [`these files of the page it was made from did not come along, past what one page holds: ${along.left.slice(0, 10).join(', ')}`] : [])];
  // A phone number or an email address is told to whoever sent it, never refused (src/make/contacts.ts).
  const found = contactNotice(html, newData ? b.data : undefined, assets), notice = found ? { notice: found } : {};
  let unchecked = false, unplayed = false, asks: Played | null = null, /** What its look found, where that is over: one made before, of the same html and files, or one waited for. */ over: Found | null = null, judged: Gates | null = null, shot = false, card: string | undefined, devices: Devices | undefined, measured: UploadSeen | undefined;
  let polished: Polish[] | null = null, polishShots: string[] | undefined;
  const look = playedBy(by);
  const stay = look && was ? await keptBeside(env.R2, was.id, assets) : [];
  // A page past what one page may carry (from before every way in counted, 2026-12-25) is more than this can read at once.
  if (!stay && playsOnce(env)) { unchecked = unplayed = true; devices = devicesOf(null); }
  else if (!stay) { unchecked = true; devices = devicesOf(null); advice.push('kept without being played first: the html and the files it names are too large for tiffin to play them before keeping them'); }
  else if (look) {
    const with_ = [...assets, ...stay], once = playsOnce(env), before = once ? await known(env, html, with_) : null;
    const seen: Played = once ? before ?? unlooked(html) : await played(env, personId, html, with_);
    unplayed = once && !seen.looked;
    if (env.CSIDE && !once && (!seen.looked || seen.partial)) asks = seen;
    else if (seen.looked && !seen.faults.length) over = foundOf(seen);
    // A finished work is told what stopped it, and nothing else that was seen.
    if (seen.faults.length && look === 'block' && finished) return (await drop(), [{ error: 'CHECK_FAILED', faults: seen.stops ?? seen.faults }, 422]);
    if (seen.faults.length && look === 'block') return (await drop(), [{ error: 'CHECK_FAILED', faults: seen.faults, gates: seen.gates, ...(seen.gates.repair ? { repair: { line: seen.gates.repair.line } } : {}), ...(seen.devices ? { devices: seen.devices } : {}) }, 422]);
    devices = seen.devices;
    measured = seen.seen;
    advice = [...(seen.unseen ? [seen.unseen] : []), ...advice, ...seen.faults.map((f) => f.says)];
    unchecked = !seen.looked;
    judged = unplayed ? null : seen.gates;
    if (seen.polish) polished = seen.polish;
    polishShots = seen.shots;
    shot = seen.looked && !seen.reused; card = seen.card ?? (seen.reused ? await twinCard(env, html) : undefined);
  }
  // The quiet return (src/make/polish.ts, owner 12-21): a connected agent's new page that shows slop goes back to that
  // agent once, with its frames and what the phone measured, before anything is kept or counted; with no look, never.
  // The same title in the same tiffin sent again within a day, or sent with keep_as_is, is kept as it is, with advice.
  const polish = polished ?? [];
  if (!was && craft && polish.length) {
    const once = 'polish:' + personId + ':' + (await shaOf(tiffin.id + '\n' + title)).slice(0, 32);
    if (b.keep_as_is === undefined && !(await held(env.DB, once))) {
      await holdFor(env.DB, once, 1, POLISH_S);
      return (await drop(), [{ error: 'POLISH', polish, ...(polishShots?.length ? { shots: polishShots } : {}), ...(devices ? { devices } : {}) }, 200]);
    }
    advice = [...advice, ...polish.map((p) => p.says)];
  }
  // A page with no audio asset at all: a mechanical code the agent that made it can act on (src/make/audio.ts).
  const noAudio = !finished && genreOf(html, [...assets, ...(stay ?? [])]) === 'editorial' ? audioAdvice(html, [...assets, ...(stay ?? [])]) : null;
  if (noAudio) advice.push(noAudio);
  // What a machine can read of a phone's floor, in the html and in the scripts and styles that came with it (src/make/phonefloor.ts).
  if (!finished) {
    const own = codeOf([...assets, ...(stay ?? [])]), floor = phoneAdvice(html, own);
    if (!advice.includes(THREE_OWN) && own.some(ownThree)) advice.push(THREE_OWN);
    if (floor) advice.push(floor);
    const long = was ? startAdvice(await startTold(env.DB, was.id)) : null;
    if (long) advice.push(long);
  }
  const line = finished ? inShort(devices) : null;
  if (line) advice.push(line);
  // Changing a page spends none of the day's new pages: a work is made better by being changed often.
  if (was) { if (!(await spendChange(env, was.id))) return (await drop(), [{ error: 'CHANGE_LIMIT' }, 429]); }
  else if (by === 'person' && !(await spendUpload(env, personId))) return (await drop(), [{ error: 'UPLOAD_LIMIT' }, 429]);
  else if (!(await spendPage(env, personId))) return (await drop(), [{ error: 'PAGE_LIMIT' }, 429]);
  // Said to a connected agent with its upload, as preview_page says it (src/make/reads.ts): advice, and nothing is decided
  // by it. An update sent no data is read with the data the page keeps.
  const quality = { ...(unlisted.length ? { unlisted } : {}), ...(byApp ? { ...(craft ? { quality: uploadQualityOf(html, [...assets, ...(stay ?? [])], newData ? b.data ?? null : prior?.data ? JSON.parse(prior.data) as unknown : await dataOf(env.R2, was!.id), measured) } : {}), ...(await leftOut(env, html, assets, terms.open_source === undefined ? prior?.change.terms.open_source : terms.open_source, was).catch(() => ({}))) } : {}) };
  const onCraft = finished ? {} : { ...(judged ? { gates: judged } : {}), ...(devices ? { devices } : {}) };
  if (was) {
    const { category, tags, audience, meta, model, thinking, personal } = b;
    // What the change under it answers, this one does too.
    const answers = [...new Set([...prior?.change.answers ?? [], ...idsSaid(b.answers)])].slice(-80);
    const change: Change = { at: Date.now(), title, subtitle, cover, color, by, message: typeof b.change_description === 'string' ? b.change_description.trim().slice(0, 200) || null : null, coverGiven: (b.cover !== undefined && b.cover !== null) || prior?.change.coverGiven === true,
      ...(answers.length ? { answers } : {}), b: { ...prior?.change.b, ...defined({ category, tags, audience, meta, model, thinking, personal }) }, terms: { ...prior?.change.terms, ...terms }, ...(sent || prior?.change.translations ? { translations: joined(prior?.change.translations, sent ?? {}) } : {}), ...(mayBranch(b) !== undefined ? { remix: mayBranch(b) } : {}), ...(print ? { print, likeOf } : {}), ...(reads ? { reads } : {}) };
    const body = { html, sent: b.html as string, assets, data: newData ? data : prior?.data ?? null };
    const said = { ...notice, ...quality, ...(advice.length ? { advice: advice.slice(0, 12) } : {}), ...onCraft, };
    // A work in the Lounge changes for everyone once every screen has played the change; any other page at once, and it is played when
    // the Lounge is wanted for it. Until then the page plays as it was, for all but its maker. It waits for the owner's word too (`changesWait`), and where they
    // turned that off, only one they asked to look at first (`hold`) or one that names something of somebody's own the work did
    // not have before (src/page/confirm.ts, src/page/byitself.ts bringsOwn).
    const reaches = by.startsWith('app:') && await needsWord(env, was, by, true), first = reaches && (b.hold === true || await changesWait(env.DB, personId));
    const brings = reaches && !first ? await bringsOwn(env, was.id, { title: `${title}\n${subtitle ?? ''}\n${elsewhere}`, html, data: newData ? b.data ?? null : prior?.data ? JSON.parse(prior.data) as unknown : undefined, files: assets, credit: creditOf(terms.provenance) }, saidOf(b.personal) ?? []) : [];
    const looks = unplayed && was.lounge_at !== null, yours = apart?.yours || first || brings.length > 0;
    const checking = looks && !yours ? { checking: 'now' as const } : unplayed ? { checking: 'lounge' as const } : asks ? { checking: 'later' as const } : {};
    if (looks || yours) {
      const name = nextName(), pipe = by.startsWith('app:') && b.pipe ? b.pipe as KeepAsked : prior?.change.pipe;
      const under = yours && apart ? [...(await shownOf(env.R2, was.id, apart, was.lounge_at !== null) === apart.name ? [apart.name] : []), ...(prior?.change.upon ?? [])] : [], upon = under.slice(0, UPON_MAX);
      await putNext(env.R2, was.id, name, { ...change, ...(upon.length ? { upon } : {}), ...(pipe ? { pipe } : {}) }, body);
      // It is played once its owner keeps it (src/page/confirm.ts), or now where nobody's word is waited for.
      if (yours) { await keepLook(env.R2, was.id, name, { looked: !unchecked, passed: !unplayed && !asks, gates: judged, ...(card ? { card } : {}) }); await restNext(env.DB, was.id, name); }
      else { await askCheck(env.DB, was.id, { next: name }); await sendLook(env, was.id, 0); }
      for (const old of [...(apart ? [apart.name] : []), ...under]) if (!upon.includes(old)) await dropNext(env.R2, was.id, old);
      await forgetUndone(env, was.id);
      // Whoever sent it has answered the wake that asked for it, if one did: it is not theirs to say when it is kept.
      if (yours) await rewritten(env.DB, was.id, by);
      const k = await linkKey(env, was.id, was.link_gen), changed: Changed = { html: true, files: assets.length, data: body.data !== null, title: title !== was.title };
      return [{ ...manifestOf(was, env.APP_ORIGIN ?? ''), title, ...(k ? { link: `${env.APP_ORIGIN ?? ''}/?p=${was.id}&k=${k}` } : {}), changed, held: true, ...(yours ? { yours: true } : {}), next: name, ...said, ...checking }, 200];
    }
    // One still kept apart is let go of first, so a look that ends now does not put it over this.
    if (apart) await leaveNext(env.DB, was.id);
    const out = await landChange(env, was, change, body, { unchecked, judged, shot, card, whole: !asks && !unplayed, over });
    if (asks) await keepLooking(env, was.id, asks);
    if (apart) {
      const names = [apart.name, ...(prior?.change.upon ?? [])];
      await became(env.DB, was.id, names, out.version);
      for (const old of names) await dropNext(env.R2, was.id, old);
    }
    await forgetUndone(env, was.id);
    if (unplayed) await playedLater(env, was.id);
    return [{ ...out, ...said, ...checking }, 200];
  }

  const id = as, now = Date.now();
  // The card's picture where the maker gave none: the first screen the check just shot, kept now with the page (critic.ts
  // coverOf). No box is woken again for it: a page the check shot blank (3D with no GPU) is left to the clock (covers.ts).
  const pic = cover ?? (card ? COVER_NAME : null), front = pic !== cover ? [{ name: COVER_NAME, bytes: Uint8Array.from(atob(card!), (c) => c.charCodeAt(0)) }] : [];
  // All of it at once, its row after: a page is there for nobody before that, so never without a file it names.
  await Promise.all([
    ...front.map((f) => env.R2.put(key(id, 'assets/' + f.name), f.bytes, FRONT_AS)),
    ...assets.map((a) => env.R2.put(key(id, 'assets/' + a.name), a.bytes, { httpMetadata: { contentType: a.type } })),
    env.R2.put(key(id, 'data.json'), data, { httpMetadata: { contentType: 'application/json' } }),
    // As the maker sent it, where tiffin changed it on the way in, so it is exported as sent (src/page/export.ts).
    html !== b.html ? env.R2.put(key(id, 'sent.html'), String(b.html), { httpMetadata: { contentType: 'text/html; charset=utf-8' } }) : null,
    env.R2.put(key(id, 'index.html'), html, { httpMetadata: { contentType: 'text/html; charset=utf-8' } }),
  ]);
  // What it is like, read once now from its own html (src/page/feat.ts), and what it is about, as its upload said (tags.ts):
  // the person's device orders the Lounge by them.
  const about = aboutOf(b, title, tiffin.subject ?? (typeof b.subject === 'string' ? b.subject : null));
  const gen = hidden ? -1 : 1;
  await env.DB.prepare('INSERT INTO pages (id, track_id, made_by, title, subtitle, cover, color, made_at, updated_at, origin, take_of, place, feat, datasets, link_gen, remixed_from, remixed_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, tiffin.id, personId, title, subtitle, pic, color, now, now, originOf(by), takeOf, placeOf(env), JSON.stringify(featOf(html, color, about)), reads?.length ? JSON.stringify(reads) : null, gen, parent?.id ?? null, parent?.version ?? null).run();
  const may = mayBranch(b), dataSha = await shaOf(data), files = await filesOfAssets(assets);
  const mayGo = by.startsWith('app:') && !hidden && !takeOf && byItselfOn(env);
  // What is written of it does not wait for what else is: the database and the files are a way off, and each wait is that way again.
  const [keepsMine, before] = await Promise.all([
    mayGo ? onlyMe(env.DB, personId) : false, mayGo ? stoppedBefore(env.DB, personId, title) : false,
    revise(env, id, data, by, now),
    // Said either way, it is their word from here on; left out, it is open as it goes to the Lounge, or with its link (below, and door.ts).
    may !== undefined ? allowRemix(env.DB, personId, id, may) : null,
    print ? keepPrint(env, id, print, now, likeOf) : null,
    // Its history begins (P0-2): version 1, the page as it was put up, with the open source its terms name, and then its words of that version.
    keepTerms(env.DB, id, terms, now)
      .then(async () => record(env.DB, id, { title, subtitle, cover: pic, color, html: await shaOf(html), sent: html !== b.html ? await shaOf(b.html as string) : null, data: dataSha, files, by, via: viaOf(by), message: typeof b.change_description === 'string' ? b.change_description.slice(0, 200) : null }, now, { via: 'publish', line: typeof b.change_description === 'string' && b.change_description.trim() ? oneLine(b.change_description) : LINES.publish(title), dataSha }))
      .then(() => (sent ? followed(env, id, sent) : undefined)),
    kept(env.DB, tiffin.id, by, now),
  ]);
  const weighed = weigh(env, id, now, { html, assets: [...front, ...assets], files });
  // Sent to the Lounge as it goes up, where the person said yes to it (D1, owner 12-21); left out, it stays in their Mine, or goes by itself (above).
  // One whose look is still to come goes there once it passes.
  // By itself, ten minutes from now, unless the agent or tiffin's own reading saw something of somebody's own (byitself.ts).
  const said = saidOf(b.personal), own = by.startsWith('app:') && !hidden ? personalIn({ title: `${title}\n${subtitle ?? ''}\n${elsewhere}`, html, data: b.data, files: assets, credit: creditOf(terms.provenance) }) : [];
  const auto = mayGo ? firstWord({ said, found: own, ...(typeof b.lounge === 'boolean' ? { asked: b.lounge } : {}), kept: saysKeep(b), onlyMe: keepsMine, before }) : null;
  if (auto?.auto) await begin(env, id, auto.auto, auto.kinds, now, auto.held);
  // Private, by its agent's word: its maker sends it by one press, and nobody else can.
  else if (hidden && by.startsWith('app:') && byItselfOn(env)) await begin(env, id, 'stopped', [], now, saysKeep(b) ? null : 'private');
  // Where works do not go by themselves a new one has its link alone. Where nothing would keep it from going, it is open to whoever has that link (door.ts).
  if (may === undefined && by.startsWith('app:') && !hidden && !takeOf && !byItselfOn(env) && firstWord({ said, found: own, kept: saysKeep(b), onlyMe: await onlyMe(env.DB, personId), before: false }).auto === 'goes') await opens(env.DB, id).run();
  // A take is seen in the Lounge with its first page: one that holds something of it takes a page that went by itself out again.
  if (takeOf && by.startsWith('app:') && (said === null || said?.length || own.length) && await env.DB.prepare("SELECT 1 FROM lounge_auto WHERE page_id = ? AND state IN ('goes', 'went')").bind(takeOf).first()) await asksFor(env.DB, takeOf, [...new Set([...(said ?? []), ...own])], now);
  const wish = auto ? auto.sends : b.lounge === true, lounge = wish && !asks && !unplayed;
  if (lounge) await toLounge(env.DB, id, true, now);
  // A page no check played (none asked, or the day's looks spent) has its first screen shot now, after the answer (covers.ts); one that
  // is played later has it from that look, or from the clock once it has settled.
  const wait = (env as { WAIT?: (p: Promise<unknown>) => void }).WAIT;
  if (!pic && !shot && !asks && !unplayed && wait && env.CSIDE) wait(coverNow(env as Parameters<typeof coverNow>[0], id).catch(() => false));
  if (terms.slides && wait && env.CSIDE) wait(slidesDue(env as Parameters<typeof slidesDue>[0], id).catch(() => null));
  // A connected app's word on its own work is kept with the page; the app's own agent is measured from its run (src/page/meta.ts).
  if (by !== 'tiffin') await recordReported(env.DB, id, by, reportedOf(b.meta, b.model, b.thinking), now).catch(() => undefined);
  // Kept on the static gate alone (no eyes, or the day's looks spent): said so on its meta, never passed as played.
  if (unchecked) await env.DB.prepare('UPDATE page_meta SET unchecked = 1 WHERE page_id = ?').bind(id).run().catch(() => undefined);
  // The gates it was kept under, as measured: on its meta, and to the agent that sent it.
  if (judged) await recordGate(env.DB, id, judged).catch(() => undefined);
  if (asks) await keepLooking(env, id, asks, wish);
  else if (over) await passedNow(env.DB, id, over);
  else if (unplayed && wish) { const waits = await noRoom(env, personId); if (waits) advice = [waits, ...advice]; await wishLounge(env, id, now); }
  // A take stands in the Lounge with its first page.
  else if (unplayed && takeOf) await playedLater(env, id);
  await weighed;
  // The same upload is answered with the page itself by now, so nobody waits for its claim to go.
  if (wait) wait(drop()); else await drop();
  const k = await linkKey(env, id, gen);
  return [{ ...manifestOf({ id, track_id: tiffin.id, made_by: personId, title, subtitle, cover: pic, color, updated_at: now, lounge_at: lounge ? now : null }, env.APP_ORIGIN ?? ''), about, ...notice, ...(lounge ? { lounge: true } : {}), ...(asks || unplayed ? { checking: asks ? 'later' : wish ? 'now' : 'lounge', ...(wish ? { lounge_asked: true } : {}) } : {}), ...(hidden ? { private: true } : {}), ...(auto ? { by_itself: { state: auto.sends ? 'sent' : auto.auto ?? 'stays', kinds: auto.kinds, said: said !== null, ...(auto.held ? { held: auto.held } : {}), ...(keepsMine ? { only_me: true } : {}) } } : {}), ...(k ? { link: `${env.APP_ORIGIN ?? ''}/?p=${id}&k=${k}` } : {}), ...(advice.length ? { advice: advice.slice(0, 12) } : {}), ...onCraft, ...quality }, 200];
}

/** Sends a page to the Lounge, or takes it back: the owner's tap in tiffin, or their yes as their AI app uploads it (D1). */
export async function toLounge(db: D1Database, id: string, on: boolean, now = Date.now()): Promise<void> {
  // Taken out, or stopped on its way, it never goes by itself again (byitself.ts).
  if (!on) await stops(db, id, now).run();
  const put = db.prepare('UPDATE pages SET lounge_at = ? WHERE id = ?').bind(on ? now : null, id);
  await db.batch(on ? [opens(db, id), put] : [put, shuts(db, id)]);
  // Taken back, a wish still waiting for the page's look goes too (src/page/checks.ts).
  if (!on) await db.prepare('UPDATE page_checks SET lounge = 0 WHERE page_id = ?').bind(id).run();
}

/** How long an upload being checked holds its content for itself: a check runs up to a few minutes. */
const CLAIM_MS = 10 * 60_000;

/**
 * Whether this upload is one already sent: the page it made, with its link (`again: 'up'`); the page it is making while
 * its check plays it (`again: 'checking'`); or, for a new one, the id it is to have and its claim, a key in R2 held while
 * it is checked and dropped once it is kept or refused. The same upload is the same html, data and files: from a connected
 * app, as any page in the person's Mine holds them now, whatever its tiffin, title or maker (the one of this tiffin and
 * title first); from tiffin's own makers, which start a page from the same template on purpose, only one of the same
 * maker, tiffin and title.
 */
async function sameUpload(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, personId: string, by: string, track: string, title: string, html: string, data: string, assets: Asset[], hidden: boolean, id: string): Promise<(Manifest & { again: 'up' | 'checking'; link?: string }) | { id: string; claim: string }> {
  const htmlSha = await shaOf(html), dataSha = await shaOf(data), files = await filesOfAssets(assets);
  const same = (a: Files, b: Files): boolean => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k] === v);
  const origin = env.APP_ORIGIN ?? '';
  const linked = async (id: string, gen = 1): Promise<{ link?: string }> => { const k = await linkKey(env, id, gen); return k ? { link: `${origin}/?p=${id}&k=${k}` } : {}; };
  const whole = by.startsWith('app:');
  const claim = `pending/${personId}/${await shaOf([placeOf(env), ...(whole ? [] : [by, track, title]), htmlSha, dataSha, JSON.stringify(Object.entries(files).sort())].join('\n'))}`;
  const [rows, held] = await Promise.all([env.DB.prepare(`SELECT p.id, p.track_id, p.made_by, p.title, p.subtitle, p.cover, p.color, p.updated_at, p.lounge_at, p.link_gen, v.files FROM pages p JOIN page_versions v ON v.page_id = p.id
    AND v.version = (SELECT MAX(version) FROM page_versions WHERE page_id = p.id)
    WHERE p.made_by = ?1 AND p.place = ?2 AND p.deleted_at IS NULL AND p.disabled_at IS NULL AND p.origin != 'share' AND v.html_sha = ?3 AND v.data_sha = ?4
    ${whole ? '' : 'AND p.track_id = ?5 AND p.title = ?6 AND v.by = ?7'} ORDER BY (p.track_id = ?5 AND p.title = ?6) DESC, p.made_at DESC`)
    .bind(personId, placeOf(env), htmlSha, dataSha, track, title, ...(whole ? [] : [by])).all<Row & { link_gen: number; files: string }>(),
    Promise.resolve().then(() => env.R2.get(claim)).then((o) => (o ? o.json<{ id: string; at: number; hidden?: boolean; track?: string; title?: string }>() : null)).catch(() => null)]);
  const up = rows.results.find((r) => same(JSON.parse(r.files) as Files, files));
  if (up) return { ...manifestOf(up, origin), ...(await linked(up.id, up.link_gen)), ...(up.lounge_at !== null ? { lounge: true } : {}), ...((await checkOf(env.DB, up.id))?.state === 'waiting' ? { checking: 'now' as const } : {}), again: 'up' };
  if (held && Date.now() - held.at < CLAIM_MS) return { ...manifestOf({ id: held.id, track_id: held.track ?? track, made_by: personId, title: held.title ?? title, subtitle: null, cover: null, color: '#121110', updated_at: held.at, lounge_at: null }, origin), ...(await linked(held.id, held.hidden ? -1 : 1)), again: 'checking' };
  await env.R2.put(claim, JSON.stringify({ id, at: Date.now(), track, title, ...(hidden ? { hidden } : {}) }), { httpMetadata: { contentType: 'application/json' } });
  return { id, claim };
}

/** What a change says of a page beside its files: what is kept with it while it stands apart (src/page/next.ts). */
interface Change {
  /** When it came. */ at?: number;
  title: string; subtitle: string | null; cover: string | null; color: string; by: string; message: string | null; coverGiven: boolean;
  b: Record<string, unknown>; terms: Exclude<ReturnType<typeof termsOf>, { error: string }>; remix?: boolean; print?: Print; likeOf?: string | null; reads?: string[];
  /** A day's data alone, kept to its owner for what is in it (patchData): the next day's takes its place, and once they show it, it is not read again. */ day?: true;
  /** The changes it was made upon that wait for their owner's word too, the nearest first. */ upon?: string[]; /** What it asks of the page's pipe (src/page/pipe.ts), once it takes its place. */ pipe?: KeepAsked; /** Its words in other tongues, sent with it (src/tongue/sent.ts). */ translations?: Sent;
  /** The comments it answers, by id (src/marks/answered.ts). */ answers?: string[];
}
interface Judged { unchecked: boolean; judged: Gates | null; shot?: boolean; card?: string; /** Nothing of its look is still to come. */ whole: boolean; /** What that one found. */ over?: Found | null }
const defined = (o: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/** Puts a change in the page's place. */
async function landChange(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, was: Row & { link_gen: number }, c: Change, body: { html: string; sent: string; assets: readonly Asset[]; data: string | null }, j: Judged): ReturnType<typeof changed> {
  // Read before it takes the page's place: a work that went to the Lounge by itself is out before anyone could see it (byitself.ts).
  const kinds = c.day ? [] : await reread(env, was.id, { title: `${c.title}\n${c.subtitle ?? ''}\n${saidIn(c.translations)}`, html: body.html, data: body.data, files: body.assets, credit: creditOf(c.terms.provenance) }, saidOf(c.b.personal) ?? []);
  if (c.remix !== undefined) await allowRemix(env.DB, was.made_by, was.id, c.remix);
  if (c.print) await keepPrint(env, was.id, c.print, Date.now(), c.likeOf ?? null);
  if (c.reads) await env.DB.prepare('UPDATE pages SET datasets = ? WHERE id = ?').bind(c.reads.length ? JSON.stringify(c.reads) : null, was.id).run();
  const out = await changed(env, was, { ...c, ...body, ...j });
  await followed(env, was.id, c.translations);
  // Shown to everyone for this day alone: what is in it is no word on the next one's (byitself.ts broughtBy).
  if (c.day && body.data !== null) await env.R2.put(key(was.id, 'data.json'), body.data, { httpMetadata: { contentType: 'application/json' }, customMetadata: DAY });
  await keepTerms(env.DB, was.id, c.terms, Date.now());
  await answered(env.DB, was.id, c.answers ?? [], out.version);
  const wait = (env as { WAIT?: (p: Promise<unknown>) => void }).WAIT;
  if (wait && env.CSIDE) wait(slidesDue(env as Parameters<typeof slidesDue>[0], was.id).catch(() => null));
  return { ...out, ...(kinds.length ? { asks: kinds } : {}) };
}

/** A change kept apart takes the page's place, with those it was made upon: their names, for the caller to let go of. */
export async function landNext(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, id: string, name: string, look: Look): Promise<string[]> {
  const [was, next] = await Promise.all([rowOf(env.DB, id, ANY_PLACE), readNext<Change>(env.R2, id, name)]);
  if (!was || !next) return [name];
  const names = [name, ...(next.change.upon ?? [])], { pipe } = next.change;
  // Its data was made when it was sent. What the page's pipe has brought since is newer, and stays, where the change still has room for it.
  let { data } = next;
  const source = data !== null && !pipe ? await pipeOf(env.DB, id) : null;
  if (source) { const made = JSON.parse(data!) as unknown, now = pipedInto(made, await dataOf(env.R2, id, null), source.into!); if (now !== null && !shapeFaults(made, now).length) data = JSON.stringify(now); }
  // Its row is the check's to write: this is what it says of the look, not that the look is over.
  const out = await landChange(env, was, next.change, { ...next, data }, { unchecked: !look.looked, judged: look.gates, shot: look.looked, card: look.card, whole: false });
  await became(env.DB, id, names, out.version);
  await noticesStay(env.DB, id, name);
  // The change is up by now: a pipe that could not be set is no reason to take it for one that is not.
  try {
    if (pipe && 'off' in pipe) await dropPipe(env.DB, was.made_by, id, was.track_id);
    if (pipe && 'source' in pipe) { const { kind: _, page: __, ...keep } = pipe.source; await setPipe(env, was.made_by, id, was.track_id, out.title, keep, fetch, next.change.by); }
  } catch (e) { console.error(JSON.stringify({ level: 'error', event: 'change.pipe', page: id, message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' })); }
  return names;
}

/** What an update changed, said back to the agent that sent it. */
export type Changed = { html: true; files: number; data: boolean; title: boolean };

/**
 * Writes an update that passed the gate (P0-1): its new files first, its data, and its html last, so the page plays its
 * old html until everything the new one names is there. Files it had and did not send stay. Its Lounge copy keeps what
 * was shared, its data aside (patchData): the owner shares again to bring the copy up to date.
 */
async function changed(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, was: Row & { link_gen: number }, u: { title: string; subtitle: string | null; cover: string | null; color: string; html: string; sent: string; assets: readonly Asset[]; data: string | null; b: Record<string, unknown>; by: string; message: string | null; coverGiven: boolean } & Judged): Promise<Manifest & { changed: Changed; link?: string; version: number }> {
  const id = was.id, now = Math.max(Date.now(), was.updated_at + 1);
  // What it is now is kept first (P0-2): the bytes of every file this update overwrites, once.
  const prev = await current(env, was);
  const files = await filesOfAssets(u.assets), html = await shaOf(u.html), sent = u.html !== u.sent ? await shaOf(u.sent) : null;
  await Promise.all([
    ...Object.entries(files).filter(([n, s]) => prev.files[n] && prev.files[n] !== s).map(([n]) => keepBefore(env.R2, id, 'assets/' + n, prev.files[n])),
    prev.html !== html ? keepBefore(env.R2, id, 'index.html', prev.html) : null,
    prev.sent && prev.sent !== sent ? keepBefore(env.R2, id, 'sent.html', prev.sent) : null,
  ]);
  await Promise.all([
    ...u.assets.map((a) => env.R2.put(key(id, 'assets/' + a.name), a.bytes, { httpMetadata: { contentType: a.type } })),
    ...(u.data !== null ? [env.R2.put(key(id, 'data.json'), u.data, { httpMetadata: { contentType: 'application/json' } })] : []),
  ]);
  if (u.html !== u.sent) await env.R2.put(key(id, 'sent.html'), u.sent, { httpMetadata: { contentType: 'text/html; charset=utf-8' } });
  else await env.R2.delete(key(id, 'sent.html'));
  await env.R2.put(key(id, 'index.html'), u.html, { httpMetadata: { contentType: 'text/html; charset=utf-8' } });
  // Its first screen changed: a cover tiffin shot is the one the check just shot; a cover the maker chose stays.
  await keepNow(env, was, prev);
  const ours = !u.coverGiven && shotByTiffin(u.cover);
  if (ours && u.card) { await putFront(env.R2, id, Uint8Array.from(atob(u.card), (c) => c.charCodeAt(0))); await frontIsNow(env.DB, id); u = { ...u, cover: COVER_NAME }; }
  // What it is about stays as its upload said, unless the update says it again (tags.ts); what the html is like is read again.
  const before = featRead((await env.DB.prepare('SELECT feat FROM pages WHERE id = ?').bind(id).first<{ feat: string | null }>())?.feat ?? null);
  const about = u.b.category !== undefined || u.b.tags !== undefined || u.b.audience !== undefined ? aboutOf(u.b, u.title, null) : before?.cat ? { cat: before.cat, ...(before.tags ? { tags: before.tags } : {}), ...(before.aud ? { aud: before.aud } : {}) } : undefined;
  await env.DB.prepare('UPDATE pages SET title = ?, subtitle = ?, cover = ?, color = ?, updated_at = ?, feat = ?, loop = NULL WHERE id = ?')
    .bind(u.title, u.subtitle, u.cover, u.color, now, JSON.stringify(featOf(u.html, u.color, about)), id).run();
  const dataSha = u.data !== null ? await revise(env, id, u.data, u.by, now) : prev.data;
  const { version } = await record(env.DB, id, { title: u.title, subtitle: u.subtitle, cover: u.cover, color: u.color, html, sent, data: dataSha, files: { ...prev.files, ...files }, by: u.by, via: viaOf(u.by), message: u.message }, now, { via: 'update', line: u.message ?? LINES.update(prev.version + 1), dataSha: u.data !== null ? dataSha : null });
  if (u.data !== null) await copyTakes(env, was.made_by, id, u.data, { at: now, by: u.by, via: 'data', line: LINES.data([]), dataSha });
  // Whoever changed it has answered the wake that asked for it, if one did (src/page/maintainer.ts).
  await rewritten(env.DB, id, u.by);
  await kept(env.DB, was.track_id, u.by, now);
  // No check played it: its first screen is shot by the look to come, or by the clock once it has settled (covers.ts). With no queue for looks, now.
  const wait = (env as { WAIT?: (p: Promise<unknown>) => void }).WAIT;
  if (ours && !u.shot && !u.card && env.CSIDE) { if (playsOnce(env)) await frontIsOld(env.DB, id); else wait?.(coverNow(env as Parameters<typeof coverNow>[0], id).catch(() => false)); }
  await env.DB.prepare('UPDATE page_meta SET unchecked = ? WHERE page_id = ?').bind(u.unchecked ? 1 : 0, id).run().catch(() => undefined);
  if (u.whole) await passedNow(env.DB, id, u.over);
  if (u.judged) await recordGate(env.DB, id, u.judged).catch(() => undefined);
  await recordChanger(env.DB, id, reportedOf(u.b.meta, u.b.model, u.b.thinking)).catch(() => undefined);
  await weigh(env, id, now);
  const k = await linkKey(env, id, was.link_gen);
  return { ...manifestOf({ ...was, title: u.title, subtitle: u.subtitle, cover: u.cover, color: u.color, updated_at: now }, env.APP_ORIGIN ?? ''), ...(k ? { link: `${env.APP_ORIGIN ?? ''}/?p=${id}&k=${k}` } : {}),
    version, changed: { html: true, files: u.assets.length, data: u.data !== null, title: u.title !== was.title } };
}

/** A page's words in other tongues sent by themselves (src/tongue/sent.ts), read by the checks a page's own words are: the page stays as it is. */
export async function putTranslations(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, personId: string, id: string, v: unknown): Promise<{ ok: true } | { error: string; faults?: Fault[]; brings?: string[] }> {
  const sent = sentOf(v), row = await rowOf(env.DB, id, placeOf(env));
  if (!sent) return { error: 'BAD_TRANSLATIONS' };
  if (!row || row.made_by !== personId || row.origin === SHARED || row.origin === 'journal') return { error: 'NOT_FOUND' };
  const words = saidIn(sent), at = key(id, 'assets/'), scripts = (await namesOf(env.R2, at)).filter((f) => /\.m?js$/i.test(f.path));
  const [html, ...code] = await Promise.all([key(id, 'index.html'), ...scripts.map((f) => at + f.path)].map(async (k) => (await (await env.R2.get(k))?.text()) ?? ''));
  // A page an appeal let through, or one with nothing of the kind before, is judged by what these words bring.
  const faults = [...privateFaults(sent), ...(purpose(html!, code).length ? [] : purpose(`${html}\n${words}`, code))];
  if (faults.length) return { error: 'CHECK_FAILED', faults };
  const brings = await bringsOwn(env, id, { title: `${row.title}\n${row.subtitle ?? ''}\n${words}` });
  if (brings.length) return { error: 'BRINGS_OWN', brings };
  await follow(env, id, sent);
  return { ok: true };
}

/** An agent's fix to a page it put up: the same page, id and link, checked at the same gate as a new one (P0-1). */
export async function updatePage(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, personId: string, id: string, b: Record<string, unknown>, get: Fetch = fetch, by = 'person') {
  return publishPage(env, personId, b, get, by, id);
}

/** A page's versions as its owner reads them, newest first; the current one is the first. */
export type History = { version: number; title: string; by: string; via: string; message: string | null; at: number; files: number; current: boolean; change_id: number | null; kept: boolean; /** The model its agent said made it, and its level. */ model?: string; thinking?: string; /** The page as it then was, where there is a picture of it. */ picture?: string }[];
export async function historyOf(env: Required<Pick<PageEnv, 'DB' | 'R2'>>, row: Row): Promise<History> {
  // The page as it stands is a version too, written first where it has none yet.
  const [made, all] = await Promise.all([changeOfVersions(env.DB, row.id), current(env, row).then(() => versionsOf(env.DB, row.id))]);
  const pictured = (v: Version, i: number): boolean => (i === 0 ? row.cover !== null : !!v.shot || (!!v.cover && !!v.files[v.cover]));
  return all.map((v, i) => ({ ...(pictured(v, i) ? { picture: `/api/pages/${row.id}/versions/${v.version}/picture${i ? '' : `?at=${row.updated_at}`}` } : {}), kept: v.kept, version: v.version, title: v.title, by: v.by, via: v.via, message: v.message, at: v.at, ...(v.model ? { model: v.model, ...(v.thinking ? { thinking: v.thinking } : {}) } : {}), files: Object.keys(v.files).length, current: i === 0, change_id: made.get(v.version) ?? null }));
}

/** tiffin's picture of the page, before another takes its place, is kept with the version it is of. */
async function keepNow(env: Required<Pick<PageEnv, 'DB' | 'R2'>>, row: Row, now: Version): Promise<void> {
  // One shot of an earlier version is no picture of this one.
  if (row.cover !== COVER_NAME || now.shot || await wantsFront(env.DB, row.id)) return;
  const o = await env.R2.get(key(row.id, 'assets/' + COVER_NAME));
  if (o) await keepShot(env, row.id, now.html, await o.arrayBuffer());
}
/** The picture `historyOf` names for a version: the one its maker gave, else tiffin's. */
export async function pictureOf(env: Required<Pick<PageEnv, 'DB' | 'R2'>>, row: Row, version: number): Promise<{ type: string; body: ArrayBuffer } | null> {
  const [now, v] = await Promise.all([current(env, row), versionOf(env.DB, row.id, version)]);
  if (!v) return null;
  const given = v.cover ? v.files[v.cover] : undefined, isNow = v.version === now.version;
  const name = isNow ? row.cover : given ? v.cover : COVER_NAME, type = kindOf(name), id = given ?? v.shot;
  if (!name || !type?.startsWith('image/')) return null;
  const o = isNow ? await env.R2.get(key(row.id, 'assets/' + name)) : id ? await bytesOf(env.R2, row.id, 'assets/' + name, id, now) : null;
  return o && { type, body: await o.arrayBuffer() };
}
/** A picture its maker gave may be a drawing with a script in it: opened by itself it runs nothing. */
export const pictureAnswer = (o: { type: string; body: ArrayBuffer }): Response => new Response(o.body, { headers: { 'content-type': o.type, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'content-security-policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'" } });

/**
 * Brings a page back to one of its versions (P0-2): as a new version, so the one it leaves can be brought back too. Every
 * byte it needs is read before anything is written, and what it overwrites is kept first. Only its maker may. A person
 * waits on this with their finger on Undo, and the database can be an ocean away: what does not wait on another goes together.
 */
export async function revertPage(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, personId: string, id: string, to: number, by = 'person', note: string | null = null): Promise<[(Manifest & { version: number; change_id?: number; link?: string }) | { error: string }, number]> {
  const row = await rowOf(env.DB, id, ANY_PLACE);
  if (!row) return [{ error: 'NOT_FOUND' }, 404];
  if (row.made_by !== personId || row.origin === SHARED) return [{ error: 'NOT_YOURS' }, 403];
  const [now0, found, had] = await Promise.all([current(env, row), versionOf(env.DB, id, to), env.DB.prepare('SELECT feat FROM pages WHERE id = ?').bind(id).first<{ feat: string | null }>()]);
  // A page from before its history has its first version kept just now, by `current`.
  const v = found ?? (now0.version === to ? now0 : null);
  if (!v) return [{ error: 'NO_VERSION' }, 404];
  const k = await linkKey(env, id, row.link_gen);
  const answer = (r: Row, version: number): Manifest & { version: number; link?: string } => ({ ...manifestOf(r, env.APP_ORIGIN ?? ''), version, ...(k ? { link: `${env.APP_ORIGIN ?? ''}/?p=${id}&k=${k}` } : {}) });
  // Going back leaves a change that has not taken the page's place too.
  const apart = await nextOf(env.DB, id), leave = async (): Promise<void> => {
    const under = apart ? await uponOf(env.R2, id, apart.name) : [];
    for (const old of apart ? [apart.name, ...under] : []) await dropNext(env.R2, id, old);
    await forgetUndone(env, id);
  };
  if (v.version === now0.version) { if (apart) { await leaveNext(env.DB, id); await leave(); } return [answer(row, v.version), 200]; }
  const want: [string, string][] = [
    ...(v.html !== now0.html ? [['index.html', v.html] as [string, string]] : []),
    ...(v.sent && v.sent !== now0.sent ? [['sent.html', v.sent] as [string, string]] : []),
    ...Object.entries(v.files).filter(([n, f]) => now0.files[n] !== f).map(([n, f]) => ['assets/' + n, f] as [string, string]),
  ];
  const textAt = async (path: string): Promise<string | null> => (await (await env.R2.get(key(id, path)))?.text()) ?? null;
  const [read, data, stays] = await Promise.all([
    Promise.all(want.map(async ([path, f]) => { const o = await bytesOf(env.R2, id, path, f, now0); return o && { path, bytes: await o.arrayBuffer(), meta: o.httpMetadata }; })),
    v.data && v.data !== now0.data ? textAt(`data/${v.data}.json`) : null,
    v.html === now0.html ? textAt('index.html') : null,
  ]);
  const got = read.filter((g) => g !== null);
  if (got.length < want.length) return [{ error: 'VERSION_GONE' }, 410];
  if (v.data && v.data !== now0.data && data === null) return [{ error: 'VERSION_GONE' }, 410];
  const named = (path: string): string | null | undefined => (path === 'index.html' ? now0.html : path === 'sent.html' ? now0.sent : now0.files[path.slice(7)]);
  await Promise.all([...got.map((g) => keepBefore(env.R2, id, g.path, named(g.path))), !v.sent && now0.sent ? keepBefore(env.R2, id, 'sent.html', now0.sent) : null]);
  const back = got.find((g) => g.path === 'index.html');
  await reread(env, id, { title: `${v.title}\n${v.subtitle ?? ''}`, ...(back ? { html: new TextDecoder().decode(back.bytes) } : {}), data, files: got.filter((g) => g.path.startsWith('assets/')).map((g) => ({ name: g.path.slice(7), bytes: new Uint8Array(g.bytes) })) });
  if (apart) await leaveNext(env.DB, id);
  await keepNow(env, row, now0);
  // The picture tiffin shot of it then is its picture again.
  const shot = shotByTiffin(v.cover) && v.shot ? await bytesOf(env.R2, id, 'assets/' + COVER_NAME, v.shot, now0) : null;
  if (shot) { await putFront(env.R2, id, new Uint8Array(await shot.arrayBuffer())); await frontIsNow(env.DB, id); v.cover = COVER_NAME; }
  else if (env.CSIDE && v.cover === COVER_NAME && v.html !== now0.html) await frontIsOld(env.DB, id);
  const now = Math.max(Date.now(), row.updated_at + 1);
  await Promise.all([
    ...got.filter((g) => g.path !== 'index.html').map((g) => env.R2.put(key(id, g.path), g.bytes, { httpMetadata: g.meta })),
    !v.sent && now0.sent ? env.R2.delete(key(id, 'sent.html')) : null,
    ...(data === null ? [] : [
      env.R2.put(key(id, 'data.json'), data, { httpMetadata: { contentType: 'application/json' } }),
      revise(env, id, data, by, now),
      copyTakes(env, personId, id, data, { at: now, by, via: 'restore', line: LINES.dataBack, dataSha: v.data }),
    ]),
  ]);
  const html = got.find((g) => g.path === 'index.html');
  if (html) await env.R2.put(key(id, 'index.html'), html.bytes, { httpMetadata: html.meta ?? { contentType: 'text/html; charset=utf-8' } });
  const text = html ? new TextDecoder().decode(html.bytes) : stays ?? '';
  const before = featRead(had?.feat ?? null);
  const about = before?.cat ? { cat: before.cat, ...(before.tags ? { tags: before.tags } : {}), ...(before.aud ? { aud: before.aud } : {}) } : undefined;
  await env.DB.prepare('UPDATE pages SET title = ?, subtitle = ?, cover = ?, color = ?, updated_at = ?, feat = ?, loop = NULL WHERE id = ?').bind(v.title, v.subtitle, v.cover, v.color, now, JSON.stringify(featOf(text, v.color, about)), id).run();
  const [{ version, change }] = await Promise.all([
    record(env.DB, id, { ...v, by, via: viaOf(by), message: note ?? `Back to version ${v.version}` }, now, { via: 'restore', line: note ?? LINES.back(v.version), dataSha: data !== null ? v.data : null }),
    kept(env.DB, row.track_id, by, now),
    openAgain(env.DB, id, v.version),
  ]);
  // It stands on what it stood on then.
  const stood = await stoodOn(env.DB, id, v.version);
  if (stood) await keepTerms(env.DB, id, { open_source: stood.length ? stood : null }, now);
  await followed(env, id);
  if (apart) await leave();
  // What was found of the page it was says nothing of the page it is again (src/page/checks.ts).
  if (got.length) await playedLater(env, id);
  return [{ ...answer({ ...row, title: v.title, subtitle: v.subtitle, cover: v.cover, color: v.color, updated_at: now }, version), ...(change ? { change_id: change } : {}) }, 200];
}

/**
 * Keeps a version of a page's data by its content hash (pages/{id}/data/{sha}.json, Campsite #205): the keeper changes
 * data while the person is away, and what it was is never lost. The same data twice is one file.
 */
async function revise(env: Required<Pick<PageEnv, 'DB' | 'R2'>>, id: string, data: string, by: string, now: number): Promise<string> {
  const sha = await shaOf(data);
  await env.R2.put(key(id, `data/${sha}.json`), data, { httpMetadata: { contentType: 'application/json' } });
  await env.DB.prepare('INSERT INTO page_revisions (page_id, sha, by, at) VALUES (?, ?, ?, ?)').bind(id, sha, by, now).run();
  return sha;
}

/** A page's files by content, as a version names them; tiffin's own cover shot is tiffin's, not the page's. */
/** A file put to a page after it went up (a large one, one at a time) joins its current version rather than making one. */
const amend = (db: D1Database, page: string, v: Version, name: string, id: string): Promise<unknown> =>
  db.prepare('UPDATE page_versions SET files = ? WHERE page_id = ? AND version = ?').bind(JSON.stringify({ ...v.files, [name]: id }), page, v.version).run();
const filesOfAssets = async (assets: readonly Asset[]): Promise<Files> => Object.fromEntries(await Promise.all(assets.filter((a) => !houseShot(a.name)).map(async (a) => [a.name, await shaOf(a.bytes)] as const)));

/** Markup in a data string: the page draws text, so a tag, a handler or a script link in its data is never kept. */
export const MARKUP = /<(?:script|iframe|img|svg|object|embed|style|link)\b|<\/[a-z][a-z0-9]*\s*>|<[a-z][a-z0-9]*\s[^>]*=[^>]*>|\bjavascript:/i;
const stringsOf = (v: unknown): string[] => typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(stringsOf) : plainObject(v) ? Object.values(v).flatMap(stringsOf) : [];
/**
 * New data from Hermes or a connected app holds no markup: the page draws its data as text. The static floor is not run on
 * it: that floor is advice (src/make/inspect.ts `heldBy`), and new data is the way a page is kept up (decision D8).
 */
const markupFaults = (data: unknown): Fault[] => stringsOf(data).some((t) => MARKUP.test(t)) ? [{ code: 'SHALLOW', at: 'data', says: 'page data is text and numbers: no tags, handlers or script links in its strings; the page draws them' }] : [];

/** Writers of a page's data that run on the clock, not at someone's word (src/keep/keeper.ts, src/squirrel/project.ts). */
const SCHEDULED = new Set(['pipe', 'worker', 'tiffin']);

/** Whether everyone is shown a work: it stands in the Lounge, or its copy does. */
const inLounge = async (db: D1Database, row: Row): Promise<boolean> => row.lounge_at !== null
  || Boolean(await db.prepare('SELECT 1 FROM pages WHERE copy_of = ? AND lounge_at IS NOT NULL AND deleted_at IS NULL AND disabled_at IS NULL').bind(row.id).first());

/** Whether a page was played as it is now, as far as is known. */
const wasPlayed = async (db: D1Database, id: string): Promise<boolean> => (await db.prepare('SELECT unchecked FROM page_meta WHERE page_id = ?').bind(id).first<{ unchecked: number | null }>())?.unchecked !== 1;
/**
 * A day's data with something of somebody's own in it, of a work in the Lounge: its owner alone has it, and everyone else has the last
 * day's. It is a change that waits for their word (src/page/confirm.ts), so they show it by the same press; the next day's data
 * takes its place, and goes to everyone where there is nothing of anybody's own in that.
 */
async function keepDay(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, row: Row, data: string, by: string, note: string | null, old: string | null): Promise<string> {
  const text = async (path: string): Promise<string | null> => (await (await env.R2.get(key(row.id, path)))?.text()) ?? null;
  const [html, sent, seen] = await Promise.all([text('index.html'), text('sent.html'), wasPlayed(env.DB, row.id)]), name = nextName();
  const change: Change = { title: row.title, subtitle: row.subtitle, cover: row.cover, color: row.color, by, message: note, coverGiven: false, b: {}, terms: {}, day: true };
  await putNext(env.R2, row.id, name, change, { html: html ?? '', sent: sent ?? html ?? '', data, assets: [] });
  // Where the page itself was played, only its data is new; else this is played once they keep it.
  await keepLook(env.R2, row.id, name, { looked: seen, passed: seen, gates: null });
  await restNext(env.DB, row.id, name);
  if (old) await dropNext(env.R2, row.id, old);
  await forgetUndone(env, row.id);
  return name;
}
/**
 * What everyone has is its owner's alone again: the page goes back to the version before for everyone else, as a version of its own, and
 * what it was stands as a change that waits for their word (src/page/confirm.ts), so the same press brings it out again. No version is lost.
 */
async function backToOwner(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, personId: string, id: string, { version, before, change: going }: { version?: unknown; before?: unknown; change?: unknown }): Promise<[{ ok: true; change: string } | { error: string }, number]> {
  // On its way up still, it only waits for them once more.
  if (typeof going === 'string') return await env.DB.prepare("UPDATE page_checks SET yours = 1, state = 'none', found = NULL, at = at + 1 WHERE page_id = ? AND next = ? AND yours = 0 RETURNING at").bind(id, going).first() ? [{ ok: true, change: going }, 200] : [{ error: 'MOVED' }, 409];
  if (!Number.isInteger(version) || !Number.isInteger(before)) return [{ error: 'BAD_CHANGE' }, 400];
  const row = await rowOf(env.DB, id, ANY_PLACE); if (!row) return [{ error: 'NOT_FOUND' }, 404];
  const [now0, was, apart] = await Promise.all([current(env, row), versionOf(env.DB, id, before as number), nextOf(env.DB, id)]);
  if (now0.version !== version || !was || was.version >= now0.version || apart) return [{ error: 'MOVED' }, 409];
  const text = async (path: string): Promise<string | null> => (await (await env.R2.get(key(id, path)))?.text()) ?? null, moved = Object.entries(now0.files).filter(([n, f]) => was.files[n] !== f);
  const [html, sent, data, files] = await Promise.all([text('index.html'), text('sent.html'), now0.data === was.data ? null : text('data.json'),
    Promise.all(moved.map(async ([n]) => { const o = await env.R2.get(key(id, 'assets/' + n)); return o && { name: n, type: o.httpMetadata?.contentType ?? 'application/octet-stream', bytes: new Uint8Array(await o.arrayBuffer()) }; }))]);
  if (html === null || files.some((f) => f === null)) return [{ error: 'VERSION_GONE' }, 410];
  const shot = row.cover === COVER_NAME ? await env.R2.get(key(id, 'assets/' + COVER_NAME)) : null, card = shot ? btoa(Array.from(new Uint8Array(await shot.arrayBuffer()), (c) => String.fromCharCode(c)).join('')) : null;
  const said = await answeredSince(env.DB, id, was.version), seen = await wasPlayed(env.DB, id);
  const name = nextName(), change: Change = { ...(said.length ? { answers: said } : {}), at: now0.at, title: row.title, subtitle: row.subtitle, cover: row.cover, color: row.color, by: now0.by, message: now0.message, coverGiven: row.cover !== null && row.cover !== COVER_NAME, b: now0.model ? { model: now0.model, ...(now0.thinking ? { thinking: now0.thinking } : {}) } : {}, terms: { open_source: (await shownTerms(env.DB, id)).openSource ?? null } };
  await putNext(env.R2, id, name, change, { html, sent: sent ?? html, data, assets: files.filter((f) => f !== null) });
  const [out, status] = await revertPage(env, personId, id, was.version);
  if ('error' in out) { await dropNext(env.R2, id, name); return [out, status]; }
  // What was played as it went up is not played again.
  await keepLook(env.R2, id, name, { looked: seen, passed: seen, gates: null, ...(card ? { card } : {}) });
  await restNext(env.DB, id, name);
  await waitsAgain(env.DB, id, now0.version, name);
  return [{ ok: true, change: name }, 200];
}
/** The day kept to its owner is over: the next one's data is up. */
async function dayOver(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, id: string, name: string): Promise<void> {
  if ((await nextOf(env.DB, id))?.name === name) await leaveNext(env.DB, id);
  await dropNext(env.R2, id, name);
}

/**
 * Gives a page new data without making it again. Only its maker may. `paths`: where in the data a pipe writes, so its change names what
 * moved there. `told`: what in it is somebody's own, as the agent that sends it says (byitself.ts saidOf).
 */
export async function patchData(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, personId: string, id: string, data: unknown, by = 'person', note: string | null = null, paths?: string[], told: ReturnType<typeof saidOf> = undefined): Promise<[(Manifest & { change_id?: number; notice?: string; /** Its owner alone has it, for what is in it. */ day?: Kind[]; held?: true; yours?: true }) | { error: string; faults?: Fault[] }, number]> {
  const row = await rowOf(env.DB, id, ANY_PLACE);
  if (!row) return [{ error: 'NOT_FOUND' }, 404];
  if (row.made_by !== personId) return [{ error: 'NOT_YOURS' }, 403];
  data = withoutKit(withoutFresh(data ?? null));
  const json = JSON.stringify(data);
  if (json.length > MAX_DATA) return [{ error: 'BAD_DATA' }, 400];
  // New data keeps the shape the page was made for, and its tiffin's character (src/track/character.ts).
  const upkeep = storedUpkeep((await env.DB.prepare('SELECT upkeep FROM tracks WHERE id = ?').bind(row.track_id).first<{ upkeep: string | null }>())?.upkeep ?? null);
  // Data sent while a change with data of its own waits for its look goes with that change; a scheduled refill is of the page as it plays.
  // A day kept to its owner is no change to go with: this is the next day's. A clock's refill is no day after one an agent sent.
  const clock = SCHEDULED.has(by), waits = await nextOf(env.DB, id), kept0 = waits && await changeOf<Change>(env.R2, id, waits.name), day = kept0?.day === true && (!clock || SCHEDULED.has(kept0.by));
  const apart = clock || day ? null : waits, own = apart ? nextData(id, apart.name) : null, along = own !== null && await env.R2.head(own) !== null;
  const into = along && await shownOf(env.R2, id, apart, row.lounge_at !== null) === apart!.name ? apart!.name : null;
  const was = await dataOf(env.R2, id, into);
  const faults = [...privateFaults(data, SCHEDULED.has(by) ? was : undefined), ...shapeFaults(was, data ?? null), ...(upkeep?.character ? dataFaults(upkeep.character, data ?? null, upkeep.sources) : []), ...(by === 'hermes' || by.startsWith('app:') ? markupFaults(data) : [])];
  if (faults.length) return [{ error: 'CHECK_FAILED', faults }, 422];
  if (into) {
    await env.R2.put(own!, json, { httpMetadata: { contentType: 'application/json' } });
    // Landed meanwhile, it is the page's data that is sent.
    if ((await nextOf(env.DB, id))?.name === into) { const k = await linkKey(env, id, row.link_gen); return [{ ...manifestOf(row, env.APP_ORIGIN ?? ''), held: true, ...(apart!.yours ? { yours: true } : {}), ...(k ? { link: `${env.APP_ORIGIN ?? ''}/?p=${id}&k=${k}` } : {}) }, 200]; }
    await env.R2.delete(own!);
  }
  // New data is read as a change is, whoever writes it: a pipe's too.
  // In the Lounge, a day with something of somebody's own in it stays with them, and the Lounge keeps the last one.
  const said = told === null ? ['own' as const] : told ?? [], lounge = by !== 'person' && byItselfOn(env) && await inLounge(env.DB, row);
  const kinds = lounge ? await broughtBy(env, id, json, said, !clock) : await reread(env, id, { data: json }, said);
  if (lounge && kinds.length) {
    if (!waits || day) await keepDay(env, row, json, by, note, waits?.name ?? null);
    // A change of theirs waits already: an agent's data goes with it, and a clock's is brought again once they have said what becomes of it.
    else if (!clock) await env.R2.put(nextData(id, waits.name), json, { httpMetadata: { contentType: 'application/json' } });
    await kept(env.DB, row.track_id, by, Date.now());
    const k = await linkKey(env, id, row.link_gen);
    return [{ ...manifestOf(row, env.APP_ORIGIN ?? ''), held: true, yours: true, day: kinds, ...(k ? { link: `${env.APP_ORIGIN ?? ''}/?p=${id}&k=${k}` } : {}) }, 200];
  }
  const prev = await current(env, row);
  await env.R2.put(key(id, 'data.json'), json, { httpMetadata: { contentType: 'application/json' } });
  if (day) await dayOver(env, id, waits!.name);
  // The newest data is this, and no longer that of a change that did not pass.
  if (along && !into) await env.R2.delete(own!);
  const now = Math.max(Date.now(), row.updated_at + 1);
  await env.DB.prepare('UPDATE pages SET updated_at = ? WHERE id = ?').bind(now, id).run();
  const sha = await revise(env, id, json, by, now);
  // New data is a version of its own (P0-2), unless it is the data the page already has.
  // A change by the person or an agent of theirs is a version; a scheduled refill (the keeper's pipe, the journal's worker,
  // tiffin's own scrub) is not, or a page refilled every tick would bury its real versions. Its data is
  // still kept by hash in page_revisions.
  // Each is a change on the page's ledger (changes.ts), unless the data is what the page already showed.
  const keys = keysOf(was, data, paths), pipe = by === 'pipe';
  const change = { via: pipe ? 'pipe' as const : 'data' as const, line: note ?? (pipe ? LINES.pipe(keys) : LINES.data(keys)), dataSha: sha, keys, moved: movedOf(was, data, paths) }, moved = JSON.stringify(was) !== json;
  let noticed: number | null = null;
  if (sha !== prev.data && !SCHEDULED.has(by)) noticed = (await record(env.DB, id, { ...prev, data: sha, by, via: viaOf(by), message: note ?? 'New data' }, now, moved ? change : undefined)).change;
  else if (moved) noticed = await noted(env.DB, id, { ...change, at: now, by });
  if (sha !== prev.data && !SCHEDULED.has(by)) await followed(env, id);
  if (moved) await copyTakes(env, personId, id, json, { ...change, line: pipe ? change.line : LINES.data(keys), at: now, by });
  await kept(env.DB, row.track_id, by, now);
  const k = await linkKey(env, id, row.link_gen);
  const found = SCHEDULED.has(by) ? null : contactNotice('', data);
  return [{ ...manifestOf({ ...row, updated_at: now }, env.APP_ORIGIN ?? ''), ...(found ? { notice: found } : {}), ...(k ? { link: `${env.APP_ORIGIN ?? ''}/?p=${id}&k=${k}` } : {}), ...(noticed ? { change_id: noticed } : {}), ...(kinds.length ? { asks: kinds } : {}) }, 200];
}

/**
 * Brings a page's data alone back to data it had, by its hash (owner 2026-12-22): a pipe's refill makes no version, so
 * this is the way back from one that went wrong. Only its maker may; 410 when that data is not this page's or is no longer kept.
 */
export async function restoreData(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, personId: string, id: string, sha: string, by = 'person', note: string | null = null): Promise<[(Manifest & { data_sha: string; change_id?: number; link?: string }) | { error: string }, number]> {
  const row = await rowOf(env.DB, id, ANY_PLACE);
  if (!row) return [{ error: 'NOT_FOUND' }, 404];
  if (row.made_by !== personId || row.origin === SHARED) return [{ error: 'NOT_YOURS' }, 403];
  if (!/^[0-9a-f]{64}$/.test(sha)) return [{ error: 'BAD_VERSION' }, 400];
  const textAt = async (path: string): Promise<string | null> => (await (await env.R2.get(key(id, path)))?.text()) ?? null;
  const [its, json, stands, prev] = await Promise.all([
    env.DB.prepare('SELECT 1 FROM page_revisions WHERE page_id = ?1 AND sha = ?2 UNION ALL SELECT 1 FROM page_changes WHERE page_id = ?1 AND data_sha = ?2 LIMIT 1').bind(id, sha).first(),
    textAt(`data/${sha}.json`), textAt('data.json'), current(env, row),
  ]);
  if (!its || json === null) return [{ error: 'VERSION_GONE' }, 410];
  const k = await linkKey(env, id, row.link_gen);
  const answer = (at: number, change: number | null): Manifest & { data_sha: string; change_id?: number; link?: string } => ({ ...manifestOf({ ...row, updated_at: at }, env.APP_ORIGIN ?? ''), data_sha: sha, ...(change ? { change_id: change } : {}), ...(k ? { link: `${env.APP_ORIGIN ?? ''}/?p=${id}&k=${k}` } : {}) });
  const was = stands ?? 'null';
  if (was === json) return [answer(row.updated_at, null), 200];
  await reread(env, id, { data: json });
  const now = Math.max(Date.now(), row.updated_at + 1);
  const change = { via: 'restore' as const, line: note ?? LINES.dataBack, dataSha: sha, keys: keysOf(JSON.parse(was), JSON.parse(json)), moved: movedOf(JSON.parse(was), JSON.parse(json)) };
  await Promise.all([
    env.R2.put(key(id, 'data.json'), json, { httpMetadata: { contentType: 'application/json' } }),
    revise(env, id, json, by, now),
    copyTakes(env, personId, id, json, { ...change, line: LINES.dataBack, at: now, by }),
  ]);
  await env.DB.prepare('UPDATE pages SET updated_at = ? WHERE id = ?').bind(now, id).run();
  // As new data is (patchData): a version, unless it is the data its newest version already names.
  const [made] = await Promise.all([
    sha !== prev.data ? record(env.DB, id, { ...prev, data: sha, by, via: viaOf(by), message: note ?? 'Data brought back' }, now, change).then((r) => r.change) : noted(env.DB, id, { ...change, at: now, by }),
    kept(env.DB, row.track_id, by, now),
  ]);
  await followed(env, id);
  return [answer(now, made), 200];
}

/**
 * A page's html made better under the same link: the maker's fixed page takes the place of the one it showed first
 *. Only its maker may; it is held to its tiffin's character as a new page is, and its new pictures go in first.
 */
export async function replaceHtml(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, personId: string, id: string, html: string, assets: { name: string; base64: string }[] = []): Promise<{ ok: true } | { error: string; faults?: Fault[] }> {
  const row = await rowOf(env.DB, id, ANY_PLACE);
  if (!row) return { error: 'NOT_FOUND' };
  if (row.made_by !== personId) return { error: 'NOT_YOURS' };
  if (!html.trim() || html.length > MAX_HTML) return { error: 'BAD_HTML' };
  const upkeep = storedUpkeep((await env.DB.prepare('SELECT upkeep FROM tracks WHERE id = ?').bind(row.track_id).first<{ upkeep: string | null }>())?.upkeep ?? null);
  const faults = htmlFaults(html, upkeep?.character ?? null);
  if (faults.length) return { error: 'CHECK_FAILED', faults };
  const got = await Promise.all(assets.map((a) => bring(a, fetch)));
  const bad = got.find((g): g is { error: string } => 'error' in g);
  if (bad) return bad;
  await reread(env, id, { html, files: got as Asset[] });
  const prev = await current(env, row), files = await filesOfAssets(got as Asset[]), sha = await shaOf(html), now = Math.max(Date.now(), row.updated_at + 1);
  await Promise.all([
    ...Object.entries(files).filter(([n, f]) => prev.files[n] && prev.files[n] !== f).map(([n]) => keepBefore(env.R2, id, 'assets/' + n, prev.files[n])),
    prev.html !== sha ? keepBefore(env.R2, id, 'index.html', prev.html) : null,
    keepBefore(env.R2, id, 'sent.html', prev.sent),
  ]);
  await Promise.all((got as Asset[]).map((a) => env.R2.put(key(id, 'assets/' + a.name), a.bytes, { httpMetadata: { contentType: a.type } })));
  await env.R2.delete(key(id, 'sent.html'));
  await env.R2.put(key(id, 'index.html'), html, { httpMetadata: { contentType: 'text/html; charset=utf-8' } });
  await record(env.DB, id, { ...prev, html: sha, sent: null, files: { ...prev.files, ...files }, by: 'tiffin', via: 'system', message: 'Made better by tiffin' }, now, { via: 'system', line: LINES.system });
  await followed(env, id);
  // What it is about stays as its upload said (tags.ts): only what the html is like is read again.
  const was = featRead((await env.DB.prepare('SELECT feat FROM pages WHERE id = ?').bind(id).first<{ feat: string | null }>())?.feat ?? null);
  const about = was?.cat ? { cat: was.cat, ...(was.tags ? { tags: was.tags } : {}), ...(was.aud ? { aud: was.aud } : {}) } : undefined;
  await env.DB.prepare('UPDATE pages SET updated_at = ?, feat = ?, loop = NULL WHERE id = ?').bind(now, JSON.stringify(featOf(html, row.color ?? '', about)), id).run();
  return { ok: true };
}

/**
 * A page as it plays: one three.js for every page, from the app's own files (src/play/three.ts), its own files imported
 * the same in Safari (src/play/imports.ts), never scrolling
 * sideways (src/make/safe.ts FLOOR_CSS), its typefaces, its data from the first frame, HTML-in-Canvas where the browser lacks it
 * (src/play/canvas.ts), its workers (src/play/workers.ts) and the bridge, and the files it starts with asked for first (src/play/chain.ts). Served to someone
 * who looked before, what came in since is marked fresh for them (src/page/fresh.ts), with the tiffin's own kit in it,
 * whatever the data says (src/make/briefkit.ts). Whoever calls this has already decided the viewer may see it.
 */
export async function playable(env: { DB: D1Database; R2: R2Bucket; DATASETS?: string; VAULT_SECRET?: string }, id: string, viewer: string | null, at: string, /** The change its maker is shown (src/page/next.ts). */ next: string | null = null, /** The page and what this person saw of it, where they were read already (src/page/playing.ts). */ known: PlayNow | null = null, /** The html of an earlier version of it, in place of its own. */ was: R2ObjectBody | null = null, /** Its own, asked for already. */ early: ReturnType<typeof bodyOf> | null = null): Promise<{ html: string; data: unknown } | null> {
  const [html, kept] = await (was ? Promise.all([was.text(), dataOf(env.R2, id, next)]) : !next && early ? early : bodyOf(env.R2, id, next));
  if (html === null) return null;
  // One read, as before: its tiffin's kit, and the datasets it names (P1-1), read only when it names any.
  const row = known ?? await env.DB.prepare('SELECT t.kit, p.made_by, p.place, p.datasets FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.id = ?').bind(id).first<{ kit: string | null; made_by: string; place: string; datasets: string | null }>();
  const kit = briefKitOf(row?.kit ?? null);
  const data = withKit(viewer ? freshFor(kept, known ? known.seen : await seenOf(env.DB, id, viewer)) : kept, kit);
  const named = row?.datasets && datasetsOn(env) ? JSON.parse(row.datasets) as string[] : [];
  const sets = named.length ? await datasetsFor(env.DB, row!.made_by, row!.place, named, viewer) : undefined;
  // The work's ticket for an ask it proposes with tiffin.ask() (src/ask/ticket.ts), signed for this page and viewer.
  const ticket = await askTicket(env, id, viewer);
  return { html: withChain(withBridge(withSound(withWorkers(withCanvas(withInitialData(withPresets(withFonts(withFloor(withOwnImports(pinnedThree(html), at)))), data, at, sets)))), ticket), at, next || was ? null : known?.chain ?? null, known?.stamp ?? null), data };
}

/**
 * A page as it was, for its maker to see beside the one now: at a version, that version's html and files, with the data it holds now;
 * or, by its name, the change another was made upon. `path` is where its files are asked for. Null where it is not kept.
 */
export async function asItWas(env: { DB: D1Database; R2: R2Bucket } & LinkEnv, page: { id: string; link_gen: number }, asked: string): Promise<{ html: R2ObjectBody | null; next: string | null; path: string } | null> {
  if (/^[a-f0-9]{20}$/.test(asked)) return await env.R2.head(nextIndex(page.id, asked)) ? { html: null, next: asked, path: `~n${asked}/` } : null;
  const n = Number(asked), v = Number.isInteger(n) && n > 0 ? await versionOf(env.DB, page.id, n) : null, now = v && await latest(env.DB, page.id), html = v && now ? await bytesOf(env.R2, page.id, 'index.html', v.html, now) : null;
  return html && { html, next: null, path: `~w${n}.${await wasKey(env, page, n) ?? ''}/` };
}

/** What one person kept on a page (tiffin.action), {} when nothing. */
export async function mineOf(db: D1Database, id: string, person: string): Promise<Record<string, unknown>> {
  const s = await db.prepare('SELECT state FROM page_state WHERE page_id = ? AND person_id = ?').bind(id, person).first<{ state: string }>();
  return s ? JSON.parse(s.state) as Record<string, unknown> : {};
}

/** Keeps those keys for this person on the page, between visits. */
export async function keepMine(db: D1Database, id: string, person: string, set: unknown): Promise<{ mine: Record<string, unknown> } | { error: 'BAD_ACTION' | 'STATE_TOO_BIG' }> {
  if (!plainObject(set)) return { error: 'BAD_ACTION' };
  const next = JSON.stringify({ ...(await mineOf(db, id, person)), ...set });
  if (next.length > MAX_STATE) return { error: 'STATE_TOO_BIG' };
  await db.prepare('INSERT INTO page_state (page_id, person_id, state, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (page_id, person_id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at')
    .bind(id, person, next, Date.now()).run();
  return { mine: JSON.parse(next) as Record<string, unknown> };
}

/** The page, if this person made it; null for a page that is someone else's, gone or never was, alike. */
export async function ownRow(db: D1Database, id: string, person: string, place: string): Promise<{ id: string; title: string } | null> {
  const row = /^pg_[a-z0-9]{12,32}$/.test(id) ? await rowOf(db, id, place) : null;
  return row && row.made_by === person ? { id: row.id, title: row.title } : null;
}

/**
 * A page's place in the Lounge as its maker says it from a chat: their yes through their agent (`by` agent), or their own press
 * on the card. In, it goes as their press in the app sends it; out, it is stopped or taken back for good. An agent sends nothing
 * for somebody whose works stay in Mine: that they do themselves, in tiffin.
 */
export async function loungeWord(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, person: string, id: string, on: boolean, by: 'agent' | 'press'): Promise<{ lounge: 'in' | 'waits' | 'out' } | { lounge: 'no'; says: string[] } | { error: string }> {
  const row = await rowOf(env.DB, id, placeOf(env));
  if (!row || row.made_by !== person) return { error: 'NOT_FOUND' };
  if (!on) { await toLounge(env.DB, id, false); return { lounge: 'out' }; }
  if (by === 'agent' && await onlyMe(env.DB, person)) return { error: 'ONLY_ME' };
  // Their own press sends a private one too, as it does in the app; an agent does not.
  if (by === 'agent' && row.link_gen < 1) return { error: 'PRIVATE_LOUNGE' };
  const v = can({ kind: 'person', person }, 'lounge', row);
  if (!v.ok) return { error: v.error };
  await sends(env.DB, id).run();
  return wishLounge(env, id);
}

async function dataOf(r2: R2Bucket, id: string, next: string | null = null): Promise<unknown> {
  const o = await nextFile(r2, id, next, 'data.json');
  return o ? JSON.parse(await o.text()) : null;
}
/** The page's html and data as they are kept, or as a change has them. */
const bodyOf = (r2: R2Bucket, id: string, next: string | null = null): Promise<[string | null, unknown]> => Promise.all([nextFile(r2, id, next, 'index.html').then((o) => o?.text() ?? null), dataOf(r2, id, next)]);
const plainObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** How many of one tiffin's newest pages Mine brings: a tiffin alone brings as many as Mine did before; many share the room. */
export const PAGES_A_TIFFIN = 12;
/** How many pages Mine brings at most, and how many tiffins: every tiffin's newest page comes before any tiffin's second. */
const PAGES_SHOWN = 120, TIFFINS_SHOWN = 60, LOUNGE_SHOWN = 60;
/** How far back find_in_lounge reads (find.ts): further than the feed shows, so an older work is still found. */
export const LOUNGE_SEARCHED = 400;

const autoShown = (a: { state: string; due: number; at: number; kinds: string[] }, now: number): { goes: number } | { rest: number } | { asks: string[] } => (a.state === 'goes' ? { goes: Math.max(0, a.due - now) } : a.state === 'stopped' ? { rest: a.due - a.at } : { asks: a.kinds });

/** The data a page plays with for this person: its owner's is that of the change they are shown, where one waits. */
const dataFor = async (env: Required<Pick<PageEnv, 'DB' | 'R2'>>, row: Row, person: string): Promise<unknown> =>
  dataOf(env.R2, row.id, row.made_by === person ? await shownOf(env.R2, row.id, await nextOf(env.DB, row.id), row.lounge_at !== null) : null);
/**
 * A person's own pages, as the Mine feed lists them: every tiffin that has a page, newest page first, each under its
 * tiffin's name. Each tiffin's newest page is taken before any tiffin's second, so the rail (built from these) has a disk
 * for every tiffin, even one whose pages are older than another's latest dozen.
 */
export async function pagesOf(db: D1Database, personId: string, place: string): Promise<{ id: string; title: string; tiffin: string; tr: string; /** When it was made: Focus goes along a tiffin first to latest (web/src/magazine.ts). */ made: number; color: string; likes: number; subtitle?: string; cover?: string; lounge?: true; /** Goes to the Lounge once its look passes. */ waits?: true; /** A change of it waits for their word (confirm.ts). */ yours?: true; /** Goes there by itself, in so many ms (byitself.ts). */ goes?: number; /** Held on its way by its maker, with so many ms left. */ rest?: number; /** Kept here for what was seen in it, until its maker says. */ asks?: string[]; uploaded?: true; journal?: true }[]> {
  const rows = (await db.prepare(`SELECT id, title, subtitle, subject, tr, color, cover, lounge_at, made_at, r, origin, EXISTS (SELECT 1 FROM page_checks c WHERE c.page_id = id AND c.lounge = 1 AND c.state IN ('waiting', 'stuck')) AS waits, EXISTS (SELECT 1 FROM page_checks c WHERE c.page_id = id AND ${WAITS_FOR_WORD}) AS yours, (SELECT json_object('state', a.state, 'due', a.due_at, 'at', a.at, 'kinds', json(COALESCE(a.kinds, '[]'))) FROM lounge_auto a JOIN pages p ON p.id = a.page_id WHERE a.page_id = z.id AND (a.state IN ('goes', 'asks') OR ${RESTS})) AS auto FROM (
      SELECT p.id, p.title, p.subtitle, t.subject, t.id AS tr, p.color, p.cover, p.lounge_at, p.made_at, p.rowid AS r, p.origin,
        ROW_NUMBER() OVER (PARTITION BY p.track_id ORDER BY p.made_at DESC, p.rowid DESC) AS k,
        DENSE_RANK() OVER (ORDER BY t.last DESC, t.id) AS n
      FROM pages p JOIN (SELECT t.id, t.subject, MAX(q.made_at) AS last FROM tracks t JOIN pages q ON q.track_id = t.id WHERE t.person_id = ? AND q.made_by = ? AND q.place = ? AND q.hidden_at IS NULL AND q.mine_hidden_at IS NULL AND q.disabled_at IS NULL AND q.deleted_at IS NULL AND q.origin != 'share' GROUP BY t.id) t ON t.id = p.track_id
      WHERE p.made_by = ? AND p.place = ? AND p.hidden_at IS NULL AND p.mine_hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.take_of IS NULL AND p.origin != 'share') z
    WHERE k <= ? AND n <= ? ORDER BY k, made_at DESC LIMIT ?`).bind(personId, personId, place, personId, place, PAGES_A_TIFFIN, TIFFINS_SHOWN, PAGES_SHOWN).all<{ id: string; title: string; subtitle: string | null; subject: string; tr: string; color: string; cover: string | null; lounge_at: number | null; made_at: number; r: number; origin: string; waits: number; yours: number; auto: string | null }>()).results, now = Date.now();
  // Its picture, where it has one, so its card in Mine shows the page (iPhone, 12-13).
  return rows.sort((a, b) => b.made_at - a.made_at || b.r - a.r).map((r) => ({ id: r.id, title: r.title, tiffin: r.subject, tr: r.tr, made: r.made_at, color: r.color, likes: 0, ...(r.subtitle ? { subtitle: r.subtitle } : {}), ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}), ...(r.lounge_at ? { lounge: true as const } : r.waits ? { waits: true as const } : r.auto ? autoShown(JSON.parse(r.auto) as { state: string; due: number; at: number; kinds: string[] }, now) : {}), ...(r.yours ? { yours: true as const } : {}), ...(r.origin === 'person' ? { uploaded: true as const } : {}), ...(r.origin === 'journal' ? { journal: true as const } : {}) }));
}

/** The pages people sent to the Lounge, newest sent first, as its feed lists them (a page hidden by its owner is not there). */
export async function loungePages(db: D1Database, place = '', since = 0, most = LOUNGE_SHOWN): Promise<{ id: string; title: string; tiffin: string; tr: string; made: number; color: string; likes: number; /** Its one line, where its maker gave one. */ subtitle?: string; cover?: string; uploaded?: true; day?: number; /** Its maker lets others make spin-offs of it (remix.ts). */ spins?: true; /** When its data or page last changed: the app breathes a card changed since the person last looked. */ changed?: number; /** Who sent it, by the name they go by: a tap opens their page (maker.ts). */ maker?: { name: string; picture: string }; /** What it is like (feat.ts). */ feat?: Feat; /** The model and thinking level it says it was made with (meta.ts). */ madeWith?: MadeWith; /** What it weighs (weight.ts). */ bytes?: number; /** How long it holds an iPhone as it starts (starts.ts). */ start?: number; /** When it was sent to the Lounge. */ at: number }[]> {
  // since: a twin's Lounge starts over from this time (LOUNGE_SINCE, wrangler.toml); the pages before it are kept, only not listed.
  const rows = (await db.prepare(`SELECT p.id, p.title, p.subtitle, t.id AS tr, t.subject, p.color, p.cover, p.origin, ${madeAt('p')} AS made_at, p.updated_at, p.lounge_at, p.feat, p.bytes, p.start_ms, t.upkeep, COALESCE((SELECT o.remix_ok FROM pages o WHERE o.id = p.copy_of), p.remix_ok) AS spins, ${shownName('c')} AS maker_name, ${shownPicture('c')} AS maker_picture, m.models, m.thinking, m.reported FROM pages p JOIN tracks t ON t.id = p.track_id LEFT JOIN people c ON c.id = p.made_by LEFT JOIN page_meta m ON m.page_id = COALESCE(p.copy_of, p.id) WHERE ${LISTED} ORDER BY p.lounge_at DESC LIMIT ?`).bind(since, place, most).all<{ id: string; title: string; subtitle: string | null; tr: string; subject: string; color: string; cover: string | null; origin: string; made_at: number; updated_at: number; lounge_at: number; spins: number; bytes: number | null; start_ms: number | null; upkeep: string | null; feat: string | null; maker_name: string | null; maker_picture: string | null; models: string | null; thinking: string | null; reported: number | null }>()).results;
  // Its tiffin and when it was made: the app turns a tiffin's Lounge pages as one magazine's chapters, in the order made (web/src/magazine.ts).
  return rows.map((r) => ({ id: r.id, title: r.title, tiffin: r.subject, tr: r.tr, made: r.made_at, color: r.color, likes: 0, ...(r.subtitle ? { subtitle: r.subtitle } : {}), ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}), ...(r.origin === 'person' ? { uploaded: true as const } : {}), ...dayOf(r), changed: r.updated_at, ...(r.spins ? { spins: true as const } : {}), ...(r.bytes !== null ? { bytes: r.bytes } : {}), ...(r.start_ms !== null ? { start: r.start_ms } : {}), ...(r.maker_name ? { maker: { name: r.maker_name, picture: r.maker_picture ?? '' } } : {}), ...(featRead(r.feat) ? { feat: featRead(r.feat)! } : {}), ...(madeFrom(r) ? { madeWith: madeFrom(r)! } : {}), at: r.lounge_at }));
}

/** A twin's Lounge start (LOUNGE_SINCE, ms): 0 everywhere else, so production lists every page it ever had. */
export const loungeSince = (env: { LOUNGE_SINCE?: string }): number => { const n = Number(env.LOUNGE_SINCE ?? 0); return Number.isFinite(n) && n > 0 ? n : 0; };

/**
 * When a page its tiffin's keeper keeps up (tracks.upkeep, src/track/upkeep.ts) last changed: the app draws that day as a
 * mark at the page's foot (owner 12-18, VC Lounge A3: a page alive every day is seen by its shape, not told). Only a kept
 * tiffin's page carries it, and only its own change: a page the keeper never touches shows the day it was made.
 */
export const dayOf = (r: { updated_at: number; upkeep: string | null }): { day?: number } => {
  if (!r.upkeep) return {};
  try { return (JSON.parse(r.upkeep) as { keeper?: string }).keeper ? { day: r.updated_at } : {}; } catch { return {}; }
};

/** A page of the person's own that they have not opened yet, as the agent is offered it to look at while another is made. */
export interface Unseen { id: string; title: string; subtitle: string | null; tiffin: string; color: string }
/**
 * The person's own pages they have never left after seeing (no page_seen row: src/page/fresh.ts), newest first, without
 * the ones they reported. Only their own: another person's page never reaches the model or the card. Only of this place
 * (migrations/0037): a card from the other Worker on the same D1 would not open.
 */
export async function unseenOf(db: D1Database, personId: string, place = ''): Promise<Unseen[]> {
  const rows = (await db.prepare("SELECT p.id, p.title, p.subtitle, t.subject, p.color FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.made_by = ? AND p.place = ? AND p.hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.origin != 'share' AND p.id NOT IN (SELECT page_id FROM page_seen WHERE person_id = ?) AND p.id NOT IN (SELECT page_id FROM marks WHERE person_id = ? AND kind = 'report') ORDER BY p.made_at DESC, p.rowid DESC LIMIT 8").bind(personId, place, personId, personId).all<{ id: string; title: string; subtitle: string | null; subject: string; color: string }>()).results;
  return rows.map((r) => ({ id: r.id, title: r.title, subtitle: r.subtitle, tiffin: r.subject, color: r.color }));
}

/** How much of a page's data the curtain agent is handed: enough to answer from, not the whole of it. */
const OPEN_DATA = 2500;
/** How many characters of what the page itself says the agent is handed (its own title, its parts, its labels). */
const OPEN_WORDS = 500;
/**
 * What a page says in its own words: its text with scripts, styles and tags gone, whitespace closed, cut short. An agent
 * that could not read the page mistook the humidity animation in it for an animation the person had watched (12-14).
 */
export function wordsOf(html: string): string {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ').trim().slice(0, OPEN_WORDS);
}
/**
 * The page the person has open under the curtain, as plain text for the agent: its title, its tiffin, its own words and
 * what its data says. Only the person's own page, read here by its id; null for any other id, so what the app claims never
 * reaches the model (the page's data is outside material and is sent as such).
 */
export async function openedPage(env: PageEnv, personId: string, id: unknown): Promise<string | null> {
  if (!env.DB || typeof id !== 'string' || !new RegExp(`^${ID}$`).test(id)) return null;
  const r = await env.DB.prepare('SELECT p.title, p.subtitle, t.subject FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.id = ? AND p.made_by = ? AND p.place = ? AND p.disabled_at IS NULL AND p.deleted_at IS NULL').bind(id, personId, placeOf(env)).first<{ title: string; subtitle: string | null; subject: string }>();
  if (!r) return null;
  const data = env.R2 ? await dataOf(env.R2, id).catch(() => null) : null;
  // Its own words, read from the page as it plays: best effort, and never a reason for the turn to fail.
  const html = env.R2 && typeof env.R2.get === 'function' ? await env.R2.get(key(id, 'index.html')).then((o) => (o ? o.text() : '')).catch(() => '') : '';
  const words = html ? wordsOf(html) : '';
  return [`tiffin: ${r.subject}`, `page: ${r.title}${r.subtitle ? ` (${r.subtitle})` : ''}`, ...(words ? [`on it: ${words}`] : []), ...(data === null ? [] : [`data: ${JSON.stringify(data).slice(0, OPEN_DATA)}`])].join('\n');
}

/** The pages of one of the person's tiffins, newest first: what the agent looks at before adding one or updating one. */
/** A person's pages in one tiffin, newest first; given the secret, each with its live shared link (none once stopped). */
export async function pagesIn(db: D1Database, personId: string, trackId: string, place: InPlace, origin: string, links?: LinkEnv, most = 50): Promise<(Manifest & { stopped?: true })[]> {
  const rows = (await db.prepare('SELECT id, track_id, made_by, title, subtitle, cover, color, updated_at, feat, link_gen FROM pages WHERE track_id = ? AND made_by = ? AND place = COALESCE(?, place) AND disabled_at IS NULL AND deleted_at IS NULL AND origin != \'share\' ORDER BY made_at DESC, rowid DESC LIMIT ?').bind(trackId, personId, place, most).all<Row & { feat: string | null; link_gen: number }>()).results;
  return Promise.all(rows.map(async (r) => {
    const f = featRead(r.feat), k = links ? await linkKey(links, r.id, r.link_gen) : null;
    return { ...manifestOf(r, origin), ...(f?.cat ? { about: { cat: f.cat, ...(f.tags ? { tags: f.tags } : {}), ...(f.aud ? { aud: f.aud } : {}) } } : {}), ...(k ? { link: `${origin}/?p=${r.id}&k=${k}` } : links && r.link_gen < 1 ? { stopped: true as const } : {}) };
  }));
}

/**
 * Forgets the bundles of every page a person made, before their rows go (deleting the person deletes the rows, their
 * state and their alignment in D1; R2 keeps files until they are removed here).
 */
/** Every file of one page in R2, its versions of data and its translations with them. */
async function forgetFiles(r2: R2Bucket, id: string): Promise<void> {
  await dropNext(r2, id);
  for (const prefix of [`vers/${id}/`, `pages/${id}/`, printsOf(id), wordsAt(id)]) for (let cursor: string | undefined, more = true; more;) {
    const l = await r2.list({ prefix, ...(cursor ? { cursor } : {}) });
    if (l.objects.length) await r2.delete(l.objects.map((o) => o.key));
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
}

/**
 * A page erased whole: its files and versions, its marks, comments and views, its row, and its Lounge copy with it
 * (src/page/copy.ts). Only from the Trash (src/page/trash.ts): its owner's Delete forever, or the clock after 30 days.
 */
export async function erasePage(env: Required<Pick<PageEnv, 'DB' | 'R2'>>, personId: string, id: string): Promise<void> {
  await forgetGiven(env, 'page_id = ?1', id);
  await forgetFiles(env.R2, id);
  const copy = await copyIdOf(id);
  if (await env.DB.prepare('SELECT 1 FROM pages WHERE id = ? AND made_by = ? AND origin = ?').bind(copy, personId, SHARED).first()) {
    await forgetFiles(env.R2, copy);
    await env.DB.prepare('DELETE FROM pages WHERE id = ?').bind(copy).run();
  }
  await env.DB.batch([
    // What was said under its Lounge copy from before the two were one goes too.
    env.DB.prepare('DELETE FROM marks WHERE page_id IN (?, ?)').bind(id, copy),
    env.DB.prepare('DELETE FROM comments WHERE page_id IN (?, ?)').bind(id, copy),
    env.DB.prepare('DELETE FROM page_views WHERE page_id IN (?, ?)').bind(id, copy),
    env.DB.prepare('DELETE FROM own_opens WHERE page_id = ?').bind(id),
    env.DB.prepare('DELETE FROM page_versions WHERE page_id = ?').bind(id),
    env.DB.prepare('DELETE FROM rooms WHERE page_id = ?').bind(id),
    env.DB.prepare("DELETE FROM spend WHERE key = 'change:' || ?").bind(id),
    ...dropPrints(env.DB, '?', id),
    ...dropTerms(env.DB, '?', id),
    env.DB.prepare("DELETE FROM hermes_lines WHERE page_id = ? AND text = ''").bind(id),
    env.DB.prepare('DELETE FROM pages WHERE id = ?').bind(id),
    // A subject's first page gone, its next take stands first and the rest are takes of it (src/page/takes.ts).
    env.DB.prepare('UPDATE pages SET take_of = (SELECT id FROM pages q WHERE q.take_of = ?1 ORDER BY q.made_at, q.rowid LIMIT 1) WHERE take_of = ?1').bind(id),
    env.DB.prepare('UPDATE pages SET take_of = NULL WHERE take_of = id'),
  ]);
}

export async function forgetPages(env: Required<Pick<PageEnv, 'DB' | 'R2'>>, personId: string): Promise<number> {
  const ids = (await env.DB.prepare('SELECT id FROM pages WHERE made_by = ?').bind(personId).all<{ id: string }>()).results.map((r) => r.id);
  for (const id of ids) await forgetFiles(env.R2, id);
  // Who played their pages goes with the pages (src/page/views.ts), and so does every view they made of anyone's.
  await env.DB.batch([
    env.DB.prepare('DELETE FROM page_views WHERE page_id IN (SELECT id FROM pages WHERE made_by = ?) OR viewer = ?').bind(personId, personId),
    env.DB.prepare('DELETE FROM own_opens WHERE page_id IN (SELECT id FROM pages WHERE made_by = ?)').bind(personId),
    env.DB.prepare('DELETE FROM page_versions WHERE page_id IN (SELECT id FROM pages WHERE made_by = ?)').bind(personId),
    env.DB.prepare('DELETE FROM rooms WHERE page_id IN (SELECT id FROM pages WHERE made_by = ?)').bind(personId),
    env.DB.prepare("DELETE FROM spend WHERE key IN (SELECT 'change:' || id FROM pages WHERE made_by = ?)").bind(personId),
    ...dropPrints(env.DB, 'SELECT id FROM pages WHERE made_by = ?', personId),
    ...dropTerms(env.DB, 'SELECT id FROM pages WHERE made_by = ?', personId),
    env.DB.prepare('DELETE FROM pages WHERE made_by = ?').bind(personId),
  ]);
  return ids.length;
}

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export { placeOf };

/** A tiffin's place, for a page added to it from elsewhere (the keeper ticks on staging alone); one from before tracks.place (0064) is where its newest page is. */
export async function placeOfTrack(db: D1Database, trackId: string): Promise<string> {
  return (await db.prepare("SELECT COALESCE(NULLIF(t.place, ''), (SELECT p.place FROM pages p WHERE p.track_id = t.id ORDER BY p.made_at DESC, p.rowid DESC LIMIT 1), '') AS place FROM tracks t WHERE t.id = ?").bind(trackId).first<{ place: string }>())?.place ?? '';
}

/** Bytes already read, whole or in the one range asked for: Safari plays a film only from a server that answers them. */
function inRange(request: Request, bytes: Uint8Array, headers: Record<string, string>): Response {
  const size = bytes.length, h = { ...headers, 'accept-ranges': 'bytes' }, m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!m || (!m[1] && !m[2])) return new Response(bytes, { headers: h });
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { ...h, 'content-range': `bytes */${size}` } });
  return new Response(bytes.subarray(from, to + 1), { status: 206, headers: { ...h, 'content-range': `bytes ${from}-${to}/${size}` } });
}

/** For how long a file is kept whose address does not say which bytes it is. */
const SHORT_S = 600;
/** The page routes: playing a bundle and its files, and what the app asks about a page. Null for anything else. */
export async function pages(request: Request, env: PageEnv, get: Fetch = fetch): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname, method = request.method;
  // A file by assets/<path>, or by its bare path: a page made beside its files (an Explore work's video: 'loop.mp4', 12-21;
  // a built app's img/pic.jpg) names it so, and under <base href="/play/<id>/"> that asks for /play/<id>/<path>.
  const play = path.match(new RegExp(`^/play/(${ID})(?:/(.+))?$`));
  const api = path.match(new RegExp(`^/api/pages(?:/(${ID})(?:/(data|load|action|feedback|seen|meta|hide|lounge|pin|audit|share|link|view|details|line|words|export|live|versions(?:/\\d{1,9}/(?:picture|keep))?|changes|subscription|maintainer(?:\/trigger)?|change|restore|untrash|forever|remix|remixable|repo))?)?$`));
  const up = path.match(new RegExp(`^/api/pages/(${ID})/assets/(.+)$`));
  if (!play && !api && !up) return null;
  if (!env.DB || !env.R2) return play ? new Response('Not found', { status: 404 }) : json({ error: 'NOT_HERE' }, 404);
  const store = { ...env, DB: env.DB, R2: env.R2 };
  // A page made in another place on the same D1 (staging, hermes) is not here, for any route of it (migrations/0037).
  // Every method of every route, before anything of it is read: its owner in the other place gets the same nothing.
  const here = placeOf(env);
  const named = play?.[1] ?? up?.[1] ?? api?.[1];
  // A play reads this with the rest of what it asks (src/page/playing.ts).
  /** Who a page plays for: whoever may see it, the browser whose visit made it, and a draft's own frame (src/carried/visit.ts). */
  const sees = async (row: { id: string; made_by: string; lounge_at: number | null; link_gen: number }, viewer: string | null, k: string | null): Promise<boolean> => await canSee(store, row, viewer, k) || await madeHere(request, store.DB, row, null) || await framesDraft(store, row, k);
  const made = named && !play ? await env.DB.prepare('SELECT place FROM pages WHERE id = ?').bind(named).first<{ place: string }>() : null;
  if (made && made.place !== here) return json({ error: 'NOT_FOUND' }, 404);

  if (play) {
    const id = play[1]!, k = url.searchParams.get('k'), GONE = (): Response => new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
    // A page the house took down, one in the Trash and one of another place play nowhere, and none of their files is served (migrations/0032).
    const plays = (p: PlayNow | null): p is PlayNow => !!p && !p.gone && p.place === here;
    if (play[2] !== undefined) {
      // A page's files follow the page (src/page/link.ts): a Lounge page's are anyone's; any other page's are its owner's,
      // its live link's, or asked for under the files key the page plays with. Stopped or never shared, they are not there.
      const keyed = play[2].match(/^~([A-Za-z0-9_-]{22})\/(.+)$/);
      const opens = async (p: PlayNow): Promise<boolean> => !p.held && (keyed ? filesOpen(env, p, keyed[1]!) : await filesOpenToAll(env, p) || await linkOpens(env, p, k) || p.viewer === p.made_by || p.kept);
      // Read a moment ago with the page's html, that is enough to give a file; never enough to refuse one.
      const lately = playedLately(env.DB, id), known = plays(lately) && await opens(lately);
      const row = known ? lately : await playNow(env.DB, request, id);
      if (!plays(row) || (!known && !(await opens(row)))) return GONE();
      const open = await filesOpenToAll(env, row);
      // The stamp of the page's files, in its base (link.ts filesAt), only makes another address of another file.
      const asIs = keyed ? keyed[2]! : play[2], stamped = asIs.match(/^~v([0-9a-f]{10})\/(.+)$/);
      const plain = stamped ? stamped[2]! : asIs, apart = plain.match(NEXT_PATH), file = apart ? apart[2]! : plain;
      // A file of an earlier version, as its maker plays it beside the one now (`was`, below): by assets/<path> or its bare path, as above.
      const before = plain.match(/^~w(\d{1,9})\.([A-Za-z0-9_-]{22})\/(.+)$/);
      if (before) {
        const n = Number(before[1]), v = same(before[2]!, await wasKey(env, row, n) ?? '') ? await versionOf(env.DB, id, n) : null, name = fileOf(before[3]!), sha = v && name ? v.files[name] : undefined, now = sha ? await latest(env.DB, id) : null;
        const o = now && kindOf(name!) ? await bytesOf(env.R2, id, 'assets/' + name, sha!, now) : null;
        return o ? inRange(request, new Uint8Array(await o.arrayBuffer()), { 'content-type': kindOf(name!)!, 'cache-control': 'private, max-age=600', 'x-content-type-options': 'nosniff', 'content-security-policy': "sandbox; default-src 'none'", 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' }) : GONE();
      }
      // The picture its link carries (card.ts); where it cannot be made, its cover, by the same key.
      if (file === CARD_FILE) {
        if (!row.cover) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
        const card = await cardOf(store, id, row.cover);
        return card ? new Response(card, { headers: { 'content-type': 'image/jpeg', 'cache-control': open ? 'public, max-age=86400' : 'private, max-age=600', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'cross-origin' } })
          : new Response(null, { status: 302, headers: { location: `/play/${id}/assets/${row.cover}${url.search}`, 'cache-control': 'no-store' } });
      }
      // Its icon on a Home Screen (homescreen.ts); where it cannot be made, tiffin's.
      if (file === ICON_FILE) {
        const icon = row.cover ? await iconOf(store, id, row.cover) : null;
        return icon ? new Response(icon, { headers: { 'content-type': 'image/png', 'cache-control': open ? 'public, max-age=86400' : 'private, max-age=600', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'cross-origin' } })
          : new Response(null, { status: 302, headers: { location: '/icon-512.png', 'cache-control': 'no-store' } });
      }
      // Its moving cover (loop.ts), at an address of its own for each one made.
      if (file === LOOP_FILE) {
        const o = await env.R2.get(key(id, LOOP_FILE));
        return o ? new Response(await o.arrayBuffer(), { headers: { 'content-type': 'image/webp', 'cache-control': open ? 'public, max-age=86400' : 'private, max-age=600', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'cross-origin' } })
          : new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
      }
      // The page's html as its maker's agent may send it again (source.ts), as text: by the key that agent was given, in the Lounge too.
      if (file === SOURCE_FILE) {
        const want = await sourceKey(env, row);
        if (want === null || !same(url.searchParams.get('s') ?? '', want)) return GONE();
        const html = await sourceHtml(env.R2, id, apart?.[1] ?? null);
        return html === null ? new Response('Not found', { status: 404 }) : new Response(html, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "sandbox; default-src 'none'" } });
      }
      const type = kindOf(file);
      // Kept a year only at the address of the page's files as they are now, and never tiffin's own shot of it, which no stamp
      // tells: an old stamp may be the page's again (a revert), and must not hold what was there in between.
      const named = !apart && !!stamped && !houseShot(fileOf(file) ?? '') && stamped[1] === row.stamp;
      const keeps = (lasting: boolean, left = SHORT_S): string => (open && lasting ? 'public, max-age=31536000, immutable' : `${open ? 'public' : 'private'}, max-age=${left}`);
      // What the asker holds is what there is (the edge weakens an ETag where it compresses the file).
      const has = request.headers.get('if-none-match')?.split(',').map((t) => t.trim().replace(/^W\//, '')), holds = (etag: string | null): boolean => !!etag && !!has?.some((t) => t === etag || t === '*');
      // What anyone may have is given from the edge where one person had it already (edge.ts).
      const lightly = !apart && showsCover(request), wait = (env as { WAIT?: (p: Promise<unknown>) => void }).WAIT;
      const held = open && !apart && type ? edgeAt(url.origin, id, row.stamp, `${named ? 'named' : 'plain'}${lightly ? '-light' : ''}/${file}${url.search}`) : null;
      const near = held ? await heldFile(held, request) : null;
      if (near) {
        near.r.headers.set('cache-control', keeps(named, near.left));
        if (!holds(near.r.headers.get('etag'))) return near.r;
        await near.r.body?.cancel();
        return new Response(null, { status: 304, headers: near.r.headers });
      }
      // In ranges where asked: Safari plays a video only from a server that answers them.
      // A page that looks the same on every phone has one shot (dark.ts): it answers for both.
      const one = fileOf(file) === DARK_NAME && !(await env.R2.head(key(id, 'assets/' + DARK_NAME))) ? COVER_NAME : fileOf(file);
      // A file of a change its maker is shown; what the change does not hold is the page's (src/page/next.ts).
      const own = apart && one ? nextAsset(id, apart[1]!, one) : null;
      // tiffin's own shot of it in the tongue asked for (src/tongue/front.ts), where there is one.
      const hl = one === COVER_NAME && !apart ? tongueOf(url.searchParams.get('hl') ?? '') : null, put = hl && frontAt(id, hl);
      const at = own && await env.R2.head(own) ? own : put && await env.R2.head(put) ? put : key(id, 'assets/' + one), since = request.headers.get('if-range');
      let asked = request.headers.has('range');
      let o = type ? await env.R2.get(at, asked ? { range: request.headers } : {}) : null;
      // The rest of a file it holds a part of, and the file is another now: all of the new one, never the two joined.
      if (o && asked && since !== null && since !== o.httpEtag) { await o.body?.cancel(); asked = false; o = await env.R2.get(at); }
      if (!o || !('body' in o)) return new Response('Not found', { status: 404 });
      // Nor bytes put there after the stamp was read.
      const settled = !(o.uploaded && o.uploaded.getTime() >= row.at);
      const headers = new Headers({
        // Else a short while, then asked again by its ETag: a cover in a feed; a private page's file, in the asker's own browser, so a stopped link ends soon.
        'content-type': type!, 'cache-control': keeps(named && settled), ...(o.httpEtag ? { etag: o.httpEtag } : {}), 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes',
        // Opened by itself it runs nothing; a sandboxed page (no origin) may still read it as a font or a picture.
        'content-security-policy': "sandbox; default-src 'none'", 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin',
      });
      // Its cover, where the app shows it, in the light copy made of it (card.ts): the same address answers a work's own frame with the file as it was sent.
      const cover = !apart && one === row.cover && at === key(id, 'assets/' + one), heavy = cover && lightly && o.size >= LIGHT_FROM;
      let from = at;
      if (cover) {
        headers.set('vary', 'Sec-Fetch-Site, Accept');
        const light = lightly ? await lightOf({ ...store, WAIT: wait }, id, { etag: o.etag, size: o.size, type: type! }, at) : null;
        if (light) { await o.body.cancel(); o = light; from = `pages/${id}/${LIGHT_FILE}`; headers.set('content-type', 'image/webp'); headers.set('etag', light.httpEtag); headers.delete('accept-ranges'); }
      }
      // A cover whose light copy is still to make is not held: the next to ask has that.
      if (held && wait && settled && !(heavy && from === at)) wait(holdFile(held, env.R2, { key: from, etag: o.etag }, headers, named ? HOLD_S : SHORT_S).catch(() => undefined));
      if (holds(headers.get('etag'))) { await o.body.cancel(); return new Response(null, { status: 304, headers }); }
      const r = asked ? o.range as { offset?: number; length?: number; suffix?: number } | undefined : undefined;
      if (!r) return new Response(o.body, { headers });
      const first = r.suffix !== undefined ? Math.max(0, o.size - r.suffix) : r.offset ?? 0, length = r.suffix !== undefined ? o.size - first : r.length ?? o.size - first;
      headers.set('content-range', `bytes ${first}-${first + length - 1}/${o.size}`);
      return new Response(o.body, { status: 206, headers });
    }
    // A page in Mine plays for its owner, or by the link its owner shared (src/page/link.ts); one in the Lounge for anyone.
    // Its html, its data and its words in the asker's tongue are asked for beside what says whether it plays; nothing of them is given before that.
    const to = tongueOf(url.searchParams.get('hl') ?? ''), frames = request.headers.get('sec-fetch-dest') !== 'document';
    const early = frames ? bodyOf(env.R2, id) : null, dictionary = frames && to ? dictionaryOf(env.R2, id, to) : null;
    early?.catch(() => undefined); dictionary?.catch(() => undefined);
    const row = await playNow(env.DB, request, id);
    if (!plays(row)) return GONE();
    // Reported as endangering a child: nothing of it plays for anyone, its owner too, until a person decides (S10).
    if (row.held) return new Response(UNDER_REVIEW, { status: 451, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'" } });
    // The person at tiffin who is to say whether it plays opens it by itself, on their phone (src/page/checks.ts `view`).
    const review = url.searchParams.get('review'), eye = review !== null && review === row.view && row.checked === 'stuck';
    // A paired TV (src/tv/frame.ts) plays its person's Mine by its own frame key: the set carries no cookie.
    const tvf = await tvFrameViewer(env, url.searchParams.get('tvk'));
    const viewerId = row.viewer ?? (row.held ? null : tvf?.userId ?? null);
    if (!eye && !(await sees(row, viewerId, k))) return GONE();
    // A page plays inside the app only: opened by itself, it is sent to the app, which opens this page (?p=).
    if (!eye && !frames) return new Response(null, { status: 302, headers: { location: `${url.origin}/?p=${id}${k ? `&k=${encodeURIComponent(k)}` : ''}`, vary: 'Sec-Fetch-Dest' } });
    // Its maker sees a change that waits for its look; everyone else, the page as it was.
    const own = viewerId === row.made_by, asked = own ? url.searchParams.get('was') : null, was = asked ? await asItWas({ ...env, DB: env.DB, R2: env.R2 }, row, asked) : null;
    if (asked && !was) return GONE();
    const next = was ? was.next : eye ? (row.rests ? null : row.next) : own && row.next ? await shownOf(env.R2, id, { name: row.next, state: row.rests ? 'none' : row.checked ?? '' }, row.lounge_at !== null) : null;
    const [shown, given] = await Promise.all([
      playable({ DB: env.DB, R2: env.R2, DATASETS: env.DATASETS, VAULT_SECRET: env.VAULT_SECRET }, id, viewerId, await filesAt(store, row) + (was ? was.path : next ? `~n${next}/` : ''), next, row, was?.html, early),
      // In the tongue its viewer's device reads (`hl`, web/src/tongue.ts); a version its maker is shown is as they made it.
      was || next || eye ? null : wordsFor(env, row, viewerId, k, to, undefined, url.searchParams.get('here') === '1', dictionary),
    ]);
    if (!shown) return new Response('Not found', { status: 404 });
    // Only a paired TV's frame key lets a page be framed from the local package's file:// origin (a browser ignores that source).
    const headers = playHeaders(url.origin, { own: `${url.origin}/play/${id}/` }, { fileFrame: Boolean(tvf) && viewerId === tvf!.userId });
    headers.set('vary', 'Sec-Fetch-Dest, Cookie');
    headers.set('cache-control', 'no-cache, private');
    return new Response(given ? withTongue(shown.html, given) : shown.html, { headers });
  }

  if (up) {
    if (request.method !== 'PUT') return json({ error: 'NOT_FOUND' }, 404);
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const p = await personOf(request, env.DB);
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const row = await rowOf(env.DB, up[1]!, here);
    if (!row || row.made_by !== p.id) return json({ error: 'NOT_FOUND' }, 404);
    const type = kindOf(up[2]), file = fileOf(up[2]), size = Number(request.headers.get('content-length') ?? 0);
    if (!type) return json({ error: 'BAD_ASSET' }, 400);
    if (!request.body || !(size > 0)) return json({ error: 'BAD_ASSET' }, 400);
    // A file joins the change kept apart, where the page has one (src/page/next.ts), and what the page is with it is looked at anew.
    const id = up[1]!, apart = await nextOf(env.DB, id);
    const beside = apart ? await namesOf(env.R2, nextAsset(id, apart.name, '')) : [];
    if (await tooHeavy(env.R2, id, null, [...beside.map((f) => ({ name: f.path, size: f.bytes })), { name: file!, size }])) return json({ error: 'ASSET_TOO_BIG', fix: COMPRESS }, 413);
    const have = new Set([...(await namesOf(env.R2, key(id, 'assets/'))), ...beside].map((f) => f.path));
    if (have.size >= MAX_ASSETS && !have.has(file!)) return json({ error: 'BAD_ASSET' }, 400);
    const joins = async (name: string, body: Uint8Array | ReadableStream): Promise<Response> => {
      // One that waits for its owner's word goes on doing so, and is played with this file once they keep it; one on its way up is played with it first.
      if (apart?.yours) await keepLook(env.R2!, id, name, { looked: false, passed: !env.CSIDE, gates: null });
      else { await dropLook(env.R2!, id, name); await askCheck(env.DB!, id, { wait: PUT_S * 1000, next: name }); }
      await env.R2!.put(nextAsset(id, name, file!), body, { httpMetadata: { contentType: type } });
      if (!apart?.yours) await sendLook(env, id, PUT_S + 1);
      return json({ ok: true, held: true, url: `${env.APP_ORIGIN ?? url.origin}/play/${id}/assets/${file}` });
    };
    // A file a page reads as text (a script, a style, its data) is held to the same S1 hygiene and S3 purpose as one sent
    // with the page, so a page that passed its upload cannot be turned into a fake sign-in afterwards (red-team 12-21).
    // Pictures, sound, video and models stream through: none of them runs.
    if (TEXT_KINDS.has(type)) {
      if (size > MAX_TEXT_PUT) return json({ error: 'ASSET_TOO_BIG' }, 413);
      const bytes = new Uint8Array(await request.arrayBuffer());
      if (bytes.length > MAX_TEXT_PUT) return json({ error: 'ASSET_TOO_BIG' }, 413);
      const clean = hygiene('', [{ name: file!, bytes }]);
      if (clean.refuse.length) return json({ error: 'CHECK_FAILED', faults: clean.refuse }, 422);
      const script = /\.m?js$/i.test(file!);
      if (script) {
        const html = (await (await nextFile(env.R2, id, apart?.name ?? null, 'index.html'))?.text()) ?? '';
        const code = new TextDecoder().decode(bytes), meant = purpose(html, [code]);
        if (meant.length && (await appealed({ DB: env.DB, R2: env.R2 }, p.id, meant[0]!, html + '\n' + code, undefined)) !== 'allowed') return json({ error: 'CHECK_FAILED', faults: meant }, 422);
      }
      if (apart) return joins(apart.name, bytes);
      await reread({ ...env, DB: env.DB, R2: env.R2 }, id, { files: [{ name: file!, bytes }] });
      const prev = await current({ DB: env.DB, R2: env.R2 }, row);
      // A script of a work in the Lounge is a change of it, which waits for its look as any other does. Files put side by side join one.
      if (script && row.lounge_at !== null && env.LOOKS && env.CSIDE) {
        const name = (await shaOf([row.made_by, id, prev.version].join('\n'))).slice(0, 20), at = await Promise.all(['index.html', 'sent.html'].map(async (f) => (await (await env.R2!.get(key(id, f)))?.text()) ?? null));
        const change: Change = { title: row.title, subtitle: row.subtitle, cover: row.cover, color: row.color, by: 'person', message: null, coverGiven: !shotByTiffin(row.cover), b: {}, terms: {} };
        await putNext(env.R2, id, name, change, { html: at[0] ?? '', sent: at[1] ?? at[0] ?? '', data: null, assets: [] });
        return joins(name, bytes);
      }
      await keepBefore(env.R2, up[1]!, 'assets/' + file, prev.files[file!]);
      await env.R2.put(key(up[1]!, 'assets/' + file), bytes, { httpMetadata: { contentType: type } });
      await amend(env.DB, up[1]!, prev, file!, await shaOf(bytes));
      // What was found of a page whose script changed no longer holds.
      if (script) { await env.DB.prepare('UPDATE page_meta SET unchecked = 1 WHERE page_id = ?').bind(up[1]!).run(); await playedLater(env, up[1]!, PUT_S); }
      const found = contactNotice('', undefined, [{ name: file!, bytes }]);
      return json({ ok: true, url: `${env.APP_ORIGIN ?? url.origin}/play/${up[1]}/assets/${file}`, ...(found ? { notice: found } : {}) });
    }
    // A picture is read whole, to take out where it was taken; anything else streams through.
    let body: ReadableStream | Uint8Array = request.body;
    if (type.startsWith('image/')) { body = new Uint8Array(await request.arrayBuffer()); stripGps(body); }
    if (apart) return joins(apart.name, body);
    await reread({ ...env, DB: env.DB, R2: env.R2 }, id, { files: [{ name: file! }] });
    const prev = await current({ DB: env.DB, R2: env.R2 }, row);
    await keepBefore(env.R2, up[1]!, 'assets/' + file, prev.files[file!]);
    const put = await env.R2.put(key(up[1]!, 'assets/' + file), body, { httpMetadata: { contentType: type } });
    await amend(env.DB, up[1]!, prev, file!, put?.etag ? 'e:' + put.etag : 'e:' + Date.now());
    return json({ ok: true, url: `${env.APP_ORIGIN ?? url.origin}/play/${up[1]}/assets/${file}` });
  }
  const id = api![1], what = api![2];
  if (id && !what && method === 'GET') {
    const [row, viewer] = await Promise.all([rowOf(env.DB, id, here), personOf(request, env.DB)]);
    if (!row) return json({ error: 'NOT_FOUND' }, 404);
    // A link to a page that is not public says so (owner 12-18): the app tells the person, and never plays another page in its place.
    if (!(await canSee(store, row, viewer?.id ?? null, url.searchParams.get('k'))) && !(await madeHere(request, store.DB, row, url.searchParams.get('k')))) return json({ error: 'NOT_PUBLIC' }, 403);
    // Its maker, opening it by its address, is told which tiffin holds it, so the app opens it there (a page older than Mine brings).
    // Whoever it plays for (its owner, a shared link's key, the Lounge) is told how it stands on the stage (`look`, owner 12-13:
    // a copied link opened by someone else landed on another page). Whose it is, `own`, is told its maker alone.
    // Its tiffin's id goes with it, so a page opened by a shared link offers its chapters too (audit 2, P2-5); the chapters
    // list shows someone else only those sent to the Lounge (src/page/chapters.ts).
    // Who made it is told where it is already public, in the Lounge (loungePages): a link sent by itself names no one.
    // What it was made with is said to whoever it plays for, a copy's by its original.
    // Its owner is told too when they hid it from Mine (or an older hide took it out), so More offers it back.
    const [track, maker, madeWith, out, paid, slid] = await Promise.all([
      env.DB.prepare('SELECT subject FROM tracks WHERE id = ?').bind(row.track_id).first<{ subject: string }>(),
      row.lounge_at ? env.DB.prepare(`SELECT ${shownName('a')} AS name, ${shownPicture('a')} AS picture FROM people a WHERE a.id = ?`).bind(row.made_by).first<{ name: string | null; picture: string | null }>() : null,
      originalOf(env.DB, id).then((o) => madeWithOf(env.DB!, o)),
      viewer?.id === row.made_by ? env.DB.prepare('SELECT 1 FROM pages WHERE id = ? AND (mine_hidden_at IS NOT NULL OR hidden_at IS NOT NULL)').bind(id).first() : null,
      originalOf(env.DB, id).then((o) => paidFor(env.DB!, new Map([[id, [o]]]))),
      slidesFor(env.DB, [id]),
    ]);
    const look = { tiffin: track?.subject ?? row.title, tr: row.track_id, color: row.color, title: row.title, ...(row.subtitle ? { subtitle: row.subtitle } : {}), ...(maker?.name ? { maker: { name: maker.name, picture: maker.picture ?? '' } } : {}), ...(row.origin === 'person' ? { uploaded: true as const } : {}), ...(madeWith ? { madeWith } : {}), ...(paid.has(id) ? { paid: paid.get(id)! } : {}), ...(slid.has(id) ? { slides: slid.get(id)! } : {}), ...(isVisit(row.made_by) ? { draft: true as const } : {}) }, frame = await draftKey(store, row);
    // Its maker is told its name as they gave it; anyone else, in the tongue they ask in.
    const own = viewer?.id === row.made_by, seen = own ? look : (await inTongue(env.DB, [{ id, ...look }], tongueOf(url.searchParams.get('hl') ?? '')))[0]!;
    return json({ ...manifestOf(row, env.APP_ORIGIN ?? url.origin), ...(frame ? { key: frame } : {}), look: seen, ...(own ? { own: out ? { ...look, hidden: true } : look } : {}) });
  }
  // Live (src/page/live.ts): a page's moving values, for whoever it plays for, signed in or not.
  if (id && what === 'live' && method === 'GET') {
    const row = await rowOf(env.DB, id, here);
    const viewer = await personOf(request, env.DB);
    if (!row || !(await sees(row, viewer?.id ?? null, url.searchParams.get('k')))) return json({ error: 'NOT_FOUND' }, 404);
    return live({ ...env, DB: env.DB }, request, id, { get, owner: viewer?.id === row.made_by });
  }
  // The page's words in one tongue as far as they are made, for a page that plays and waits for them (web/src/tongue.ts).
  if (id && what === 'words' && method === 'GET') {
    const [row, viewer] = await Promise.all([rowOf(env.DB, id, here), personOf(request, env.DB)]), k = url.searchParams.get('k');
    if (!row || !(await sees(row, viewer?.id ?? null, k))) return json({ error: 'NOT_FOUND' }, 404);
    return json(await wordsFor(env, row, viewer?.id ?? null, k, tongueOf(url.searchParams.get('hl') ?? '')) ?? { words: {}, wait: false });
  }
  // A view, a page's Details and its line are for whoever it plays for, signed in or not (src/page/views.ts, line.ts).
  if (id && ((what === 'view' && method === 'POST') || ((what === 'details' || what === 'line') && method === 'GET'))) {
    if (method === 'POST' && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const k = url.searchParams.get('k');
    if (what !== 'view') {
      const [row, viewer] = await Promise.all([rowOf(env.DB, id, here), personOf(request, env.DB)]);
      return row && await sees(row, viewer?.id ?? null, k) ? json(what === 'line' ? await lineOf(store, id, viewer?.id ?? null) : await detailsOf(store, row, viewer?.id ?? null, loungeSince(env), Number(url.searchParams.get('v')) || 0)) : json({ error: 'NOT_FOUND' }, 404);
    }
    const row = await playNow(env.DB, request, id);
    if (!row || row.gone || row.held || row.place !== here || !(await sees(row, row.viewer, k))) return json({ error: 'NOT_FOUND' }, 404);
    // How long it held the phone's thread as it started (starts.ts), which is no view.
    const start = url.searchParams.get('start');
    if (start !== null) { const ms = startMs(start); if (ms !== null) await started(env.DB, id, ms); return json({ ok: ms !== null }); }
    // Its maker's own opening of it, told apart from a view (views.ts); of anyone else it is nothing.
    const own = url.searchParams.get('own');
    if (own) { if (row.viewer === row.made_by) await opened(env.DB, id, own === 'home'); return json({ ok: true }); }
    const visitor = row.viewer ? null : cookieOf(request, VISITOR) ?? newVisitor();
    await view(store, row, row.viewer ?? 'v:' + visitor, k);
    const r = json({ ok: true });
    if (visitor && !cookieOf(request, VISITOR)) r.headers.append('set-cookie', bake(VISITOR, visitor, 365 * 86_400));
    return r;
  }
  const writes = method !== 'GET';
  if (writes && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, env.DB);
  // P0-3 (audit 12-21): a page anyone may play (the Lounge, a live link's key) reads its data signed out too; 5 of the 8 Lounge
  // pages answered 401 to a signed-out visitor's load and action. Nothing is kept for nobody: the page hears that and goes on.
  if (!p && id && (what === 'load' && method === 'GET' || what === 'action' && method === 'POST')) {
    const row = await rowOf(env.DB, id, here);
    if (!row || !(await canSee(env, row, null, url.searchParams.get('k')))) return json({ error: 'NOT_FOUND' }, 404);
    return what === 'load' ? json({ data: await dataOf(env.R2, id), mine: null }) : json({ mine: null, kept: false });
  }
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  const body = writes ? await request.json().catch(() => undefined) : undefined;

  // Whether others may make spin-offs of their works that were in the Lounge before (src/page/door.ts): all of them in one press, here alone, by the app's own cookie.
  if (!id && url.searchParams.get('in') === 'spins') return json(method === 'GET' ? { left: await leftOf(env.DB, p.id, here) } : { ids: await turnAll(env.DB, p.id, here, plainObject(body) ? body.shut ?? null : null) });
  if (!id && method === 'POST') {
    const [out, status] = await publishPage(store, p.id, plainObject(body) ? body : {}, get);
    return json(out, status);
  }
  // The person's Trash (src/page/trash.ts): listed, brought back, or erased now. Only here, by the app's own cookie: no agent's
  // token reaches Delete forever.
  if (!id && method === 'GET' && url.searchParams.get('in') === 'trash') return json({ pages: await trashOf(store, p.id) });
  // What the person hid from Mine (D3), for Profile → Hidden to show again.
  if (!id && method === 'GET' && url.searchParams.get('in') === 'hidden') return json({ pages: await hiddenOf(env.DB, p.id, here) });
  // Templates (src/page/remix.ts): the starters tiffin picked, and one made the person's own.
  if (!id && method === 'GET' && url.searchParams.get('in') === 'starters') return json({ pages: await startersOf(env.DB, here) });
  if (!id) return json({ error: 'NOT_FOUND' }, 404);
  if (what === 'remix' && method === 'POST') { const [out, status] = await remixPage(store, p.id, id, get, url.searchParams.get('k')); return json(out, status); }
  // The maker says whether others may remix it (src/page/remix.ts).
  if (what === 'remixable' && method === 'POST') { const on = plainObject(body) && body.on === true; return (await allowRemix(env.DB, p.id, id, on)) ? json({ ok: true, on }) : json({ error: 'NOT_YOURS' }, 403); }
  // Its maker says where the code it is built from is kept (src/page/repo.ts).
  if (what === 'repo' && method === 'POST') { const t = termsOf({ repo: plainObject(body) ? body.repo ?? null : 0 }); return 'error' in t ? json(t, 400) : (await sayAlone(store, p.id, id, { repo: t.repo ?? null })) ? json({ repo: t.repo ?? null }) : json({ error: 'NOT_YOURS' }, 403); }
  if (what === 'untrash' && method === 'POST') { const [out, status] = await untrashPage(store, p.id, id); return json(out, status); }
  if (what === 'forever' && method === 'DELETE') { const [out, status] = await eraseTrashed(store, p.id, id); return json(out, status); }
  // The person fixes a page to look at again, or lets go of it (src/page/subscriptions.ts): anyone it plays for may.
  if (what === 'subscription' && method === 'POST') { const [out, status] = await subscribe({ ...env, DB: env.DB }, p.id, id, plainObject(body) ? body : {}); return json(out, status); }
  if (what === 'data' && method === 'PATCH') { const [out, status] = await patchData(store, p.id, id, body); return json(out, status); }
  const row = await rowOf(env.DB, id, here);
  if (!row) return json({ error: 'NOT_FOUND' }, 404);

  if (what === 'load' && method === 'GET') {
    if (!(await canSee(env, row, p.id, url.searchParams.get('k')))) return json({ error: 'NOT_FOUND' }, 404);
    return json({ data: freshFor(await dataFor(store, row, p.id), await seenOf(env.DB, id, p.id)), mine: await mineOf(env.DB, id, p.id) });
  }
  // The app says the page came on stage: what it holds now is what this person has seen.
  if (what === 'meta' && method === 'GET') {
    if (row.made_by !== p.id) return json({ error: 'NOT_YOURS' }, 403);
    const m = await metaOf(env.DB, p.id, id);
    // How it was made is shown to its owner; a model tiffin's own agent used is named to nobody (only a connected app's own report names one).
    return m ? json({ ...m, models: m.reported ? m.models : [], thinking: m.reported ? m.thinking : [] }) : json({ error: 'NOT_FOUND' }, 404);
  }
  // The owner has a kept page judged again by the five gates (src/page/audit.ts); nobody else may.
  if (what === 'audit' && method === 'POST') {
    if (row.made_by !== p.id) return json({ error: 'NOT_YOURS' }, 403);
    const out = await audit({ ...env, DB: env.DB, R2: env.R2 }, p.id, id);
    return 'error' in out ? json(out, out.error === 'NOT_FOUND' ? 404 : out.error === 'NO_EYES' ? 503 : 429) : json(out);
  }
  // The owner hides a page out of Mine, or shows it again; nobody else may.
  if (what === 'hide' && method === 'POST') {
    if (row.made_by !== p.id) return json({ error: 'NOT_YOURS' }, 403);
    // Out of Mine alone (D3): the Lounge and its link keep it. Shown again, it comes back whole, even from an older hide that took it out of everywhere.
    const hidden = !(plainObject(body) && body.hidden === false);
    await env.DB.prepare(hidden ? 'UPDATE pages SET mine_hidden_at = ? WHERE id = ?' : 'UPDATE pages SET mine_hidden_at = NULL, hidden_at = NULL WHERE id = ?').bind(...(hidden ? [Date.now(), id] : [id])).run();
    return json({ ok: true, hidden });
  }
  // A journal page is the person's alone (src/squirrel/page.ts): never sent to the Lounge, linked or shared.
  if ((what === 'share' || (what === 'link' && !(plainObject(body) && body.stop === true))) && method === 'POST' && row.origin === 'journal') return json({ error: 'SQUIRREL_PRIVATE' }, 409);
  // The owner sends a page to the Lounge, or takes it back; nobody else may (owner 12-13: what is published gathers there).
  if (what === 'lounge' && method === 'POST') {
    const on = !(plainObject(body) && body.on === false);
    const v = can({ kind: 'person', person: p.id }, 'lounge', row);
    if (!v.ok) return json({ error: v.error }, v.status);
    // Held on its way, it is let go on with what it had left (byitself.ts).
    if (on && plainObject(body) && body.by_itself === true) { const left = await goesOn(env, id); return left === null ? json({ error: 'NOT_HELD' }, 409) : json({ ok: true, lounge: 'goes', left }); }
    // It is played for everyone there once its look has passed, and goes by itself when it does (src/page/checks.ts).
    if (on) {
      await sends(env.DB, id).run();
      const went = await wishLounge(store, id), spins = went.lounge === 'no' ? null : await spinsAt(env.DB, id);
      return json({ ok: true, ...went, ...(spins === null ? {} : { spins }) });
    }
    await toLounge(env.DB, id, false);
    return json({ ok: true, lounge: 'out' });
  }
  // The maker pins one of their Lounge works to the top of their @name page, or lets it go (src/page/maker.ts); nobody else may.
  if (what === 'pin' && method === 'POST') {
    const on = !(plainObject(body) && body.on === false);
    const v = can({ kind: 'person', person: p.id }, 'pin', row);
    if (!v.ok) return json({ error: v.error }, v.status);
    await pinOf(env.DB, p.id, id, on);
    return json({ ok: true, pinned: on });
  }
  // The owner takes the page out as it was sent, whole (src/page/export.ts); nobody else may.
  if (what === 'export' && method === 'GET') {
    if (row.made_by !== p.id) return json({ error: 'NOT_YOURS' }, 403);
    const files = await sentFiles(env.R2, id);
    if (!files) return json({ error: 'NOT_FOUND' }, 404);
    return new Response(zip(files), { headers: { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${zipName(row.title)}"`, 'cache-control': 'no-store' } });
  }
  // The owner stops the page's link, opens it where it is closed, or gives a new one in its place (D4, src/page/link.ts); nobody else may.
  // `next` says what the link will be once it opens, and opens nothing: a phone copies or sends only in the press itself.
  if (what === 'link' && method === 'POST') {
    if (row.made_by !== p.id) return json({ error: 'NOT_YOURS' }, 403);
    const asks = plainObject(body) ? body : {}, live = row.link_gen > 0;
    if (asks.next === true) return json({ ok: true, key: await linkKey(env, id, live ? row.link_gen : Math.abs(row.link_gen) + 1) });
    const r = await env.DB.prepare(`UPDATE pages SET link_gen = ${asks.stop === true ? '-ABS(link_gen)' : asks.open === true ? 'CASE WHEN link_gen > 0 THEN link_gen ELSE ABS(link_gen) + 1 END' : 'ABS(link_gen) + 1'} WHERE id = ? RETURNING link_gen`).bind(id).first<{ link_gen: number }>();
    const gen = r?.link_gen ?? row.link_gen;
    return json({ ok: true, key: await linkKey(env, id, gen) });
  }
  // Share from Mine (src/page/copy.ts): the page's copy goes to the Lounge, and the link names the copy.
  // Its history (P0-2), its owner's alone: each version, who made it and how, and a line on what changed; and a way back.
  if (what === 'versions' && method === 'GET') {
    if (row.made_by !== p.id) return json({ error: 'NOT_YOURS' }, 403);
    return json({ versions: await historyOf(store, row) });
  }
  const one = what?.match(/^versions\/(\d+)\/(picture|keep)$/);
  if (one) {
    if (row.made_by !== p.id || row.origin === SHARED) return json({ error: 'NOT_YOURS' }, 403);
    if (one[2] === 'keep' && method === 'POST') return (await keepVersion(env.DB, id, Number(one[1]), plainObject(body) && body.on === true)) ? json({ ok: true }) : json({ error: 'NO_VERSION' }, 404);
    if (one[2] === 'picture' && method === 'GET') {
      const o = await (Number(one[1]) ? pictureOf(store, row, Number(one[1])) : heldPicture(store, row));
      if (!o) return json({ error: 'NOT_FOUND' }, 404);
      return pictureAnswer(o);
    }
  }
  // How it is kept alive in place, its owner's alone (src/page/maintainer.ts).
  if (what === 'maintainer' || what === 'maintainer/trigger') {
    if (row.made_by !== p.id || row.origin === SHARED) return json({ error: 'NOT_YOURS' }, 403);
    const [out, status] = await policy(store, p.id, row, what, method, plainObject(body) ? body : {}, get);
    return json(out, status);
  }
  // Every change, with its line (changes.ts): newer than `after`, newest first.
  if (what === 'changes' && method === 'GET') {
    if (row.made_by !== p.id) return json({ error: 'NOT_YOURS' }, 403);
    const n = (k: string, or: number): number => { const v = Number(url.searchParams.get(k) ?? or); return Number.isInteger(v) && v >= 0 ? v : or; };
    return json({ changes: await changesOf(env.DB, id, n('after', 0), n('limit', CHANGES_PER_READ)) });
  }
  // What the owner says of a change that waits for them (confirm.ts): keep it, undo it, bring it back. Nobody else may, and no app of theirs.
  if (what === 'change' && method === 'POST') {
    if (row.made_by !== p.id) return json({ error: 'NOT_YOURS' }, 403);
    if (plainObject(body) && body.do === 'only') { const [out, status] = await backToOwner(store, p.id, id, body); return json(out, status); }
    const [out, status] = await onChange(store, id, plainObject(body) ? body : {}, here);
    return json(out, status);
  }
  if (what === 'restore' && method === 'POST') {
    const n = plainObject(body) && Number.isInteger(body.version) ? body.version as number : 0;
    const note = plainObject(body) && typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 200) : null;
    // Its data alone, by its hash (GET /changes names it): the way back from a pipe's refill.
    if (plainObject(body) && body.version === undefined && typeof body.data_sha === 'string') { const [out, status] = await restoreData(store, p.id, id, body.data_sha, 'person', note); return json(out, status); }
    if (n < 1) return json({ error: 'BAD_VERSION' }, 400);
    const [out, status] = await revertPage(store, p.id, id, n, 'person', note);
    return json(out, status);
  }
  if (what === 'share' && method === 'POST') {
    if (row.made_by !== p.id) return json({ error: 'NOT_YOURS' }, 403);
    const [out, status] = await shareCopy(store, p.id, id);
    return json(out, status);
  }
  // Delete puts the page in the Trash for 30 days, its link and Lounge copy dark until it is brought back.
  if (!what && method === 'DELETE') { const [out, status] = await trashPage(store, p.id, id, 'person'); return json(out, status); }
  // What a person does on a page is kept only where it plays for them (src/page/link.ts playsFor); else it is not there.
  if ((what === 'seen' || what === 'action') && method === 'POST' && !(await playsFor({ ...env, DB: env.DB }, row, p.id, url.searchParams.get('k')))) return json({ error: 'NOT_FOUND' }, 404);
  if (what === 'seen' && method === 'POST') { await looked(env.DB, id, p.id, await dataFor(store, row, p.id)); await seenNow(env.DB, p.id, id); return json({ ok: true }); }
  if (what === 'action' && method === 'POST') {
    const out = await keepMine(env.DB, id, p.id, plainObject(body) ? body.set : undefined);
    return json(out, 'error' in out ? (out.error === 'BAD_ACTION' ? 400 : 413) : 200);
  }
  if (what === 'feedback' && method === 'POST') {
    const b = plainObject(body) ? body : {};
    const note = typeof b.note === 'string' ? b.note.trim() : '';
    if (!note || note.length > MAX_NOTE) return json({ error: 'BAD_NOTE' }, 400);
    const state = b.state === undefined ? null : JSON.stringify(b.state);
    if (state && state.length > MAX_STATE) return json({ error: 'STATE_TOO_BIG' }, 413);
    // What its person says joins the tiffin's alignment. Someone it was shared with is not aligning this tiffin.
    if (row.made_by !== p.id) return json({ error: 'NOT_YOURS' }, 403);
    await say(env.DB, row.track_id, 'person', note, id, state);
    return json({ ok: true });
  }
  return json({ error: 'NOT_FOUND' }, 404);
}
