import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MAX_RAW, RAW, maxOf, readBody } from '../../cside/box/body.mjs';

/*
 * The box takes a page's files raw, so a page as big as tiffin keeps (30 MB) can be seen played. Its files used to come
 * in base64 inside the JSON, a third bigger, and one past about 17 MB was refused by the box and went up unseen.
 */
const raw = (head: object, ...files: Uint8Array[]): Buffer => {
  const json = Buffer.from(JSON.stringify(head)), len = Buffer.alloc(4);
  len.writeUInt32BE(json.length);
  return Buffer.concat([len, json, ...files]);
};

describe('the box reads a page and its files raw', () => {
  it('gives each file its own bytes, whatever they are, and the JSON as before', () => {
    const a = new Uint8Array([0, 255, 10, 13, 0]), b = new TextEncoder().encode('티핀');
    const { body, files } = readBody(RAW, raw({ page: '<p>한글', loads: [{ net: 'work' }], files: [{ name: 'a.bin', size: a.length }, { name: 'empty.txt', type: 'text/plain', size: 0 }, { name: 'sub/b.txt', type: 'text/plain', size: b.length }] }, a, b));
    expect(body.page).toBe('<p>한글');
    expect(body.loads).toHaveLength(1);
    expect([...files.keys()]).toEqual(['a.bin', 'empty.txt', 'sub/b.txt']);
    expect(files.get('a.bin')!.type).toBe('application/octet-stream');
    expect([...files.get('a.bin')!.body]).toEqual([...a]);
    expect(files.get('empty.txt')!.body).toHaveLength(0);
    expect(Buffer.from(files.get('sub/b.txt')!.body).toString()).toBe('티핀');
  });

  it('refuses a body cut short, one with bytes left over, and a file with no size: never a page with the wrong picture', () => {
    const one = { files: [{ name: 'a', size: 3 }] };
    expect(() => readBody(RAW, raw(one, new Uint8Array(2)))).toThrow(/raw body/);
    expect(() => readBody(RAW, raw(one, new Uint8Array(4)))).toThrow(/raw body/);
    expect(() => readBody(RAW, raw({ files: [{ name: 'a' }] }))).toThrow(/raw body/);
    expect(() => readBody(RAW, Buffer.from([0, 0, 1]))).toThrow(/raw body/);
  });

  it('still reads JSON with its files in base64, for every request of before', () => {
    const { files } = readBody('application/json', Buffer.from(JSON.stringify({ files: [{ name: 'a.txt', type: 'text/plain', base64: 'aGk=' }] })));
    expect(Buffer.from(files.get('a.txt')!.body).toString()).toBe('hi');
    expect(maxOf('application/json')).toBeLessThan(MAX_RAW);
    expect(maxOf(RAW + '; v=1')).toBe(MAX_RAW);
  });

  // The real box on this machine's Chrome, where there is one (CHROMIUM_PATH, and playwright-core in cside/box).
  const chrome = process.env.CHROMIUM_PATH ?? '/usr/bin/google-chrome';
  const runnable = existsSync(chrome) && existsSync(new URL('../../cside/box/node_modules/playwright-core', import.meta.url));
  it.skipIf(!runnable)('plays a page of 30 MB from its raw files', async () => {
    const port = 22000 + Math.floor(Math.random() * 2000);
    const cside = spawn(process.execPath, [fileURLToPath(new URL('../../cside/box/server.mjs', import.meta.url))], { env: { ...process.env, PORT: String(port), CHROMIUM_PATH: chrome }, stdio: 'ignore' });
    try {
      for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
      const big = new Uint8Array(29_900_000).fill(7), hello = new TextEncoder().encode('hello');
      const page = '<base href="https://look.tiffin.invalid/play/look/"><script>Promise.all([fetch("big.bin").then(r=>r.arrayBuffer()),fetch("hi.txt").then(r=>r.text())]).then(([b,t])=>{window.got=[b.byteLength,new Uint8Array(b)[b.byteLength-1],t]})</script>';
      const r = await fetch(`http://127.0.0.1:${port}/load`, { method: 'POST', headers: { 'content-type': RAW }, body: new Uint8Array(raw({ page, loads: [{ net: 'work', settleMs: 2500, steps: [{ eval: 'window.got' }] }], files: [{ name: 'big.bin', size: big.length }, { name: 'hi.txt', type: 'text/plain', size: hello.length }] }, big, hello)) });
      expect(r.status).toBe(200);
      expect((await r.json() as { outs: { outputs: unknown[] }[] }).outs[0]!.outputs[0]).toEqual([29_900_000, 7, 'hello']);
    } finally { cside.kill(); }
  }, 30_000);
});
