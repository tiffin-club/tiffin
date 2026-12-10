import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

describe('the message field says Reply..., and only asks for more where a step needs a specific answer', () => {
  it('has no chatty placeholders left', () => {
    for (const s of ['How may I help?', 'Anything else?', 'Ask me anything', 'Say something']) expect(app).not.toContain(`ask: '${s}'`);
  });
  it('keeps Reply... in the steps the talk goes on in', () => {
    expect(app.match(/ask: 'Reply\.\.\.'/g)?.length).toBeGreaterThanOrEqual(7);
  });
});
