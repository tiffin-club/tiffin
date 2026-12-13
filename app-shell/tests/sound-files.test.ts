import { existsSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';
import { AMBIENCE, PRESENT, SLOTS, fileOf } from '../src/sound/catalog.js';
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

describe('the files the catalog says it has', () => {
  const DIR = new URL('../web/public/sounds/', import.meta.url);
  const on = (kind: string) => readdirSync(new URL(`${kind}/`, DIR)).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort();

  it('are the files that are there: a slot in PRESENT has its mp3, and an mp3 has its slot', () => {
    expect([...Object.keys(PRESENT)].filter((s) => (SLOTS as readonly string[]).includes(s)).sort()).toEqual(on('sfx'));
    expect([...Object.keys(PRESENT)].filter((s) => (AMBIENCE as readonly string[]).includes(s)).sort()).toEqual(on('ambience'));
    expect(Object.keys(PRESENT).filter((s) => !(SLOTS as readonly string[]).includes(s) && !(AMBIENCE as readonly string[]).includes(s))).toEqual([]);
  });

  it('are short and small: a tactile sound is under 0.7 s and 15 KB, so none is music or a bed by mistake', () => {
    for (const [slot, ms] of Object.entries(PRESENT)) {
      if ((AMBIENCE as readonly string[]).includes(slot)) continue;
      const f = new URL(`.${fileOf(slot).slice('/sounds'.length)}`, DIR);
      expect(existsSync(f)).toBe(true);
      expect(ms, slot).toBeLessThan(700);
      expect(statSync(f).size, slot).toBeLessThan(15_000);
    }
  });
});
