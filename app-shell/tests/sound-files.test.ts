import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';
import { fileOf } from '../src/sound/catalog.js';
import { ASSETS } from './assets.js';

const ORIGIN = 'https://staging.tiffin.club';
const get = (path: string) => handle(new Request(ORIGIN + path), { ASSETS } as never);

describe('the sound files the app serves (web/public/sounds, made by tools/sound/ingest-suno.mjs)', () => {
  it('serves a slot at the address the catalog gives it, as audio, with the public hardening and an hour of cache', async () => {
    for (const slot of ['tick1', 'wind']) {
      const r = await get(fileOf(slot));
      expect(r.status).toBe(200);
      expect(r.headers.get('content-type')).toBe('audio/mpeg');
      expect(r.headers.get('cache-control')).toBe('public, max-age=3600');
      expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    }
  });

  it('says there is none for a slot with no file, and does not send the shell in its place or redirect', async () => {
    const r = await get(fileOf('flip'));
    expect(r.status).toBe(404);
    expect(r.headers.get('content-type') ?? '').not.toContain('html');
  });

  it('serves the app\'s own files and no other directory of them', async () => {
    expect((await get('/sounds/../index.html')).status).not.toBe(200);
    expect((await get('/sounds/')).status).toBe(404);
  });
});
