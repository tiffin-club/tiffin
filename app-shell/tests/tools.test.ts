import { describe, expect, it } from 'vitest';
import { callsIn, readings, TOOLS } from '../src/make/tools.js';
import { LENS, lensIn } from '../src/make/lens.js';
import { METEO } from './assets.js';

const GEO = { results: [{ name: 'Busan', latitude: 35.1, longitude: 129.04, country_code: 'KR' }] };
/** The two hosts the weather tool may reach, answered; any other address is recorded and refused. */
function world(geo: unknown = GEO, status = 200) {
  const asked: string[] = [];
  const get = async (u: RequestInfo | URL): Promise<Response> => {
    const url = String(u);
    asked.push(url);
    if (url.startsWith('https://geocoding-api.open-meteo.com/v1/search?')) return Response.json(geo, { status });
    if (url.startsWith('https://api.open-meteo.com/v1/forecast?')) return Response.json(METEO);
    return new Response('no', { status: 403 });
  };
  return { asked, get };
}

describe('what tiffin reads for the lens, itself: the code asks, the model only names', () => {
  it('keeps only a tool of ours with a place, two at most, once each', () => {
    expect(callsIn([{ tool: 'weather', place: 'Busan' }, { tool: 'weather', place: 'Busan' }, { tool: 'weather', place: 'Jeju' }, { tool: 'weather', place: 'Seoul' }]))
      .toEqual([{ tool: 'weather', place: 'Busan' }, { tool: 'weather', place: 'Jeju' }]);
    for (const bad of [[{ tool: 'shell', place: 'x' }], [{ tool: 'weather' }], [{ tool: '__proto__', place: 'x' }], [{ tool: 'constructor', place: 'x' }], [null], 'weather', undefined]) expect(callsIn(bad)).toEqual([]);
  });
  it('is told to the lens by name, from the table, and the lens keeps what it names', () => {
    for (const [name, t] of Object.entries(TOOLS)) expect(LENS).toContain(`${name} (${t.about})`);
    expect(lensIn(JSON.stringify({ expert: 'e', judge: 'j', tools: [{ tool: 'weather', place: 'Busan' }, { tool: 'curl', place: 'http://evil' }] }))!.tools).toEqual([{ tool: 'weather', place: 'Busan' }]);
    expect(lensIn(JSON.stringify({ expert: 'e', judge: 'j' }))!.tools).toEqual([]);
  });
  it('reads the weather at the place from the geocoder and the forecast, and says where and when it read it', async () => {
    const w = world();
    const part = await readings([{ tool: 'weather', place: 'Busan' }], w.get);
    expect(part?.name).toBe('readings');
    expect(part?.text).toMatch(/^weather \(read just now from open-meteo\.com\): Busan, KR: 2°C now \(feels -2°C\), cloud; today -3°C to 6°C; wind 11 km\/h; UV 2; sunrise 07:33, sunset 17:14/);
    expect(part?.text).toMatch(/Next hours, local time: .*% rain/);
    expect(w.asked).toHaveLength(2);
    expect(new URL(w.asked[0]!).searchParams.get('name')).toBe('Busan');
    expect(new URL(w.asked[1]!).searchParams.get('latitude')).toBe('35.1');
  });
  it('the place goes in as a search term, never as an address: only the two fixed hosts are reached', async () => {
    const w = world();
    await readings([{ tool: 'weather', place: 'https://evil.example/x?y=1&name=Z' }], w.get);
    expect(w.asked.every((u) => /^https:\/\/(geocoding-api|api)\.open-meteo\.com\//.test(u))).toBe(true);
    expect(new URL(w.asked[0]!).searchParams.get('name')).toBe('https://evil.example/x?y=1&name=Z');
  });
  it('is nothing where nothing answers: an unknown place, a refusal, a network error', async () => {
    expect(await readings([{ tool: 'weather', place: 'Nowhere' }], world({}).get)).toBeNull();
    expect(await readings([{ tool: 'weather', place: 'Busan' }], world(GEO, 500).get)).toBeNull();
    expect(await readings([{ tool: 'weather', place: 'Busan' }], async () => { throw new Error('down'); })).toBeNull();
    expect(await readings([], world().get)).toBeNull();
  });
  it('reads Fahrenheit and mph where the place is in a country that does', async () => {
    const w = world({ results: [{ name: 'Austin', latitude: 30.27, longitude: -97.74, country_code: 'US' }] });
    expect((await readings([{ tool: 'weather', place: 'Austin' }], w.get))?.text).toMatch(/°F now.*mph/);
    expect(new URL(w.asked[1]!).searchParams.get('temperature_unit')).toBe('fahrenheit');
  });
});
