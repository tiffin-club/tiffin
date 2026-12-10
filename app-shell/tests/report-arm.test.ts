import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARMED_FOR, reportTap } from '../web/src/report.js';

const more = readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('a report cannot be taken back, so one stray tap does not send it (outside review 12-11: one click filed a report)', () => {
  it('the first tap arms the row; only a tap on the armed row sends, and the arm lets go', () => {
    expect(reportTap(false)).toBe('arm');
    expect(reportTap(true)).toBe('send');
    expect(ARMED_FOR).toBeGreaterThan(1500);
    expect(more).toMatch(/reportTap\(armed\) === 'arm'/);
    expect(more).not.toMatch(/onClick=\{onReport\}/);
  });
  it('the armed row says so by its shape, not by a sentence', () => {
    expect(more).toMatch(/data-armed=/);
    expect(more).toMatch(/'Send report'/);
    expect(css).toMatch(/\.row\[data-armed\] \{ color: var\(--red\)/);
    expect(css).toMatch(/\.row\[data-armed\] \.row-mark path \{ fill: currentColor/);
  });
});
