import { describe, expect, it } from 'vitest';
import { GUIDE } from '../src/hermes/gateway.js';
import { MAKE } from '../src/make/maker.js';
import { REFERENCES } from '../src/make/reference.js';
import { PLAYBOOK, SPEC } from '../src/page/make.js';

/*
 * Owner 12-15: the front of a page the model writes is a motion graphic of about eight seconds. It was told as 12 to 24
 * in the playbook, the work order and Hermes' guide, and as about eight in the first-page maker and the commerce guide, so
 * the same page got two lengths by which door it came through. One number now, in every text that says it.
 */
describe('a front plays about eight seconds, whichever way the page is made', () => {
  it.each([['the playbook', PLAYBOOK], ['the work order', SPEC], ['the first-page maker', MAKE], ['Hermes\' guide', GUIDE]])('%s says about eight seconds and no other length', (_, text) => {
    expect(text).toMatch(/about eight seconds/);
    expect(text).not.toMatch(/12 to 24/);
  });
  it('every front reference keeps a clock of eight seconds', () => {
    for (const r of REFERENCES.filter((x) => !x.name.startsWith('back-'))) expect(r.code, r.name).toMatch(/var D = 8,/);
  });
});
