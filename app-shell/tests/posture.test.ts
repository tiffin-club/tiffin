import { describe, expect, it } from 'vitest';
import { EXPANDED_FROM, PANEL, STAGE, postureOf } from '../web/src/posture.js';

describe('the window decides where the talk lives, not the device', () => {
  it('the talk docks at the side only where the stage keeps a phone’s width beside it', () => {
    expect(postureOf(STAGE + PANEL.medium - 1)).toEqual({ posture: 'compact', panel: 0 });
    expect(postureOf(STAGE + PANEL.medium)).toEqual({ posture: 'medium', panel: PANEL.medium });
  });
  it('an iPhone, a folded phone and an iPad in a third of a split view keep the curtain from the top', () => {
    for (const w of [320, 393, 440, 507, 678]) expect(postureOf(w)).toEqual({ posture: 'compact', panel: 0 });
  });
  it('an iPad mini upright (744 pt) docks a panel and leaves the stage a phone’s width or more', () => {
    const { posture, panel } = postureOf(744);
    expect(posture).toBe('medium');
    expect(744 - panel).toBeGreaterThanOrEqual(STAGE);
  });
  it('an iPad mini on its side, a bigger iPad and a browser window get the wider panel', () => {
    for (const w of [EXPANDED_FROM, 1133, 1440, 2560]) expect(postureOf(w)).toEqual({ posture: 'expanded', panel: PANEL.expanded });
  });
  it('a width just under the wide step stays medium', () => {
    expect(postureOf(EXPANDED_FROM - 1)).toEqual({ posture: 'medium', panel: PANEL.medium });
  });
  it('the stage never gets narrower than a phone when a panel is docked', () => {
    for (let w = 300; w <= 3000; w += 7) { const p = postureOf(w); if (p.panel) expect(w - p.panel).toBeGreaterThanOrEqual(STAGE); }
  });
});
