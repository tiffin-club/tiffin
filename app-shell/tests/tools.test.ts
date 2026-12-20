import { describe, expect, it } from 'vitest';
import { callsIn, readings, TOOLS } from '../src/make/tools.js';
import { LENS, lensIn } from '../src/make/lens.js';
import { METEO } from './assets.js';

const GEO = [{ name: 'Busan', lat: '35.1', lon: '129.04', address: { country_code: 'kr' } }];
/** The two hosts the weather tool may reach (Nominatim search, MET Norway forecast), answered; any other address is recorded and refused. */
function world(geo: unknown = GEO, status = 200) {
  const asked: string[] = [];
  const get = async (u: RequestInfo | URL): Promise<Response> => {
    const url = String(u);
    asked.push(url);
    if (url.startsWith('https://nominatim.openstreetmap.org/search?')) return Response.json(geo, { status });
    if (url.startsWith('https://api.met.no/weatherapi/locationforecast/2.0/complete?')) return Response.json(METEO);
    return new Response('no', { status: 403 });
  };
  return { asked, get };
}

describe('what tiffin reads for the lens, itself: the code asks, the model only names', () => {
  it('keeps only a tool of ours with a place, two at most, once each', () => {
    expect(callsIn([{ tool: 'weather', q: 'Busan' }, { tool: 'weather', q: 'Busan' }, { tool: 'weather', q: 'Jeju' }, { tool: 'weather', q: 'Seoul' }]))
      .toEqual([{ tool: 'weather', q: 'Busan' }, { tool: 'weather', q: 'Jeju' }]);
    for (const bad of [[{ tool: 'shell', q: 'x' }], [{ tool: 'weather' }], [{ tool: 'weather', place: 'Busan' }], [{ tool: '__proto__', q: 'x' }], [{ tool: 'constructor', q: 'x' }], [null], 'weather', undefined]) expect(callsIn(bad)).toEqual([]);
  });
  it('is told to the lens by name, from the table, and the lens keeps what it names', () => {
    for (const [name, t] of Object.entries(TOOLS)) expect(LENS).toContain(`${name} (${t.about})`);
    expect(lensIn(JSON.stringify({ expert: 'e', judge: 'j', tools: [{ tool: 'weather', q: 'Busan' }, { tool: 'curl', q: 'http://evil' }] }))!.tools).toEqual([{ tool: 'weather', q: 'Busan' }]);
    expect(lensIn(JSON.stringify({ expert: 'e', judge: 'j' }))!.tools).toEqual([]);
  });
  it('reads the weather at the place from the geocoder and the forecast, and says where and when it read it', async () => {
    const w = world();
    const part = await readings([{ tool: 'weather', q: 'Busan' }], w.get);
    expect(part?.name).toBe('readings');
    expect(part?.text).toMatch(/^weather \(read just now from api\.met\.no\): Busan, KR: 2°C now \(feels -2°C\), cloud; today -3°C to 6°C; wind 11 km\/h; UV 2; sunrise 07:2\d, sunset 17:1\d/);
    expect(part?.text).toMatch(/Next hours, local time: .*% rain/);
    expect(part?.text).toContain('MET Norway');
    expect(w.asked).toHaveLength(2);
    expect(new URL(w.asked[0]!).searchParams.get('q')).toBe('Busan');
    expect(new URL(w.asked[1]!).searchParams.get('lat')).toBe('35.1');
  });
  it('the place goes in as a search term, never as an address: only the two fixed hosts are reached', async () => {
    const w = world();
    await readings([{ tool: 'weather', q: 'https://evil.example/x?y=1&name=Z' }], w.get);
    expect(w.asked.every((u) => /^https:\/\/(api\.met\.no|nominatim\.openstreetmap\.org)\//.test(u))).toBe(true);
    expect(new URL(w.asked[0]!).searchParams.get('q')).toBe('https://evil.example/x?y=1&name=Z');
  });
  it('is nothing where nothing answers: an unknown place, a refusal, a network error', async () => {
    expect(await readings([{ tool: 'weather', q: 'Nowhere' }], world([]).get)).toBeNull();
    expect(await readings([{ tool: 'weather', q: 'Busan' }], world(GEO, 500).get)).toBeNull();
    expect(await readings([{ tool: 'weather', q: 'Busan' }], async () => { throw new Error('down'); })).toBeNull();
    expect(await readings([], world().get)).toBeNull();
  });
  it('reads Fahrenheit and mph where the place is in a country that does', async () => {
    const w = world([{ name: 'Austin', lat: '30.27', lon: '-97.74', address: { country_code: 'us' } }]);
    expect((await readings([{ tool: 'weather', q: 'Austin' }], w.get))?.text).toMatch(/35°F now \(feels 28°F\).*mph/);
    // MET Norway always answers in Celsius: no unit is asked for, the conversion is the code's.
    expect(new URL(w.asked[1]!).searchParams.get('temperature_unit')).toBeNull();
  });
});
