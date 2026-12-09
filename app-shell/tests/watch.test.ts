import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clipOf, watch } from '../src/make/watch.js';

const at = (p: string): string => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ID = 'dQw4w9WgXcQ';

/** C-Side as the binding reaches it, answering /captions and /load. */
function box(over: { captions?: unknown; load?: unknown; fail?: boolean } = {}) {
  const asked: { path: string; body: any; box: string }[] = [];
  const CSIDE = { fetch: async (u: string, init: RequestInit) => {
    if (over.fail) throw new Error('down');
    const path = new URL(u).pathname;
    asked.push({ path, body: JSON.parse(String(init.body)), box: new Headers(init.headers).get('x-box')! });
    return Response.json(path === '/captions' ? (over.captions ?? { clips: [{ id: ID, lang: 'en', lines: [[0, 'Hello'], [8, 'Second line']] }] }) : (over.load ?? { outs: [{ ok: true, outputs: [[{ t: 5, type: 'image/jpeg', b64: 'AAAA' }, { t: 9, type: 'image/jpeg', b64: 'BBBB' }]] }] }));
  } } as unknown as Fetcher;
  return { CSIDE, asked };
}

describe('watching a clip', () => {
  it('knows a clip by its watch, short, shorts or embed address, and nothing else', () => {
    for (const u of [`https://www.youtube.com/watch?v=${ID}&t=9`, `https://youtu.be/${ID}`, `https://m.youtube.com/shorts/${ID}`, `https://youtube.com/embed/${ID}`]) expect(clipOf(u)).toBe(ID);
    for (const u of ['http://youtu.be/' + ID, 'https://evil.example/watch?v=' + ID, 'https://youtube.com/watch?v=short', 'nope']) expect(clipOf(u)).toBeNull();
  });

  it('reads what it says by time, and keeps its stills at the seconds asked', async () => {
    const b = box();
    const w = await watch({ CSIDE: b.CSIDE }, 'run_x', `https://youtu.be/${ID}`, [5, 9, 9, -1, 40_000]);
    expect(w).toEqual({ id: ID, lang: 'en', lines: [[0, 'Hello'], [8, 'Second line']], stills: [{ t: 5, type: 'image/jpeg', base64: 'AAAA' }, { t: 9, type: 'image/jpeg', base64: 'BBBB' }] });
    const load = b.asked.find((a) => a.path === '/load')!;
    expect(load.body.loads[0]).toMatchObject({ url: `https://www.youtube.com/watch?v=${ID}`, net: 'open', steps: [{ frames: { at: [5, 9] } }] });
    expect(b.asked.every((a) => a.box === 'run_x')).toBe(true);
  });

  it('with no seconds asked, only reads what it says: nothing is played', async () => {
    const b = box();
    expect((await watch({ CSIDE: b.CSIDE }, 'r', `https://youtu.be/${ID}`))!.stills).toEqual([]);
    expect(b.asked.map((a) => a.path)).toEqual(['/captions']);
  });

  it('is nothing where C-Side is not bound, is down, or the address is not a clip; a still that does not come is left out', async () => {
    expect(await watch({}, 'r', `https://youtu.be/${ID}`)).toBeNull();
    expect(await watch({ CSIDE: box({ fail: true }).CSIDE }, 'r', `https://youtu.be/${ID}`, [1])).toMatchObject({ lines: [], stills: [] });
    expect(await watch({ CSIDE: box().CSIDE }, 'r', 'https://example.com/x')).toBeNull();
    expect((await watch({ CSIDE: box({ load: { outs: [{ ok: false }] } }).CSIDE }, 'r', `https://youtu.be/${ID}`, [1]))!.stills).toEqual([]);
  });

  it('plays the clip in C-Side only on a YouTube watch page, and stops at stills: no media is downloaded and no video is made', () => {
    const server = at('cside/box/server.mjs');
    expect(server).toMatch(/youtube\\\.com\\\/watch/);
    expect(server).toMatch(/else if \(s\.frames\) \{\s*outputs\.push\(await stills\(/);
    expect(server).not.toMatch(/ffmpeg|MediaRecorder|captureStream|recordVideo/);
  });
});
