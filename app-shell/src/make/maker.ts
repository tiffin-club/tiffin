import { personOf } from '../account/auth.js';
import { ask, RailDown, type Attached, type Rails } from '../model/ask.js';
import { filesOf, htmlOf, talkOf, titleOf } from '../model/talk.js';
import { publishPage, type PageEnv } from '../page/bundle.js';
import { SCRIPT_HOSTS } from '../play/serve.js';
import type { Part } from '../safety/outside.js';
import { railsOf, readSources, type KeepEnv } from '../keep/keeper.js';
import { align } from '../track/align.js';
import { CHARACTERS, CONTRACTS, type Character, type Fault } from '../track/character.js';
import { readSource, sourcesOf, type Fetch, type Source } from '../track/sources.js';
import { keepTrack, subjectOf } from '../track/track.js';

/*
 * tiffin's own agent making a tiffin in the app (owner 12-09: "인앱 에이전트로도 만들 수 있긴 해야합니다", and the first two
 * sorts, tracking and travel, made really well). It is the same work an AI app does over MCP, run by tiffin, in three
 * steps, each held by code:
 *
 * 1. Acquisition: sources are found, then proven. tiffin brings the ones it knows are sound (a news feed for a
 *    subject, the forecast for a place); the model may name more; each is read once by the source rules before it is
 *    agreed, so a made-up address never reaches the contract.
 * 2. Agreement: the upkeep (minimum) and the character are written down, so the keeper goes on from here.
 * 3. Making: the model makes the first page from what the sources said. It is checked like any agent's page; what
 *    fails goes back to it as faults, at most TRIES times. A page that would disappoint never lands.
 */
export interface MakeEnv extends PageEnv { DB?: D1Database; R2?: R2Bucket }
export interface Made { tiffin: string; page: string; appUrl: string; tries: number; sources: number }

export const TRIES = 3;

/** How a page is made: the same for every subject; each character's contract goes beside it in the material. */
export const MAKE = [
  'You are tiffin\'s curator, making the first page of a person\'s tiffin. A tiffin is a board of playable one-screen pages on one subject, kept up to date by tiffin from the sources in the material.',
  'The material holds the subject, its character ("character": what this sort of tiffin is for and the shape of its page data), what the person likes, today, and what each agreed source says now ("source 1"…).',
  'Make one page: a complete html document for a phone screen (height 100dvh, no scrolling, safe-area padding). It has two faces. The front plays: a motion graphic of about eight seconds that earns the open, driving window.tiffinTime(t, d) as it plays. The back (an element with class "face back", shown when body has class "turned") stays still and works like a small app on the subject: the facts, each with where it came from, and taps that do something.',
  'Everything that will change goes in the data, and the page reads it from window.__INITIAL_DATA__ on its first frame and draws only from it, so tiffin can keep it up without making the page again. Data follows the character\'s shape exactly.',
  'Every fact comes from the sources: name its address in "source". What is not in the sources is not known: leave it out rather than guess. "why" says in one sentence why it matters to this person.',
  'Links are full https addresses. Buttons call functions the page defines. No pictures from the web, no fonts but system ones, scripts only from ' + SCRIPT_HOSTS.join(', ') + '. Anything to buy or book says "sponsored": true or false.',
  'When "faults" is in the material, your last page was refused for them: make it again with every one fixed.',
  'Answer with JSON only: {"title":"…","subtitle":"…","html":"<!doctype html>…","data":{…}}.',
].join('\n');

/** What the model may add to the sources tiffin brings, before they are proven. */
export const FIND = [
  'You find sources for a tiffin: places on the web that tiffin can read again and again to keep it up to date.',
  'The material holds the subject and its character. Name up to four public sources you know exist and are about the subject: RSS or Atom feeds first, public JSON APIs that need no key second, html pages last.',
  'Only addresses you are sure of. Never make one up: each is read before it is used, and one that does not answer is dropped.',
  'Answer with JSON only: {"sources":[{"kind":"feed"|"api"|"page","url":"https://…","gives":["what it gives"]}]}.',
].join('\n');

/** A place, as Open-Meteo's geocoder finds it (no key). */
export async function placeNamed(name: string, get: Fetch): Promise<{ name: string; lat: number; lon: number; country: string } | null> {
  const r = await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&format=json`, { headers: { accept: 'application/json' } }).catch(() => null);
  const hit = r?.ok ? ((await r.json().catch(() => null)) as { results?: { name: string; latitude: number; longitude: number; country?: string }[] } | null)?.results?.[0] : null;
  return hit ? { name: hit.name, lat: hit.latitude, lon: hit.longitude, country: hit.country ?? '' } : null;
}

/** The sources tiffin knows are sound for a subject: a news feed for tracking, the forecast for a travel place. */
export function knownSources(character: Character, subject: string, at: { lat: number; lon: number } | null, lang = 'en'): Source[] {
  if (character === 'travel') {
    if (!at) return [];
    return [{ kind: 'api', url: `https://api.open-meteo.com/v1/forecast?latitude=${at.lat.toFixed(2)}&longitude=${at.lon.toFixed(2)}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`, gives: ['the week\'s forecast'], pick: ['daily.time', 'daily.weather_code', 'daily.temperature_2m_max', 'daily.temperature_2m_min', 'daily.precipitation_probability_max'] }];
  }
  return [{ kind: 'feed', url: `https://news.google.com/rss/search?q=${encodeURIComponent(subject)}&hl=${encodeURIComponent(lang)}`, gives: ['news on ' + subject.slice(0, 40)] }];
}

const parse = <T>(text: string): T | null => { try { return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '')) as T; } catch { return null; } };

/**
 * Finds a tiffin's sources and proves each one: tiffin's own first, then what the model names, kept only when it
 * answers by the source rules. Null when what is left cannot keep this character.
 */
export async function findSources(character: Character, subject: string, at: { lat: number; lon: number } | null, rails: Rails, get: Fetch, lang = 'en'): Promise<Source[] | null> {
  const known = knownSources(character, subject, at, lang);
  let named: unknown[] = [];
  try {
    const a = await ask(rails, { tier: 'data', system: FIND, user: [{ name: 'subject', text: subject }, { name: 'character', text: CONTRACTS[character].is }], maxTokens: 2000, json: true });
    named = parse<{ sources?: unknown[] }>(a.text)?.sources ?? [];
  } catch { /* tiffin's own sources still stand */ }
  const proven: Source[] = [];
  for (const raw of [...known, ...(Array.isArray(named) ? named.slice(0, 4) : [])]) {
    const s = sourcesOf([raw]);
    if ('error' in s || !s[0] || proven.some((p) => p.url === s[0]!.url)) continue;
    const r = await readSource(s[0], {}, get);
    if (r.text) proven.push(s[0]);
    if (proven.length === 5) break;
  }
  const ok = sourcesOf(proven);
  if ('error' in ok) {
    // Too many pages: keep the structured ones and the first two pages.
    const trimmed = [...proven.filter((s) => s.kind !== 'page'), ...proven.filter((s) => s.kind === 'page').slice(0, 2)];
    return CONTRACTS[character].needs.some((k) => trimmed.some((s) => s.kind === k)) ? trimmed : null;
  }
  return CONTRACTS[character].needs.some((k) => ok.some((s) => s.kind === k)) ? ok : null;
}

/** Makes a tiffin of one character for a person, in the app: its sources, its upkeep, its first page. */
export async function makeTiffin(env: Required<Pick<MakeEnv, 'DB' | 'R2'>> & MakeEnv, person: { id: string; topics: string[] }, b: { subject: string; character: Character; lang?: string }, rails: Rails, get: Fetch, now = Date.now()): Promise<Made | { error: string; faults?: Fault[] }> {
  const db = env.DB;
  const [tracked] = await keepTrack(db, person.id, { subject: b.subject });
  if ('error' in tracked) return tracked;
  const place = b.character === 'travel' ? await placeNamed(b.subject, get) : null;
  if (b.character === 'travel' && !place) return { error: 'NO_PLACE' };
  const sources = await findSources(b.character, b.subject, place, rails, get, b.lang);
  if (!sources) return { error: 'NO_SOURCES' };

  const t = await align(db, person.id, { subject: b.subject, cadence: 'daily', upkeep: {
    grows: 'one', watch: [b.subject], character: b.character, sources,
    note: b.character === 'travel' ? `A guide to ${place!.name} kept to the week's weather and what is on.` : `What moved in ${b.subject}, from the agreed sources, and why it matters.`,
  } });
  if ('error' in t || !t.upkeep) return { error: 'error' in t ? t.error : 'BAD_UPKEEP' };
  const { read, seen } = await readSources(db, { id: t.id, upkeep: t.upkeep }, get, now);
  const parts: Part[] = [
    { name: 'subject', text: b.subject + (place ? ` (${place.name}, ${place.country}; lat ${place.lat.toFixed(2)}, lon ${place.lon.toFixed(2)})` : '') },
    { name: 'character', text: `${b.character}: ${CONTRACTS[b.character].is}\nPage data: ${CONTRACTS[b.character].data}` },
    { name: 'likes', text: person.topics.join(', ') || 'not told yet' },
    { name: 'today', text: new Date(now).toISOString().slice(0, 10) },
    ...read.map((r, i) => ({ name: `source ${i + 1}`, text: `${r.source.kind} ${r.source.url} (gives ${r.source.gives.join(', ')})\n${r.text ?? '(did not answer now)'}` })),
  ];
  let faults: Fault[] = [];
  for (let tries = 1; tries <= TRIES; tries++) {
    const a = await ask(rails, { tier: 'top', system: MAKE, user: faults.length ? [...parts, { name: 'faults', text: JSON.stringify(faults) }] : parts, own: ['likes'], maxTokens: 32_000, json: true });
    const p = parse<{ title?: unknown; subtitle?: unknown; html?: unknown; data?: unknown }>(a.text);
    if (!p || typeof p.html !== 'string') { faults = [{ code: 'SHALLOW', at: 'answer', says: 'answer with the JSON asked for, html included' }]; continue; }
    const [out] = await publishPage(env, person.id, { tiffin: t.id, title: p.title, subtitle: p.subtitle ?? null, html: p.html, data: p.data ?? null }, get, 'tiffin');
    if (!('error' in out)) {
      await db.prepare('UPDATE tracks SET seen = ? WHERE id = ?').bind(JSON.stringify(seen), t.id).run();
      return { tiffin: t.id, page: out.id, appUrl: out.appUrl, tries, sources: sources.length };
    }
    if (!out.faults) return { error: out.error };
    faults = out.faults;
  }
  return { error: 'CHECK_FAILED', faults };
}

/** How a page is made from what the person gave: photos, documents and their words. */
export const MAKE_PAGE = [
  'You are tiffin\'s curator, making a page for a person from what they gave you: their words ("talk") and the photos or documents that come with this call. It goes into their own tiffin ("tiffin": its subject).',
  'Make one page: a complete html document for a phone screen (height 100dvh, no scrolling, safe-area padding). It has two faces. The front plays: a motion graphic of about eight seconds that earns the open, driving window.tiffinTime(t, d) as it plays. The back (an element with class "face back", shown when body has class "turned") stays still and works like a small app on what they gave.',
  'Their photos are the page\'s own files: show them as the names in "photos" say (such as assets/photo-1.jpg), and no other picture. Use what the photos and documents show and what they said; make nothing up.',
  'What will change goes in the data, read from window.__INITIAL_DATA__ on the first frame. Links are full https addresses; buttons call functions the page defines; scripts only from ' + SCRIPT_HOSTS.join(', ') + '.',
  'When "faults" is in the material, your last page was refused for them: make it again with every one fixed.',
  'Answer with JSON only: {"title":"…","subtitle":"…","html":"<!doctype html>…","data":{…}}.',
].join('\n');

/**
 * A page the person asked for in the talk, into the tiffin they named (owner 12-09: an album page made elsewhere could
 * not be made in the app, which made the in-app agent useless). An html page they attached becomes the page as it is,
 * its inline pictures taken out into files, and no model reads it. Otherwise the model makes one from their photos,
 * documents and words; their photos become its files. Either way it passes the checks every page passes.
 */
export async function makePage(env: Required<Pick<MakeEnv, 'DB' | 'R2'>> & MakeEnv, person: { id: string }, b: { subject: string; talk: string; files: Attached[] }, rails: Rails, get: Fetch): Promise<Made | { error: string; faults?: Fault[] }> {
  const own = b.files.find((f) => f.type === 'text/html');
  if (own) {
    const html = htmlOf(own.data);
    const [out] = await publishPage(env, person.id, { subject: b.subject, title: titleOf(html) || (own.name ?? '').replace(/\.html?$/i, '').slice(0, 80) || b.subject, html }, get, 'tiffin');
    return 'error' in out ? out : { tiffin: out.tiffin, page: out.id, appUrl: out.appUrl, tries: 1, sources: 0 };
  }
  const photos = b.files.filter((f) => f.type.startsWith('image/')).map((f, i) => ({ name: `photo-${i + 1}.${f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : f.type === 'image/gif' ? 'gif' : 'jpg'}`, base64: f.data }));
  const parts: Part[] = [
    { name: 'tiffin', text: b.subject },
    { name: 'talk', text: b.talk },
    { name: 'photos', text: photos.length ? photos.map((p) => 'assets/' + p.name).join(', ') : '(none)' },
  ];
  let faults: Fault[] = [];
  for (let tries = 1; tries <= TRIES; tries++) {
    const a = await ask(rails, { tier: 'top', system: MAKE_PAGE, user: faults.length ? [...parts, { name: 'faults', text: JSON.stringify(faults) }] : parts, own: ['talk'], maxTokens: 32_000, json: true, ...(b.files.length ? { files: b.files } : {}) });
    const p = parse<{ title?: unknown; subtitle?: unknown; html?: unknown; data?: unknown }>(a.text);
    if (!p || typeof p.html !== 'string') { faults = [{ code: 'SHALLOW', at: 'answer', says: 'answer with the JSON asked for, html included' }]; continue; }
    const [out] = await publishPage(env, person.id, { subject: b.subject, title: p.title, subtitle: p.subtitle ?? null, html: p.html, data: p.data ?? null, assets: photos, ...(photos[0] ? { cover: photos[0].name } : {}) }, get, 'tiffin');
    if (!('error' in out)) return { tiffin: out.tiffin, page: out.id, appUrl: out.appUrl, tries, sources: 0 };
    if (!out.faults) return { error: out.error };
    faults = out.faults;
  }
  return { error: 'CHECK_FAILED', faults };
}

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** POST /api/make {subject, character}: the in-app agent makes a tiffin for the signed-in person. Null for anything else. */
export async function make(request: Request, env: MakeEnv & KeepEnv, deps: { rails?: (person: string) => Rails | Promise<Rails>; get?: Fetch } = {}): Promise<Response | null> {
  if (new URL(request.url).pathname !== '/api/make') return null;
  if (request.method !== 'POST') return json({ error: 'NOT_FOUND' }, 404);
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  if (!env.DB || !env.R2) return json({ error: 'NOT_HERE' }, 404);
  const p = await personOf(request, env.DB);
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  const b = (await request.json().catch(() => ({}))) as { subject?: unknown; character?: unknown };
  const subject = subjectOf(b.subject);
  if (!subject) return json({ error: 'BAD_SUBJECT' }, 400);
  const page = b.character === 'page';
  if (!page && !CHARACTERS.includes(b.character as Character)) return json({ error: 'BAD_CHARACTER' }, 400);
  const files = filesOf(b);
  if (!files) return json({ error: 'FILE_REFUSED' }, 400);
  const lang = (request.headers.get('accept-language') ?? 'en').split(',')[0]!.trim().slice(0, 12) || 'en';
  try {
    const rails = await (deps.rails ?? ((id) => railsOf(env, id)))(p.id), at = { ...env, DB: env.DB, R2: env.R2 };
    const out = page
      ? await makePage(at, p, { subject, talk: talkOf(b) ?? '', files }, rails, deps.get ?? fetch)
      : await makeTiffin({ ...env, DB: env.DB, R2: env.R2 }, p, { subject, character: b.character as Character, lang }, rails, deps.get ?? fetch);
    return 'error' in out ? json(out, out.error === 'CHECK_FAILED' || out.error === 'BAD_HTML' || out.error === 'NO_SOURCES' || out.error === 'NO_PLACE' ? 422 : 400) : json(out);
  } catch (e) {
    const why = e instanceof RailDown ? (e.code === 'NO_RAIL' ? 'MODEL_OFF' : e.code) : 'MODEL_FAILED';
    return json({ error: why }, /LIMIT|FULL|BUSY/.test(why) ? 429 : why === 'MODEL_OFF' ? 503 : 502);
  }
}
