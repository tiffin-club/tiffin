import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { inspect, heldBy, playedBy } from '../src/make/inspect.js';
import { patchData, publishPage } from '../src/page/bundle.js';
import { PHONE } from '../src/make/critic.js';
import { d1 } from './d1.js';

/*
 * One gate for every page, whoever wrote it (the house maker, a person's ChatGPT plan, Hermes, a connected app):
 * `inspect` says what a page must have before it is kept. The house keeps what it makes through it; an outside agent
 * is held to it where its page is published, and told its faults to fix and send again. Nobody composes a floor of
 * their own.
 */
const FACES = '<section class="face front"><h1>Front</h1><h2>Two</h2></section><section class="face back"><a href="https://example.com/source">Source</a></section>';
const ARRIVES = '<style>@keyframes up{from{opacity:0;transform:translateY(8px)}}h1{animation:up .6s cubic-bezier(.22,1,.36,1) .06s both}h2{animation:up .6s cubic-bezier(.22,1,.36,1) .12s both}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>';
const GOOD = `<!doctype html><html><head><title>Banff</title><meta name="theme-color" content="#102030">${ARRIVES}</head><body>${FACES}<script>window.tiffinTime=function(t,d){}</script></body></html>`;
const codes = (html: string, order?: Parameters<typeof inspect>[1]): string[] => inspect(html, order).map((f) => f.code);

describe('the one gate', () => {
  it('lets a page that has its faces, its arrival and its calm through', () => {
    expect(codes(GOOD)).toEqual([]);
  });

  it('holds a page with no order to the whole floor: motion, faces, stage, dead taps', () => {
    expect(codes('<html><body><p>still</p></body></html>')).toEqual(expect.arrayContaining(['STILL', 'UNSOURCED']));
    expect(codes(GOOD.replace('@media (prefers-reduced-motion:reduce){*{animation:none!important}}', ''))).toEqual(['NO_CALM']);
    expect(codes(GOOD.replace('cubic-bezier(.22,1,.36,1) .06s', 'linear .06s'))).toContain('LINEAR');
    expect(codes(GOOD.replace('Source</a>', 'Source</a><a href="javascript:void(0)">x</a>'))).toContain('DEAD_TAP');
  });

  it('a page made to an order is held to the order for its motion and its faces, and to the same stage and dead taps', () => {
    const order = { title: 'Banff', theme: '#102030', palette: ['#102030', '#ffffff'], kit: null, front: '', touch: '', back: [{ role: 'x', text: 'y', link: null }], pictures: [], copy: [], scene: null } as unknown as Parameters<typeof inspect>[1];
    expect(codes(GOOD, order)).toContain('OFF_ORDER');
    // Stage and dead taps hold whatever the order says.
    expect(codes(GOOD.replace('cubic-bezier(.22,1,.36,1) .06s', 'linear .06s'), order)).toContain('LINEAR');
    expect(codes(GOOD.replace('Source</a>', 'Source</a><a href="javascript:void(0)">x</a>'), order)).toContain('DEAD_TAP');
  });
});

describe('one gate, every maker: where a page is published (POLICY_CHANGELOG.md, 2026-12-19)', () => {
  const MAKERS = ['person', 'hermes', 'app:Claude', 'tiffin'];
  it('holds every maker alike, tiffin\'s own included: the static floor advises, the played floor refuses', () => {
    for (const by of MAKERS) {
      expect(heldBy(by)).toBe('advise');
      expect(playedBy(by)).toBe('block');
    }
  });

  async function world() {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
    const kept = new Map<string, unknown>();
    const R2 = { put: async (k: string, v: unknown) => { kept.set(k, v); return {}; }, get: async () => null, delete: async () => undefined, list: async () => ({ objects: [] }) } as unknown as R2Bucket;
    return { env: { DB: db, R2 }, kept };
  }
  // Each maker's chapter has a title of its own (chapter-titles.test.ts), and words of its own: a connected app's upload of
  // content already in Mine is that page (same-upload.test.ts).
  const page = (html: string, title = 'Banff') => ({ subject: 'Banff', title, html });
  const FLAT = '<html><body><p>still</p></body></html>';

  it('a still page with no source link is kept for every maker, and its maker is told what the floor found (decision D2)', async () => {
    const { env } = await world();
    for (const by of MAKERS) {
      const [out, status] = await publishPage(env, 'g_1', page(FLAT.replace('still', 'still, ' + by), 'Banff by ' + by), fetch, by);
      expect(status, by).toBe(200);
      expect(out, by).toMatchObject({ advice: expect.arrayContaining([expect.stringMatching(/source/)]) });
    }
  });

  /** C-Side as `lookAt` reads it: the first load answers with these outputs and errors. */
  const eyes = (o: Record<string, unknown>, errors: string[] = [], reached?: string[]): { CSIDE: Fetcher; asked: number } => {
    const seen = { CSIDE: null as unknown as Fetcher, asked: 0 };
    const out = { ok: true, outputs: PHONE.names.map((n) => o[n] ?? null), errors, ...(reached ? { asked: reached } : {}) };
    // A look opens with the phone's load (the other screens follow in a call of their own once it plays); anything else C-Side is asked is not counted.
    seen.CSIDE = { fetch: async (_u: string, init: { body: string }) => {
      const loads = (JSON.parse(init.body) as { loads: { viewport: { width: number }; steps: unknown[] }[] }).loads;
      if (loads[0]!.viewport.width !== 390) return Response.json({ outs: loads.map(() => ({ ok: false })) });
      if (loads[0]!.steps.length === PHONE.steps.length) seen.asked++;
      return Response.json({ outs: [out, ...loads.slice(1).map(() => ({ ok: false }))] });
    } } as unknown as Fetcher;
    return seen;
  };
  const SAME = { p1: 'A', p2: 'B', p3: 'C', p4: 'D', frames: 5 };

  it('the page is played in C-Side too: Hermes\'s or a connected app\'s that throws is sent back, a clean one passes', async () => {
    const { env } = await world();
    const broken = eyes(SAME, ['ReferenceError: three is not defined']);
    const [bad, status] = await publishPage({ ...env, CSIDE: broken.CSIDE }, 'g_1', page(GOOD), fetch, 'hermes');
    expect(status).toBe(422);
    expect(bad).toMatchObject({ error: 'CHECK_FAILED', faults: [expect.objectContaining({ says: expect.stringContaining('three is not defined') })] });
    // The gates ride with the refusal, so the agent sees which one failed, and why, in one line.
    expect(bad).toMatchObject({ gates: { g2: 'fail', says: [expect.stringContaining('three is not defined')] } });
    const [told, no] = await publishPage({ ...env, CSIDE: broken.CSIDE }, 'g_1', page(GOOD), fetch, 'app:Claude');
    expect(no).toBe(422);
    expect(told).toMatchObject({ error: 'CHECK_FAILED', faults: [expect.objectContaining({ says: expect.stringContaining('three is not defined') })] });
    // Another page (the same page again would reuse its look, src/make/looks.ts).
    const clean = eyes(SAME);
    expect((await publishPage({ ...env, CSIDE: clean.CSIDE }, 'g_1', page(GOOD.replace('</body>', '<!-- fixed --></body>')), fetch, 'hermes'))[1]).toBe(200);
    expect(clean.asked).toBe(1);
  });

  it('a page whose main canvas drew nothing is sent back with G3, though nothing was thrown', async () => {
    const { env } = await world();
    const dead = eyes({ ...SAME, front: [{ kind: 'CANVAS_BLANK', selector: 'canvas#scene', px: 'nothing was drawn: 390×844px of a see-through buffer', css: '' }] });
    const [bad, status] = await publishPage({ ...env, CSIDE: dead.CSIDE }, 'g_1', page(GOOD), fetch, 'hermes');
    expect(status).toBe(422);
    expect(bad).toMatchObject({ gates: { g2: 'pass', g3: 'fail', says: [expect.stringContaining('CANVAS_BLANK')] } });
    // One line to fix first, as the house's repair is given it.
    expect(bad).toMatchObject({ repair: { line: expect.stringMatching(/^nothing reaches the canvas.*; layout defect \{"kind":"CANVAS_BLANK"/) } });
  });

  it('a page that reached a site as it played is sent back with G1, naming the host', async () => {
    const { env } = await world();
    const cdn = eyes(SAME, [], ['https://api.example.com/scores.json', 'https://cdn.tailwindcss.com/3.4.1']);
    const [bad, status] = await publishPage({ ...env, CSIDE: cdn.CSIDE }, 'g_1', page(GOOD), fetch, 'hermes');
    expect(status).toBe(422);
    expect(bad).toMatchObject({ gates: { g1: 'fail', says: [expect.stringMatching(/played: api\.example\.com;/)] } });
  });

  it('a page kept after its gates says them: to the agent that sent it, and on its meta', async () => {
    const { env } = await world();
    const [kept, status] = await publishPage({ ...env, CSIDE: eyes(SAME).CSIDE }, 'g_1', page(GOOD), fetch, 'hermes');
    expect(status).toBe(200);
    expect(kept).toMatchObject({ gates: { g1: 'pass', g2: 'pass', g3: 'pass', g5: 'pass' } });
    const row = await env.DB.prepare('SELECT gate FROM page_meta WHERE page_id = ?').bind((kept as { id: string }).id).first<{ gate: string }>();
    expect(JSON.parse(row!.gate)).toMatchObject({ g1: 'pass', g2: 'pass', g3: 'pass', g4: 'unchecked', g5: 'pass' });
    // A person's own upload is judged by the five gates too (owner 12-16, reversing spec §7-1's "theirs as it is").
    const [own] = await publishPage({ ...env, CSIDE: eyes(SAME).CSIDE }, 'g_1', page(GOOD), fetch, 'person');
    expect(own).toMatchObject({ gates: { g2: 'pass', g3: 'pass' } });
  });

  it('a page that throws is refused for every maker, tiffin\'s own page too: there is no list of exceptions', async () => {
    const { env } = await world();
    for (const by of MAKERS) {
      const e = eyes(SAME, ['boom']);
      const [out, status] = await publishPage({ ...env, CSIDE: e.CSIDE }, 'g_1', page(GOOD.replace('</body>', `<!-- ${by} --></body>`)), fetch, by);
      expect(status, by).toBe(422);
      expect(out, by).toMatchObject({ error: 'CHECK_FAILED', gates: { g2: 'fail' } });
      expect(e.asked, by).toBe(1);
    }
    // With no eyes bound, every maker's page is kept on the static gate alone, and marked unchecked.
    for (const by of MAKERS) expect((await publishPage(env, 'g_1', page(GOOD, 'Banff by ' + by), fetch, by))[1], by).toBe(200);
  });
});

describe('a held page that could not be played is marked unchecked, never passed as checked', () => {
  async function world() {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
    const kept = new Map<string, string>();
    const R2 = { put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : ''); return {}; }, get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)! } : null), delete: async () => undefined, list: async () => ({ objects: [] }) } as unknown as R2Bucket;
    return { env: { DB: db, R2 }, raw };
  }
  it('with no eyes the static gate alone lets it in, and its meta says unchecked', async () => {
    const { env, raw } = await world();
    const [m, status] = await publishPage(env, 'g_1', { subject: 'Banff', title: 'Banff', html: GOOD }, fetch, 'app:Claude');
    expect(status).toBe(200);
    expect(raw.prepare('SELECT unchecked FROM page_meta WHERE page_id = ?').get((m as { id: string }).id)).toEqual({ unchecked: 1 });
  });
  it('new data is inspected as the page will play it: data that carries markup is sent back, plain data is kept', async () => {
    const { env } = await world();
    const [m] = await publishPage(env, 'g_1', { subject: 'Banff', title: 'Banff', html: GOOD, data: { lake: 'Moraine' } }, fetch, 'app:Claude');
    const id = (m as { id: string }).id;
    const [bad, status] = await patchData(env, 'g_1', id, { lake: '<img src=x onerror=alert(1)>' }, 'app:Claude');
    expect(status).toBe(422);
    expect(bad).toMatchObject({ error: 'CHECK_FAILED', faults: [expect.objectContaining({ at: 'data' })] });
    expect((await patchData(env, 'g_1', id, { lake: 'Louise' }, 'app:Claude'))[1]).toBe(200);
    // Words that only look like markup pass, and the house's keeper is not held here.
    expect((await patchData(env, 'g_1', id, { lake: 'a<b and c>d, onshore = 12' }, 'app:Claude'))[1]).toBe(200);
    expect((await patchData(env, 'g_1', id, { lake: '<b>Moraine</b>' }, 'tiffin'))[1]).toBe(200);
  });
});

describe('nobody composes a floor of their own', () => {
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : f.endsWith('.ts') ? [join(dir, f)] : []));
  const FLOOR = /^import\s[^;]*\b(?:stageFaults|motionFaults|faceFaults|gateFaults)\b[^;]*;/m;
  const MAY = ['track/character.ts', 'make/gate.ts', 'make/inspect.ts'];

  it('only the gate reads the floor\'s pieces', () => {
    const root = new URL('../src/', import.meta.url).pathname;
    const users = walk(root).filter((f) => FLOOR.test(readFileSync(f, 'utf8'))).map((f) => f.slice(root.length)).filter((f) => !MAY.includes(f));
    expect(users).toEqual([]);
  });
});
