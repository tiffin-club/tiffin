import { expect, it } from 'vitest';
import { publishPage } from '../src/page/bundle.js';
import { weigh } from '../src/page/weight.js';
import { world } from './look-world.js';
import { counted } from './rounds.js';

const fire = { title: 'Embers', subject: 'Fire', html: '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Embers</title></head><body><canvas></canvas><script type="module" src="assets/app.js"></script></body></html>',
  assets: [{ name: 'app.js', base64: btoa(`import 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js'; fetch(new URL('./fire.wasm', import.meta.url)); ${Array.from({ length: 300 }, (_, i) => `function part${i}(a, b) { return a * ${i} + b }`).join(' ')}`) }, { name: 'fire.wasm', base64: btoa('\0asm') }] };
const at = () => {
  const w = world({ phone: 0, rest: 0 }, { CSIDE: undefined }), { DB, R2 } = w.env as unknown as { DB: D1Database; R2: R2Bucket }, c = counted(DB, R2);
  let id = '';
  const up = async (b: Record<string, unknown>): Promise<Response> => { const [v, status] = await publishPage({ ...(w.env as object), DB: c.db, R2: c.r2, WAIT: () => undefined } as never, 'g_1', b, fetch, 'app:Claude'); id = (v as { id: string }).id; return Response.json(v, { status }); };
  return { DB, R2, rounds: (b: Record<string, unknown> = fire) => c.of(() => up(b)), id: () => id };
};

it('a new page is up in few rounds: what does not wait for another\'s answer is written together', async () => {
  const w = at();
  expect(await w.rounds()).toBeLessThanOrEqual(20);
  // Into a tiffin that is there already, one less.
  expect(await w.rounds({ ...fire, title: 'Ash', html: fire.html.replaceAll('Embers', 'Ash') })).toBeLessThanOrEqual(19);
});

it('and what it weighs, asks for first and stands on is known from what was sent, as it is read from what is kept', async () => {
  const w = at(), kept = async (): Promise<unknown> => [await w.DB.prepare('SELECT bytes, chain FROM pages WHERE id = ?').bind(w.id()).first(), (await w.DB.prepare('SELECT url, name, pos FROM page_open_sources WHERE page_id = ? ORDER BY pos').bind(w.id()).all()).results];
  await w.rounds();
  const sent = await kept();
  expect(JSON.stringify(sent)).toMatch(/assets\/fire\.wasm.*fetch/);
  await w.DB.prepare('UPDATE pages SET bytes = NULL, chain = NULL WHERE id = ?').bind(w.id()).run();
  await w.DB.prepare('DELETE FROM page_open_sources WHERE page_id = ?').bind(w.id()).run();
  await weigh({ DB: w.DB, R2: w.R2 }, w.id());
  expect(await kept()).toEqual(sent);
});
