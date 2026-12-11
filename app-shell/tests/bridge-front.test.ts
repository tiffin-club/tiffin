import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * QA 2026-12-11: on a page that hides its back by opacity (class "turned": `.back { opacity: 0 }`), Turn over did nothing,
 * three clicks in a row. The bridge asked only for visibility, display and aria-hidden, found the back "shown", took the
 * page to be turned already and sent it back to its start, so the front restarted instead of turning. Held in a real
 * browser by tests/play.e2e.mjs; here, that the question is asked.
 */
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
const front = bridge.slice(bridge.indexOf('function front()'), bridge.indexOf('function seekEnd()'));

describe('whether a page shows its front', () => {
  it('counts a back face faded to nothing as away', () => {
    expect(front).toMatch(/parseFloat\(c\.opacity\) < 0\.05/);
  });
  it('still counts a hidden, undisplayed or aria-hidden back as away', () => {
    expect(front).toMatch(/c\.visibility === "hidden"/);
    expect(front).toMatch(/c\.display === "none"/);
    expect(front).toMatch(/aria-hidden/);
  });
  it('is the bridge the worker serves', async () => {
    const { BRIDGE_CLIENT } = await import('../src/play/bridge.gen.js');
    expect(BRIDGE_CLIENT).toContain('parseFloat(');
    expect(BRIDGE_CLIENT).toMatch(/\.opacity\)<\.05/);
  });
});
