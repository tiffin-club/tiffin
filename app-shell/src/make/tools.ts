import type { Part } from '../safety/outside.js';
import { quoted } from '../safety/outside.js';
import { privateHost } from '../safety/hosts.js';
import { CATALOG, type CatalogItem, type Category } from './catalog.js';
import { placeFound, placeOf, readWeather, WEATHER_CREDIT, type Fetch, type Place } from '../weather/weather.js';

/*
 * What tiffin reads for a page itself, apart from the web search: live facts an expert must check before judging
 * (the lens asks for them by name). The code makes the request, never the model: a model's answer can only name one of
 * the tools below and the one thing it is about (`q`), and the code decides the address, the host and what is kept.
 * Each tool is read-only, keyless, fixed HTTPS hosts, and a tool that does not answer is a fact not read, which the
 * page leaves out. The 100-API catalog (docs/open-apis-100) is data; only an id with a reader here, passing POLICY
 * (commercial-safe, verified ok, not non-commercial), is in TOOLS and shown to the lens. Adding a tool is adding a
 * reader here and its test.
 */
export const DEFAULT_TIMEOUT_MS = 5_000;
export const MAX_BYTES = 64 * 1024;
export const MAX_Q = 80;
export const MAX_CALLS = 2;
export const MAX_READING_CHARS = 800;
export const UA = 'tiffin.club tools (+https://tiffin.club)';

export interface Call { tool: string; q: string }

export interface ToolPolicy {
  /** Only tools that are commercial-safe (or adopt a safe licenseFilter subset) are visible and runnable. */
  commercialOnly: boolean;
  /** Allow tools whose verification was rate-limited. */
  allowRateLimited: boolean;
  /** Allow non-commercial licensed tools (staging demos only; off in production). */
  allowNonCommercial: boolean;
}
export const POLICY: ToolPolicy = { commercialOnly: true, allowRateLimited: false, allowNonCommercial: false };

export interface ToolContext {
  /** The fetch used (tests inject one; production is global fetch). */
  get?: Fetch;
  signal?: AbortSignal;
  /** Server secrets; a free_key tool reads only its own keyEnv here. */
  env?: Record<string, string | undefined>;
  policy?: ToolPolicy;
  now?: () => number;
}
export interface ToolResult { tool: string; text: string; host: string; readAt: number }
export interface Tool {
  about: string;
  read(q: string, ctx: ToolContext): Promise<ToolResult | null>;
  timeoutMs?: number;
  maxBytes?: number;
  cacheTtlSec?: number;
}
export type CatalogTool = CatalogItem & Tool;

/** Where a tool sits in the catalog decides how long Cloudflare may keep its answer at the edge. */
const TTL: Record<Category, number> = {
  art: 86_400, books: 86_400, science: 86_400, space: 86_400,
  finance: 3_600, life: 3_600, media: 3_600, play: 3_600, utility: 3_600,
  earth: 600, news: 600,
};
export const ttlFor = (category: Category): number => TTL[category] ?? 3_600;

/** Commercial-safe, or honoring a code-side license filter (Openverse's cc0/pdm); plus the verification and licence checks. */
export const usableForCommercial = (t: CatalogTool): boolean => t.commercialSafe || Boolean(t.licenseFilter);
export function allowedBy(t: CatalogTool, policy: ToolPolicy): boolean {
  return (!policy.commercialOnly || usableForCommercial(t)) &&
    (t.verifiedStatus === 'ok' || policy.allowRateLimited) &&
    (t.license !== 'noncommercial' || policy.allowNonCommercial);
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};
const text = (v: unknown, n = 120): string => (typeof v === 'string' || typeof v === 'number' ? quoted(v, n) : '');
const list = (v: unknown): string[] => arr(v).map((x) => text(x, 120)).filter(Boolean);
const join = (parts: readonly unknown[], sep = ', '): string => parts.map((p) => (typeof p === 'string' ? p : p === null || p === undefined || p === false ? '' : String(p))).filter(Boolean).join(sep);
const pad = (n: number | null, digits: number, fallback = '?'): string => (n === null ? fallback : n.toFixed(digits).replace(/\.0+$|(\.\d*?)0+$/, '$1'));

/* --- The guard: every request a catalog tool makes goes through here. --- */

export async function guardedGet(
  tool: CatalogTool, url: string, ctx: ToolContext, opts: { accept?: string; cacheTtlSec?: number } = {},
): Promise<Response | null> {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  u.hash = '';
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
  const host = u.hostname.toLowerCase();
  if (!tool.allowedHosts.includes(host) || privateHost(host)) return null;
  if (tool.authType === 'free_key' && !(tool.keyEnv && ctx.env?.[tool.keyEnv])) return null;
  const ms = Math.max(2_000, Math.min(tool.timeoutMs ?? DEFAULT_TIMEOUT_MS, 8_000));
  const signal = ctx.signal ? AbortSignal.any([AbortSignal.timeout(ms), ctx.signal]) : AbortSignal.timeout(ms);
  const ttl = opts.cacheTtlSec ?? tool.cacheTtlSec ?? ttlFor(tool.category);
  const init = {
    method: 'GET',
    headers: { accept: opts.accept ?? 'application/json', 'user-agent': UA },
    // workerd accepts only 'follow' or 'manual' (it throws on 'error'): ask for 'manual' and refuse any 3xx right below, so a redirect is never followed.
    redirect: 'manual', signal,
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': ttl, '400-599': 0 } },
  } as RequestInit;
  const get = ctx.get ?? fetch;
  let res: Response;
  try { res = await get(u, init); } catch { return null; }
  if (res.status >= 300 && res.status < 400) { await res.body?.cancel().catch(() => undefined); return null; }
  if (!res.ok) { await res.body?.cancel().catch(() => undefined); return null; }
  const ct = (res.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
  const accept = (opts.accept ?? 'application/json').split(',').map((s) => s.trim().toLowerCase());
  if (ct && !accept.includes(ct)) { await res.body?.cancel().catch(() => undefined); return null; }
  const len = Number(res.headers.get('content-length'));
  const cap = tool.maxBytes ?? MAX_BYTES;
  if (Number.isFinite(len) && len > cap) { await res.body?.cancel().catch(() => undefined); return null; }
  return res;
}

async function readBytes(res: Response, maxBytes: number): Promise<Uint8Array | null> {
  const len = Number(res.headers.get('content-length'));
  if (Number.isFinite(len) && len > maxBytes) { await res.body?.cancel().catch(() => undefined); return null; }
  if (!res.body) {
    const b = new Uint8Array(await res.arrayBuffer());
    return b.byteLength > maxBytes ? null : b;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel().catch(() => undefined); return null; }
      chunks.push(value);
    }
  } catch { return null; }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.byteLength; }
  return out;
}
export async function readJson(res: Response, maxBytes = MAX_BYTES): Promise<unknown | null> {
  const bytes = await readBytes(res, maxBytes);
  if (!bytes) return null;
  try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { return null; }
}
export async function readText(res: Response, maxBytes = MAX_BYTES): Promise<string | null> {
  const bytes = await readBytes(res, maxBytes);
  return bytes ? new TextDecoder().decode(bytes) : null;
}

/* --- The simple pattern: one GET, whose URL and summary the spec gives. --- */

export interface SimpleToolSpec extends CatalogItem {
  about: string;
  accept?: string;
  timeoutMs?: number;
  maxBytes?: number;
  cacheTtlSec?: number;
  /** The full URL for q, built only from baseUrl and searchParams (never the host or path from q); null if q does not fit. */
  url(q: string): string | null;
  summarize(body: unknown, q: string): string | null;
}
export function simpleTool(spec: SimpleToolSpec): CatalogTool {
  const accept = spec.accept ?? 'application/json';
  const cap = Math.min(spec.maxBytes ?? MAX_BYTES, MAX_BYTES);
  const tool: CatalogTool = {
    ...spec,
    timeoutMs: Math.max(2_000, Math.min(spec.timeoutMs ?? DEFAULT_TIMEOUT_MS, 8_000)),
    maxBytes: cap,
    cacheTtlSec: spec.cacheTtlSec ?? ttlFor(spec.category),
    async read(q, ctx) {
      const url = spec.url(q);
      if (!url) return null;
      const res = await guardedGet(tool, url, ctx, { accept, cacheTtlSec: tool.cacheTtlSec });
      if (!res) return null;
      const body = accept.toLowerCase().includes('json') ? await readJson(res, cap) : await readText(res, cap);
      if (body === null) return null;
      const out = spec.summarize(body, q);
      return out ? { tool: tool.id, text: out, host: new URL(url).hostname.toLowerCase(), readAt: (ctx.now ?? Date.now)() } : null;
    },
  };
  return tool;
}

const unxml = (s: string): string => s
  .replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
  .replace(/&amp;/g, '&');
const money = (v: number): string => {
  const a = Math.abs(v);
  if (a >= 1e9) return `${(a >= 1e12 ? v / 1e12 : v / 1e9).toFixed(2).replace(/\.?0+$/, '')}${a >= 1e12 ? 'tn' : 'bn'}`;
  if (a >= 1e6) return `${(v / 1e6).toFixed(1).replace(/\.0$/, '')}m`;
  return String(v);
};

/* --- The weather tool: MET Norway Locationforecast + OpenStreetMap Nominatim (replaces the non-commercial Open-Meteo). --- */

const weatherRead: Tool['read'] = async (q, ctx): Promise<ToolResult | null> => {
  const get = ctx.get ?? fetch;
  const hit = await placeFound(q, get);
  if (!hit) return null;
  const there = placeOf(hit.country, `${hit.lat},${hit.lon}`);
  const at: Place = { ...there, name: hit.name };
  const w = await readWeather(at, get);
  if (!w) return null;
  const u = '°' + at.unit, speed = at.unit === 'F' ? 'mph' : 'km/h';
  const body = [
    `${quoted(at.name, 60) || q}, ${quoted(at.country, 2)}: ${w.now}${u} now (feels ${w.feels}${u}), ${w.kind}; today ${w.lo}${u} to ${w.hi}${u}; wind ${w.wind} ${speed}; UV ${w.uv}; sunrise ${w.sunrise}, sunset ${w.sunset} (local time)`,
    'Next hours, local time: ' + w.hours.map((h) => `${h.at} ${h.temp}${u} ${h.kind}${h.rain ? ` ${h.rain}% rain` : h.mm ? ` ${h.mm} mm` : ''}`).join('; '),
    `[${WEATHER_CREDIT}]`,
  ].join('\n');
  return { tool: 'weather', text: body, host: 'api.met.no', readAt: (ctx.now ?? Date.now)() };
};

const metItem = CATALOG.find((i) => i.id === 'met-norway')!;
/** The weather tool is the one legacy reader outside the 100 catalog (key `weather`): MET Norway, CC BY 4.0 / NLOD. */
export const WEATHER: CatalogTool = {
  ...metItem,
  id: 'weather',
  name: 'Weather — MET Norway Locationforecast 2.0',
  baseUrl: 'https://api.met.no/weatherapi/locationforecast/2.0',
  allowedHosts: ['api.met.no', 'nominatim.openstreetmap.org'],
  commercialSafe: true,
  attribution: WEATHER_CREDIT,
  about: 'the weather now and over the next twelve hours at a place',
  read: weatherRead,
  timeoutMs: 6_000,
  // MET's "complete" forecast is 40–100 KB: the one tool whose cap is raised for it (the 64 KB default guards the rest).
  maxBytes: 160 * 1024,
};

/* --- Phase 1A readers: keyless, CC0/PD, verified ok (26 APIs). --- */

export const READERS: Readonly<Record<string, (item: CatalogItem) => CatalogTool>> = {
  // 1. The Met — search v1.1 (v1 search retired 2026-10-01), then the first object's facts.
  'met-collection': (item) => {
    const tool: CatalogTool = {
      ...item,
      about: 'artworks in the Metropolitan Museum of Art collection (q: a title, artist or subject)',
      timeoutMs: 6_000,
      async read(q, ctx) {
        const base = 'https://collectionapi.metmuseum.org/public/collection/v1';
        const r1 = await guardedGet(tool, `${base}.1/search?${new URLSearchParams({ q, limit: '3' })}`, ctx, { accept: 'application/json', cacheTtlSec: 86_400 });
        const j1 = r1 ? obj(await readJson(r1, tool.maxBytes)) : {};
        const total = num(j1.total), ids = arr(j1.objectIDs).map(num).filter((x): x is number => x !== null && Number.isInteger(x) && x > 0);
        if (total === null || !ids.length) return null;
        const id = ids[0]!;
        const r2 = await guardedGet(tool, `${base}/objects/${id}`, ctx, { accept: 'application/json', cacheTtlSec: 86_400 });
        const o = r2 ? obj(await readJson(r2, tool.maxBytes)) : {};
        const title = text(o.title, 120);
        if (!title) return null;
        const line = join([title, text(o.artistDisplayName, 80) ? `by ${text(o.artistDisplayName, 80)}` : null, text(o.objectDate, 40), text(o.medium, 60), o.isPublicDomain === true ? 'public domain' : null]);
        return { tool: tool.id, text: `The Met: ${total} works match "${q}". Top: ${line} (object ${id})`, host: 'collectionapi.metmuseum.org', readAt: (ctx.now ?? Date.now)() };
      },
    };
    return tool;
  },

  // 2. Art Institute of Chicago.
  artic: (item) => simpleTool({
    ...item,
    about: 'artworks at the Art Institute of Chicago (q: a title, artist or subject)',
    url: (q) => `${item.baseUrl}/artworks/search?${new URLSearchParams({ q, limit: '3', fields: 'id,title,artist_display,date_display,is_public_domain' })}`,
    summarize: (body, q) => {
      const b = obj(body), total = num(obj(b.pagination).total), rows = arr(b.data);
      const out = rows.slice(0, 3).map((r) => {
        const o = obj(r), artist = quoted(typeof o.artist_display === 'string' ? o.artist_display.split('\n')[0] : '', 90);
        return join([text(o.title, 100), artist ? `by ${artist}` : null, text(o.date_display, 40), o.is_public_domain === true ? 'public domain' : null]);
      }).filter(Boolean);
      return out.length ? `Art Institute of Chicago: ${total ?? out.length} works match "${q}". ${out.join('; ')}` : null;
    },
  }),

  // 3. Cleveland Museum of Art.
  'cleveland-art': (item) => simpleTool({
    ...item,
    about: 'artworks in the Cleveland Museum of Art open collection (q: a title, artist or subject)',
    url: (q) => `${item.baseUrl}/artworks/?${new URLSearchParams({ q, limit: '3', has_image: '1' })}`,
    summarize: (body, q) => {
      const b = obj(body), total = num(obj(b.info).total), rows = arr(b.data);
      const out = rows.slice(0, 3).map((r) => {
        const o = obj(r), creator = text(obj(arr(o.creators)[0]).description, 70);
        return join([text(o.title, 100), creator ? `by ${creator}` : null, text(o.creation_date, 30), text(o.type, 30)]);
      }).filter(Boolean);
      return out.length ? `Cleveland Museum of Art: ${total ?? out.length} works match "${q}". ${out.join('; ')}` : null;
    },
  }),

  // 4. Rijksmuseum — Linked Art search returns object ids only (a work's record is over 100 KB, past the tool cap).
  rijksmuseum: (item) => simpleTool({
    ...item,
    about: 'objects in the Rijksmuseum collection (q: a title or subject)',
    accept: 'application/json, application/ld+json',
    url: (q) => `${item.baseUrl}/search/collection?${new URLSearchParams({ title: q })}`,
    summarize: (body, q) => {
      const b = obj(body), total = num(obj(b.partOf).totalItems);
      const ids = arr(b.orderedItems).map((x) => text(obj(x).id, 120).split('/').pop() ?? '').filter(Boolean).slice(0, 3);
      return total !== null && total > 0 ? `Rijksmuseum: ${total} objects match "${q}"${ids.length ? `; first ids ${ids.join(', ')}` : ''}` : null;
    },
  }),

  // 5. NASA Earthdata CMR.
  'nasa-cmr': (item) => simpleTool({
    ...item,
    about: 'NASA Earthdata datasets (q: a topic such as climate, ocean or ice)',
    url: (q) => `${item.baseUrl}/collections.json?${new URLSearchParams({ keyword: q, page_size: '3' })}`,
    summarize: (body, q) => {
      const rows = arr(obj(obj(body).feed).entry);
      const out = rows.slice(0, 3).map((r) => {
        const o = obj(r), year = text(o.time_start, 10).slice(0, 4);
        return join([text(o.title, 110), text(o.data_center, 30), year]);
      }).filter(Boolean);
      return out.length ? `NASA Earthdata CMR: top datasets for "${q}": ${out.join('; ')}` : null;
    },
  }),

  // 6. JPL Horizons (text).
  'jpl-horizons': (item) => simpleTool({
    ...item,
    about: 'NASA/JPL physical data for a solar-system body (q: its name or id, e.g. Mars, 499, Ceres)',
    accept: 'text/plain',
    url: (q) => {
      const command = q.replace(/['";\\]/g, ' ').trim().slice(0, 50);
      if (!command) return null;
      return `${item.baseUrl}?${new URLSearchParams({ format: 'text', COMMAND: `'${command}'`, OBJ_DATA: 'YES', MAKE_EPHEM: 'NO' })}`;
    },
    summarize: (body) => {
      const s = String(body ?? '');
      const head = s.match(/Revised:[^\n]*?\s{2,}([A-Za-z0-9 ()+.,'/-]+?)\s{2,}(\d+)\s*\/\s*(\d+)/);
      const pick = (re: RegExp): string | null => { const m = s.match(re); return m?.[1]?.trim() ?? null; };
      const radius = pick(/Vol\. mean radius \(km\)\s*=\s*([\d.]+)/), mass = pick(/Mass x10\^23 \(kg\)\s*=\s*([\d.eE+-]+)/);
      const temp = pick(/Mean temperature \(K\)\s*=\s*([^\s]+)/), period = pick(/Mean sidereal orb per\s*=\s*([\d.]+)\s*y/);
      const name = head ? `${head[1]!.trim()} (${head[2]})` : null;
      if (!name && !radius && !mass) return null;
      return `JPL Horizons: ${join([
        name, radius ? `mean radius ${radius} km` : null, mass ? `mass ${mass}e23 kg` : null, temp ? `mean temperature ${temp} K` : null, period ? `orbital period ${period} y` : null,
      ], '; ')}`;
    },
  }),

  // 7. JPL Small-Body Database.
  'jpl-sbdb': (item) => simpleTool({
    ...item,
    about: 'orbit and physical data for an asteroid or comet (q: its name or number, e.g. 433 Eros, Ceres)',
    url: (q) => `${item.baseUrl}?${new URLSearchParams({ sstr: q, 'phys-par': '1' })}`,
    summarize: (body) => {
      const b = obj(body), o = obj(b.object), name = text(o.fullname, 100) || text(o.shortname, 100);
      if (!name) return null;
      const el = (key: string): string => text(arr(obj(b.orbit).elements).map(obj).find((e) => e.name === key)?.value, 30);
      const pp = (key: string): string => text(arr(b.phys_par).map(obj).find((e) => e.name === key)?.value, 30);
      const cls = text(obj(o.orbit_class).name, 30);
      return `${name}${cls ? ` (${cls} class${o.neo ? ', near-Earth' : ''}${o.pha ? ', potentially hazardous' : ''})` : ''}: ${join([
        el('a') ? `a=${el('a')} au` : null, el('e') ? `e=${el('e')}` : null, el('i') ? `i=${el('i')}°` : null, el('q') ? `q=${el('q')} au` : null,
        pp('diameter') ? `diameter ${pp('diameter')} km` : null, pp('H') ? `H=${pp('H')}` : null,
      ], '; ')}`;
    },
  }),

  // 8. NASA Exoplanet Archive TAP.
  'nasa-exoplanet': (item) => simpleTool({
    ...item,
    about: 'confirmed exoplanets in the NASA Exoplanet Archive (q: a planet or star name, e.g. Kepler-14, Proxima)',
    url: (q) => {
      const term = q.replace(/[^A-Za-z0-9 .-]/g, ' ').replace(/'/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!term) return null;
      const query = `select top 3 pl_name,hostname,pl_rade,pl_bmasse,pl_orbper,discoverymethod,disc_year from ps where lower(hostname) like lower('%${term}%') or lower(pl_name) like lower('%${term}%')`;
      return `${item.baseUrl}/sync?${new URLSearchParams({ query, format: 'json' })}`;
    },
    summarize: (body, q) => {
      const rows = arr(body).map(obj).filter((r) => text(r.pl_name, 80));
      if (!rows.length) return null;
      const out = rows.slice(0, 3).map((r) => join([
        text(r.pl_name, 60), num(r.pl_rade) !== null ? `radius ${pad(num(r.pl_rade), 2)} R⊕` : null, num(r.pl_bmasse) !== null ? `mass ${pad(num(r.pl_bmasse), 2)} M⊕` : null,
        num(r.pl_orbper) !== null ? `orbit ${pad(num(r.pl_orbper), 2)} d` : null, join([text(r.discoverymethod, 30), num(r.disc_year) !== null ? String(Math.round(num(r.disc_year)!)) : null], ' '),
      ], ', '));
      return `NASA Exoplanet Archive: ${rows.length} matches for "${q}". ${out.join('; ')}`;
    },
  }),

  // 9. USGS earthquakes.
  'usgs-earthquake': (item) => simpleTool({
    ...item,
    about: 'recent earthquakes worldwide (q: a minimum magnitude as a number, e.g. 5.5)',
    url: (q) => {
      const m = q.match(/-?\d+(?:\.\d+)?/);
      const mag = m ? Math.min(10, Math.max(0, Number(m[0]))) : 4.5;
      return `${item.baseUrl}/query?${new URLSearchParams({ format: 'geojson', limit: '3', orderby: 'time', minmagnitude: String(mag) })}`;
    },
    summarize: (body, q) => {
      const rows = arr(obj(body).features);
      const out = rows.slice(0, 3).map((r) => {
        const p = obj(obj(r).properties), mag = num(p.mag), t = num(p.time), place = text(p.place, 80);
        const when = t !== null ? new Date(t).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '';
        return join([mag !== null ? `M${pad(mag, 1)}` : null, place, when], ' ');
      }).filter(Boolean);
      return out.length ? `USGS latest earthquakes at or above M${Number((q.match(/-?\d+(?:\.\d+)?/) ?? ['4.5'])[0])}: ${out.join('; ')}` : null;
    },
  }),

  // 10. USGS elevation at a point (q is "lat,lon").
  'usgs-epqs': (item) => simpleTool({
    ...item,
    about: 'ground elevation at a point (q: "lat,lon", e.g. "40,-100")',
    url: (q) => {
      const m = q.match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
      if (!m) return null;
      const lat = Number(m[1]), lon = Number(m[2]);
      if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
      return `${item.baseUrl}/json?${new URLSearchParams({ x: String(lon), y: String(lat), units: 'feet', wkid: '4326' })}`;
    },
    summarize: (body, q) => {
      const v = num(obj(body).value);
      if (v === null) return null;
      const m = q.match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
      return `Elevation at ${m ? `${m[1]}, ${m[2]}` : q}: ${Math.round(v)} ft (${Math.round(v * 0.3048)} m) — USGS National Map`;
    },
  }),

  // 11. NOAA NWS: the point's location, then its forecast.
  'noaa-nws': (item) => {
    const tool: CatalogTool = {
      ...item,
      about: 'US National Weather Service forecast at a point (q: "lat,lon" in the US, e.g. "39.75,-97.09")',
      async read(q, ctx) {
        const m = q.match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
        if (!m) return null;
        const lat = Number(m[1]), lon = Number(m[2]);
        if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
        const accept = 'application/geo+json, application/json';
        const r1 = await guardedGet(tool, `${item.baseUrl}/points/${lat},${lon}`, ctx, { accept, cacheTtlSec: 600 });
        const p1 = obj(obj(r1 ? await readJson(r1, tool.maxBytes) : null).properties);
        const fc = typeof p1.forecast === 'string' ? p1.forecast : '';
        if (!/^https:\/\/api\.weather\.gov\/gridpoints\/[A-Za-z0-9]+[/,]\d+(?:,\d+)?\/forecast$/.test(fc)) return null;
        const r2 = await guardedGet(tool, fc, ctx, { accept, cacheTtlSec: 600 });
        const periods = arr(obj(obj(r2 ? await readJson(r2, tool.maxBytes) : null).properties).periods);
        const where = obj(p1.relativeLocation); const wp = obj(where.properties);
        const out = periods.slice(0, 2).map((x) => {
          const o = obj(x);
          return join([text(o.name, 30), num(o.temperature) !== null ? `${Math.round(num(o.temperature)!)}°${text(o.temperatureUnit, 1)}` : null, text(o.shortForecast, 80), text(o.windSpeed, 30) ? `wind ${text(o.windSpeed, 30)}` : null], ', ');
        }).filter(Boolean);
        if (!out.length) return null;
        return { tool: tool.id, text: `NWS ${join([text(wp.city, 40), text(wp.state, 4)], ', ')}: ${out.join('; ')}`, host: 'api.weather.gov', readAt: (ctx.now ?? Date.now)() };
      },
    };
    return tool;
  },

  // 12. NOAA CO-OPS tide gauge (q: a 7-digit station id, e.g. 9414290 San Francisco).
  'noaa-coops': (item) => simpleTool({
    ...item,
    about: 'latest US tide-gauge water level (q: a 7-digit station id, e.g. 9414290 for San Francisco)',
    url: (q) => {
      const id = q.replace(/\s+/g, '');
      if (!/^\d{5,8}$/.test(id)) return null;
      return `${item.baseUrl}/datagetter?${new URLSearchParams({ product: 'water_level', application: 'TIFFIN', date: 'latest', datum: 'MLLW', station: id, time_zone: 'GMT', units: 'metric', format: 'json' })}`;
    },
    summarize: (body) => {
      const b = obj(body), md = obj(b.metadata), d = obj(arr(b.data)[0]);
      const v = text(d.v, 20), t = text(d.t, 30), name = text(md.name, 50);
      if (!v) return null;
      return `NOAA tide gauge ${name ? `${name} (${text(md.id, 8)})` : text(md.id, 8)}: water level ${v} m MLLW at ${t} GMT`;
    },
  }),

  // 13. OpenAlex.
  openalex: (item) => simpleTool({
    ...item,
    about: 'scholarly works in OpenAlex (q: a research topic or title)',
    url: (q) => `${item.baseUrl}/works?${new URLSearchParams({ search: q, per_page: '3', select: 'display_name,publication_year,cited_by_count' })}`,
    summarize: (body, q) => {
      const b = obj(body), total = num(obj(b.meta).count), rows = arr(b.results);
      const out = rows.slice(0, 3).map((r) => {
        const o = obj(r), year = num(o.publication_year), cites = num(o.cited_by_count);
        return join([text(o.display_name, 110), year !== null ? String(year) : null, cites !== null ? `${cites} citations` : null]);
      }).filter(Boolean);
      return out.length ? `OpenAlex: ${total ?? out.length} works match "${q}". ${out.join('; ')}` : null;
    },
  }),

  // 14. Crossref.
  crossref: (item) => simpleTool({
    ...item,
    about: 'scholarly works registered with Crossref (q: a title, author or topic)',
    url: (q) => `${item.baseUrl}/works?${new URLSearchParams({ query: q, rows: '3', select: 'title,author,issued,is-referenced-by-count' })}`,
    summarize: (body, q) => {
      const msg = obj(obj(body).message), total = num(msg['total-results']), rows = arr(msg.items);
      const out = rows.slice(0, 3).map((r) => {
        const o = obj(r), title = text(arr(o.title)[0], 110), a = obj(arr(o.author)[0]), author = text(a.family, 40);
        const parts = obj(o.issued)['date-parts'];
        const year = Array.isArray(parts) && Array.isArray(parts[0]) ? num(parts[0][0]) : null;
        const cites = num(o['is-referenced-by-count']);
        return join([title, author || null, year !== null ? String(year) : null, cites !== null ? `${cites} citations` : null]);
      }).filter(Boolean);
      return out.length ? `Crossref: ${total ?? out.length} works match "${q}". ${out.join('; ')}` : null;
    },
  }),

  // 15. arXiv (Atom XML, parsed as text; no DTD or entity expansion).
  arxiv: (item) => simpleTool({
    ...item,
    about: 'preprints on arXiv (q: a topic or title)',
    accept: 'application/atom+xml, application/xml, text/xml',
    url: (q) => {
      const term = q.replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!term) return null;
      return `${item.baseUrl}/query?${new URLSearchParams({ search_query: `all:${term}`, max_results: '3' })}`;
    },
    summarize: (body, q) => {
      const s = String(body ?? '');
      const total = s.match(/<opensearch:totalResults[^>]*>(\d+)</)?.[1];
      const entries = [...s.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 3).map((m) => {
        const e = m[1]!;
        const title = quoted(unxml(e.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ''), 110);
        const date = (e.match(/<published>([^<]+)<\/published>/)?.[1] ?? '').slice(0, 10);
        return join([title, date]);
      }).filter(Boolean);
      return entries.length ? `arXiv: ${total ?? entries.length} papers match "${q}". ${entries.join('; ')}` : null;
    },
  }),

  // 16. PubMed E-utilities: search, then the summaries of the first hits.
  pubmed: (item) => {
    const tool: CatalogTool = {
      ...item,
      about: 'biomedical articles in PubMed (q: a condition, topic or term)',
      timeoutMs: 6_000,
      async read(q, ctx) {
        const r1 = await guardedGet(tool, `${item.baseUrl}/esearch.fcgi?${new URLSearchParams({ db: 'pubmed', term: q, retmax: '3', retmode: 'json', sort: 'relevance' })}`, ctx, { accept: 'application/json', cacheTtlSec: 3_600 });
        const es = obj(obj(r1 ? await readJson(r1, tool.maxBytes) : null).esearchresult);
        const count = num(es.count), ids = arr(es.idlist).map((x) => text(x, 12)).filter((x) => /^\d+$/.test(x));
        if (!ids.length) return null;
        const r2 = await guardedGet(tool, `${item.baseUrl}/esummary.fcgi?${new URLSearchParams({ db: 'pubmed', id: ids.join(','), retmode: 'json' })}`, ctx, { accept: 'application/json', cacheTtlSec: 3_600 });
        const res = obj(obj(r2 ? await readJson(r2, tool.maxBytes) : null).result);
        const out = arr(res.uids).slice(0, 2).map((u) => {
          const o = obj(res[text(u, 12)]), title = text(o.title, 110), src = text(o.source, 40), date = text(o.pubdate, 20);
          return join([title, src, date]);
        }).filter(Boolean);
        if (!out.length) return null;
        return { tool: tool.id, text: `PubMed: ${count ?? '?'} articles match "${q}". ${out.join('; ')}`, host: 'eutils.ncbi.nlm.nih.gov', readAt: (ctx.now ?? Date.now)() };
      },
    };
    return tool;
  },

  // 17. RCSB PDB (q: a 4-character PDB id).
  'rcsb-pdb': (item) => simpleTool({
    ...item,
    about: 'a 3D protein or nucleic-acid structure in the PDB (q: a 4-character PDB id, e.g. 1CRN)',
    url: (q) => {
      const id = q.replace(/\s+/g, '').toUpperCase();
      return /^[0-9A-Z]{4}$/.test(id) ? `${item.baseUrl}/core/entry/${id}` : null;
    },
    summarize: (body) => {
      const o = obj(body), id = text(o.rcsb_id, 8), title = text(obj(o.struct).title, 140);
      if (!id || !title) return null;
      const info = obj(o.rcsb_entry_info), res = num(arr(info.resolution_combined)[0]);
      const method = text(obj(arr(o.exptl)[0]).method, 40), released = text(obj(o.rcsb_accession_info).initial_release_date, 10).slice(0, 10);
      return `PDB ${id}: ${title} — ${join([method, res !== null ? `${pad(res, 2)} Å resolution` : null, num(info.polymer_entity_count) !== null ? `${Math.round(num(info.polymer_entity_count)!)} polymer entities` : null, released ? `released ${released}` : null], '; ')}`;
    },
  }),

  // 18. PubChem (a path segment, one URL-encoded name; punctuation outside letters, digits, spaces, - , ' ( ) is dropped).
  pubchem: (item) => simpleTool({
    ...item,
    about: 'a chemical compound in PubChem (q: a compound name, e.g. caffeine or aspirin)',
    url: (q) => {
      const name = q.replace(/[^\p{L}\p{N}\s\-,'()]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!name) return null;
      return `${item.baseUrl}/compound/name/${encodeURIComponent(name)}/property/MolecularFormula,MolecularWeight,XLogP,HBondDonorCount,HBondAcceptorCount/JSON`;
    },
    summarize: (body) => {
      const p = obj(arr(obj(obj(body).PropertyTable).Properties)[0]);
      const cid = num(p.CID), formula = text(p.MolecularFormula, 40);
      if (cid === null || !formula) return null;
      return `PubChem CID ${Math.round(cid)}: ${formula}, MW ${text(p.MolecularWeight, 20)}${num(p.XLogP) !== null ? `, XLogP ${text(p.XLogP, 10)}` : ''}, H-bond donors ${text(p.HBondDonorCount, 4)}, acceptors ${text(p.HBondAcceptorCount, 4)}`;
    },
  }),

  // 19. Open Library.
  'open-library': (item) => simpleTool({
    ...item,
    about: 'books in Open Library (q: a title, author or subject)',
    url: (q) => `${item.baseUrl}/search.json?${new URLSearchParams({ q, limit: '3', fields: 'title,author_name,first_publish_year,key' })}`,
    summarize: (body, q) => {
      const b = obj(body), total = num(b.numFound), rows = arr(b.docs);
      const out = rows.slice(0, 3).map((r) => {
        const o = obj(r), authors = list(o.author_name).slice(0, 2).join(', '), year = num(o.first_publish_year);
        return join([text(o.title, 100), authors, year !== null ? String(year) : null]);
      }).filter(Boolean);
      return out.length ? `Open Library: ${total ?? out.length} books match "${q}". ${out.join('; ')}` : null;
    },
  }),

  // 20. Wikidata entity search.
  wikidata: (item) => simpleTool({
    ...item,
    about: 'structured facts on Wikidata (q: the name of a person, place, work or concept)',
    url: (q) => `${item.baseUrl}/api.php?${new URLSearchParams({ action: 'wbsearchentities', search: q, language: /[\u3131-\uD7A3]/.test(q) ? 'ko' : 'en', limit: '3', format: 'json' })}`,
    summarize: (body, q) => {
      const rows = arr(obj(body).search);
      const out = rows.slice(0, 3).map((r) => {
        const o = obj(r);
        return join([`${text(o.id, 12)} ${text(o.label, 70)}`, text(o.description, 120)]);
      }).filter(Boolean);
      return out.length ? `Wikidata matches for "${q}": ${out.join('; ')}` : null;
    },
  }),

  // 21. MusicBrainz (1 request/second for everyone; MAX_CALLS is 2, so a page makes at most two in parallel).
  musicbrainz: (item) => simpleTool({
    ...item,
    about: 'artists in MusicBrainz (q: an artist name)',
    url: (q) => `${item.baseUrl}/artist/?${new URLSearchParams({ query: q, fmt: 'json', limit: '3' })}`,
    summarize: (body, q) => {
      const b = obj(body), count = num(b.count), rows = arr(b.artists);
      const out = rows.slice(0, 3).map((r) => {
        const o = obj(r), begin = text(obj(o['life-span']).begin, 10).slice(0, 4);
        return join([text(o.name, 80), text(o.type, 20), text(o.country, 4), begin ? `since ${begin}` : null, text(o.disambiguation, 60)]);
      }).filter(Boolean);
      return out.length ? `MusicBrainz: ${count ?? out.length} artists match "${q}". ${out.join('; ')}` : null;
    },
  }),

  // 22. openFDA drug labels.
  openfda: (item) => simpleTool({
    ...item,
    about: 'US FDA drug labels (q: a brand or generic drug name, e.g. Advil, ibuprofen)',
    url: (q) => {
      const term = q.replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 50);
      if (!term) return null;
      return `${item.baseUrl}/drug/label.json?${new URLSearchParams({ search: `openfda.brand_name:"${term}"`, limit: '1' })}`;
    },
    summarize: (body, q) => {
      const b = obj(body), total = num(obj(obj(b.meta).results).total), r = obj(arr(b.results)[0]);
      const fda = obj(r.openfda), brand = list(fda.brand_name)[0] ?? '', generic = list(fda.generic_name)[0] ?? '', maker = list(fda.manufacturer_name)[0] ?? '';
      if (!brand && !generic) return null;
      const uses = text(arr(r.indications_and_usage)[0], 160);
      return `openFDA drug label${total !== null ? ` (${total} match)` : ''} for "${q}": ${join([brand, generic ? `generic ${generic}` : null, maker], ' — ')}${uses ? `. Uses: ${uses}` : ''}`;
    },
  }),

  // 23. ClinicalTrials.gov v2 (only the fields the summary needs, so the 3 records stay small).
  clinicaltrials: (item) => simpleTool({
    ...item,
    about: 'registered clinical trials (q: a condition, intervention or term)',
    url: (q) => `${item.baseUrl}/studies?${new URLSearchParams({ 'query.term': q, pageSize: '3', fields: 'NCTId,BriefTitle,OverallStatus,Condition,Phase,EnrollmentCount,StartDate' })}`,
    summarize: (body, q) => {
      const rows = arr(obj(body).studies);
      const out = rows.slice(0, 3).map((r) => {
        const p = obj(obj(r).protocolSection), id = text(obj(p.identificationModule).nctId, 16), title = text(obj(p.identificationModule).briefTitle, 100);
        const st = text(obj(p.statusModule).overallStatus, 24), cond = list(obj(p.conditionsModule).conditions).slice(0, 2).join(', ');
        const design = obj(p.designModule), phases = list(design.phases).join('/'), enrolled = num(obj(design.enrollmentInfo).count);
        const start = text(obj(obj(p.statusModule).startDateStruct).date, 12);
        return join([id ? `${id}: ${title}` : title, st, phases && phases !== 'NA' ? phases : null, cond, enrolled !== null ? `${Math.round(enrolled)} enrolled` : null, start ? `from ${start}` : null], ', ');
      }).filter(Boolean);
      return out.length ? `ClinicalTrials.gov: ${out.length} studies for "${q}". ${out.join('; ')}` : null;
    },
  }),

  // 24. RxNorm / RxNav: the name to an RxCUI, then its properties.
  rxnorm: (item) => {
    const tool: CatalogTool = {
      ...item,
      about: 'US drug names and codes in RxNorm (q: a brand or generic drug name, e.g. Lipitor)',
      async read(q, ctx) {
        const r1 = await guardedGet(tool, `${item.baseUrl}/rxcui.json?${new URLSearchParams({ name: q, search: '2' })}`, ctx, { accept: 'application/json', cacheTtlSec: 86_400 });
        const ids = arr(obj(obj(r1 ? await readJson(r1, tool.maxBytes) : null).idGroup).rxnormId).map((x) => text(x, 12)).filter((x) => /^\d+$/.test(x));
        if (!ids.length) return null;
        const id = ids[0]!;
        const r2 = await guardedGet(tool, `${item.baseUrl}/rxcui/${id}/properties.json`, ctx, { accept: 'application/json', cacheTtlSec: 86_400 });
        const p = obj(obj(r2 ? await readJson(r2, tool.maxBytes) : null).properties);
        return { tool: tool.id, text: `RxNorm: "${q}" → RxCUI ${id}${text(p.name, 80) ? ` (${text(p.name, 80)}${text(p.tty, 12) ? `, ${text(p.tty, 12)}` : ''})` : ''}`, host: 'rxnav.nlm.nih.gov', readAt: (ctx.now ?? Date.now)() };
      },
    };
    return tool;
  },

  // 25. US Treasury Fiscal Data: average interest rates on federal debt (q: a security type or "latest").
  'us-treasury': (item) => simpleTool({
    ...item,
    about: 'US Treasury average interest rates (q: a security type such as Treasury Bills, Treasury Notes, Treasury Bonds, TIPS — or "latest")',
    url: (q) => {
      const params = new URLSearchParams({ 'page[size]': '3', sort: '-record_date' });
      if (!/^(latest|all)$/i.test(q.trim())) params.set('filter', `security_desc:eq:${q.trim()}`);
      return `${item.baseUrl}/v2/accounting/od/avg_interest_rates?${params}`;
    },
    summarize: (body, q) => {
      const rows = arr(obj(body).data);
      const out = rows.slice(0, 3).map((r) => {
        const o = obj(r); const rate = text(o.avg_interest_rate_amt, 12);
        return rate ? `${text(o.security_desc, 60)} ${rate}%` : '';
      }).filter(Boolean);
      if (!out.length) return null;
      const date = text(obj(rows[0]).record_date, 12);
      return `US Treasury average interest rates (${date}${/^(latest|all)$/i.test(q.trim()) ? '' : `, ${q.trim()}`}): ${out.join('; ')}`;
    },
  }),

  // 26. SEC EDGAR XBRL company concept (q: "CIK tag", e.g. "0000320193 Revenues"; tag defaults to Revenues).
  'sec-edgar': (item) => simpleTool({
    ...item,
    about: 'US company financials from SEC EDGAR XBRL (q: "10-digit CIK tag", e.g. "0000320193 Revenues")',
    url: (q) => {
      const [cikToken, tagToken] = q.trim().split(/\s+/);
      if (!cikToken || !/^\d{1,10}$/.test(cikToken)) return null;
      const tag = tagToken && /^[A-Za-z][A-Za-z0-9]{0,40}$/.test(tagToken) ? tagToken : 'Revenues';
      return `${item.baseUrl}/api/xbrl/companyconcept/CIK${cikToken.padStart(10, '0')}/us-gaap/${tag}.json`;
    },
    summarize: (body) => {
      const b = obj(body), entity = text(b.entityName, 80), label = text(b.label, 80), tag = text(b.tag, 40);
      if (!entity || !tag) return null;
      const units = obj(b.units), key = obj(units.USD) ? 'USD' : Object.keys(units)[0] ?? '';
      const rows = arr(units[key]).map(obj).filter((r) => num(r.val) !== null && typeof r.end === 'string');
      if (!rows.length) return null;
      rows.sort((x, y) => String(y.end).localeCompare(String(x.end)) || String(y.filed ?? '').localeCompare(String(x.filed ?? '')));
      const last = rows[0]!, val = num(last.val)!;
      const cur = key === 'USD' ? '$' : key === 'shares' ? '' : '';
      return `${entity} — ${label || tag} (${tag}): ${cur}${money(val)}${key === 'shares' ? ' shares' : ''} for ${text(last.form, 12)} FY${text(last.fy, 4)} ended ${text(last.end, 10)}`;
    },
  }),
};

/* --- The registry: only catalog items with a reader, passing POLICY, plus the legacy weather tool. --- */

const built: CatalogTool[] = [
  ...CATALOG.filter((i) => READERS[i.id]).map((i) => READERS[i.id]!(i)),
  WEATHER,
].filter((t) => allowedBy(t, POLICY));

export const TOOLS: Readonly<Record<string, CatalogTool>> = Object.freeze(Object.fromEntries(built.map((t) => [t.id, t])));

/** The tools a policy shows to the lens: a module-load constant (never filtered by a request or the talk). */
export function visibleTools(policy: ToolPolicy = POLICY): readonly CatalogTool[] {
  return Object.values(TOOLS).filter((t) => allowedBy(t, policy));
}

/** The tool list sentence for the lens prompt: `id (about); ...`, from the static registry only. */
export function buildToolsPrompt(tools: readonly CatalogTool[] = visibleTools()): string {
  return tools.map((t) => `${t.id} (${t.about})`).join('; ');
}

export async function executeTool(call: Call, ctx: ToolContext = {}): Promise<ToolResult | null> {
  if (!Object.hasOwn(TOOLS, call.tool)) return null;
  const tool = TOOLS[call.tool]!;
  if (!allowedBy(tool, ctx.policy ?? POLICY)) return null;
  const q = quoted(call.q, MAX_Q);
  if (!q) return null;
  try {
    const r = await tool.read(q, { ...ctx, get: ctx.get ?? fetch, now: ctx.now ?? Date.now });
    if (!r) return null;
    const out = quoted(r.text, MAX_READING_CHARS);
    return out ? { ...r, tool: tool.id, text: out } : null;
  } catch { return null; }
}

/** The calls in a model's answer that name a tool of ours and what it is about: nothing else is kept. */
export function callsIn(raw: unknown): Call[] {
  if (!Array.isArray(raw)) return [];
  const out: Call[] = [];
  for (const c of raw as ({ tool?: unknown; q?: unknown } | null)[]) {
    const tool = typeof c?.tool === 'string' ? c.tool : '', q = quoted(c?.q, MAX_Q);
    if (Object.hasOwn(TOOLS, tool) && q && !out.some((o) => o.tool === tool && o.q === q)) out.push({ tool, q });
    if (out.length === MAX_CALLS) break;
  }
  return out;
}

/** What the calls read, as one named part for the page: the readings only, each with the host it actually came from; null where none answered. */
export async function readings(calls: readonly Call[], get: Fetch = fetch, ctx: Partial<ToolContext> = {}): Promise<Part | null> {
  const got = (await Promise.all(calls.map(async (c) => executeTool(c, { get, ...ctx })))).filter((r): r is ToolResult => r !== null);
  if (!got.length) return null;
  const text = got.map((r) => `${r.tool} (read just now from ${r.host}): ${r.text}`).join('\n');
  return { name: 'readings', text: text.length > 4_000 ? text.slice(0, 4_000) : text };
}
