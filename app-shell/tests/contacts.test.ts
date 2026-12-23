import { describe, expect, it } from 'vitest';
import { contactNotice } from '../src/make/contacts.js';
import { floorPage } from './floor.js';
import { twinWorld } from './twin-world.js';

const PHONE = '010-2345-6789', MAIL = 'kim@mail.co';

describe('a phone number or an email address: told, never refused', () => {
  it('names the place and not the value', () => {
    const got = contactNotice(`<p>${MAIL}</p>`, { call: PHONE })!;
    expect(got).toContain('a phone number (in data.call)');
    expect(got).toContain('an email address (in the html)');
    expect(got).not.toMatch(/2345|kim@/);
    expect(contactNotice('<script>/* a@b.io */</script><img src="a@2x.png">', { at: 1798018864076, d: '2026-12-24', x: 'me@example.com' })).toBeNull();
  });
  it('publish and set_page_data keep the page and tell its uploader', async () => {
    const w = await twinWorld();
    const p = await w.page('staging', 'S', 'T', { data: { a: 'ok' } });
    const set = await w.tool('staging', 'set_page_data', { id: p.id, data: { a: PHONE } });
    expect(set.structured).toMatchObject({ notice: expect.stringContaining('a phone number') });
    const pub = await w.tool('staging', 'publish_page', { subject: 'S', title: 'U', html: floorPage(`<p>${MAIL}</p>`) });
    expect(JSON.stringify(pub)).toContain('Tell the person');
  });
});
