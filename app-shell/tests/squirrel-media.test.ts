import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { squirrel } from '../src/squirrel/routes.js';
import { JPEG, M4A, ORIGIN, photo, seoulAt, voice, world } from './squirrel-world.js';

/*
 * Spec M0: what a person dropped in is played back to them from where it is kept (squirrel/{person}/items/{id}/orig.*),
 * by their session alone. Anyone else, a token, or an item that is not there gets the same 404, as the issue's audio does,
 * so an address tells nobody whether it names anything.
 */
async function stranger(env: object): Promise<string> {
  const jar = new Map<string, string>();
  const go = async (path: string, method = 'GET', body?: unknown) => {
    const h = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), 'content-type': 'application/json', 'x-tiffin': '1' });
    const r = (await account(new Request(ORIGIN + path, { method, headers: h, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), env as never))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
  };
  await go('/api/me'); await go('/auth/test', 'POST', {}); await go('/api/age', 'POST', { year: 1990 }); await go('/api/join', 'POST', {});
  return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
}

describe('an item\'s own file', () => {
  it('is played to its owner as it was kept, a voice memo by range too', async () => {
    const w = await world(), t = await w.mint();
    const pic = (await (await w.drop('/api/ingest/photo', t, photo(JPEG, seoulAt(8, 1)))).json()) as { itemId: string };
    const whole = await w.go(`/api/squirrel/items/${pic.itemId}/media`);
    expect(whole.status).toBe(200);
    expect(whole.headers.get('content-type')).toBe('image/jpeg');
    expect(whole.headers.get('cache-control')).toBe('private, no-store');
    expect(whole.headers.get('x-content-type-options')).toBe('nosniff');
    expect(new Uint8Array(await whole.arrayBuffer())).toEqual(JPEG);
    const memo = (await (await w.drop('/api/ingest/voice', t, voice(M4A, seoulAt(8, 2), { ms: 4000 }))).json()) as { itemId: string };
    const part = await w.go(`/api/squirrel/items/${memo.itemId}/media`, 'GET', undefined, { range: 'bytes=0-9' });
    expect(part.status).toBe(206);
    expect(part.headers.get('content-type')).toBe('audio/mp4');
    expect(part.headers.get('accept-ranges')).toBe('bytes');
    expect(part.headers.get('content-range')).toBe(`bytes 0-9/${M4A.length}`);
    expect((await part.arrayBuffer()).byteLength).toBe(10);
    expect((await w.go(`/api/squirrel/items/${memo.itemId}/media`, 'GET', undefined, { range: 'bytes=999-' })).status).toBe(416);
  });
  it('is the same 404 to anyone else, to a token, to no session, and for a note with no file', async () => {
    const w = await world(), t = await w.mint();
    const pic = (await (await w.drop('/api/ingest/photo', t, photo(JPEG, seoulAt(8, 1)))).json()) as { itemId: string };
    const note = (await (await w.drop('/api/ingest/note', t, { capturedAt: seoulAt(8, 3), text: 'a line' })).json()) as { itemId: string };
    const url = ORIGIN + `/api/squirrel/items/${pic.itemId}/media`;
    const other = await stranger(w.env);
    for (const req of [
      new Request(url, { headers: { cookie: other } }),
      new Request(url, { headers: { authorization: 'Bearer ' + t } }),
      new Request(url),
    ]) {
      const r = (await squirrel(req, w.env))!;
      expect(r.status).toBe(404);
      expect(r.headers.get('cache-control')).toBe('no-store');
    }
    expect((await w.go(`/api/squirrel/items/${note.itemId}/media`)).status).toBe(404);
    expect((await w.go(`/api/squirrel/items/it_nothinghere00000/media`)).status).toBe(404);
    expect((await w.go(`/api/squirrel/items/${pic.itemId}/media`, 'POST', {})).status).toBe(405);
  });
});
