/*
 * The first page a person sees: today's weather (the made-up tide page was the worst opening; show the
 * weather of the country's capital first, and once the person shares where they are, the detail there). Read from
 * Open-Meteo (free, no key, open-meteo.com) by the worker; the page itself reaches nothing and draws every picture.
 * What it shows is what Open-Meteo answered, never a stand-in: with no answer the page is not served.
 */
export type Unit = 'C' | 'F';
export interface Place { name: string; lat: number; lon: number; unit: Unit; /** The person's own place, not the capital. */ here: boolean }
export type Kind = 'clear' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
/** One hour ahead: its sky, and what its detail shows when tapped (feels-like, wind, UV, rain in mm, humidity in %). */
export interface Hour { at: string; temp: number; kind: Kind; rain: number; feels: number; wind: number; uv: number; mm: number; humidity: number }
export interface Weather { now: number; feels: number; kind: Kind; day: boolean; hi: number; lo: number; wind: number; uv: number; sunrise: string; sunset: string; hours: Hour[] }
export type Fetch = (u: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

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
    if (Math.abs(y) <= 90 && Math.abs(x) <= 180) return { name: 'Here', lat: Math.round(y * 100) / 100, lon: Math.round(x * 100) / 100, unit, here: true };
  }
  return { name, lat, lon, unit, here: false };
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
    const res = await get('https://nominatim.openstreetmap.org/reverse?' + q.toString(), { headers: { accept: 'application/json', 'user-agent': 'tiffin.club weather' }, cf: { cacheTtl: 7 * 86400, cacheEverything: true } } as RequestInit);
    if (!res.ok) return null;
    const a = ((await res.json()) as { address?: Record<string, string> }).address ?? {};
    const name = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county ?? null;
    // A Korean city's, county's or district's ending (-si, -gun, -gu) is not part of its name.
    return name ? name.replace(/(?<=\p{L})-(?:si|gun|gu)$/u, '').slice(0, 40) : null;
  } catch { return null; }
}

/**
 * A place the person asks about by name, from Open-Meteo's geocoder (no key), kept to two decimals and read in the unit
 * its country reads. Asked in the language the name is written in (the geocoder finds "부산" only in Korean). Null for an
 * empty name, no match, or no answer: the page then says nothing was found, and never guesses a place.
 */
export async function placeFound(q: string, get: Fetch = fetch): Promise<Place | null> {
  const name = q.trim().slice(0, 60);
  if (!name) return null;
  const language = /[\u3131-\uD7A3]/.test(name) ? 'ko' : 'en';
  try {
    const res = await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=${language}&format=json`, { headers: { accept: 'application/json' }, cf: { cacheTtl: 86400, cacheEverything: true } } as RequestInit);
    if (!res.ok) return null;
    const hit = ((await res.json()) as { results?: { name: string; latitude: number; longitude: number; country_code?: string }[] }).results?.[0];
    if (!hit || !Number.isFinite(hit.latitude) || !Number.isFinite(hit.longitude)) return null;
    return { name: String(hit.name).slice(0, 40), lat: Math.round(hit.latitude * 100) / 100, lon: Math.round(hit.longitude * 100) / 100, unit: FAHRENHEIT.has((hit.country_code ?? '').toUpperCase()) ? 'F' : 'C', here: false };
  } catch { return null; }
}

/** The sky a WMO weather code names (open-meteo.com/en/docs, "WMO Weather interpretation codes"). */
export function kindOf(code: number): Kind {
  if (code <= 2) return 'clear';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'rain';
}

const r = (n: unknown): number => Math.round(Number(n) || 0);
const r1 = (n: unknown): number => Math.round((Number(n) || 0) * 10) / 10;
const clock = (iso: unknown): string => String(iso ?? '').slice(11, 16);

/**
 * Today's weather and the next twelve hours at the place; null when Open-Meteo does not answer. An answer is kept ten
 * minutes at Cloudflare's edge, by place (already rounded to a kilometre): the first page of every new person is this one,
 * and the same place is not asked of Open-Meteo for each of them (speed). `fresh` asks the source itself,
 * for the system's heartbeat, which must prove the source answers and not that a copy does (src/beat/beat.ts).
 */
export async function readWeather(p: Place, get: Fetch = fetch, fresh = false): Promise<Weather | null> {
  const q = new URLSearchParams({
    latitude: String(p.lat), longitude: String(p.lon), timezone: 'auto', forecast_days: '1', forecast_hours: '12',
    current: 'temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m',
    hourly: 'temperature_2m,weather_code,precipitation_probability,apparent_temperature,wind_speed_10m,uv_index,precipitation,relative_humidity_2m',
    daily: 'temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max',
    ...(p.unit === 'F' ? { temperature_unit: 'fahrenheit', wind_speed_unit: 'mph' } : {}),
  });
  try {
    const res = await get('https://api.open-meteo.com/v1/forecast?' + q.toString(), { headers: { accept: 'application/json' }, ...(fresh ? {} : { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 600, '400-599': 0 } } }) } as RequestInit);
    if (!res.ok) return null;
    const a = (await res.json()) as {
      current: Record<string, number>;
      hourly: { time: string[]; temperature_2m: number[]; weather_code: number[]; precipitation_probability: number[]; apparent_temperature: number[]; wind_speed_10m: number[]; uv_index: number[]; precipitation: number[]; relative_humidity_2m: number[] };
      daily: { temperature_2m_max: number[]; temperature_2m_min: number[]; sunrise: string[]; sunset: string[]; uv_index_max: number[] };
    };
    const c = a.current, h = a.hourly, d = a.daily;
    if (!c || !h?.time || !d) return null;
    return {
      now: r(c.temperature_2m), feels: r(c.apparent_temperature), kind: kindOf(Number(c.weather_code)), day: c.is_day === 1,
      hi: r(d.temperature_2m_max[0]), lo: r(d.temperature_2m_min[0]), wind: r(c.wind_speed_10m), uv: r(d.uv_index_max[0]),
      sunrise: clock(d.sunrise[0]), sunset: clock(d.sunset[0]),
      hours: h.time.slice(0, 12).map((t, i) => ({ at: clock(t), temp: r(h.temperature_2m[i]), kind: kindOf(Number(h.weather_code[i])), rain: r(h.precipitation_probability[i]), feels: r(h.apparent_temperature?.[i]), wind: r(h.wind_speed_10m?.[i]), uv: r1(h.uv_index?.[i]), mm: r1(h.precipitation?.[i]), humidity: r(h.relative_humidity_2m?.[i]) })),
    };
  } catch { return null; }
}

/**
 * The hour the front travels to: the first hour rain is most likely, when it is at least even odds' worth (30%);
 * otherwise the hour furthest from now in temperature. Never now itself, so the front always goes somewhere.
 */
export function momentOf(w: Weather): number {
  const hs = w.hours.slice(1);
  if (!hs.length) return 0;
  const wet = Math.max(...hs.map((h) => h.rain));
  if (wet >= 30) return 1 + hs.findIndex((h) => h.rain === wet);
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
