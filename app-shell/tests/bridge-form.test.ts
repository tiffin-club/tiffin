import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';

/*
 * 12-23, measured in Chromium (WebKit tells the page all the same) in the play frame's own sandbox (allow-scripts allow-pointer-lock): with no allow-forms the
 * browser drops a form before its 'submit' is heard, so a page's Go button, Enter in its field, requestSubmit and a
 * dialog's own Close all did nothing. A connected agent had to patch Overengineered by hand to bring its Build button back.
 * The page hears its submit; nothing is ever sent.
 */
const src = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
const from = src.indexOf('// Forms:'), forms = from < 0 ? '' : src.slice(from, src.indexOf('// Links: an https link'));

function page(o: { valid?: boolean; noValidate?: boolean; held?: boolean; method?: string; button?: boolean } = {}) {
  const on: Record<string, (e: unknown) => void> = {}, heard: unknown[] = [], shut: unknown[] = [];
  class HTMLFormElement {}
  const box = { close: (v: unknown) => shut.push(v) };
  const form = Object.assign(new HTMLFormElement(), {
    noValidate: !!o.noValidate, method: o.method ?? 'get', elements: [] as unknown[], reportValidity: () => o.valid !== false,
    getAttribute: () => o.method ?? null, closest: () => box,
    dispatchEvent: (e: { submitter: unknown }) => { heard.push(e.submitter); return !o.held; },
  });
  const button = { tagName: 'BUTTON', type: 'submit', form, value: 'ok' }, field = { tagName: 'INPUT', type: 'text', form };
  form.elements = o.button === false ? [field] : [field, button];
  class SubmitEvent { submitter: unknown; constructor(_: string, i: { submitter: unknown }) { this.submitter = i.submitter; } }
  runInNewContext(forms, { HTMLFormElement, SubmitEvent, addEventListener: (k: string, f: (e: unknown) => void) => { on[k] = f; } });
  const send = (k: string, target: object, more: object = {}) => {
    let stopped = false;
    on[k]?.({ button: 0, defaultPrevented: false, target: Object.assign(target, { closest: () => target }), preventDefault: () => { stopped = true; }, ...more });
    return stopped;
  };
  return { form: form as typeof form & { requestSubmit?(by?: unknown): void }, button, field, send, heard, shut };
}

describe('a form in a page', () => {
  it('is heard by the page from its button, and from requestSubmit', () => {
    const p = page({ held: true });
    expect(p.send('click', p.button)).toBe(true);
    p.form.requestSubmit?.();
    expect(p.heard).toEqual([p.button, null]);
  });
  it('is heard on Enter where it has no button; with one, the browser clicks the button itself', () => {
    const bare = page({ button: false }), p = page();
    // Held, or WebKit, which hears a form in this sandbox by itself, sends it a second time.
    expect(bare.send('keydown', bare.field, { key: 'Enter' })).toBe(true);
    bare.send('keydown', bare.field, { key: 'Enter', isComposing: true }); bare.send('keydown', bare.field, { key: 'a' });
    p.send('keydown', p.field, { key: 'Enter' });
    expect(bare.heard).toEqual([null]);
    expect(p.heard).toEqual([]);
  });
  it('is not heard while a field it needs is empty, unless it asks for no check', () => {
    const p = page({ valid: false }), free = page({ valid: false, noValidate: true });
    p.send('click', p.button); free.send('click', free.button);
    expect([p.heard.length, free.heard.length]).toEqual([0, 1]);
  });
  it('leaves alone what the page handled itself, and a button that sends nothing', () => {
    const p = page();
    p.send('click', p.button, { defaultPrevented: true });
    p.send('click', { ...p.button, type: 'button' });
    expect(p.heard).toEqual([]);
  });
  it('closes the dialog it is in where its method says so and the page did not hold it', () => {
    const p = page({ method: 'dialog' }), held = page({ method: 'dialog', held: true }), plain = page();
    for (const x of [p, held, plain]) x.send('click', x.button);
    expect([p.shut, held.shut, plain.shut]).toEqual([['ok'], [], []]);
  });
  it('is in the bridge the worker serves', () => { expect(BRIDGE_CLIENT).toMatch(/requestSubmit/); });
});
