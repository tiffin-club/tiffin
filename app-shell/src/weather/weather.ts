/*
 * The first page a person sees: today's weather (the made-up tide page was the worst opening; show the
 * weather of the country's capital first, and once the person shares where they are, the detail there). Read from
 * MET Norway's Locationforecast 2.0 (api.met.no, free, no key, CC BY 4.0 / NLOD — attribution is shown on the page,
 * and the User-Agent names tiffin.club as the API asks) by the worker; place names and search come from OpenStreetMap
 * Nominatim (ODbL), never from a non-commercial source. The page itself reaches nothing and draws every picture.
 * What it shows is what MET Norway answered, never a stand-in: with no answer the page is not served.
 */
import { zoneOf } from './tz.js';

export type Unit = 'C' | 'F';
export interface Place {
  name: string; lat: number; lon: number; unit: Unit;
  /** The person's own place, not the capital. */ here: boolean;
  /** The country's code (uppercase), for its clock and unit; '' where it is not known. */ country: string;
}
export type Kind = 'clear' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
/** One hour ahead: its sky, and what its detail shows when tapped (feels-like, wind, UV, rain in mm, humidity in %). */
export interface Hour { at: string; temp: number; kind: Kind; rain: number; feels: number; wind: number; uv: number; mm: number; humidity: number }
export interface Weather { now: number; feels: number; kind: Kind; day: boolean; hi: number; lo: number; wind: number; uv: number; sunrise: string; sunset: string; hours: Hour[] }
export type Fetch = (u: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

/** Who asks MET Norway and OpenStreetMap: their policy wants a User-Agent naming the app and where to reach it. */
export const WEATHER_UA = 'tiffin.club weather (+https://tiffin.club)';
/** MET Norway's licence (CC BY 4.0 / NLOD) and OpenStreetMap's (ODbL) require this credit wherever the weather is shown. */
export const WEATHER_CREDIT = 'Weather data from MET Norway (CC BY 4.0 / NLOD) · Place names © OpenStreetMap contributors (ODbL)';
const FORECAST = 'https://api.met.no/weatherapi/locationforecast/2.0/complete';
const OSM = 'https://nominatim.openstreetmap.org';

/** Capitals by Cloudflare's country code: name, latitude, longitude. */
const CAPITALS: Readonly<Record<string, readonly [string, number, number]>> = {
  KR: ['Seoul', 37.57, 126.98], US: ['Washington', 38.9, -77.04], JP: ['Tokyo', 35.68, 139.69], CN: ['Beijing', 39.9, 116.41],
  TW: ['Taipei', 25.03, 121.57], HK: ['Hong Kong', 22.32, 114.17], SG: ['Singapore', 1.35, 103.82], TH: ['Bangkok', 13.76, 100.5],
  VN: ['Hanoi', 21.03, 105.85], PH: ['Manila', 14.6, 120.98], ID: ['Jakarta', -6.21, 106.85], MY: ['Kuala Lumpur', 3.14, 101.69],
  IN: ['New Delhi', 28.61, 77.21], AU: ['Canberra', -35.28, 149.13], NZ: ['Wellington', -41.29, 174.78], CA: ['Ottawa', 45.42, -75.7],
  MX: ['Mexico City', 19.43, -99.13], BR: ['Brasília', -15.79, -47.88], AR: ['Buenos Aires', -34.6, -58.38], CL: ['Santiago', -33.45, -70.67],
  CO: ['Bogotá', 4.71, -74.07], PE: ['Lima', -12.05, -77.04], GB: ['London', 51.51, -0.13], IE: ['Dublin', 53.35, -6.26],
  FR: ['Paris', 48.86, 2.35], DE: ['Berlin', 52.52, 13.4], ES: ['Madrid', 40.42, -3.7], PT: ['Lisbon', 38.72, -9.14],
  IT: ['Rome', 41.9, 12.5], NL: ['Amsterdam', 52.37, 4.9], BE: ['Brussels', 50.85, 4.35], CH: ['Bern', 46.95, 7.45],
  AT: ['Vienna', 48.21, 16.37], SE: ['Stockholm', 59.33, 18.07], NO: ['Oslo', 59.91, 10.75], DK: ['Copenhagen', 55.68, 12.57],
  FI: ['Helsinki', 60.17, 24.94], PL: ['Warsaw', 52.23, 21.01], CZ: ['Prague', 50.08, 14.44], HU: ['Budapest', 47.5, 19.04],
  GR: ['Athens', 37.98, 23.73], TR: ['Ankara', 39.93, 32.86], UA: ['Kyiv', 50.45, 30.52], RO: ['Bucharest', 44.43, 26.1],
  IL: ['Jerusalem', 31.77, 35.21], AE: ['Abu Dhabi', 24.45, 54.38], SA: ['Riyadh', 24.71, 46.68], EG: ['Cairo', 30.04, 31.24],
  ZA: ['Pretoria', -25.75, 28.19], NG: ['Abuja', 9.08, 7.4], KE: ['Nairobi', -1.29, 36.82], MA: ['Rabat', 34.02, -6.84],
};
/** Where the country is not on the list: Greenwich, where the clocks start. */
const ELSEWHERE = CAPITALS.GB!;
/** The places that read temperatures in Fahrenheit. */
const FAHRENHEIT = new Set(['US', 'LR', 'FM', 'MH', 'PW', 'BS', 'BZ', 'KY']);

/**
 * The place the weather is for. `at` is "lat,lon" from the person's own device; it is kept only to two decimals
 * (about a kilometre), and anything that is not a place on Earth falls back to the capital.
 */
export function placeOf(country: string, at?: string | null): Place {
  const c = country.toUpperCase(), unit: Unit = FAHRENHEIT.has(c) ? 'F' : 'C';
  const [name, lat, lon] = CAPITALS[c] ?? ELSEWHERE;
  const m = at?.match(/^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/);
  if (m) {
    const y = Number(m[1]), x = Number(m[2]);
    if (Math.abs(y) <= 90 && Math.abs(x) <= 180) return { name: 'Here', lat: Math.round(y * 100) / 100, lon: Math.round(x * 100) / 100, unit, here: true, country: c };
  }
  return { name, lat, lon, unit, here: false, country: CAPITALS[c] ? c : 'GB' };
}

/**
 * The name of where the person is (the city, not "Here"), from OpenStreetMap's reverse geocoder
 * (nominatim.openstreetmap.org, no key; its policy asks for light use and caching: Cloudflare keeps each answer a week,
 * and the place is already rounded to about a kilometre). Null for the capital, which has its name, or when it does
 * not answer: the page then says "Here".
 */
export async function cityOf(p: Place, get: Fetch = fetch): Promise<string | null> {
  if (!p.here) return null;
  const q = new URLSearchParams({ format: 'jsonv2', lat: String(p.lat), lon: String(p.lon), zoom: '10', 'accept-language': 'en' });
  try {
    const res = await get(`${OSM}/reverse?` + q.toString(), { headers: { accept: 'application/json', 'user-agent': WEATHER_UA }, redirect: 'manual', signal: AbortSignal.timeout(6000), cf: { cacheTtl: 7 * 86400, cacheEverything: true } } as RequestInit);
    // workerd accepts only 'follow' or 'manual' (it throws on 'error'): under 'manual' a 3xx comes back as the answer and is refused here, never followed.
    if (res.status >= 300 && res.status < 400) return null;
    if (!res.ok) return null;
    const a = ((await res.json()) as { address?: Record<string, string> }).address ?? {};
    const name = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county ?? null;
    // A Korean city's, county's or district's ending (-si, -gun, -gu) is not part of its name.
    return name ? name.replace(/(?<=\p{L})-(?:si|gun|gu)$/u, '').slice(0, 40) : null;
  } catch { return null; }
}

/**
 * A place the person asks about by name, from OpenStreetMap's Nominatim (no key, ODbL; the same geocoder the reverse
 * lookup uses), kept to two decimals and read in the unit its country reads. Asked in the language the name is written
 * in (accept-language ko for Korean). Null for an empty name, no match, or no answer: the page then says nothing was
 * found, and never guesses a place.
 */
export async function placeFound(q: string, get: Fetch = fetch): Promise<Place | null> {
  const name = q.trim().slice(0, 60);
  if (!name) return null;
  const language = /[\u3131-\uD7A3]/.test(name) ? 'ko' : 'en';
  const params = new URLSearchParams({ format: 'jsonv2', q: name, limit: '1', addressdetails: '1', 'accept-language': language });
  try {
    const res = await get(`${OSM}/search?${params}`, { headers: { accept: 'application/json', 'user-agent': WEATHER_UA }, redirect: 'manual', signal: AbortSignal.timeout(6000), cf: { cacheTtl: 86400, cacheEverything: true } } as RequestInit);
    // A redirect is never followed: a 3xx is no answer.
    if (res.status >= 300 && res.status < 400) return null;
    if (!res.ok) return null;
    const hits = (await res.json()) as { name?: string; display_name?: string; lat?: string; lon?: string; address?: { country_code?: string } }[];
    const hit = Array.isArray(hits) ? hits[0] : undefined;
    const lat = Number(hit?.lat), lon = Number(hit?.lon);
    if (!hit || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    const country = String(hit.address?.country_code ?? '').toUpperCase();
    return { name: (hit.name || String(hit.display_name ?? '').split(',')[0] || name).trim().slice(0, 40), lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100, unit: FAHRENHEIT.has(country) ? 'F' : 'C', here: false, country };
  } catch { return null; }
}

/** The sky a WMO weather code names ("WMO Weather interpretation codes"). Kept for code that still hands one in. */
export function kindOf(code: number): Kind {
  if (code <= 2) return 'clear';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'rain';
}

/** The sky a MET Norway symbol code names ("clearsky_day", "partlycloudy_night", "lightrain", "sleet"...). */
export function kindOfSymbol(symbol: unknown): Kind {
  const s = String(symbol ?? '').toLowerCase().split('_')[0]!;
  if (s.includes('thunder')) return 'storm';
  if (s.includes('snow') || s.includes('sleet')) return 'snow';
  if (s.includes('rain')) return 'rain';
  if (s === 'fog') return 'fog';
  if (s === 'cloudy') return 'cloud';
  return 'clear';
}

/** Minutes east of UTC at an instant in an IANA time zone, daylight saving at that date included. */
function shiftOf(tz: string, at: number): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(at));
    const p: Record<string, number> = {};
    for (const x of parts) if (x.type !== 'literal') p[x.type] = Number(x.value);
    const utc = Date.UTC(p.year!, p.month! - 1, p.day!, (p.hour ?? 0) % 24, p.minute!, p.second!);
    return Math.round((utc - Math.floor(at / 1000) * 1000) / 60000);
  } catch { return 0; }
}
const clockAt = (ms: number, shift: number): string => new Date(ms + shift * 60_000).toISOString().slice(11, 16);
const dateAt = (ms: number, shift: number): string => new Date(ms + shift * 60_000).toISOString().slice(0, 10);

/**
 * Sunrise and sunset for a place's local date, by the standard solar-position calculation (NOAA; about a minute of the
 * observatory's own tables). Null at a pole in the polar day or night, where there is no rise or set to give.
 */
export function sunTimes(lat: number, lon: number, day: string, shift: number): { rise: number; set: number } | null {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return null;
  const rad = Math.PI / 180;
  const localNoonUtc = Date.UTC(y, m - 1, d, 12) - shift * 60_000;
  const JD = localNoonUtc / 86_400_000 + 2440587.5;
  const n = Math.round(JD - 2451545.0 + 0.0008);
  const Js = n - lon / 360;
  const M = (357.5291 + 0.98560028 * Js) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const lam = (M + C + 180 + 102.9372) % 360;
  const Jt = 2451545.0 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * lam * rad);
  const sd = Math.sin(lam * rad) * Math.sin(23.44 * rad), cd = Math.sqrt(1 - sd * sd);
  const cosw = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * sd) / (Math.cos(lat * rad) * cd);
  if (!Number.isFinite(cosw) || Math.abs(cosw) > 1) return null;
  const w = Math.acos(cosw) / rad / 360;
  const at = (J: number): number => (J - 2440587.5) * 86_400_000;
  return { rise: at(Jt - w), set: at(Jt + w) };
}

interface MetPoint {
  time?: string;
  data?: {
    instant?: { details?: Record<string, number | undefined> };
    next_1_hours?: { summary?: { symbol_code?: string }; details?: Record<string, number | undefined> };
    next_6_hours?: { summary?: { symbol_code?: string }; details?: Record<string, number | undefined> };
  };
}

/**
 * Today's weather and the next twelve hours at the place, from MET Norway's Locationforecast 2.0 ("complete": it
 * carries apparent temperature, UV and precipitation probability too), converted to the place's unit and clock.
 * Null when MET Norway does not answer. An answer is kept ten minutes at Cloudflare's edge, by place (already
 * rounded to a kilometre): the first page of every new person is this one, and the same place is not asked again for
 * each of them. `fresh` asks the source itself, for the system's heartbeat, which must prove the source answers and
 * not that a copy does (src/beat/beat.ts).
 */
export async function readWeather(p: Place, get: Fetch = fetch, fresh = false): Promise<Weather | null> {
  const q = new URLSearchParams({ lat: String(p.lat), lon: String(p.lon) });
  try {
    const res = await get(`${FORECAST}?${q}`, {
      headers: { accept: 'application/json', 'user-agent': WEATHER_UA }, redirect: 'manual', signal: AbortSignal.timeout(6000),
      ...(fresh ? {} : { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 600, '400-599': 0 } } }),
    } as RequestInit);
    // A redirect is never followed: a 3xx is no answer.
    if (res.status >= 300 && res.status < 400) return null;
    if (!res.ok) return null;
    const a = (await res.json()) as { properties?: { timeseries?: MetPoint[] } };
    const series = a.properties?.timeseries;
    if (!Array.isArray(series) || !series.length) return null;
    const t0 = Date.parse(series[0]!.time ?? '');
    if (!Number.isFinite(t0)) return null;
    const shift = shiftOf(zoneOf(p.country, p.lon), t0);
    const today = dateAt(t0, shift);
    const deg = (c: number): number => (p.unit === 'F' ? Math.round(c * 9 / 5 + 32) : Math.round(c));
    const speed = p.unit === 'F' ? 2.23694 : 3.6; // m/s to mph or km/h
    type Row = { ms: number; temp: number; feels: number; wind: number; uv: number; hum: number; kind: Kind; rain: number; mm: number; max: number; min: number; localDay: string };
    const rows: Row[] = [];
    for (const e of series) {
      const ms = Date.parse(e.time ?? '');
      const d = e.data ?? {}, inst = d.instant?.details ?? {}, n1 = d.next_1_hours?.details ?? {}, n6 = d.next_6_hours?.details ?? {};
      const temp = Number(inst.air_temperature);
      if (!Number.isFinite(ms) || !Number.isFinite(temp)) continue;
      const feels = Number(inst.apparent_air_temperature), wind = Number(inst.wind_speed), uv = Number(inst.ultraviolet_index_clear_sky), hum = Number(inst.relative_humidity);
      rows.push({
        ms, temp, feels: Number.isFinite(feels) ? feels : temp, wind: Number.isFinite(wind) ? wind : 0, uv: Number.isFinite(uv) ? uv : 0, hum: Number.isFinite(hum) ? hum : 0,
        kind: kindOfSymbol(d.next_1_hours?.summary?.symbol_code ?? d.next_6_hours?.summary?.symbol_code),
        rain: Math.round(Number(n1.probability_of_precipitation) || 0), mm: Math.round((Number(n1.precipitation_amount) || 0) * 10) / 10,
        max: Number(n6.air_temperature_max), min: Number(n6.air_temperature_min), localDay: dateAt(ms, shift),
      });
    }
    if (!rows.length) return null;
    const first = rows[0]!, todays = rows.filter((r) => r.localDay === today);
    const hourTemps = (todays.length ? todays : rows).map((r) => r.temp);
    const maxes = todays.map((r) => r.max).filter(Number.isFinite), mins = todays.map((r) => r.min).filter(Number.isFinite);
    const hiC = maxes.length ? Math.max(...maxes) : Math.max(...hourTemps), loC = mins.length ? Math.min(...mins) : Math.min(...hourTemps);
    const uvMax = Math.max(...(todays.length ? todays : rows).map((r) => r.uv));
    const sun = sunTimes(p.lat, p.lon, today, shift);
    const sunrise = sun ? clockAt(sun.rise, shift) : '', sunset = sun ? clockAt(sun.set, shift) : '';
    const nowHm = clockAt(first.ms, shift);
    const day = sunrise && sunset ? nowHm > sunrise && nowHm < sunset : true;
    return {
      now: deg(first.temp), feels: deg(first.feels), kind: first.kind, day, hi: deg(hiC), lo: deg(loC),
      wind: Math.round(first.wind * speed), uv: Math.round(uvMax), sunrise, sunset,
      hours: rows.slice(0, 12).map((r) => ({ at: clockAt(r.ms, shift), temp: deg(r.temp), kind: r.kind, rain: r.rain, feels: deg(r.feels), wind: Math.round(r.wind * speed), uv: Math.round(r.uv * 10) / 10, mm: r.mm, humidity: Math.round(r.hum) })),
    };
  } catch { return null; }
}

/**
 * The hour the front travels to: the first hour rain is most likely, when it is at least even odds' worth (30%); else
 * the wettest hour when rain is forecast in millimetres (MET Norway does not always give a probability); otherwise the
 * hour furthest from now in temperature. Never now itself, so the front always goes somewhere.
 */
export function momentOf(w: Weather): number {
  const hs = w.hours.slice(1);
  if (!hs.length) return 0;
  const wet = Math.max(...hs.map((h) => h.rain));
  if (wet >= 30) return 1 + hs.findIndex((h) => h.rain === wet);
  const mm = Math.max(...hs.map((h) => h.mm));
  if (mm >= 0.5) return 1 + hs.findIndex((h) => h.mm === mm);
  const far = Math.max(...hs.map((h) => Math.abs(h.temp - w.now)));
  return 1 + hs.findIndex((h) => Math.abs(h.temp - w.now) === far);
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
/** How long the front plays, in seconds. Drawn by code with its own beats, so not the maker's length (src/page/make.ts: about eight). */
const D = 14;
const WORD: Record<Kind, string> = { clear: 'Clear', cloud: 'Cloudy', fog: 'Fog', rain: 'Rain', snow: 'Snow', storm: 'Thunder' };
/** The sky behind the numbers, by kind and by day or night. */
const SKY: Record<Kind, [string, string]> = {
  clear: ['#3E7CC9', '#9CC6EE'], cloud: ['#59677A', '#A9B4C2'], fog: ['#7D858E', '#C9CDD1'],
  rain: ['#2F3D50', '#6A7B90'], snow: ['#8FA3B8', '#E4EAF0'], storm: ['#1F2533', '#4B5468'],
};
const NIGHT: [string, string] = ['#0E1424', '#2A3550'];

export type Phase = 'day' | 'glow' | 'night';
const mins = (hm: string): number => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
/** The light at a clock time ("HH:MM"): within an hour of sunrise or sunset the glow, between them day, else night. */
export function phaseOf(at: string, sunrise: string, sunset: string): Phase {
  const t = mins(at), up = mins(sunrise), down = mins(sunset);
  if (Math.abs(t - up) <= 60 || Math.abs(t - down) <= 60) return 'glow';
  return t > up && t < down ? 'day' : 'night';
}
/** The sky at night, by kind: the day's colours with the light taken out. */
const DARK: Record<Kind, [string, string]> = {
  clear: NIGHT, cloud: ['#161C28', '#363F50'], fog: ['#1C2128', '#454B54'],
  rain: ['#10161F', '#2A3444'], snow: ['#1E2836', '#4A5668'], storm: ['#0B0F17', '#262C3A'],
};
/** The glow at either edge of the day: the sky's top, warmed toward the horizon. */
const GLOW: Record<Kind, [string, string]> = {
  clear: ['#3A4A86', '#F2A15E'], cloud: ['#4A5068', '#D9967A'], fog: ['#6B6A74', '#D8B49C'],
  rain: ['#2E3448', '#8C6E72'], snow: ['#6E7896', '#E8C2B0'], storm: ['#1E2232', '#6A4E58'],
};
const skyOf = (k: Kind, ph: Phase): [string, string] => (ph === 'night' ? DARK : ph === 'glow' ? GLOW : SKY)[k];

/** A small drawn glyph for an hour's sky. */
const glyph = (k: Kind): string => ({
  clear: '<circle cx="12" cy="12" r="5" fill="#F5C04A"/>',
  cloud: '<path d="M7 17h10a4 4 0 0 0 0-8 6 6 0 0 0-11 2 3 3 0 0 0 1 6z" fill="#D8DEE6"/>',
  fog: '<path d="M4 9h16M6 13h12M4 17h16" stroke="#D8DEE6" stroke-width="2" stroke-linecap="round"/>',
  rain: '<path d="M7 14h10a4 4 0 0 0 0-8 6 6 0 0 0-11 2 3 3 0 0 0 1 6z" fill="#B8C3D1"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3" stroke="#7FB2F0" stroke-width="2" stroke-linecap="round"/>',
  snow: '<path d="M7 14h10a4 4 0 0 0 0-8 6 6 0 0 0-11 2 3 3 0 0 0 1 6z" fill="#E4EAF0"/><circle cx="8" cy="19" r="1.3" fill="#fff"/><circle cx="12" cy="20" r="1.3" fill="#fff"/><circle cx="16" cy="19" r="1.3" fill="#fff"/>',
  storm: '<path d="M7 14h10a4 4 0 0 0 0-8 6 6 0 0 0-11 2 3 3 0 0 0 1 6z" fill="#8C96A6"/><path d="M12 14l-2 4h3l-2 4" stroke="#F5C04A" stroke-width="2" fill="none" stroke-linejoin="round"/>',
}[k]);
const icon = (k: Kind, size = 24): string => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${glyph(k)}</svg>`;

/** What falls or drifts across the sky on the front face, drawn by the page itself, in three depths. */
function weatherLayer(k: Kind, day: boolean): string {
  const deep = (n: number, f: (i: number, z: number) => string): string => [0, 1, 2].map((z) => Array.from({ length: n }, (_, i) => f(i, z)).join('')).join('');
  if (k === 'rain' || k === 'storm') return `<div class="fall rain">${deep(18, (i, z) => `<i class="z${z}" style="left:${(i * 37 + z * 13) % 100}%;animation-delay:-${((i * .17 + z * .31) % 1.4).toFixed(2)}s"></i>`)}</div>${k === 'storm' ? '<div class="flash"></div>' : ''}`;
  if (k === 'snow') return `<div class="fall snow">${deep(14, (i, z) => `<i class="z${z}" style="left:${(i * 29 + z * 11) % 100}%;animation-delay:-${((i * .53 + z * 1.7) % 9).toFixed(2)}s"></i>`)}</div>`;
  const clouds = (n: number): string => `<div class="clouds">${deep(n, (i, z) => `<i class="z${z}" style="top:${(8 + ((i * 23 + z * 17) % 50))}%;animation-delay:-${((i * 19 + z * 7) % 60)}s"></i>`)}</div>`;
  if (k === 'clear') return day ? `<div class="sun"></div>${clouds(1)}` : `<div class="stars">${Array.from({ length: 46 }, (_, i) => `<i style="left:${(i * 73 + i * i * 7) % 100}%;top:${(i * i * 13 + i * 31) % 62}%;animation-delay:-${((i * .37) % 4).toFixed(2)}s"></i>`).join('')}</div><div class="moon"></div>`;
  return clouds(k === 'fog' ? 4 : 3);
}

/**
 * The page. Front: the sky moving, the temperature rising to what it is, the place and the day's high and low. Back,
 * where it stands: the next twelve hours (each can be tapped), and at the capital the way to say where they are (the
 * app asks the device; the page only asks the app); where they are, feels-like, wind, UV, sunrise and sunset; and a search
 * for any other place (it goes to the app's own route, which finds the place; with none found, `miss`, the page opens on
 * its back with the field shaking, no words). It knows when it was read
 * (readAt): left open past half an hour, it reads the weather again the next time it is seen (not fixed).
 */
export function weatherPage(p: Place, w: Weather, readAt: number = Date.now(), miss = false): string {
  // Every look the next hours have (kind and light), drawn once each; the front shows the one of the hour the mark is
  // on, crossfading as it moves ("애플 네이티브 앱처럼"). Now is the first hour, as it is.
  const nowPhase: Phase = w.day ? (w.hours[0] ? phaseOf(w.hours[0].at, w.sunrise, w.sunset) : 'day') : (w.hours[0] && phaseOf(w.hours[0].at, w.sunrise, w.sunset) === 'glow' ? 'glow' : 'night');
  const lookOfHour = w.hours.map((h, i) => (i === 0 ? `${w.kind}-${nowPhase === 'night' ? 'night' : nowPhase}` : `${h.kind}-${phaseOf(h.at, w.sunrise, w.sunset)}`));
  const looks = [...new Set(lookOfHour.length ? lookOfHour : [`${w.kind}-${nowPhase}`])];
  const [top, bottom] = skyOf(w.kind, nowPhase);
  const deg = `°${p.unit}`, speed = p.unit === 'F' ? 'mph' : 'km/h';
  const moment = momentOf(w);
  const hours = `<div class="hours">${w.hours.map((h, i) => `<button class="hour${i === 0 ? ' on' : ''}" type="button" data-i="${i}"><span>${esc(h.at.slice(0, 2))}</span>${icon(h.kind)}<b data-t="${h.temp}">${h.temp}°</b><small>${h.rain ? h.rain + '%' : ''}</small></button>`).join('')}</div>`;
  const search = `<form class="search${miss ? ' miss' : ''}" data-search action="#"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15 15l5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input id="q" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="words" spellcheck="false" maxlength="60" aria-label="Search a place" placeholder="City"></form>`;
  // What an hour tapped on the back shows (it gave nothing new and sent the person back to the front): the
  // facts below turn to that hour's. The first hour is now, from the current reading. Sunrise and sunset belong to the day.
  const first = w.hours[0];
  const fact = (key: string, name: string, v: number | string, unit = '', t = false): string => `<div><dt>${name}</dt><dd data-f="${key}"${t ? ` data-t="${v}"` : ''}>${t ? v + '°' : v + unit}</dd></div>`;
  const facts = `<dl class="facts">${fact('feels', 'Feels like', w.feels, '', true)}${fact('wind', 'Wind', w.wind, ' ' + speed)}${fact('uv', 'UV', first ? first.uv : w.uv)}${fact('mm', 'Rain', first ? first.mm : 0, ' mm')}${fact('humidity', 'Humidity', first ? first.humidity : 0, '%')}<div><dt>Sunrise</dt><dd>${esc(w.sunrise)}</dd></div><div><dt>Sunset</dt><dd>${esc(w.sunset)}</dd></div></dl>`;
  const back = p.here
    ? `${hours}
      ${facts}`
    : `${hours}
      ${facts}
      <button class="locate" type="button" data-locate><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4L3 11l7 3 3 7z" fill="currentColor"/></svg>Weather where I am</button>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(p.name)}</title>
<style>
  :root { --ty: max(14vh, calc(var(--tf-top, 0px) + 2vh)); }
  html, body { margin: 0; height: 100%; overflow: hidden; font-family: -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: #fff; background: ${bottom}; }
  .face { position: absolute; inset: 0; transition: opacity .6s ease; }
  .front { background: ${bottom}; }
  .sky { position: absolute; inset: 0; opacity: 0; transition: opacity .9s ease; overflow: hidden; }
  .sky.on { opacity: 1; }
  .back { opacity: 0; visibility: hidden; background: linear-gradient(${top}, ${bottom}); }
  /* The back's column stands between the app's header (--tf-top) and its foot (drawn outside the page by the app since 12-13; --tf-safe-bottom in focus), centred
     where it fits and scrolled where it does not, so nothing runs under either. */
  .leaf { position: absolute; left: 0; right: 0; top: calc(var(--tf-top, 0px) + 2vh); bottom: calc(var(--tf-safe-bottom, 0px) + 2vh); display: flex; flex-direction: column; justify-content: center; justify-content: safe center; gap: 4vh; padding: 0 calc(var(--tf-safe-right, 0px) + 4vw) 0 8vw; box-sizing: border-box; overflow-y: auto; scrollbar-width: none; }
  body.turned .front { opacity: 0; } body.turned .back { opacity: 1; visibility: visible; }
  .place { position: absolute; left: 8vw; top: var(--ty); font-size: 5vmin; font-weight: 600; letter-spacing: -.01em; opacity: var(--k, 0); }
  .temp { position: absolute; left: 7vw; top: calc(var(--ty) + 5vh); font-size: 30vmin; font-weight: 200; letter-spacing: -.05em; line-height: 1; font-variant-numeric: tabular-nums; }
  .temp sup { font-size: .32em; font-weight: 300; vertical-align: .9em; }
  .line { position: absolute; left: 8vw; top: calc(var(--ty) + 5vh + 32vmin); font-size: 4.4vmin; opacity: var(--k, 0); }
  .sun { position: absolute; right: calc(var(--tf-safe-right, 0px) + 12vw); top: 2vh; width: 24vmin; height: 24vmin; border-radius: 50%; background: radial-gradient(circle at 40% 38%, #FFE7A0, #F5B33A); box-shadow: 0 0 14vmin 2vmin #F5B33A77; animation: glow 6s ease-in-out infinite alternate; }
  .moon { position: absolute; right: calc(var(--tf-safe-right, 0px) + 14vw); top: 3vh; width: 18vmin; height: 18vmin; border-radius: 50%; box-shadow: -4vmin 3vmin 0 0 #E9E4D4; transform: rotate(-20deg); }
  @keyframes glow { to { transform: scale(1.05); box-shadow: 0 0 22vmin 4vmin #F5B33A99; } }
  .clouds i { position: absolute; left: -60vw; border-radius: 50%; background: radial-gradient(closest-side, #ffffffa0, #ffffff00); animation: drift linear infinite; }
  .clouds .z0 { width: 40vmin; height: 12vmin; opacity: .35; filter: blur(2.4vmin); animation-duration: 70s; }
  .clouds .z1 { width: 70vmin; height: 20vmin; opacity: .45; filter: blur(1.8vmin); animation-duration: 48s; }
  .clouds .z2 { width: 110vmin; height: 34vmin; opacity: .5; filter: blur(1.2vmin); animation-duration: 30s; }
  @keyframes drift { to { transform: translateX(190vw); } }
  .fall i { position: absolute; top: -12vh; display: block; }
  .rain i { width: 1px; height: 6vh; background: linear-gradient(#bfd7f500, #BFD7F5); animation: drop linear infinite; }
  .rain .z0 { opacity: .3; animation-duration: 1.5s; } .rain .z1 { opacity: .55; width: 1.5px; animation-duration: 1.05s; } .rain .z2 { opacity: .85; width: 2px; height: 11vh; animation-duration: .7s; }
  .flash { position: absolute; inset: 0; background: #fff; opacity: 0; animation: flash 9s infinite; }
  @keyframes flash { 0%, 91%, 94%, 100% { opacity: 0; } 92% { opacity: .35; } 93% { opacity: .1; } }
  .snow i { border-radius: 50%; background: #fff; animation: flake linear infinite; }
  .snow .z0 { width: .9vmin; height: .9vmin; opacity: .5; animation-duration: 12s; } .snow .z1 { width: 1.5vmin; height: 1.5vmin; opacity: .75; animation-duration: 8s; } .snow .z2 { width: 2.4vmin; height: 2.4vmin; opacity: .9; filter: blur(.3vmin); animation-duration: 5.5s; }
  .stars i { position: absolute; width: 2px; height: 2px; border-radius: 50%; background: #fff; animation: twinkle 4s ease-in-out infinite alternate; }
  @keyframes twinkle { from { opacity: .15; } to { opacity: .9; } }
  @keyframes drop { to { transform: translateY(120vh) translateX(-6vw); } }
  @keyframes flake { 50% { transform: translateY(55vh) translateX(3vw); } to { transform: translateY(120vh) translateX(-2vw); } }
  .back h2 { margin: 0; font-size: 5vmin; font-weight: 600; } .back h2 small { font-weight: 400; opacity: .75; margin-left: 2vmin; }
  .hours { display: grid; grid-template-columns: repeat(6, 1fr); gap: 3vh 2vw; }
  .hour { display: grid; justify-items: center; gap: .8vh; font: inherit; font-size: 3.4vmin; color: inherit; background: none; border: 0; padding: 1vh 0; border-radius: 3vmin; cursor: pointer; transition: background .15s; }
  .hour:active { background: #ffffff22; } .hour.on { background: #ffffff2e; } .hour span { opacity: .75; } .hour small { color: #BFD7F5; min-height: 1.2em; }
  .facts { margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(22vmin, 1fr)); gap: 3vh 4vw; }
  .facts dd.swap { animation: swap .28s ease; } @keyframes swap { from { opacity: 0; transform: translateY(1vmin); } }
  .facts dt { font-size: 3vmin; opacity: .7; } .facts dd { margin: .6vh 0 0; font-size: 5.4vmin; font-weight: 500; }
  .credit { margin: 0; font-size: 2.6vmin; opacity: .55; }
  .locate { align-self: flex-start; display: inline-flex; align-items: center; gap: 2vmin; border: 0; border-radius: 999px; padding: 2vh 5vmin; font: 600 4vmin/1 inherit; color: #141414; background: #fff; cursor: pointer; }
  .search { display: flex; align-items: center; gap: 2.4vmin; box-sizing: border-box; width: 100%; max-width: 70vmin; padding: 0 3.6vmin; height: 7.4vh; min-height: 44px; border-radius: 999px; background: #ffffff1f; color: #fff; }
  .search input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: inherit; font: 500 4vmin/1 inherit; -webkit-appearance: none; appearance: none; }
  .search input::placeholder { color: #ffffff80; } .search input::-webkit-search-cancel-button { display: none; }
  .search:focus-within { background: #ffffff33; }
  .search.miss { animation: shake .45s ease .3s 1 both; }
  @keyframes shake { 20% { transform: translateX(-1.6vmin); } 40% { transform: translateX(1.4vmin); } 60% { transform: translateX(-1vmin); } 80% { transform: translateX(.6vmin); } to { transform: none; } }
  /* The hours ahead, held in the hand: a hairline, and where on it the sky now is. */
  .when { position: absolute; left: 8vw; right: calc(var(--tf-safe-right, 0px) + 6vw); bottom: calc(var(--tf-safe-bottom, 0px) + 5vh); height: 1px; background: #ffffff2e; }
  .when i { position: absolute; top: -1px; left: 0; width: 7vmin; height: 3px; margin-left: -3.5vmin; border-radius: 2px; background: #fff; opacity: 0; transition: opacity .3s; }
  .when b { position: absolute; left: 50%; bottom: 2.2vh; transform: translateX(-50%); font-size: 3.2vmin; font-weight: 600; font-variant-numeric: tabular-nums; }
  .front { touch-action: pan-y; }
  body.held .face * { animation-play-state: paused; }
  .line b, .back h2 small b { font-weight: inherit; }
  /* The unit, °C or °F: a button on both faces; under it a hairline the first sweep runs along once, then a
     short light under the unit that is on. */
  .units { position: absolute; z-index: 2; top: calc(var(--ty) - 1.6vh); right: calc(var(--tf-safe-right, 0px) + 6vw); display: flex; border: 0; background: none; padding: 1.6vh 0; margin: 0; font: 600 3.6vmin/1 inherit; color: #fff; cursor: pointer; }
  .units span { padding: 0 2.6vmin; opacity: .45; transition: opacity .25s; } .units span.on { opacity: 1; }
  .units i { position: absolute; left: 0; right: 0; bottom: 0; height: 1px; background: #ffffff26; overflow: hidden; }
  .units i::before { content: ''; position: absolute; top: 0; bottom: 0; width: 45%; left: -45%; background: linear-gradient(90deg, transparent, #fff, transparent); animation: laser 3s ease-in-out .5s 1 both; }
  .units i::after { content: ''; position: absolute; bottom: 0; height: 1px; width: 50%; left: var(--at, 0%); background: #fff; transition: left .3s ease; animation: settle .4s ease 3.5s 1 both; }
  @keyframes laser { to { left: 100%; } }
  @keyframes settle { from { opacity: 0; } to { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .units i::before { animation: none; display: none; } .units i::after { animation: none; } }
  @media (prefers-reduced-motion: reduce) { .sun, .clouds i, .fall i, .stars i, .flash, .search.miss, .facts dd.swap { animation: none; } }
</style></head>
<body>
  <section class="face front">
    ${looks.map((l, i) => { const [k, ph] = l.split('-') as [Kind, Phase]; const [a, b] = skyOf(k, ph); return `<div class="sky${i === 0 ? ' on' : ''}" data-look="${l}" style="background:linear-gradient(${a}, ${b})">${weatherLayer(k, ph !== 'night')}</div>`; }).join('')}
    <div class="place">${esc(p.name)}</div>
    <div class="temp"><span id="t">${w.now}</span><sup id="u">${deg}</sup></div>
    <div class="line"><span id="w">${WORD[w.kind]}</span></div>
    <div class="when" aria-hidden="true"><i id="cur"><b id="mh"></b></i></div>
  </section>
  <section class="face back" aria-hidden="true"><div class="leaf">
    <h2>${esc(p.name)}<small><b data-t="${w.now}">${w.now}°</b> · ${WORD[w.kind]}</small></h2>
    ${search}
    ${back}
    <p class="credit">${esc(WEATHER_CREDIT)}</p>
  </div></section>
  <button class="units" type="button" aria-label="Temperature unit" data-units><span data-u="C"${p.unit === 'C' ? ' class="on"' : ''}>°C</span><span data-u="F"${p.unit === 'F' ? ' class="on"' : ''}>°F</span><i></i></button>
<script>
  // The page keeps its own time (tiffinTime). 0-2.5 s: the sky, and the temperature rising to what it is. 3.5-7.5 s:
  // the sky itself goes on to the hour that matters (momentOf), the number and the word following; it stays there,
  // comes back to now by 12 s, and at ${D} s the page turns to stand. A sideways drag holds the hours in the hand: the
  // sky goes where the finger takes it, and comes back to now when it lets go.
  var d = ${D}, t = ${miss ? D : 0}, held = false, last = 0, now = ${w.now}, M = ${moment}, back = document.querySelector('.back'), num = document.getElementById('t');
  var H = ${JSON.stringify([w.now, ...w.hours.slice(1).map((h) => h.temp)])}, W = ${JSON.stringify(w.hours.map((h) => WORD[h.kind]))};
  W[0] = ${JSON.stringify(WORD[w.kind])};
  var L = ${JSON.stringify(lookOfHour.map((l) => looks.indexOf(l)))}, skies = document.querySelectorAll('.sky'), lit = -1, N = Math.max(1, H.length - 1);
  var C = ${JSON.stringify(w.hours.map((h) => h.at.slice(0, 5)))}, mh = document.getElementById('mh'), cur = document.getElementById('cur'), word = document.getElementById('w');
  var hand = null, home = null, front = document.querySelector('.front');
  // The unit the page was read in (B) and the one shown (U); the toggle turns every temperature on the page.
  var B = ${JSON.stringify(p.unit)}, U = B, units = document.querySelector('[data-units]'), sup = document.getElementById('u'), temps = document.querySelectorAll('[data-t]');
  function cv(v) { return U === B ? v : U === 'F' ? v * 9 / 5 + 32 : (v - 32) * 5 / 9; }
  function paint() {
    for (var i = 0; i < temps.length; i++) temps[i].textContent = Math.round(cv(Number(temps[i].dataset.t))) + '°';
    if (sup) sup.textContent = '°' + U;
    if (units) { units.style.setProperty('--at', U === 'C' ? '0%' : '50%'); var us = units.querySelectorAll ? units.querySelectorAll('span') : []; for (var j = 0; j < us.length; j++) us[j].classList.toggle('on', us[j].dataset.u === U); }
  }
  if (units) units.addEventListener('click', function () { U = U === 'C' ? 'F' : 'C'; paint(); show(); });
  function c01(x) { return Math.max(0, Math.min(1, x)); }
  function ease(x) { x = c01(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function at(a, f) { var i = Math.floor(f), j = Math.min(a.length - 1, i + 1), u = f - i; return a[i] + (a[j] - a[i]) * u; }
  function auto() { return t < 3.5 ? 0 : t < 7.5 ? M * ease((t - 3.5) / 4) : t < 10 ? M : M * (1 - ease((t - 10) / 2)); }
  function show() {
    var f = hand != null ? hand : auto();
    num.textContent = String(Math.round(cv(at(H, f))));
    word.textContent = W[Math.round(f)] || W[0];
    var on = L[Math.round(f)] || 0;
    if (on !== lit) { for (var s = 0; s < skies.length; s++) skies[s].classList.toggle('on', s === on); lit = on; }
    if (cur) { cur.style.left = (f / N * 100) + '%'; cur.style.opacity = f > .05 ? '1' : '0'; }
    if (mh) mh.textContent = f > .05 ? C[Math.round(f)] : '';
    document.body.style.setProperty('--k', c01(t / 2).toFixed(3));
    var turned = t >= d;
    document.body.classList.toggle('turned', turned);
    document.body.classList.toggle('held', held);
    back.setAttribute('aria-hidden', turned ? 'false' : 'true');
    if (window.tiffinTime) window.tiffinTime(t, d);
  }
  // The hours in the hand: a drag across the front moves the sky through them (right is later); let go, it comes home.
  var sx = null, sy = 0, f0 = 0, side = false;
  function down(x, y) { sx = x; sy = y; side = false; f0 = hand != null ? hand : auto(); home = null; }
  function move(x, y, e) {
    if (sx == null) return;
    var dx = x - sx, dy = y - sy;
    if (!side && Math.abs(dx) > 8 && Math.abs(dx) > 1.5 * Math.abs(dy)) side = true;
    if (!side) return;
    if (e && e.cancelable) e.preventDefault();
    hand = c01((f0 + dx / (innerWidth * .8) * N) / N) * N; show();
  }
  function up() { if (sx == null) return; sx = null; if (side && hand != null) home = { from: hand, at: Date.now() }; }
  if (front) {
    front.addEventListener('touchstart', function (e) { if (e.touches.length === 1) down(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    front.addEventListener('touchmove', function (e) { move(e.touches[0].clientX, e.touches[0].clientY, e); }, { passive: false });
    front.addEventListener('touchend', up);
    front.addEventListener('touchcancel', up);
    front.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') down(e.clientX, e.clientY); });
    addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') move(e.clientX, e.clientY, e); });
    addEventListener('pointerup', function (e) { if (e.pointerType === 'mouse') up(); });
  }
  function frame(ms) {
    if (home) { var k = ease((Date.now() - home.at) / 700); hand = home.from * (1 - k); if (k >= 1) { hand = null; home = null; } show(); }
    if (last && !held && t < d && sx == null) { t = Math.min(d, t + Math.min(.1, (ms - last) / 1000)); show(); }
    last = ms; requestAnimationFrame(frame);
  }
  // An hour tapped on the back stays on the back: it is lit, and the facts below turn to that hour's.
  var hours = document.querySelectorAll('.back .hour'), facts = document.querySelectorAll('[data-f]');
  var F = ${JSON.stringify(w.hours.map((h, i) => (i === 0 ? { feels: w.feels, wind: w.wind, uv: h.uv, mm: h.mm, humidity: h.humidity } : { feels: h.feels, wind: h.wind, uv: h.uv, mm: h.mm, humidity: h.humidity })))};
  var UNIT = { wind: ${JSON.stringify(' ' + speed)}, mm: ' mm', humidity: '%' };
  function pick(i) { return function () {
    var f = F[i]; if (!f) return;
    for (var k = 0; k < hours.length; k++) hours[k].classList.toggle('on', k === i);
    for (var m = 0; m < facts.length; m++) {
      var key = facts[m].dataset.f;
      if (key === 'feels') facts[m].dataset.t = String(f.feels);
      else facts[m].textContent = f[key] + (UNIT[key] || '');
      facts[m].classList.remove('swap'); void facts[m].offsetWidth; facts[m].classList.add('swap');
    }
    paint();
  }; }
  for (var j = 0; j < hours.length; j++) hours[j].addEventListener('click', pick(Number(hours[j].dataset.i) || 0));
  addEventListener('tiffinhold', function () { held = true; show(); });
  addEventListener('tiffinresume', function () { held = false; show(); });
  addEventListener('tiffinseek', function (e) { t = Math.max(0, e.detail.t); show(); });
  // Where the person is is asked by the app, on its own page; the page only says it was asked for.
  var ask = document.querySelector('[data-locate]');
  if (ask) ask.addEventListener('click', function () { parent.postMessage({ tiffin: 'locate' }, '*'); });
  // A place asked for: the app's own route finds it and answers with its weather (this page reaches nothing itself).
  var find = document.querySelector('[data-search]');
  if (find) find.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = String(document.getElementById('q').value || '').trim();
    if (q) location.href = '/play/weather?q=' + encodeURIComponent(q);
  });
  // Never kept past half an hour: seen again after that (the app brought back, or left open), the page is read again.
  var READ = ${readAt}, STALE = 30 * 60 * 1000;
  function fresh() { if (!document.hidden && Date.now() - READ > STALE) location.reload(); }
  document.addEventListener('visibilitychange', fresh);
  setInterval(fresh, 60 * 1000);
  paint(); show(); requestAnimationFrame(frame);
</script>
</body></html>`;
}
