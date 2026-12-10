import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { marked, modelPage } from '../src/play/serve.js';

/*
 * The AI notice (Korea AI Basic Act art. 31, in force 2026-01-22; EU AI Act art. 50 from 2026-08-02;
 * docs/research/talk-retention-law.md). A person is told before they start that tiffin's curator is an AI, in the one
 * bubble they must read to go on, and every page a model wrote carries a machine-readable mark the model cannot leave off.
 */
describe('the AI notice', () => {
  const join = readFileSync(new URL('../web/src/Join.tsx', import.meta.url), 'utf8');
  const said = join.slice(join.indexOf('export function Agree'), join.indexOf('export { TOPICS }'));

  it('the agreement says, before Agree, that the curator is an AI', () => {
    const bubble = said.slice(0, said.indexOf('<button'));
    expect(bubble).toMatch(/\bAI\b/);
  });

  it('a page a model wrote is marked so, whatever the model wrote', () => {
    expect(modelPage(marked('<html><head></head><body>hi</body></html>'))).toBe(true);
    expect(modelPage(marked('<p>no head</p>'))).toBe(true);
  });
});
