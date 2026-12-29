import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

/*
 * QA 2026-12-11: on a page that hides its back by opacity (class "turned": `.back { opacity: 0 }`), Turn over did nothing,
 * three clicks in a row. The bridge asked only for visibility, display and aria-hidden, found the back "shown", took the
 * page to be turned already and sent it back to its start, so the front restarted instead of turning. Held in a real
 * browser by tests/play.e2e.mjs; here, the bridge's own answer for each.
 */
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
const source = bridge.slice(bridge.indexOf('function front()'), bridge.indexOf('// Whether the front is whole'));
/** What the bridge says of a page at its end whose back face is styled so, or of one with no back. */
const front = (back: { visibility?: string; display?: string; opacity?: string; ariaHidden?: boolean } | null): boolean => runInNewContext(`${source}; front()`, {
  T: { t: 5, d: 5 }, parseFloat,
  document: { querySelector: () => back && { getAttribute: () => (back.ariaHidden ? 'true' : null) } },
  getComputedStyle: () => ({ visibility: 'visible', display: 'block', opacity: '1', ...back }),
}) as boolean;

describe('whether a page shows its front', () => {
  it('counts a back face faded to nothing as away', () => {
    expect(front({ opacity: '0' })).toBe(true);
    expect(front({ opacity: '1' })).toBe(false);
  });
  it('still counts a hidden, undisplayed or aria-hidden back as away', () => {
    for (const back of [{ visibility: 'hidden' }, { display: 'none' }, { ariaHidden: true }]) expect(front(back), JSON.stringify(back)).toBe(true);
  });
  it('a page with no back shows its front until its end', () => { expect(front(null)).toBe(false); });
  it('is the bridge the worker serves', async () => {
    const { BRIDGE_CLIENT } = await import('../src/play/bridge.gen.js');
    expect(BRIDGE_CLIENT).toContain('parseFloat(');
    expect(BRIDGE_CLIENT).toMatch(/\.opacity\)<\.05/);
  });
});
