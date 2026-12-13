import { describe, expect, it } from 'vitest';
import { gateFaults } from '../src/make/gate.js';
import { breaks } from '../src/make/inspect.js';
import type { Spec } from '../src/make/order.js';

const KIT = { palette: ['#2B3A55', '#F4EFE6'], type: { display: 'Fraunces', text: 'Inter' }, motif: 'yarn' };
const page = (body = '<a href="https://a.example/x">go</a>', head = '') => `<!doctype html><html><head><title>T</title>${head}</head><body><section class="face front"></section><section class="face back">${body}</section></body></html>`;

describe('the gate before the look: what a machine reads in the page, with no model and no C-Side', () => {
  it('lets a whole page through', () => {
    expect(gateFaults(page())).toEqual([]);
    expect(gateFaults(page(undefined, `<script type="application/json" id="tiffin-kit">${JSON.stringify(KIT)}</script>`))).toEqual([]);
  });
  it('turns back what publishing would refuse: a link that runs script, a form that posts, a handler that is not there', () => {
    for (const bad of ['<a href="javascript:go()">go</a>', '<a href="/next">go</a>', '<form action="/x"></form>', '<button onclick="nothere()">go</button>'])
      expect(gateFaults(page(bad)).map((f) => f.code), bad).toContain('DEAD_TAP');
    expect(gateFaults(page('<button onclick="go()">go</button><script>function go(){}</script>'))).toEqual([]);
  });
  it('does not judge what a tiffin\'s own character grants: that is publishing\'s, with the tiffin in hand', () => {
    expect(gateFaults(page('<script>window.tiffin && tiffin.ask({ tiffin: "place" })</script>'))).toEqual([]);
  });
  it('turns back a kit block that is not a kit, and says what a kit is; a page with no kit block is left to its tiffin\'s', () => {
    const bad = gateFaults(page(undefined, '<script type="application/json" id="tiffin-kit">{"palette": ["red"]}</script>'));
    expect(bad).toHaveLength(1);
    expect(bad[0]!.says).toMatch(/palette of two to six #RRGGBB colors/);
    expect(gateFaults(page(undefined, '<script type="application/json" id="tiffin-kit">{broken</script>'))).toHaveLength(1);
  });
  it('is part of what a page built to a work order is held to, so a fix cannot bring it back', () => {
    const spec = { title: 'T', theme: '#2B3A55', palette: ['#2b3a55', '#f4efe6'], kit: null, front: '', touch: '', back: [], pictures: [], copy: [], scene: null } as unknown as Spec;
    const ok = page('<a href="https://a.example/x">go</a>', '<meta name="theme-color" content="#2B3A55"><style>:root{--a:#2b3a55;--b:#f4efe6}</style>');
    expect(breaks(spec, ok).filter((s) => /link|script|post/.test(s))).toEqual([]);
    expect(breaks(spec, ok.replace('https://a.example/x', 'javascript:go()')).some((s) => /link runs no script/.test(s))).toBe(true);
  });
});
