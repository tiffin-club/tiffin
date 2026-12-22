/** A stand-in for the built app's static files (wrangler.toml [assets]): the page, one hashed build file, the mark. */
export const ASSETS = {
  fetch: async (input: RequestInfo | URL): Promise<Response> => {
    const path = new URL(input instanceof Request ? input.url : String(input)).pathname;
    if (path === '/') return new Response('<!doctype html><div id="opening"></div><div id="root"></div><script type="module" src="/assets/index-abc.js"></script>', { headers: { 'content-type': 'text/html' } });
    if (path === '/assets/index-abc.js') return new Response('/* app */', { headers: { 'content-type': 'text/javascript' } });
    if (['/wordmark.png', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'].includes(path)) return new Response('png', { headers: { 'content-type': 'image/png' } });
    if (path.startsWith('/assets/fonts/')) return new Response(path.endsWith('.css') ? '/* font */' : 'woff2', { headers: { 'content-type': path.endsWith('.css') ? 'text/css' : 'font/woff2' } });
    if (path === '/assets/tiffin-kit.js' || path === '/assets/tiffin-kit.css') return new Response('/* kit */', { headers: { 'content-type': path.endsWith('.css') ? 'text/css' : 'text/javascript' } });
    if (path === '/sounds/sfx/tick1.mp3' || path === '/sounds/ambience/wind.mp3') return new Response('mp3', { headers: { 'content-type': 'audio/mpeg' } });
    if (path === '/look.js') return new Response('/* look */', { headers: { 'content-type': 'text/javascript' } });
    return new Response('Not found', { status: 404 });
  },
} as unknown as Fetcher;

/**
 * What MET Norway's Locationforecast 2.0 ("complete") answers, in its own shape (api.met.no), cut to what tiffin reads:
 * twelve hourly points from 00:00Z (09:00 in Seoul) on 2026-12-09 with the same conditions the old Open-Meteo fixture had —
 * 1.6°C now (feels -2.4°C), cloudy, wind 11.2 km/h, rain from the seventh hour, UV 1.9 at best, today -3.1 to 6.4°C.
 */
export const METEO = {
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [126.98, 37.57] },
  properties: {
    meta: { updated_at: '2026-12-09T00:00:00Z', units: { air_temperature: 'celsius', wind_speed: 'm/s' } },
    timeseries: Array.from({ length: 12 }, (_, i) => ({
      time: `2026-12-09T${String(i).padStart(2, '0')}:00:00Z`,
      data: {
        instant: { details: {
          air_temperature: i === 0 ? 1.6 : 1 + i * .5, apparent_air_temperature: i === 0 ? -2.4 : -2 + i * .5,
          wind_speed: (i === 0 ? 11.2 : 9 + i) / 3.6, ultraviolet_index_clear_sky: i === 8 ? 1.9 : i > 3 && i < 9 ? 1.4 : 0,
          relative_humidity: 60 + i * 3,
        } },
        next_1_hours: {
          summary: { symbol_code: i < 6 ? 'cloudy' : 'rain' },
          details: { precipitation_amount: i < 6 ? 0 : 0.4 * (i - 5), probability_of_precipitation: i * 8 },
        },
        ...(i === 0 ? { next_6_hours: { summary: { symbol_code: 'cloudy' }, details: { air_temperature_max: 6.4, air_temperature_min: -3.1, precipitation_amount: 0 } } } : {}),
      },
    })),
  },
};
