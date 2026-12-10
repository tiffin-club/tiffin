import type { Part } from '../safety/outside.js';
import { quoted } from '../safety/outside.js';
import { placeOf, readWeather, type Fetch } from '../weather/weather.js';

/*
 * What tiffin reads for a page itself, apart from the web search: live facts an expert must check before judging
 * (the lens asks for them by name). The code makes the request, never the model: a model's answer can only name one of
 * the tools below and the place it is about, and the code decides the address, the host and what is kept. Each tool is
 * read-only, keyless and has one fixed host. A tool that does not answer is a fact not read, which the page leaves out.
 * Adding a tool is adding an entry here, and its test.
 */
export interface Call { tool: string; place: string }
export interface Tool { about: string; read(place: string, get: Fetch): Promise<string | null> }

const GEOCODER = 'https://geocoding-api.open-meteo.com/v1/search';

/** The weather at a place, now and over the next twelve hours: Open-Meteo, as the first page already reads it. */
export async function weather(place: string, get: Fetch): Promise<string | null> {
  try {
    const res = await get(`${GEOCODER}?${new URLSearchParams({ name: place, count: '1', format: 'json' })}`, { headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    const hit = ((await res.json()) as { results?: { name?: string; latitude?: number; longitude?: number; country_code?: string }[] }).results?.[0];
    if (!hit || typeof hit.latitude !== 'number' || typeof hit.longitude !== 'number') return null;
    const there = placeOf(hit.country_code ?? '', `${hit.latitude},${hit.longitude}`);
    const w = await readWeather(there, get);
    if (!w) return null;
    const u = '°' + there.unit, speed = there.unit === 'F' ? 'mph' : 'km/h';
    return [
      `${quoted(hit.name, 60) || place}, ${quoted(hit.country_code, 2)}: ${w.now}${u} now (feels ${w.feels}${u}), ${w.kind}; today ${w.lo}${u} to ${w.hi}${u}; wind ${w.wind} ${speed}; UV ${w.uv}; sunrise ${w.sunrise}, sunset ${w.sunset} (local time)`,
      'Next hours, local time: ' + w.hours.map((h) => `${h.at} ${h.temp}${u} ${h.kind} ${h.rain}% rain`).join('; '),
    ].join('\n');
  } catch { return null; }
}

export const TOOLS: Readonly<Record<string, Tool>> = {
  weather: { about: 'the weather now and over the next twelve hours at a place', read: weather },
};

/** The most calls a page's lens may ask for. */
export const MAX_CALLS = 2;

/** The calls in a model's answer that name a tool of ours and a place: nothing else is kept. */
export function callsIn(raw: unknown): Call[] {
  if (!Array.isArray(raw)) return [];
  const out: Call[] = [];
  for (const c of raw as ({ tool?: unknown; place?: unknown } | null)[]) {
    const tool = typeof c?.tool === 'string' ? c.tool : '', place = quoted(c?.place, 60);
    if (Object.hasOwn(TOOLS, tool) && place && !out.some((o) => o.tool === tool && o.place === place)) out.push({ tool, place });
    if (out.length === MAX_CALLS) break;
  }
  return out;
}

/** What the calls read, as one named part for the page: the readings only, each with where it came from; null where none answered. */
export async function readings(calls: readonly Call[], get: Fetch = fetch): Promise<Part | null> {
  const got = (await Promise.all(calls.map(async (c) => ({ c, text: await TOOLS[c.tool]!.read(c.place, get) })))).filter((r): r is { c: Call; text: string } => r.text !== null);
  return got.length ? { name: 'readings', text: got.map((r) => `${r.c.tool} (read just now from open-meteo.com): ${r.text}`).join('\n') } : null;
}
