import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const strip = readFileSync(new URL('../web/src/Strip.tsx', import.meta.url), 'utf8');

/* A branch's picture pressed is where its work grows from. */
describe('a press in a branch', () => {
  it('keeps where it was, for the work to grow from', () => {
    expect(strip).toMatch(/className="grown-from" onClickCapture=\{[^\n]*out\.current = boundsOf\(at\)/);
  });
});
