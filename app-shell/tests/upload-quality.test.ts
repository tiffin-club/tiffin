import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PHONE } from '../src/make/critic.js';
import { twinWorld } from './twin-world.js';

/*
 * The quality checks preview_page says, said with the upload too (owner 12-24): an agent that never asks for a preview
 * still hears what to fix. Through the Worker, with a stand-in C-Side: it says what a box answers, not how good a page is.
 */
const phone = (outputs: Record<string, unknown>) => ({ fetch: async () => Response.json({ outs: [{ ok: true, outputs: PHONE.names.map((n) => outputs[n] ?? null), errors: [] }, { ok: false }, { ok: false }, { ok: false }, { ok: false }] }) }) as unknown as Fetcher;
/** A page that links nowhere, and a look in which it stands still. */
const plain = (body: string): string => `<!doctype html><html><head><title>Tide</title></head><body><main><h1>Tide table</h1>${body}</main></body></html>`;
const STILL = { p1: '/9j/same', p2: '/9j/same', front: [], frames: 4 };

describe('an upload by a connected agent', () => {
  it('is answered with what failed and how to fix it, on publish and on update, and is kept all the same', async () => {
    const w = await twinWorld({ CSIDE: phone(STILL) });
    const page = plain('<p>High 06:12</p>');
    await w.saw({ html: page });
    const up = await w.tool('staging', 'publish_page', { subject: 'Tides', title: 'Tide table', html: page, keep_as_is: 'a test' });
    expect(up.error).toBe(false);
    expect(up.text).toMatch(/Quality, for you alone \(it refuses nothing\): \d+ of \d+ measured checks passed\./);
    expect(up.text).toContain('- motion: nothing moved');
    expect(up.text).toContain('fix this first: leads_on: it links nowhere');
    expect(up.structured).toMatchObject({ kept: true, quality: { checks: expect.any(Array) } });
    const id = up.text.match(/id: (pg_[a-z0-9]+)/)![1]!;
    const changed = await w.tool('staging', 'update_page', { id, html: plain('<p>High 06:12</p><a href="https://example.org/tides">Source</a>'), change_description: 'Linked the source' });
    expect(changed.error).toBe(false);
    expect(changed.text).toContain('measured checks passed');
    expect(changed.text).not.toContain('- leads_on');
  });

  it('reads an update with no data against the data the page keeps', async () => {
    const w = await twinWorld({ CSIDE: phone(STILL) });
    await w.saw({ html: plain('<p>Table</p>'), data: { next: 'https://example.org/tides' } });
    const up = await w.tool('staging', 'publish_page', { subject: 'Tides', title: 'Tide table', html: plain('<p>Table</p>'), data: { next: 'https://example.org/tides' }, keep_as_is: 'a test' });
    expect(up.text).not.toContain('- leads_on');
    const id = up.text.match(/id: (pg_[a-z0-9]+)/)![1]!;
    const changed = await w.tool('staging', 'update_page', { id, html: plain('<p>Table two</p>'), change_description: 'New words' });
    expect(changed.text).toContain('measured checks passed');
    expect(changed.text).not.toContain('- leads_on');
  });

  it('hears generated tones in a script sent beside the page, keeps it, and is content once an instrument is brought', async () => {
    const w = await twinWorld(), b64 = (s: string): string => Buffer.from(s).toString('base64');
    const song = plain('<script src="song.js"></script>'), js = [{ name: 'song.js', base64: b64('const c = new AudioContext(), o = c.createOscillator(); o.start();') }];
    await w.saw({ html: song, assets: js });
    const up = await w.tool('staging', 'publish_page', { subject: 'Tides', title: 'Tide song', html: song, assets: js });
    expect(up.error).toBe(false); expect(up.text).toContain('- sound: the sound its code makes is all generated');
    const id = up.text.match(/id: (pg_[a-z0-9]+)/)![1]!, note = readFileSync(new URL('../craft/piano/62.m4a', import.meta.url)).toString('base64');
    const changed = await w.tool('staging', 'update_page', { id, html: plain('<audio src="62.m4a"></audio>'), assets: [{ name: '62.m4a', base64: note }], change_description: 'A piano' });
    expect(changed.error, changed.text).toBe(false); expect(changed.text).toContain('measured checks passed'); expect(changed.text).not.toContain('- sound:');
  });

  it('counts only the page as sent where nothing could play it', async () => {
    const w = await twinWorld();
    const up = await w.tool('staging', 'publish_page', { subject: 'Tides', title: 'Tide table', html: plain('<p>High 06:12</p>') });
    expect((up.structured!.quality as { checks: { name: string }[] }).checks.map((c) => c.name)).not.toContain('motion');
  });
});
