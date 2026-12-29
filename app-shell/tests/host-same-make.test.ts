import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Rail, Rails, Sent } from '../src/model/ask.js';
import { makePage, type MakeEnv } from '../src/page/make.js';
import type { Row } from '../src/run/runs.js';
import { d1 } from './d1.js';

/*
 * staging.tiffin.club and hermes.tiffin.club run one Worker build on one D1 (wrangler.toml [env.staging], [env.hermes]):
 * a page asked of tiffin's own maker is the same request to the model on either host. What differs between the two is the
 * host's name and its PLACE, which only says where a page is listed, never what a model is told.
 *
 * Measured 2026-12-19: pages that looked far apart on the two hosts came from two different makers, not from two hosts.
 * On hermes.tiffin.club the person's own Hermes Agent wrote the page and posted it (src/hermes/gateway.ts); tiffin called
 * no model for it (page_meta.models was empty for every one). This holds that the in-app maker cannot drift by host: a
 * PR that makes a host change what the maker sends fails here.
 */

const ASK = { brief: 'Lost Space: a Three.js deep-space scene with a rotating orbital ring', into: 'Tiffin prototype', talk: 'Them: Build a "Lost Space" sci-fi 3D orbital station scene using Three.js.', name: 'Kiwon', likes: ['tech', 'science'] };

const KIT = { palette: ['#0B1020', '#E8ECF8', '#6C8CFF'], type: { display: 'Fraunces', text: 'Inter' }, motif: 'a ring turning in the dark' };
const ORDER = { title: 'Lost Space', theme: '#0B1020', palette: KIT.palette, kit: KIT, front: '0s the ring turns in; 8s the ship passes', touch: 'drag to turn the ring', back: [{ role: 'where to go next', text: 'Three.js', link: 'https://threejs.org/' }], pictures: [], copy: ['Lost Space'] };
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Lost Space</title><meta name="theme-color" content="#0B1020">
<script type="application/json" id="tiffin-kit">${JSON.stringify(KIT)}</script></head>
<body><section class="face front"><h1>Lost Space</h1></section><section class="face back"><a href="https://threejs.org/">Three.js</a></section>
<script>var d = 8, t = 0; addEventListener('tiffinseek', function (e) { t = e.detail.t; window.tiffinTime && window.tiffinTime(t, d); });</script></body></html>`;

/** Every call the maker sends, with the per-call fence name taken out (it is drawn at random for each call). */
async function sentOn(vars: Record<string, string>): Promise<Sent[]> {
  const sent: Sent[] = [];
  // Plumbing only: a fake model that gives a work order to the order's call and a page to every other, so the house path
  // (order, build, fix) runs whole; what it answers proves nothing of the pages a real model makes.
  const rail: Rail = { chat: async (q) => { sent.push(q); return { text: q.system.includes('you do not write the page') ? JSON.stringify(ORDER) : PAGE }; } };
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'Kiwon', '', 0)").run();
  const r2 = { put: async () => ({}), get: async () => null, delete: async () => undefined, list: async () => ({ objects: [] }) } as unknown as R2Bucket;
  const env = { DB: db, R2: r2, ...vars } as unknown as MakeEnv;
  const run = { id: 'run_same', person_id: 'p1', kind: 'make', lock: 'make:p1', track_id: null, asked: JSON.stringify(ASK), state: 'making', stop: 0, steps: '[]', tiffin: null, page_id: null, code: '', rules: '', release: null, started_at: 0, ended_at: null } as Row;
  await makePage(env, run, { house: rail } as Rails, () => undefined);
  const fence = /\b[0-9a-f]{24}\b/g;
  return sent.map((q) => ({ ...q, system: q.system.replace(fence, 'F'), user: q.user.replace(fence, 'F') }));
}

/** The two hosts' own vars, as wrangler.toml gives them. */
function varsOf(env: 'staging' | 'hermes'): Record<string, string> {
  const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
  const block = toml.split(`[env.${env}]`)[1]!.split(/\n\[/)[0]!;
  const line = block.match(/^vars = \{(.*)\}$/m)![1]!;
  return Object.fromEntries([...line.matchAll(/(\w+) = "([^"]*)"/g)].map((m) => [m[1]!, m[2]!]));
}

describe('the in-app maker asks the model the same on staging and on hermes', () => {
  it('differs between the hosts only in its origin, its PLACE, its Lounge (LOUNGE_SINCE and LOUNGE_BY_ITSELF) and the host made at with nobody signed in (OPEN_HOST), none of which the maker is told but the first two', () => {
    const s = varsOf('staging'), h = varsOf('hermes');
    const drop = (v: Record<string, string>) => Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'APP_ORIGIN' && k !== 'OPEN_HOST' && k !== 'PLACE' && !k.startsWith('LOUNGE_')));
    expect(drop(h)).toEqual(drop(s));
    expect(h.PLACE).toBe('hermes');
    expect(s.PLACE).toBeUndefined();
  });

  it('sends every call word for word the same: model tier, instructions, material, tokens, effort and tools', async () => {
    const staging = await sentOn(varsOf('staging')), hermes = await sentOn(varsOf('hermes'));
    // The house path ran: the order (top) and its build (write), not only the one-call fallback.
    expect(staging.map((q) => q.tier)).toEqual(expect.arrayContaining(['top', 'write']));
    expect(hermes).toEqual(staging);
  });
});
