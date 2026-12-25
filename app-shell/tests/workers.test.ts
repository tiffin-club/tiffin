import { resolveObjectURL } from 'node:buffer';
import { createContext, runInContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { WORKERS_CLIENT, withWorkers } from '../src/play/workers.js';

/*
 * A page plays with no origin of its own (src/play/serve.ts), so the browser refuses `new Worker('w.js')` on its own file:
 * "cannot be accessed from origin 'null'" (probe on hermes, 2026-12-21). A built app (Vite workers, wasm runtimes,
 * pdf.js) starts its workers that way. The shim every played page gets starts each from a blob: loader that
 * hands the real address to the browser's own loader, inside the worker. Real Chromium under the play CSP: the PR's Checked.
 */
const BASE = 'https://app.test/play/pg_x/';
type Made = { url: string; opts: unknown; posted: unknown[][] };
const text = (u: string): Promise<string> => resolveObjectURL(u)!.text();

function page() {
  const made: Made[] = [];
  class Worker { url: string; opts: unknown; posted: unknown[][] = []; constructor(url: string, opts?: unknown) { this.url = url; this.opts = opts; made.push(this); } postMessage(...a: unknown[]) { this.posted.push(a); } addEventListener() { /* errors */ } }
  const w: Record<string, unknown> = { Worker, SharedWorker: class {}, Blob, URL, MessageChannel, EventTarget, Event, document: { baseURI: BASE } };
  w.window = w;
  runInContext(WORKERS_CLIENT, createContext(w));
  return { w: w as { Worker: new (u: unknown, o?: unknown) => Made; SharedWorker: new (u: unknown, o?: unknown) => { port: MessagePort } }, made, Native: Worker };
}

/** Runs a loader as the worker would, with the browser's loaders recorded. */
function inWorker(src: string) {
  const loaded: unknown[] = [], fetched: unknown[] = [];
  const g: Record<string, unknown> = { URL, MessageEvent: class {}, setTimeout, addEventListener() { /* held messages */ }, importScripts: (...u: unknown[]) => loaded.push(...u), fetch: (u: unknown) => fetched.push(u) };
  g.self = g;
  runInContext(src, createContext(g));
  return { g: g as { importScripts: (...u: string[]) => void; fetch: (u: string) => void; location: URL }, loaded, fetched };
}

describe('a worker a page starts on its own file', () => {
  it('starts from a blob: loader that loads the file by its full address', async () => {
    const { w, made, Native } = page();
    const it = new w.Worker('w.js');
    expect(it).toBeInstanceOf(Native);
    expect(it).toBeInstanceOf(w.Worker);
    expect(made[0]!.url).toMatch(/^blob:/);
    const src = await text(made[0]!.url);
    expect(src).toContain(JSON.stringify(BASE + 'w.js'));
    const { loaded } = inWorker(src);
    expect(loaded).toEqual([BASE + 'w.js']);
  });

  it('inside, reads relative importScripts, fetch and location against the file, not the blob', async () => {
    const { w, made } = page();
    new w.Worker(new URL('./sub/w.js', BASE));
    const { g, loaded, fetched } = inWorker(await text(made[0]!.url));
    g.importScripts('lib.js');
    g.fetch('data.json');
    expect(loaded).toEqual([BASE + 'sub/w.js', BASE + 'sub/lib.js']);
    expect(fetched).toEqual([BASE + 'sub/data.json']);
    expect(g.location.href).toBe(BASE + 'sub/w.js');
  });

  it('a module worker is a classic loader that imports the file, since a blob module worker fails with no origin', async () => {
    const { w, made } = page();
    new w.Worker('m.js', { type: 'module', name: 'n' });
    expect(made[0]!.opts).toEqual({ name: 'n' });
    const src = await text(made[0]!.url);
    expect(src).toMatch(/import\(b\)/);
    expect(src).toContain(`${JSON.stringify(BASE + 'm.js')},true,false`);
  });

  it('a library from a CDN goes the same way; the CSP still decides what loads', async () => {
    const { w, made } = page();
    new w.Worker('https://cdn.jsdelivr.net/npm/x/w.js');
    expect(await text(made[0]!.url)).toContain('"https://cdn.jsdelivr.net/npm/x/w.js"');
  });

  it('leaves a classic worker the page made from a blob or data: to the browser, as it was', () => {
    const { w, made } = page();
    new w.Worker('blob:null/1');
    new w.Worker('data:text/javascript,1', { name: 'd' });
    expect(made.map((m) => [m.url, m.opts])).toEqual([['blob:null/1', undefined], ['data:text/javascript,1', { name: 'd' }]]);
  });

  it('is a constructor, as the browser\'s is', () => {
    const { w } = page();
    expect(() => (w.Worker as unknown as (u: string) => void)('w.js')).toThrow(/use the 'new' operator/);
  });
});

describe('a shared worker', () => {
  it('runs as one worker per address and name, and each new one connects a port of its own', async () => {
    const { w, made } = page();
    const a = new w.SharedWorker('s.js'), b = new w.SharedWorker('s.js'), c = new w.SharedWorker('s.js', 'other');
    expect(made).toHaveLength(2);
    expect(a.port).not.toBe(b.port);
    expect(made[0]!.posted.map((p) => p[0])).toEqual([{ tiffinConnect: 1 }, { tiffinConnect: 1 }]);
    expect(await text(made[0]!.url)).toContain(`${JSON.stringify(BASE + 's.js')},false,true`);
    expect(c).toBeInstanceOf(w.SharedWorker);
    a.port.close(); b.port.close(); c.port.close();
  });
});

describe('every played page', () => {
  it('gets the shim in its head, ahead of its own scripts', () => {
    const html = withWorkers('<!doctype html><html><head><script>new Worker("w.js")</script></head></html>');
    expect(html.indexOf(WORKERS_CLIENT)).toBeGreaterThan(html.indexOf('<head>'));
    expect(html.indexOf(WORKERS_CLIENT)).toBeLessThan(html.indexOf('new Worker("w.js")'));
    expect(WORKERS_CLIENT).not.toMatch(/<\/script/i);
  });

  it('through playable(), which every uploaded page plays through', async () => {
    const { playable } = await import('../src/page/bundle.js');
    const R2 = { get: async (k: string) => (k.endsWith('index.html') ? { text: async () => '<html><head><script>itsOwnScript()</script></head><body></body></html>' } : null) };
    const DB = { prepare: () => ({ bind: () => ({ first: async () => null }) }) };
    const shown = await playable({ DB, R2 } as never, 'pg_x', null, '/play/pg_x/');
    expect(shown!.html).toContain(WORKERS_CLIENT);
    expect(shown!.html.indexOf(WORKERS_CLIENT)).toBeLessThan(shown!.html.indexOf('itsOwnScript()'));
  });
});
