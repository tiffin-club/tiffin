import { afterEach, describe, expect, it, vi } from 'vitest';
import { cityOf, kindOf, momentOf, phaseOf, placeFound, placeOf, readWeather, weatherPage, type Weather } from '../src/weather/weather.js';
import { handle } from '../src/worker.js';
import { ASSETS, METEO } from './assets.js';

const asked: string[] = [];
const meteo = async (u: RequestInfo | URL): Promise<Response> => { asked.push(String(u)); return Response.json(METEO); };

describe('the weather a person sees first', () => {
  it('is the capital of their country until they say where they are, and then only roughly where', () => {
    expect(placeOf('KR')).toMatchObject({ name: 'Seoul', lat: 37.57, lon: 126.98, unit: 'C', here: false });
    expect(placeOf('US')).toMatchObject({ name: 'Washington', unit: 'F' });
    expect(placeOf('kr', '37.123456,127.98765')).toMatchObject({ lat: 37.12, lon: 127.99, here: true, unit: 'C' });
    for (const bad of ['91,0', '0,181', 'x,y', '1,2,3', '']) expect(placeOf('KR', bad).here).toBe(false);
    // A country it has no capital for still opens on a real place.
    expect(placeOf('ZZ').name).toBeTruthy();
  });
  it('names where the person is by its city, read from OpenStreetMap, and says "Here" when that does not answer', async () => {
    const seen: string[] = [];
    const osm = (address: Record<string, string>) => async (u: RequestInfo | URL): Promise<Response> => { seen.push(String(u)); return Response.json({ address }); };
    expect(await cityOf(placeOf('KR', '35.18,129.08'), osm({ city: 'Busan', state: 'x' }))).toBe('Busan');
    expect(seen[0]).toMatch(/^https:\/\/nominatim\.openstreetmap\.org\/reverse\?/);
    expect(seen[0]).toContain('lat=35.18');
    expect(seen[0]).toContain('zoom=10');
    expect(await cityOf(placeOf('KR', '37.43,127.13'), osm({ town: 'Seongnam' }))).toBe('Seongnam');
    expect(await cityOf(placeOf('KR', '37.4,128.1'), osm({ county: 'Hongcheon County' }))).toBe('Hongcheon County');
    // A Korean place's administrative ending is not part of its name: Seongnam-si is Seongnam.
    expect(await cityOf(placeOf('KR', '37.43,127.13'), osm({ city: 'Seongnam-si' }))).toBe('Seongnam');
    expect(await cityOf(placeOf('KR', '37.4,128.1'), osm({ county: 'Hongcheon-gun' }))).toBe('Hongcheon');
    expect(await cityOf(placeOf('KR', '37.5,127.0'), osm({ city: 'Gangnam-gu' }))).toBe('Gangnam');
    expect(await cityOf(placeOf('KR', '37.4,128.1'), osm({ city: 'Gusi' }))).toBe('Gusi');
    expect(await cityOf(placeOf('KR', '37.4,128.1'), osm({}))).toBeNull();
    expect(await cityOf(placeOf('KR', '37.4,128.1'), async () => new Response('', { status: 429 }))).toBeNull();
    expect(await cityOf(placeOf('KR', '37.4,128.1'), async () => { throw new Error('offline'); })).toBeNull();
    // The capital is never asked about: it has its name.
    seen.length = 0;
    expect(await cityOf(placeOf('KR'), osm({ city: 'x' }))).toBeNull();
    expect(seen).toEqual([]);
  });
  it('is read from MET Norway for that place, in its unit, today and the next twelve hours', async () => {
    asked.length = 0;
    const w = (await readWeather(placeOf('US'), meteo))!;
    expect(asked[0]).toMatch(/^https:\/\/api\.met\.no\/weatherapi\/locationforecast\/2\.0\/complete\?/);
    expect(asked[0]).toContain('lat=38.9');
    expect(asked[0]).not.toContain('temperature_unit');
    // MET answers in Celsius and m/s: the page's unit is applied here (Washington in December at 19:00 local: night).
    expect(w).toMatchObject({ now: 35, feels: 28, kind: 'cloud', day: false, hi: 44, lo: 26, wind: 7, uv: 1 });
    expect(w.sunrise).toMatch(/^\d\d:\d\d$/);
    expect(w.sunset).toMatch(/^\d\d:\d\d$/);
    expect(w.hours).toHaveLength(12);
    expect(w.hours[6]).toMatchObject({ kind: 'rain', rain: 48 });
    // The capital in its own unit: Seoul, 09:00 local, °C and km/h.
    const seoul = (await readWeather(placeOf('KR'), meteo))!;
    expect(seoul).toMatchObject({ now: 2, feels: -2, kind: 'cloud', day: true, hi: 6, lo: -3, wind: 11, uv: 2 });
    expect(seoul.sunrise).toMatch(/^07:3\d$/);
    expect(seoul.sunset).toMatch(/^17:1\d$/);
    expect(seoul.hours[6]).toMatchObject({ feels: 1, wind: 15, uv: 1.4, mm: 0.4, humidity: 78 });
    // Kept ten minutes at the edge, by place, but only where it answered; the heartbeat asks the source itself.
    const inits: (RequestInit | undefined)[] = [];
    const spy = async (_u: RequestInfo | URL, init?: RequestInit): Promise<Response> => { inits.push(init); return Response.json(METEO); };
    await readWeather(placeOf('KR'), spy);
    await readWeather(placeOf('KR'), spy, true);
    expect((inits[0] as { cf?: unknown }).cf).toEqual({ cacheEverything: true, cacheTtlByStatus: { '200-299': 600, '400-599': 0 } });
    expect((inits[1] as { cf?: unknown }).cf).toBeUndefined();
    expect(await readWeather(placeOf('KR'), async () => new Response('no', { status: 500 }))).toBeNull();
    expect(await readWeather(placeOf('KR'), async () => { throw new Error('offline'); })).toBeNull();
  });
  it('names each sky from its WMO code', () => {
    expect([0, 1, 3, 45, 53, 63, 75, 81, 86, 95].map(kindOf)).toEqual(['clear', 'clear', 'cloud', 'fog', 'rain', 'rain', 'snow', 'rain', 'snow', 'storm']);
  });
  it('plays as a page: the capital asks for where the person is; where they are, it shows the hours', async () => {
    const w = (await readWeather(placeOf('KR'), meteo)) as Weather;
    const capital = weatherPage(placeOf('KR'), w), here = weatherPage(placeOf('KR', '37.5,127'), w);
    expect(capital).toContain('Seoul');
    expect(capital).toContain('tiffinTime');
    expect(capital).toContain('class="locate"');
    expect(here).not.toContain('class="locate"');
    expect((here.match(/class="hour( on)?"/g) ?? []).length).toBe(12);
    // The capital's back has the hours too ("시간대 좋다"), above the way to say where they are.
    expect((capital.match(/class="hour( on)?"/g) ?? []).length).toBe(12);
    expect(capital.indexOf('class="hours"')).toBeLessThan(capital.indexOf('class="locate"'));
    // Nothing on it reaches the web: every picture is drawn.
    expect(capital).not.toMatch(/https?:\/\//);
  });
  it('plays a front as long as any tiffin page\'s: the sky alone goes on to the hour that matters, no graph, no H and L', async () => {
    const w = (await readWeather(placeOf('KR'), meteo)) as Weather;
    // Rain at even odds or more: the first hour it is most likely. Without a probability, the wettest hour; a dry day,
    // the hour furthest from now in temperature.
    expect(momentOf(w)).toBe(11);
    const wet = { ...w, hours: w.hours.map((h, i) => ({ ...h, rain: 0, mm: i === 7 ? 1.2 : 0 })) };
    expect(momentOf(wet)).toBe(7);
    const dry = { ...w, hours: w.hours.map((h, i) => ({ ...h, rain: 0, mm: 0, temp: i === 4 ? -6 : 2 })) };
    expect(momentOf(dry)).toBe(4);
    const html = weatherPage(placeOf('KR', '37.5,127'), w);
    const d = Number(html.match(/var d = (\d+)/)?.[1]);
    expect(d).toBeGreaterThanOrEqual(12);
    expect(d).toBeLessThanOrEqual(24);
    expect(html).toContain('var d = 14, t = 0, held = false, last = 0, now = 2, M = 11');
    // Owner 12-09: the graph read as a typical chart ("이걸 내가 왜보지"); the front is the sky, the number and its word.
    expect(html).not.toMatch(/class="tick"|<path id="c"|>H <b|>L <b/);
    expect(html).toContain('<div class="when"');
  });
  it('holds the hours in the hand: a sideways drag moves the sky through them, and it comes home when let go', async () => {
    const w = (await readWeather(placeOf('KR', '37.5,127'), meteo)) as Weather;
    const html = weatherPage(placeOf('KR', '37.5,127'), w);
    const script = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
    type El = { textContent: string; style: Record<string, unknown>; dataset: Record<string, string>; on: Record<string, (e?: unknown) => void>; classList: { toggle(c: string, on?: boolean): void }; setAttribute(): void; addEventListener(k: string, f: (e?: unknown) => void): void };
    const el = (): El => ({ textContent: '', style: { setProperty() {} }, dataset: {}, on: {}, classList: { toggle() {} }, setAttribute() {}, addEventListener(k, f) { this.on[k] = f; } });
    const num = el(), word = el(), front = el(), lit: number[] = [];
    const skies = [0, 1, 2, 3].map((n) => ({ ...el(), classList: { toggle: (c: string, on?: boolean) => { if (c === 'on' && on) lit.push(n); } } }));
    const body = { style: { setProperty() {} }, classList: { toggle() {} } };
    const doc = { hidden: false, body, querySelector: (q: string) => (q === '.front' ? front : q === '[data-locate]' || q === '[data-units]' ? null : el()), querySelectorAll: (q: string) => (q === '.sky' ? skies : []), getElementById: (id: string) => (id === 't' ? num : id === 'w' ? word : el()), addEventListener() {} };
    const on: Record<string, (e?: unknown) => void> = {};
    let clock = 0, prevented = 0;
    const touch = (x: number, y = 400) => ({ touches: [{ clientX: x, clientY: y }], cancelable: true, preventDefault: () => { prevented++; } });
    new Function('window', 'document', 'addEventListener', 'requestAnimationFrame', 'setInterval', 'Date', 'location', 'parent', 'innerWidth', script)(
      {}, doc, (k: string, f: () => void) => { on[k] = f; }, () => 0, () => 0, { now: () => clock }, { reload() {} }, { postMessage() {} }, 400);
    on.tiffinseek!({ detail: { t: 3 } });
    expect(num.textContent).toBe('2');
    // A sideways drag of 0.8 of the width goes through all the hours; it is the page's, so the app does not turn it.
    front.on.touchstart!(touch(40));
    front.on.touchmove!(touch(40 + 320 * 8 / 11));
    expect(prevented).toBe(1);
    expect(num.textContent).toBe(String(w.hours[8]!.temp));
    expect(word.textContent).toBe('Rain');
    expect(lit.at(-1)).toBe(2);
    // An upward drag is not the page's: the app takes it for the next tiffin.
    front.on.touchend!();
    front.on.touchstart!(touch(200, 600));
    front.on.touchmove!(touch(202, 400));
    expect(prevented).toBe(1);
  });
  it('its sky follows the hour the mark is on, as the sky would look then: day, night, or the glow at either edge', async () => {
    // Sunrise 07:33, sunset 17:14: within an hour of either is the glow, between them day, else night.
    expect(['07:00', '08:00', '09:00', '16:00', '17:00', '18:00', '23:00', '03:00'].map((at) => phaseOf(at, '07:33', '17:14')))
      .toEqual(['glow', 'glow', 'day', 'day', 'glow', 'glow', 'night', 'night']);
    const w = (await readWeather(placeOf('KR', '37.5,127'), meteo)) as Weather;
    const html = weatherPage(placeOf('KR', '37.5,127'), w);
    // One sky for each look the next hours have (here cloudy by day, rainy by day, rainy at the glow, rainy at night),
    // and which sky each hour shows.
    const skies = [...html.matchAll(/<div class="sky(?: on)?" data-look="([a-z]+-[a-z]+)"/g)].map((m) => m[1]);
    expect(skies).toEqual(['cloud-day', 'rain-day', 'rain-glow', 'rain-night']);
    expect(html).toMatch(/var L = \[0,0,0,0,0,0,1,1,2,2,3,3\]/);
  });
  it('draws the number once, as it is: no count-up from nothing and no second value over the first (recording: 2, 3, 4, 5)', async () => {
    const w = (await readWeather(placeOf('KR', '37.5,127'), meteo)) as Weather;
    const html = weatherPage(placeOf('KR', '37.5,127'), w);
    expect(html).toContain(`<span id="t">${w.now}</span>`);
    expect(html).not.toMatch(/\* rise|var rise/);
  });
  it('paints the sky of now in the first frame, so it does not fade in under a band already coloured', async () => {
    const w = (await readWeather(placeOf('KR', '37.5,127'), meteo)) as Weather;
    const html = weatherPage(placeOf('KR', '37.5,127'), w);
    expect([...html.matchAll(/<div class="sky( on)?" data-look/g)].map((m) => !!m[1]).filter(Boolean)).toHaveLength(1);
    expect(html).toMatch(/<div class="sky on" data-look/);
  });
  it('turns between °C and °F with a toggle on both faces, which shows itself once with a sweep along its line', async () => {
    const w = (await readWeather(placeOf('KR', '37.5,127'), meteo)) as Weather;
    const html = weatherPage(placeOf('KR', '37.5,127'), w);
    // A button, so the app does not take its tap for the page turn; outside both faces, so it is there front and back.
    expect(html).toMatch(/<\/section>\s*<button class="units" type="button"[^>]*><span data-u="C" class="on">°C<\/span><span data-u="F">°F<\/span><i><\/i><\/button>/);
    expect(html).toMatch(/@keyframes laser/);
    // Every temperature on the page carries its value, so all of them turn together: feels-like, now, 12 hours.
    expect((html.match(/data-t="-?\d+"/g) ?? []).length).toBe(14);
    const script = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
    type El = { textContent: string; style: Record<string, string>; dataset: Record<string, string>; on: Record<string, () => void>; classList: { toggle(): void }; setAttribute(): void; addEventListener(k: string, f: () => void): void };
    const el = (ds: Record<string, string> = {}): El => ({ textContent: '', style: { setProperty() {} } as never, dataset: ds, on: {}, classList: { toggle() {} }, setAttribute() {}, addEventListener(k, f) { this.on[k] = f; } });
    const num = el(), sup = el(), toggle = el(), hi = el({ t: '6' }), feels = el({ t: '-2' });
    const body = { style: { setProperty() {} }, classList: { toggle() {} } };
    const doc = { hidden: false, body, querySelector: (q: string) => (q === '[data-units]' ? toggle : q === '[data-locate]' ? null : el()), querySelectorAll: (q: string) => (q === '[data-t]' ? [hi, feels] : []), getElementById: (id: string) => (id === 't' ? num : id === 'u' ? sup : el()), addEventListener() {} };
    const on: Record<string, (e?: unknown) => void> = {};
    new Function('window', 'document', 'addEventListener', 'requestAnimationFrame', 'setInterval', 'Date', 'location', 'parent', script)(
      {}, doc, (k: string, f: () => void) => { on[k] = f; }, () => 0, () => 0, Date, { reload() {} }, { postMessage() {} });
    on.tiffinseek!({ detail: { t: 4 } });
    expect(num.textContent).toBe('2');
    toggle.on.click!();
    expect([num.textContent, sup.textContent, hi.textContent, feels.textContent]).toEqual(['36', '°F', '43°', '28°']);
    toggle.on.click!();
    expect([num.textContent, sup.textContent, hi.textContent]).toEqual(['2', '°C', '6°']);
  });
  it('its back can be touched: an hour tapped stays on the back, is lit, and the facts below turn to that hour\'s', async () => {
    const w = (await readWeather(placeOf('KR', '37.5,127'), meteo)) as Weather;
    // The hour's own detail is read from MET Norway with its sky: feels-like, wind, UV, rain in mm, humidity.
    expect(w.hours[6]).toMatchObject({ feels: 1, wind: 15, uv: 1.4, mm: 0.4, humidity: 78 });
    for (const where of [placeOf('KR', '37.5,127'), placeOf('KR')]) {
      const page = weatherPage(where, w);
      // Capital or here, the back has every fact; the first hour starts lit.
      for (const f of ['feels', 'wind', 'uv', 'mm', 'humidity']) expect(page).toContain(`data-f="${f}"`);
      expect(page).toContain('<button class="hour on" type="button" data-i="0"');
    }
    const html = weatherPage(placeOf('KR', '37.5,127'), w);
    // Each hour is a button, so the app does not take the tap for the page turn.
    expect((html.match(/<button class="hour( on)?" type="button" data-i="\d+"/g) ?? []).length).toBe(12);
    const script = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
    type El = { textContent: string; style: Record<string, string>; dataset: Record<string, string>; on: Record<string, () => void>; lit: boolean; offsetWidth: number; classList: { toggle(c: string, on?: boolean): void; add(): void; remove(): void }; setAttribute(): void; addEventListener(k: string, f: () => void): void };
    const el = (ds: Record<string, string> = {}): El => { const e: El = { textContent: '', style: { setProperty() {} } as never, dataset: ds, on: {}, lit: false, offsetWidth: 0, classList: { toggle(c: string, on?: boolean) { if (c === 'on') e.lit = !!on; }, add() {}, remove() {} }, setAttribute() {}, addEventListener(k, f) { e.on[k] = f; } }; return e; };
    const num = el(), word = el(), hours = w.hours.map((_, i) => el({ i: String(i) }));
    const feels = el({ f: 'feels', t: String(w.feels) }), wind = el({ f: 'wind' }), uv = el({ f: 'uv' }), mm = el({ f: 'mm' }), hum = el({ f: 'humidity' });
    const body = { turned: false, style: { setProperty() {} }, classList: { toggle(c: string, on: boolean) { if (c === 'turned') body.turned = on; } } };
    const doc = { hidden: false, body, querySelector: (q: string) => (q === '[data-locate]' ? null : el()), querySelectorAll: (q: string) => (q === '.back .hour' ? hours : q === '[data-f]' ? [feels, wind, uv, mm, hum] : q === '[data-t]' ? [feels] : []), getElementById: (id: string) => (id === 't' ? num : id === 'w' ? word : el()), addEventListener() {} };
    const on: Record<string, (e?: unknown) => void> = {};
    new Function('window', 'document', 'addEventListener', 'requestAnimationFrame', 'setInterval', 'Date', 'location', 'parent', script)(
      {}, doc, (k: string, f: () => void) => { on[k] = f; }, () => 0, () => 0, Date, { reload() {} }, { postMessage() {} });
    on.tiffinseek!({ detail: { t: 20 } });
    expect(body.turned).toBe(true);
    hours[6]!.on.click!();
    // It stays on the back: nothing sends the person to the front.
    expect(body.turned).toBe(true);
    expect(hours.map((h) => h.lit)).toEqual(hours.map((_, i) => i === 6));
    const h = w.hours[6]!;
    expect([feels.dataset.t, wind.textContent, uv.textContent, mm.textContent, hum.textContent]).toEqual([String(h.feels), `${h.wind} km/h`, String(h.uv), `${h.mm} mm`, `${h.humidity}%`]);
    // The first hour is now, from the current reading.
    hours[0]!.on.click!();
    expect([feels.dataset.t, wind.textContent]).toEqual([String(w.feels), `${w.wind} km/h`]);
  });
  it('finds a place the person asks about by name, from OpenStreetMap\'s Nominatim, in the unit its country reads', async () => {
    const seen: string[] = [];
    const geo = (hits?: unknown[]) => async (u: RequestInfo | URL): Promise<Response> => { seen.push(String(u)); return Response.json(hits ?? []); };
    expect(await placeFound('Boston', geo([{ name: 'Boston', lat: '42.358', lon: '-71.0598', address: { country_code: 'us' } }]))).toEqual({ name: 'Boston', lat: 42.36, lon: -71.06, unit: 'F', here: false, country: 'US' });
    expect(seen[0]).toMatch(/^https:\/\/nominatim\.openstreetmap\.org\/search\?/);
    expect(new URL(seen[0]!).searchParams.get('q')).toBe('Boston');
    expect(new URL(seen[0]!).searchParams.get('accept-language')).toBe('en');
    expect(new URL(seen[0]!).searchParams.get('limit')).toBe('1');
    // Asked in Korean, it is asked in Korean.
    expect(await placeFound('부산', geo([{ name: '부산', lat: '35.1', lon: '129.04', address: { country_code: 'kr' } }]))).toMatchObject({ name: '부산', unit: 'C', country: 'KR' });
    expect(new URL(seen[1]!).searchParams.get('accept-language')).toBe('ko');
    // Nothing found, nothing asked, no answer: no place, never a guess.
    expect(await placeFound('zzzzqq', geo())).toBeNull();
    seen.length = 0;
    expect(await placeFound('   ', geo([]))).toBeNull();
    expect(seen).toEqual([]);
    expect(await placeFound('Paris', async () => new Response('', { status: 500 }))).toBeNull();
    expect(await placeFound('Paris', async () => { throw new Error('offline'); })).toBeNull();
  });
  it('asks redirect: manual and never follows a 3xx: a 302 is no answer for the reverse lookup, the search or the forecast', async () => {
    const seen: (RequestInit | undefined)[] = [];
    const moved = async (_u: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      seen.push(init);
      return new Response(null, { status: 302, headers: { location: 'https://evil.example/next' } });
    };
    expect(await cityOf(placeOf('KR', '35.18,129.08'), moved)).toBeNull();
    expect(await placeFound('Paris', moved)).toBeNull();
    expect(await readWeather(placeOf('KR'), moved)).toBeNull();
    expect(seen.map((i) => i?.redirect)).toEqual(['manual', 'manual', 'manual']);
    expect(seen.some((i) => i?.redirect === 'error')).toBe(false);
  });
  it('has a search on its back that opens the weather of another place, drawn by the page, reaching nothing', async () => {
    const w = (await readWeather(placeOf('KR'), meteo)) as Weather;
    for (const html of [weatherPage(placeOf('KR'), w), weatherPage(placeOf('KR', '37.5,127'), w)]) {
      expect(html).toMatch(/<form class="search" data-search[^>]*><svg[^>]*aria-hidden="true">[\s\S]*<\/svg><input id="q" type="search"/);
      expect(html.indexOf('class="search"')).toBeGreaterThan(html.indexOf('<section class="face back"'));
      expect(html).not.toMatch(/https?:\/\//);
    }
    // Submitting goes to the app's own weather route for that name; an empty field goes nowhere.
    const html = weatherPage(placeOf('KR'), w);
    const script = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
    const el = () => ({ textContent: '', value: '', style: { setProperty() {} }, dataset: {}, on: {} as Record<string, (e?: unknown) => void>, classList: { toggle() {}, add() {} }, setAttribute() {}, addEventListener(k: string, f: (e?: unknown) => void) { this.on[k] = f; } });
    const form = el(), input = el(), loc: { href: string; reload(): void } = { href: '', reload() {} };
    const doc = { hidden: false, body: { style: { setProperty() {} }, classList: { toggle() {} } }, querySelector: (q: string) => (q === '[data-search]' ? form : q === '[data-locate]' ? null : el()), querySelectorAll: () => [], getElementById: (id: string) => (id === 'q' ? input : el()), addEventListener() {} };
    new Function('window', 'document', 'addEventListener', 'requestAnimationFrame', 'setInterval', 'Date', 'location', 'parent', script)(
      {}, doc, () => undefined, () => 0, () => 0, Date, loc, { postMessage() {} });
    let prevented = 0;
    input.value = '  ';
    form.on.submit!({ preventDefault() { prevented++; } });
    expect([prevented, loc.href]).toEqual([1, '']);
    input.value = ' 부산 ';
    form.on.submit!({ preventDefault() { prevented++; } });
    expect(loc.href).toBe('/play/weather?q=' + encodeURIComponent('부산'));
  });
  it('opens on the back with the field shaking when the place is not found, and on the front otherwise', async () => {
    const w = (await readWeather(placeOf('KR'), meteo)) as Weather;
    expect(weatherPage(placeOf('KR'), w, Date.now(), true)).toMatch(/var d = 14, t = 14,/);
    expect(weatherPage(placeOf('KR'), w, Date.now(), true)).toContain('class="search miss"');
    expect(weatherPage(placeOf('KR'), w)).toMatch(/var d = 14, t = 0,/);
    expect(weatherPage(placeOf('KR'), w)).not.toContain('miss"');
  });
  it('is never kept past half an hour: left open, it reads the weather again when it is next seen', async () => {
    const w = (await readWeather(placeOf('KR'), meteo)) as Weather;
    const at = Date.UTC(2026, 11, 9, 0, 0);
    const html = weatherPage(placeOf('KR'), w, at);
    const script = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
    const run = (now: number, hidden = false): { reloaded: boolean } => {
      const out = { reloaded: false }, on: Record<string, () => void> = {}, el = { textContent: '', style: { setProperty() {} }, dataset: {}, classList: { toggle() {} }, setAttribute() {}, addEventListener() {} };
      const doc = { hidden, querySelector: (q: string) => (q === '[data-locate]' ? null : el), querySelectorAll: () => [el, el], getElementById: () => el, body: { style: { setProperty() {} }, classList: { toggle() {} } }, addEventListener: (k: string, f: () => void) => { on[k] = f; } };
      new Function('window', 'document', 'addEventListener', 'requestAnimationFrame', 'setInterval', 'Date', 'location', 'parent', script)(
        {}, doc, (k: string, f: () => void) => { on[k] = f; }, () => 0, () => 0, { now: () => now }, { reload: () => { out.reloaded = true; } }, { postMessage() {} });
      on.visibilitychange?.();
      return out;
    };
    expect(run(at + 10 * 60_000).reloaded).toBe(false);
    expect(run(at + 31 * 60_000).reloaded).toBe(true);
    expect(run(at + 31 * 60_000, true).reloaded).toBe(false);
  });
});

describe('the app serves it first', () => {
  afterEach(() => vi.unstubAllGlobals());
  const get = (path: string, country = 'KR'): Promise<Response> => {
    const r = new Request('https://app.tiffin.club' + path, { headers: { 'sec-fetch-dest': 'iframe' } });
    Object.defineProperty(r, 'cf', { value: { country } });
    return handle(r, { ASSETS });
  };
  it('the first page of the feed is the weather where the person is, and nothing made up follows it', async () => {
    const { pages } = await (await get('/api/feed')).json() as { pages: { id: string; title: string }[] };
    expect(pages).toEqual([expect.objectContaining({ id: 'weather', title: 'Seoul' })]);
  });
  it('plays the weather sandboxed, from the place asked for; without an answer it says nothing made up', async () => {
    vi.stubGlobal('fetch', meteo);
    asked.length = 0;
    const r = await get('/play/weather?at=35.1,129.04');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-security-policy')).toContain('sandbox allow-scripts');
    expect(asked.find((u) => u.includes('api.met.no'))).toContain('lat=35.1');
    // Where the person is, by its city's name.
    const named = await (async () => { vi.stubGlobal('fetch', async (u: RequestInfo | URL) => (String(u).includes('nominatim') ? Response.json({ address: { city: 'Busan' } }) : meteo(u))); return (await get('/play/weather?at=35.1,129.04')).text(); })();
    expect(named).toContain('<div class="place">Busan</div>');
    expect(await r.text()).toContain('tiffin:"open"');
    vi.stubGlobal('fetch', async () => new Response('', { status: 503 }));
    expect((await get('/play/weather')).status).toBe(503);
  });
  it('plays the weather of a place asked for by name, and when there is no such place, the weather it had, turned to the back', async () => {
    const find = (hit: boolean) => async (u: RequestInfo | URL): Promise<Response> => (String(u).includes('nominatim.openstreetmap.org/search') ? Response.json(hit ? [{ name: 'Boston', lat: '42.36', lon: '-71.06', address: { country_code: 'us' } }] : []) : meteo(u));
    vi.stubGlobal('fetch', find(true));
    asked.length = 0;
    const found = await get('/play/weather?q=Boston');
    const html = await found.text();
    expect(found.status).toBe(200);
    expect(html).toContain('<div class="place">Boston</div>');
    expect(asked.find((u) => u.includes('api.met.no/weatherapi/locationforecast'))).toContain('lat=42.36');
    expect(html).toContain('Weather data from MET Norway');
    expect(html).toMatch(/var d = 14, t = 0,/);
    vi.stubGlobal('fetch', find(false));
    const miss = await (await get('/play/weather?q=zzzzqq')).text();
    expect(miss).toContain('<div class="place">Seoul</div>');
    expect(miss).toMatch(/var d = 14, t = 14,/);
    expect(miss).toContain('class="search miss"');
  });
});

/*
 * Owner 12-11: turned over, the weather's back ran under the app's header (its place line sat behind the Lounge/Mine
 * capsule) and under the page's name and the dock at the foot. Its column was centred in the whole screen with no room
 * kept. The back keeps the header's height (--tf-top, the bridge) above and what lies over its foot (--tf-safe-bottom) below, centres only what
 * fits, and scrolls what does not.
 */
describe('the back keeps clear of the app', () => {
  it('keeps the header and the foot clear, and scrolls what does not fit', async () => {
    const w = (await readWeather(placeOf('KR'), meteo)) as Weather;
    const html = weatherPage(placeOf('KR', '37.5,127'), w);
    const back = /\.leaf \{[^}]*\}/.exec(html)![0];
    expect(html).toMatch(/<section class="face back" aria-hidden="true"><div class="leaf">/);
    expect(back).toMatch(/top: calc\(var\(--tf-top, 0px\) \+ 2vh\); bottom: calc\(var\(--tf-safe-bottom, 0px\) \+ 2vh\);/);
    // Owner 12-13: the app draws the page in the room its foot and rail leave, so the page keeps no 150 or 72 of its own.
    expect(html).not.toMatch(/150px|72px/);
    expect(back).toMatch(/justify-content: safe center;/);
    expect(back).toMatch(/overflow-y: auto;/);
  });
});
