import { ask, type Heard, type Rails } from '../model/ask.js';
import { publishPage, type PageEnv } from '../page/bundle.js';
import { placeOf } from '../page/place.js';
import { SCRIPT_HOSTS } from '../play/serve.js';
import { FONTS_NOTE } from '../play/fonts.js';
import { KIT_NOTE } from '../play/microkit.js';
import { SOUND_NOTE } from '../sound/catalog.js';
import type { Part } from '../safety/outside.js';
import type { Step } from '../run/runs.js';
import { align } from '../track/align.js';
import { CHARACTERS, CONTRACTS, FRESH, dataFaults, type Character, type Fault } from '../track/character.js';
import { readSource, sourcesOf, type Fetch, type Source } from '../track/sources.js';
import { WEATHER_UA } from '../weather/weather.js';
import { keepTrack } from '../track/track.js';
import { capture, type CSideEnv } from './capture.js';
import { REFERENCE } from './reference.js';
import { STAGE } from './stage.js';
import { PLAY, ROW } from './safe.js';
import { BOUNDARY } from './boundary.js';
import { FRAME, SCRIM } from './frame.js';
import { dataSoFar, itemsOf } from './early.js';
import { briefPage } from './brief.js';
import { inspect } from './inspect.js';
import { briefKitOf, readKit } from './briefkit.js';
import { linesOf, pickEvents, toOpen, type Event } from './pick.js';
import { readArticles, sitesToSee } from './see.js';

/*
 * tiffin's own agent making a tiffin in the app ("인앱 에이전트로도 만들 수 있긴 해야합니다", and the first two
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
export interface MakeEnv extends PageEnv, CSideEnv { DB?: D1Database; R2?: R2Bucket }
export interface Made { tiffin: string; page: string; appUrl: string; tries: number; sources: number }

export const TRIES = 3;

/** How a page is made: the same for every subject; each character's contract goes beside it in the material. */
export const MAKE = [
  'You are tiffin\'s curator, making the first page of a person\'s tiffin. A tiffin is a board of playable one-screen pages on one subject, kept up to date by tiffin from the sources in the material.',
  'The material holds the subject, its character ("character": what this sort of tiffin is for and the shape of its page data), what the person likes, today, and what each agreed source says now ("source 1"…).',
  'It may hold "events": today\'s headlines grouped by the event they report, strongest first, by tiffin\'s desk editor. One event is one item, however many outlets carried it; an event left out of "events" is not on the page.',
  'It may also hold what was seen when the articles and pages the sources point to were opened in a browser ("seen 1"…), and the photographs captured there ("pictures": each file, what it shows, where from). Read what was seen for depth: the numbers, names, dates and reasons a headline leaves out. A fact from a seen page is cited by the source address it was reached from. Say only what the article says; what you read into it is yours and is said as such.',
  'Make one page: a complete html document for a phone screen (height 100dvh, no scrolling, safe-area padding). It has two faces. The front plays: a motion graphic of about eight seconds that earns the open, driving window.tiffinTime(t, d) as it plays. The back (an element with class "face back", shown when body has class "turned") stays still and works like a small app on the subject: the facts, each with where it came from, and taps that do something.',
  'Keep side margins; only backgrounds run edge to edge. Nothing scrolls: html and body hide overflow.',
  ROW,
  PLAY,
  BOUNDARY,
  FRAME,
  SCRIM,
  STAGE,
  'Everything that will change goes in the data, and the page reads it from window.__INITIAL_DATA__ on its first frame and draws only from it, so tiffin can keep it up without making the page again. Data follows the character\'s shape exactly.',
  'Every fact comes from the sources: name its address in "source". What is not in the sources is not known: leave it out rather than guess. "why" says in one sentence why it matters to this person.',
  'Links are full https addresses. Buttons call functions the page defines. Photographs only from "pictures", by their names (such as assets/web-1.jpg), large, as the page\'s main material where they carry the story, and say what each shows; never link, draw or invent a photograph you were not given. Fonts: ' + FONTS_NOTE + '; no other. Scripts only from ' + SCRIPT_HOSTS.join(', ') + '. ' + KIT_NOTE + '. ' + SOUND_NOTE + ' Anything to buy or book says "sponsored": true or false.',
  'When "faults" is in the material, your last page was refused for them: make it again with every one fixed.',
  REFERENCE,
  'Answer with JSON only, its keys in this order: {"data":{…},"title":"…","subtitle":"…","html":"<!doctype html>…"}. Write "data" first and whole: the person sees its items while the page is still being written, and the page draws from that same data.',
].join('\n');

/**
 * How a tracking tiffin's page is written: tiffin draws it (src/make/brief.ts), so the model writes only what it found,
 * as a desk writer would: the change first, what was reported apart from what it may mean, nothing the material does
 * not hold (a commodity-memory plant was written up as "the memory under AI chips").
 */
export const BRIEF = [
  'You are tiffin\'s desk writer. You write today\'s brief of a tiffin someone follows every day. tiffin draws the page; you write its data, in the language of the subject.',
  'The material holds the subject, its character (the shape of the page data), what the person likes, today, what each agreed source says now ("source 1"…), today\'s events grouped and ranked by the desk editor ("events"), the articles opened for them ("seen 1"…), and, when there was one, the last page\'s data ("previous").',
  'lede: today\'s main change in one plain sentence, as reported: who did what. context: two sentences on what is going on, from what was read. parts: the subject\'s parts in the order they connect (for a supply chain, its stages), 3 to 8, short names; each item\'s area is one of them.',
  'One item per event, in the desk\'s order and weight; leave out an event the articles show is not about the subject. title says what happened. source is the address of the article read for it, or of its first headline; also holds the other headlines\' addresses for the same event.',
  'context and facts say only what the article says: the numbers, names, places and dates it gives, as it gives them, with who said so when it is a source\'s claim. An event whose article was not read gets its headline\'s words and no more. Never join an event to something the article does not name (no AI, HBM or any other link it does not make).',
  'why says what it may mean for someone following the subject. sure is true only when the article itself says so, with whom it is from; otherwise it is your reading and sure is false. No praise, no hype, no adjectives the article does not use.',
  'since: with "previous", say in one or two sentences what is new, what went on and what fell away since that page; without it, exactly "first". asOf is today.',
  'kit: when the material has no "kit", write data.kit, the look of this subject: ground, surface, ink, accent, accentSoft as #RRGGBB (the subject\'s own official colors where it has them), fontDisplay (a typeface name), badgeLabel (one to four characters that stand for it), crestUrl null. ink must read on ground (contrast 4.5 or more). When the material has "kit", leave kit out: it is kept.',
  'opening (optional): the page opens with 2.5 to 3.5 seconds of motion that you choreograph for this subject and its mood, as layers on a timeline: {"dur":3.2,"layers":[{"kind":"text","text":"subject"|"lede"|"up to 40 characters","split":"char|word|line|none","stagger":0.05,"size":0.1,"font":"display|sans|serif","color":"ink|accent|soft|ground|#RRGGBB","keys":[[seconds,{"x":0.5,"y":0.5,"s":1,"r":0,"o":1},"out"|[x1,y1,x2,y2]]]},{"kind":"shape","shape":"rect|circle|line","w":0.2,"h":0.2,"color":"accent","keys":[…]},{"kind":"path","d":"absolute M L C Q Z commands","draw":[from,to],"stroke":"accent","width":4,"w":0.8,"keys":[…]},{"kind":"sweep","angle":20,"width":0.3,"color":"accent","keys":[…]}]}, at most 12 layers, x and y as fractions of the screen, keys in seconds. Leave it out and tiffin plays a default. For a motion layers cannot say, write {"dur":3.2,"code":"…"} instead: the body of function (ctx, t, W, H, th, M), drawing on a Canvas 2D context at time t in seconds over th.ground (th has ground, ink, accent; M has ease.out, bez(x1,y1,x2,y2), span, track, clamp). Draw only as a function of t: keep nothing between frames and use no random numbers. It runs apart from the page, with no network; if it throws, tiffin plays the layers or the default.',
  'When "faults" is in the material, your last answer was refused for them: write it again with every one fixed.',
  'Answer with JSON only, "data" first and whole: {"data":{…},"title":"the subject, short","subtitle":"today\'s change, a few words"}. The person sees its items while you finish.',
].join('\n');

/** What the model may add to the sources tiffin brings, before they are proven. */
export const FIND = [
  'You find sources for a tiffin: places on the web that tiffin can read again and again to keep it up to date.',
  'The material holds the subject and its character. Name up to four public sources you know exist and are about the subject: RSS or Atom feeds first, public JSON APIs that need no key second, html pages last.',
  'Only addresses you are sure of. Never make one up: each is read before it is used, and one that does not answer is dropped.',
  'Answer with JSON only: {"sources":[{"kind":"feed"|"api"|"page","url":"https://…","gives":["what it gives"]}]}.',
].join('\n');

/** A place, as OpenStreetMap's Nominatim finds it (no key, ODbL — the same geocoder the weather page uses). */
export async function placeNamed(name: string, get: Fetch, lang = 'en'): Promise<{ name: string; lat: number; lon: number; country: string } | null> {
  // The language the person talks in: the geocoder finds "리스본" only when asked in Korean.
  const language = lang.toLowerCase().slice(0, 2).replace(/[^a-z]/g, '') || 'en';
  const params = new URLSearchParams({ format: 'jsonv2', q: name, limit: '1', addressdetails: '1', 'accept-language': language });
  // workerd accepts only 'follow' or 'manual' (it throws on 'error'): ask for 'manual' and refuse a 3xx below, never following it.
  const r = await get(`https://nominatim.openstreetmap.org/search?${params}`, { headers: { accept: 'application/json', 'user-agent': WEATHER_UA }, redirect: 'manual' }).catch(() => null);
  const redirected = r !== null && r.status >= 300 && r.status < 400;
  if (redirected) await r.body?.cancel().catch(() => undefined);
  const hit = r?.ok && !redirected ? ((await r.json().catch(() => null)) as { name?: string; display_name?: string; lat?: string; lon?: string; address?: { country?: string; country_code?: string } }[] | null)?.[0] : null;
  const lat = Number(hit?.lat), lon = Number(hit?.lon);
  if (!hit || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { name: hit.name || String(hit.display_name ?? '').split(',')[0] || name, lat, lon, country: hit.address?.country ?? hit.address?.country_code ?? '' };
}

/**
 * The sources tiffin knows are sound for a subject: news feeds for tracking, the forecast for a travel place. Google
 * News links are script redirects Google answers with a robot check; Bing's carry the article itself.
 */
export function knownSources(character: Character, subject: string, at: { lat: number; lon: number } | null, lang = 'en'): Source[] {
  if (character === 'travel') {
    if (!at) return [];
    // MET Norway Locationforecast 2.0 (CC BY 4.0 / NLOD): the place now, its next six hours' high and low, and the next days.
    return [{
      kind: 'api', url: `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${at.lat.toFixed(2)}&lon=${at.lon.toFixed(2)}`, gives: ['the week\'s forecast'],
      pick: [
        'properties.timeseries.0.time', 'properties.timeseries.0.data.instant.details.air_temperature',
        'properties.timeseries.0.data.next_6_hours.summary.symbol_code', 'properties.timeseries.0.data.next_6_hours.details.air_temperature_max', 'properties.timeseries.0.data.next_6_hours.details.air_temperature_min',
        'properties.timeseries.12.data.instant.details.air_temperature', 'properties.timeseries.24.data.instant.details.air_temperature',
        'properties.timeseries.36.data.instant.details.air_temperature', 'properties.timeseries.48.data.instant.details.air_temperature', 'properties.timeseries.72.data.instant.details.air_temperature',
      ],
    }];
  }
  const q = encodeURIComponent(subject), gives = ['news on ' + subject.slice(0, 40)];
  return [
    { kind: 'feed', url: `https://news.google.com/rss/search?q=${q}&hl=${encodeURIComponent(lang)}`, gives },
    { kind: 'feed', url: `https://www.bing.com/news/search?q=${q}&format=rss&setlang=${encodeURIComponent(lang)}`, gives },
  ];
}

const parse = <T>(text: string): T | null => { try { return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '')) as T; } catch { return null; } };

/**
 * Finds a tiffin's sources and proves each one: tiffin's own first, then what the model names, kept only when it
 * answers by the source rules. Null when what is left cannot keep this character.
 */
export async function findSources(character: Character, subject: string, at: { lat: number; lon: number } | null, rails: Rails, get: Fetch, lang = 'en'): Promise<Source[] | null> {
  const known = knownSources(character, subject, at, lang);
  // What tiffin brings is read while the model names more, and what the model names is read all at once: the wait is
  // the slowest of them, not their sum (each read has its own time limit, READ_MS in src/track/sources.ts).
  const taken = new Set<string>();
  const candidates = (raw: readonly unknown[], own: boolean): { s: Source; own: boolean }[] => raw.flatMap((r) => {
    const s = sourcesOf([r]);
    if ('error' in s || !s[0] || taken.has(s[0].url)) return [];
    taken.add(s[0].url);
    return [{ s: s[0], own }];
  });
  const prove = async ({ s, own }: { s: Source; own: boolean }): Promise<Source | null> => {
    let r = await readSource(s, {}, get);
    // tiffin's own sources are sound: one read that did not answer (a busy feed) is tried once more.
    if (!r.text && own) r = await readSource(s, {}, get);
    return r.text ? s : null;
  };
  const ownProofs = Promise.all(candidates(known, true).map(prove));
  let named: unknown[] = [];
  try {
    const a = await ask(rails, { tier: 'data', system: FIND, user: [{ name: 'subject', text: subject }, { name: 'character', text: CONTRACTS[character].is }], maxTokens: 2000, json: true });
    named = parse<{ sources?: unknown[] }>(a.text)?.sources ?? [];
  } catch { /* tiffin's own sources still stand */ }
  const namedProofs = Promise.all(candidates(Array.isArray(named) ? named.slice(0, 4) : [], false).map(prove));
  const proven = [...(await ownProofs), ...(await namedProofs)].filter((s): s is Source => s !== null).slice(0, 5);
  const ok = sourcesOf(proven);
  if ('error' in ok) {
    // Too many pages: keep the structured ones and the first two pages.
    const trimmed = [...proven.filter((s) => s.kind !== 'page'), ...proven.filter((s) => s.kind === 'page').slice(0, 2)];
    return CONTRACTS[character].needs.some((k) => trimmed.some((s) => s.kind === k)) ? trimmed : null;
  }
  return CONTRACTS[character].needs.some((k) => ok.some((s) => s.kind === k)) ? ok : null;
}

/**
 * What a streamed make answer tells the card: the model's own steps as they are, how much is written, and, once the
 * data at its head has closed and `passes` says it holds, the items on it (src/make/early.ts).
 */
export function listening(tell: (s: Step) => void, passes: (data: unknown) => boolean): (h: Heard) => void {
  let text = '', told = 0, tried = 0, done = false;
  return (h) => {
    if (h.step === 'unsay') { text = ''; told = 0; tried = 0; return; }
    if (h.step !== 'say') { tell(h); return; }
    text += h.d;
    if (text.length - told >= 2000) { told = text.length; tell({ step: 'write', chars: told }); }
    if (done || text.length - tried < 400 || text.length > 30_000) return;
    tried = text.length;
    const data = dataSoFar(text);
    if (data === undefined) return;
    done = true;
    if (passes(data)) for (const x of itemsOf(data)) tell({ step: 'item', ...x });
  };
}

/** Plays a page the model wrote, with the pictures it was given, and mends it: the page to keep, or what still breaks it (src/make/critic.ts). */
export type Look = (html: string, files: readonly { name: string; base64: string; type?: string }[]) => Promise<{ html: string } | { failed: string[] }>;

/** Makes a tiffin of one character for a person, in the app: its sources, its upkeep, its first page. */
/** The data of the newest page of a tiffin, without what the app adds per person: what a brief is held against. */
async function previousOf(env: Required<Pick<MakeEnv, 'DB' | 'R2'>>, tiffin: string): Promise<unknown> {
  const row = await env.DB.prepare('SELECT id FROM pages WHERE track_id = ? ORDER BY made_at DESC LIMIT 1').bind(tiffin).first<{ id: string }>();
  const o = row ? await env.R2.get(`pages/${row.id}/data.json`) : null;
  try { return o ? JSON.parse(await o.text()) : null; } catch { return null; }
}

export async function makeTiffin(env: Required<Pick<MakeEnv, 'DB' | 'R2'>> & MakeEnv, person: { id: string; topics: string[] }, b: { subject: string; character: Character; lang?: string }, rails: Rails, get: Fetch, now = Date.now(), tell: (s: Step) => void = () => {}, look?: Look): Promise<Made | { error: string; faults?: Fault[] }> {
  const db = env.DB;
  const [tracked] = await keepTrack(db, person.id, { subject: b.subject }, placeOf(env));
  if ('error' in tracked) return tracked;
  tell({ step: 'tiffin', name: tracked.track.subject, fresh: tracked.track.asked === 1 });
  const place = b.character === 'travel' ? await placeNamed(b.subject, get, b.lang) : null;
  if (b.character === 'travel' && !place) return { error: 'NO_PLACE' };
  const sources = await findSources(b.character, b.subject, place, rails, get, b.lang);
  if (!sources) return { error: 'NO_SOURCES' };
  for (const src of sources) tell({ step: 'read', title: src.gives[0] ?? new URL(src.url).hostname, url: src.url });

  const t = await align(db, person.id, { subject: b.subject, cadence: 'daily', upkeep: {
    grows: 'one', watch: [b.subject], character: b.character, sources,
    note: b.character === 'travel' ? `A guide to ${place!.name} kept to the week's weather and what is on.` : `What moved in ${b.subject}, from the agreed sources, and why it matters.`,
  } }, placeOf(env));
  if ('error' in t || !t.upkeep) return { error: 'error' in t ? t.error : 'BAD_UPKEEP' };
  // A first page is made from what the sources say now, all of it, not only what is new since a mark: the marks it
  // leaves are the keeper's start (src/keep/keeper.ts). Every source at once.
  const read = await Promise.all(t.upkeep.sources.map((s) => readSource(s, {}, get, now)));
  const seen = Object.fromEntries(read.map((r) => [r.source.url, r.mark]));
  // Tracking: the headlines grouped by event and ranked, then each event's own article opened (src/make/pick.ts).
  // Travel, or a desk that could not say: the newest articles the sources point to (src/make/see.ts).
  const events: Event[] | null = b.character === 'tracking' ? await pickEvents(rails, b.subject, linesOf(read)) : null;
  const sites = events ? toOpen(events) : sitesToSee(read).map((s) => ({ ...s, event: '' })), box = `make-${t.id}-${now}`;
  for (const s of sites) tell({ step: 'read', title: s.event || new URL(s.url).hostname.replace(/^www\./, ''), url: s.url });
  // Photographs only where they carry the story: a place's, for travel. A news article's photograph is the outlet's
  // own (photographs are not the point), so a tracking page is made from words.
  const [looked, pictures] = await Promise.all([readArticles(env, box, sites, get), b.character === 'travel' ? capture(env, box, sites.map((s) => s.url)) : Promise.resolve([])]);
  if (pictures.length) tell({ step: 'pictures', n: pictures.length });
  const parts: Part[] = [
    { name: 'subject', text: b.subject + (place ? ` (${place.name}, ${place.country}; lat ${place.lat.toFixed(2)}, lon ${place.lon.toFixed(2)})` : '') },
    { name: 'character', text: `${b.character}: ${CONTRACTS[b.character].is}\nPage data: ${CONTRACTS[b.character].data}\n${FRESH}` },
    { name: 'likes', text: person.topics.join(', ') || 'not told yet' },
    { name: 'today', text: new Date(now).toISOString().slice(0, 10) },
    ...read.map((r, i) => ({ name: `source ${i + 1}`, text: `${r.source.kind} ${r.source.url} (gives ${r.source.gives.join(', ')})\n${r.text ?? '(did not answer now)'}` })),
    ...(events ? [{ name: 'events', text: events.map((e, i) => `${i + 1}. ${e.name} (weight ${e.weight})\n${e.lines.map((l) => `  - ${l.at ? l.at + ' · ' : ''}${l.host} · ${l.title} <${l.url}>`).join('\n')}`).join('\n') }] : []),
    ...looked.map((x, i) => ({ name: `seen ${i + 1}`, text: `${x.title} <${x.url}>, reached from ${x.from}${sites.find((s) => s.from === x.from)?.event ? `, for the event "${sites.find((s) => s.from === x.from)!.event}"` : ''}\n${x.text}` })),
    ...(pictures.length ? [{ name: 'pictures', text: pictures.map((p) => `${p.name} (${p.w}×${p.h}): ${p.alt || 'no caption'} (from ${new URL(p.from).hostname})`).join('\n') }] : []),
  ];
  // A tracking page is a brief tiffin draws: the model writes its data against the last page, if there is one.
  const brief = b.character === 'tracking', previous = brief ? await previousOf(env, t.id) : null;
  if (previous) parts.push({ name: 'previous', text: JSON.stringify(previous) });
  // The tiffin's kit is written once, by its first page, and kept; a later page is made to the one kept.
  const keptKit = brief ? briefKitOf((await db.prepare('SELECT kit FROM tracks WHERE id = ?').bind(t.id).first<{ kit: string | null }>())?.kit ?? null) : null;
  if (keptKit) parts.push({ name: 'kit', text: JSON.stringify(keptKit) });
  let faults: Fault[] = [], shown = false;
  for (let tries = 1; tries <= TRIES; tries++) {
    // The card hears the page being written as it is (the longest wait of the make), and the first items as soon as the
    // data is whole and passes the contract: never a draft shown as done (src/make/early.ts).
    const hear = listening(tell, (data) => !shown && !dataFaults(b.character, data, sources).length && (shown = true));
    if (brief) {
      const a = await ask(rails, { tier: 'top', system: BRIEF, user: faults.length ? [...parts, { name: 'faults', text: JSON.stringify(faults) }] : parts, own: ['likes'], maxTokens: 32_000, effort: 'medium', json: true, stream: true }, hear);
      tell({ step: 'write', chars: a.text.length });
      const p = parse<{ title?: unknown; subtitle?: unknown; data?: unknown }>(a.text);
      if (!p || !p.data || typeof p.data !== 'object') { faults = [{ code: 'SHALLOW', at: 'answer', says: 'answer with the JSON asked for, data included' }]; continue; }
      const { kit: said, ...written } = p.data as Record<string, unknown>;
      const asked = keptKit ? null : readKit(said);
      // Said by tiffin, not the model: with no page before, this one is the first. The kit is kept on the tiffin, not here.
      const data = { ...written, ...(previous ? {} : { since: 'first' }) };
      // A kit that is not right goes back with the page's other faults at once, not one round each.
      if (asked && 'faults' in asked) { faults = [...asked.faults, ...dataFaults(b.character, data, sources)]; continue; }
      tell({ step: 'check' });
      const [out] = await publishPage(env, person.id, { tiffin: t.id, title: p.title ?? b.subject, subtitle: p.subtitle ?? null, html: briefPage(b.subject, b.lang), data }, get, 'tiffin');
      if (!('error' in out)) {
        await db.prepare('UPDATE tracks SET seen = ? WHERE id = ?').bind(JSON.stringify(seen), t.id).run();
        if (asked && 'kit' in asked) await db.prepare("UPDATE tracks SET kit = json_patch(COALESCE(kit, '{}'), ?) WHERE id = ?").bind(JSON.stringify(asked.kit), t.id).run();
        return { tiffin: t.id, page: out.id, appUrl: out.appUrl, tries, sources: sources.length };
      }
      if (!out.faults) return { error: out.error };
      faults = out.faults;
      continue;
    }
    const a = await ask(rails, { tier: 'top', system: MAKE, user: faults.length ? [...parts, { name: 'faults', text: JSON.stringify(faults) }] : parts, own: ['likes'], maxTokens: 32_000, json: true, stream: true }, hear);
    tell({ step: 'write', chars: a.text.length });
    const p = parse<{ title?: unknown; subtitle?: unknown; html?: unknown; data?: unknown }>(a.text);
    if (!p || typeof p.html !== 'string') { faults = [{ code: 'SHALLOW', at: 'answer', says: 'answer with the JSON asked for, html included' }]; continue; }
    // Photographs were captured for it: a page that shows none of them gives up what was seen.
    const used = pictures.filter((x) => (p.html as string).includes('assets/' + x.name));
    if (pictures.length && !used.length) { faults = [{ code: 'SHALLOW', at: 'pictures', says: 'show the photographs that carry the story, by their names in "pictures"' }]; continue; }
    // The one gate holds this page as it holds every page (src/make/inspect.ts).
    const off = inspect(p.html);
    if (off.length) { faults = off; continue; }
    // Played on a phone's screen and mended by edits; a page that still throws, or holds an empty box, canvas or broken
    // picture, goes back as faults like any other (src/make/critic.ts).
    let html = p.html;
    if (look) {
      const seen = await look(p.html, used.map((x) => ({ name: x.name, base64: x.base64, type: x.type })));
      if ('failed' in seen) { faults = seen.failed.map((says) => ({ code: 'SHALLOW', at: 'look', says: says.slice(0, 300) })); continue; }
      html = seen.html;
    }
    tell({ step: 'check' });
    const [out] = await publishPage(env, person.id, { tiffin: t.id, title: p.title, subtitle: p.subtitle ?? null, html, data: p.data ?? null, ...(used.length ? { assets: used.map((x) => ({ name: x.name, base64: x.base64 })), cover: used[0]!.name } : {}) }, get, 'tiffin');
    if (!('error' in out)) {
      await db.prepare('UPDATE tracks SET seen = ? WHERE id = ?').bind(JSON.stringify(seen), t.id).run();
      return { tiffin: t.id, page: out.id, appUrl: out.appUrl, tries, sources: sources.length };
    }
    if (!out.faults) return { error: out.error };
    faults = out.faults;
  }
  return { error: 'CHECK_FAILED', faults };
}
