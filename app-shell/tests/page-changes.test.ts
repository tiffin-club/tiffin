import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { pages } from '../src/page/bundle.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * P0-2 on screen (2026-12-21): a page's owner sees its changes in its Details, newest first, who made each and its line,
 * and brings one back with two taps. The server lists them to its owner alone, and a way back is a new change.
 */
const ORIGIN = 'https://staging.tiffin.club';
const { Changes } = (await import(/* @vite-ignore */ new URL('../web/src/More.tsx', import.meta.url).href)) as { Changes: (p: Record<string, unknown>) => null };
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

function bucket() {
  const kept = new Map<string, Uint8Array>();
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? new TextEncoder().encode(v) : v instanceof Uint8Array ? new Uint8Array(v) : new Uint8Array(v as ArrayBuffer)); return {}; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => new TextDecoder().decode(o), body: new Blob([o]).stream() } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  };
  return { r2: r2 as unknown as R2Bucket, kept };
}

async function person(env: object) {
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; json?: unknown } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (init.method && init.method !== 'GET') headers.set('x-tiffin', '1');
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.json !== undefined ? { body: JSON.stringify(init.json) } : {}) });
    const r = (await account(req, env as never)) ?? (await pages(req, env as never, async () => new Response('no', { status: 404 })))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me'); await go('/auth/test', { method: 'POST' }); await go('/api/age', { method: 'POST', json: { year: 1990 } }); await go('/api/join', { method: 'POST', json: {} });
  return go;
}

describe('a page\'s changes, from its Details', () => {
  it('are listed to its owner alone, and a tap back is a new change', async () => {
    const { db } = d1(), { r2, kept } = bucket();
    const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
    const me = await person(env), other = await person(env);
    const id = ((await (await me('/api/pages', { method: 'POST', json: { subject: 'Tides', title: 'Low tide', html: floorPage('<p>first</p>') } })).json()) as { id: string }).id;
    expect((await me(`/api/pages/${id}/data`, { method: 'PATCH', json: { tide: 2 } })).status).toBeLessThan(300);
    const list = ((await (await me(`/api/pages/${id}/versions`)).json()) as { versions: { version: number; current: boolean; by: string }[] }).versions;
    expect(list.map((v) => [v.version, v.current])).toEqual([[2, true], [1, false]]);
    expect(list[0]!.by).toBe('person');
    expect((await other(`/api/pages/${id}/versions`)).status).toBe(403);
    expect((await other(`/api/pages/${id}/restore`, { method: 'POST', json: { version: 1 } })).status).toBe(403);
    expect((await me(`/api/pages/${id}/restore`, { method: 'POST', json: { version: 0 } })).status).toBe(400);
    const back = await me(`/api/pages/${id}/restore`, { method: 'POST', json: { version: 1 } });
    expect(((await back.json()) as { version: number }).version).toBe(3);
    expect(kept.has(`pages/${id}/data.json`) ? new TextDecoder().decode(kept.get(`pages/${id}/data.json`)) : 'none').not.toContain('"tide":2');
  });

  it('show the one playing as a filled dot, the rest as rings, and ask twice before bringing one back', () => {
    const list = [
      { version: 3, title: 't', by: 'app:claude', via: 'mcp', message: 'New chart', at: Date.now() - 7_200_000, files: 2, current: true },
      { version: 2, title: 't', by: 'person', via: 'http', message: null, at: Date.now() - 90_000_000, files: 1, current: false },
      { version: 1, title: 't', by: 'tiffin', via: 'system', message: null, at: 0, files: 1, current: false },
    ];
    const html = renderToStaticMarkup(createElement(Changes, { list, onRestore: () => undefined }));
    expect(html.match(/<button/g)).toHaveLength(3);
    expect(html).toMatch(/disabled=""[^>]*data-current="true"[^>]*aria-label="Version 3: New chart, by Claude, playing now"/);
    expect(html).toMatch(/aria-label="Version 2: Changed, by You"/);
    expect(html).toMatch(/aria-label="Version 1: Uploaded, by tiffin"/);
    expect(html.match(/fill="currentColor"/g)).toHaveLength(1);
    expect(html.match(/fill="none"/g)).toHaveLength(2);
  });

  it('fill the row being brought back at once, and hold the rest while it goes', () => {
    const list = [
      { version: 2, title: 't', by: 'person', via: 'http', message: null, at: 0, files: 1, current: true },
      { version: 1, title: 't', by: 'person', via: 'http', message: null, at: 0, files: 1, current: false },
    ];
    const html = renderToStaticMarkup(createElement(Changes, { list, onRestore: () => undefined, going: 1 }));
    expect(html).toMatch(/aria-busy="true"/);
    expect(html.match(/disabled=""/g)).toHaveLength(2);
    expect(html).toMatch(/data-current="true"[^>]*aria-label="Version 1: Uploaded/);
    expect(html.match(/fill="currentColor"/g)).toHaveLength(1);
  });

  it('keep a long line to two whole lines, nothing of a third showing', () => {
    const rule = css.match(/\.more-menu \.changes \.change-line \{[^}]*\}/)?.[0] ?? '';
    expect(rule).toMatch(/-webkit-line-clamp: 2/);
    expect(rule).not.toMatch(/padding/);
  });

  // Audit 12-23: in the 280 px Details panel, "Pickle Anamorphic Demo · 12h" beside "Uploaded" squeezed the line to "Upl / o…".
  it('set the line above who and when in one column under the mark, so a long name never squeezes the line', () => {
    const row = css.match(/\.more-menu \.changes \.row \{[^}]*\}/)?.[0] ?? '';
    expect(row).toMatch(/display: grid/);
    expect(row).toMatch(/grid-template-columns: 24px minmax\(0, 1fr\)/);
    expect(row).not.toMatch(/display: flex/);
    const line = css.match(/\.more-menu \.changes \.change-line \{[^}]*\}/)?.[0] ?? '';
    expect(line).toMatch(/grid-column: 2/);
    expect(line).toMatch(/min-width: 0/);
    const who = css.match(/\.more-menu \.changes \.row > span:last-child \{[^}]*\}/)?.[0] ?? '';
    expect(who).toMatch(/grid-column: 2/);
    expect(who).not.toMatch(/flex: none/);
    expect(css).toMatch(/\.more-menu \.changes \.row \.row-mark \{[^}]*grid-row: 1 \/ span 2/);
  });

  it('scroll in their own box without carrying the page under them', () => {
    const rule = css.match(/\.more-menu \.changes \{[^}]*\}/)?.[0] ?? '';
    expect(rule).toMatch(/overflow-y: auto/);
    expect(rule).toMatch(/overscroll-behavior: contain/);
    expect(rule).toMatch(/touch-action: pan-y/);
  });
});
