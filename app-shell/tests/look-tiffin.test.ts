import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { ALONE, forLook } from '../src/make/critic.js';

/** What the look hears of a page's script, run after what the look puts before it. */
function look(script: string): Record<string, any> {
  const ctx: Record<string, any> = { setTimeout, Promise }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(ALONE.replace(/^<script>|<\/script>$/g, ''), ctx); vm.runInContext(script, ctx); return ctx;
}

describe('window.tiffin where a page is looked at before it goes up', () => {
  it('has every name the bridge gives a played page, so none of them throws there alone', () => {
    const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8'), own = bridge.slice(bridge.indexOf('  window.tiffin = {'));
    const names = [...own.matchAll(/^ {4}(\w+): /gm)].map((m) => m[1]!).sort();
    expect(names).toEqual(expect.arrayContaining(['live', 'supports', 'hear', 'action'])); expect(Object.keys(look('').tiffin).sort()).toEqual(names);
  });
  it('answers as a phone that has none of it, and stands before the page\'s first line', async () => {
    const said = look("var has = ['camera','microphone','geolocation'].filter(tiffin.supports), heard = 1; var stop = tiffin.hear(function (h) { heard = h; }); tiffin.live(function () {}); var p = tiffin.load();");
    await new Promise((r) => setTimeout(r, 5)); expect([said.has.length, said.heard, typeof said.stop, typeof said.p.then]).toEqual([0, null, 'function', 'function']);
    const html = forLook('<!doctype html><html><head><script>firstLine()</script></head><body></body></html>'); expect(html.indexOf(ALONE)).toBeGreaterThan(0); expect(html.indexOf(ALONE)).toBeLessThan(html.indexOf('firstLine()'));
  });
});
