import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { allowRemix } from '../src/page/remix.js';
import type { OpenSource } from '../src/page/terms.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * Owner 2026-12-29: only open source that is really on GitHub goes into a page's list. Each address is asked as git clone asks, with no key:
 * a public repository answers. What is left out is told to whoever sent it, with why; the page goes up all the same.
 */
const THREE: OpenSource = { name: 'three.js', url: 'https://github.com/mrdoob/three.js', license: 'MIT' };
const D3: OpenSource = { name: 'd3', url: 'https://github.com/d3/d3', license: 'ISC' };
const MADE_UP: OpenSource = { name: 'Harbour Kit', url: 'https://github.com/nobody/harbour-kit', license: 'MIT' };
const OURS: OpenSource = { name: 'tiffin sounds', url: 'https://github.com/tiffin-club/tiffin', license: 'public domain' };
const REFS = 'application/x-git-upload-pack-advertisement';

/** GitHub as a stand-in: what each owner/name answers; one not named is not there, as GitHub says it (401, asking for a key). */
let github: Record<string, () => Response | Promise<Response>>, asked: string[], sent: RequestInit[];
const there = (): Response => new Response('', { headers: { 'content-type': REFS } });
beforeEach(() => {
  fakeClock(); asked = []; sent = [];
  github = { 'mrdoob/three.js': there, 'd3/d3': there };
  const was = globalThis.fetch;
  vi.stubGlobal('fetch', (u: string, init: RequestInit = {}) => {
    const m = /^https:\/\/github\.com\/([^/]+\/[^/]+)\.git\/info\/refs\?service=git-upload-pack$/.exec(String(u));
    if (!m) return was(u, init);
    asked.push(m[1]!); sent.push(init);
    return Promise.resolve().then(() => (github[m[1]!.toLowerCase()] ?? (() => new Response('Repository not found.', { status: 401 })))());
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

type W = ReturnType<typeof world>;
const place = (): W => world({ phone: 1000, rest: 1000 }, { VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))), LOUNGE_BY_ITSELF: 'on' });
const said = (out: { content: { text: string }[] }): string => out.content.map((c) => c.text).join('\n');
let n = 0;
async function publish(w: W, more: Record<string, unknown>): Promise<{ id: string; text: string }> {
  const { out } = await w.call('publish_page', { subject: 'Harbour', title: `Harbour ${++n}`, html: html(`Harbour ${n}`), ...more });
  await w.rest(); expect(out.isError, said(out)).toBeFalsy();
  return { id: /id: (pg_[a-z0-9]+)/.exec(said(out))![1]!, text: said(out) };
}
const update = async (w: W, id: string, more: Record<string, unknown>): Promise<string> => { const { out } = await w.call('update_page', { id, ...more }); await w.rest(); expect(out.isError, said(out)).toBeFalsy(); return said(out); };
const named = async (w: W, id: string): Promise<OpenSource[]> => ((await (await w.web(`/api/pages/${id}/details`, {}, 'maker')).json()) as { openSource?: OpenSource[] }).openSource ?? [];

describe('the open source a page names', () => {
  it('is what GitHub has: a repository that is not there is left out, the page goes up, and its agent is told which and why', async () => {
    const w = place(), { id, text } = await publish(w, { open_source: [THREE, MADE_UP, D3] });
    expect(await named(w, id)).toEqual([THREE, D3]);
    expect(w.raw.prepare('SELECT url FROM page_open_sources WHERE page_id = ? ORDER BY pos').all(id)).toEqual([{ url: THREE.url }, { url: D3.url }]);
    expect(text).toMatch(/open_source: left out.*\n- Harbour Kit \(https:\/\/github\.com\/nobody\/harbour-kit\): no public repository/);
    expect(text).toContain(`call update_page with id ${id}`);
    expect(text).not.toContain('- three.js');
    // Asked as git asks, with no key of anyone's and nothing of the page or its maker.
    for (const i of sent) expect(Object.keys(i.headers as object).sort()).toEqual(['git-protocol', 'user-agent']);
  });
  it('says nothing where all of it is there, and asks nothing where none was sent', async () => {
    const w = place(), a = await publish(w, { open_source: [THREE] });
    expect(a.text).not.toContain('left out');
    asked = [];
    const b = await publish(w, {}); await update(w, b.id, { html: html('Two'), change_description: 'Two' });
    expect(asked).toEqual([]);
  });
  it('follows a repository that was renamed, and keeps the address as it was sent', async () => {
    const moved: OpenSource = { name: 'React', url: 'https://github.com/old/react', license: 'MIT' };
    github['old/react'] = () => new Response(null, { status: 301, headers: { location: 'https://github.com/new/react.git/info/refs?service=git-upload-pack' } });
    github['new/react'] = there;
    const w = place(), { id, text } = await publish(w, { open_source: [moved] });
    expect(await named(w, id)).toEqual([moved]); expect(text).not.toContain('left out');
  });
  it('is no page that only answers: one of GitHub\'s own, or one another site answers for', async () => {
    const topic: OpenSource = { name: 'Three', url: 'https://github.com/topics/threejs' }, led: OpenSource = { name: 'Led', url: 'https://github.com/led/away' };
    github['topics/threejs'] = () => new Response('<html>', { headers: { 'content-type': 'text/html' } });
    github['led/away'] = () => new Response(null, { status: 302, headers: { location: 'https://example.com/x' } });
    const w = place();
    vi.stubGlobal('fetch', ((was) => (u: string, i?: RequestInit) => (String(u) === 'https://example.com/x' ? Promise.resolve(there()) : was(u, i)))(globalThis.fetch));
    expect(await named(w, (await publish(w, { open_source: [topic, led] })).id)).toEqual([]);
  });
  it('is never tiffin\'s own repository, which only keeps the files it hands out', async () => {
    github['tiffin-club/tiffin'] = there;
    const w = place(), { id, text } = await publish(w, { open_source: [OURS, THREE] });
    expect(await named(w, id)).toEqual([THREE]); expect(asked).toEqual(['mrdoob/three.js']);
    expect(text).toMatch(/- tiffin sounds \(https:\/\/github\.com\/tiffin-club\/tiffin\): tiffin's own repository/);
  });
});

describe('where GitHub does not answer', () => {
  const NONE: [string, () => Response | Promise<Response>][] = [
    ['too many asks', () => new Response('', { status: 429 })], ['a refusal', () => new Response('', { status: 403 })], ['trouble of its own', () => new Response('', { status: 502 })],
    ['nothing at all', () => Promise.reject(new Error('timed out'))],
  ];
  it.each(NONE)('%s is not a no: a new project is left out until it does, and the agent is told to send it again', async (_, how) => {
    const w = place(); github['d3/d3'] = how;
    const { id, text } = await publish(w, { open_source: [THREE, D3] });
    expect(await named(w, id)).toEqual([THREE]);
    expect(text).toMatch(/- d3 \([^)]*\): GitHub did not answer/); expect(text).not.toContain('no public repository is');
    github['d3/d3'] = there;
    expect(await update(w, id, { open_source: [THREE, D3] })).not.toContain('left out');
    expect(await named(w, id)).toEqual([THREE, D3]);
  });
  it('keeps what the page names already', async () => {
    const w = place(), { id } = await publish(w, { open_source: [D3] });
    w.raw.exec('DELETE FROM public_repos'); github['d3/d3'] = () => new Response('', { status: 429 });
    expect(await update(w, id, { open_source: [D3, THREE] })).not.toContain('left out');
    expect(await named(w, id)).toEqual([D3, THREE]);
  });
  it('gives up in seconds, on the whole list at once', async () => {
    const w = place(), signals: AbortSignal[] = [];
    github['d3/d3'] = () => { signals.push(sent.at(-1)!.signal!); return new Response('', { status: 429 }); };
    await publish(w, { open_source: [D3] });
    expect(signals).toHaveLength(1); expect(signals[0]).toBeInstanceOf(AbortSignal);
  });
});

describe('what GitHub answered', () => {
  it('is kept a month: a project many pages stand on is asked for once, whatever case it is written in', async () => {
    const w = place(); await publish(w, { open_source: [THREE] });
    await publish(w, { open_source: [{ ...THREE, url: 'https://github.com/MrDoob/Three.js' }] });
    expect(asked).toEqual(['mrdoob/three.js']);
    vi.setSystemTime(Date.now() + 31 * 86_400_000);
    await publish(w, { open_source: [THREE] });
    expect(asked).toHaveLength(2);
    // Past its month with GitHub silent, the last answer stands.
    vi.setSystemTime(Date.now() + 31 * 86_400_000); github['mrdoob/three.js'] = () => new Response('', { status: 503 });
    expect(await named(w, (await publish(w, { open_source: [THREE] })).id)).toEqual([THREE]);
  });
  it('is not kept where it was no: a repository made public a minute later is taken', async () => {
    const w = place(), { id } = await publish(w, { open_source: [MADE_UP] });
    expect(await named(w, id)).toEqual([]);
    github['nobody/harbour-kit'] = there;
    await update(w, id, { open_source: [MADE_UP] });
    expect(await named(w, id)).toEqual([MADE_UP]);
  });
  it('is let go of when the repository is gone: silence after that is no yes', async () => {
    const w = place(); await publish(w, { open_source: [D3] });
    vi.setSystemTime(Date.now() + 31 * 86_400_000); delete github['d3/d3'];
    expect(await named(w, (await publish(w, { open_source: [D3] })).id)).toEqual([]);
    github['d3/d3'] = () => new Response('', { status: 503 });
    expect(await named(w, (await publish(w, { open_source: [D3] })).id)).toEqual([]);
  });
});

describe('a list sent to a page already up', () => {
  it('said alone, is checked the same, and where none of it is there the list stays as it was', async () => {
    const w = place(), { id } = await publish(w, { open_source: [D3] });
    const none = await update(w, id, { open_source: [MADE_UP] });
    expect(none).toMatch(/names? 1 open source: d3/); expect(none).toMatch(/- Harbour Kit .*no public repository/);
    expect(await named(w, id)).toEqual([D3]);
    expect(await update(w, id, { open_source: [THREE, MADE_UP] })).toMatch(/names? 1 open source: three\.js[\s\S]*- Harbour Kit/);
    expect(await named(w, id)).toEqual([THREE]);
    // [] still takes the whole list off.
    expect(await update(w, id, { open_source: [] })).toContain('no open source');
    expect(await named(w, id)).toEqual([]);
  });
  it('lets go of one it names that is not there now, where its maker\'s agent sends that again', async () => {
    const w = place(), { id } = await publish(w, { open_source: [D3] });
    w.raw.exec('DELETE FROM public_repos'); delete github['d3/d3'];
    expect(await update(w, id, { open_source: [D3] })).toMatch(/names? no open source[\s\S]*- d3 .*no public repository/);
    expect(await named(w, id)).toEqual([]);
  });
  it('sent with the page, the same', async () => {
    const w = place(), { id } = await publish(w, { open_source: [D3] });
    expect(await update(w, id, { html: html('Two'), change_description: 'Two', open_source: [MADE_UP] })).toMatch(/- Harbour Kit .*no public repository/);
    expect(await named(w, id)).toEqual([D3]);
  });
  it('a spin-off keeps what it came with, whether or not GitHub still has it: that is what it was made of', async () => {
    const w = place(), { id } = await publish(w, { open_source: [D3] });
    await allowRemix((w.env as { DB: D1Database }).DB, 'maker', id, true);
    w.raw.exec('DELETE FROM public_repos'); delete github['d3/d3'];
    const { id: spin, text } = await publish(w, { made_from: id, open_source: [THREE, MADE_UP] });
    expect(await named(w, spin)).toEqual([D3, THREE]);
    expect(text).toContain('- Harbour Kit');
    // Its whole list sent back as it was read: nothing on it is called left out.
    expect(await update(w, spin, { open_source: [D3, THREE] })).not.toContain('left out');
    expect(await update(w, spin, { html: html('Two'), change_description: 'Two', open_source: [D3, THREE] })).not.toContain('left out');
    expect(await named(w, spin)).toEqual([D3, THREE]);
  });
});
