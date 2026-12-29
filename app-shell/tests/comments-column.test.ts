import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { draftOf, keepDraft, saidOf } from '../web/src/draft.js';

/*
 * Owner 12-22, on a computer signed in: "뭔가 챗이라든지 뭔가 댓글이라든지 뭔가 그런 것들이 더 들어가야 되는데", and of the panel that stood open:
 * "항상 저 창은 열려있나요?". What people say of a work has the column beside it, shut until asked for, and the work goes on playing.
 */
const read = (p: string): string => readFileSync(new URL(`../web/src/${p}`, import.meta.url), 'utf8');
const app = read('App.tsx'), src = read('Comments.tsx'), css = read('styles.css'), header = read('Header.tsx');

describe('the comments beside the stage', () => {
  it('are shut until asked for, and one with the agents\' panel at a time', () => {
    expect(app).toMatch(/const \[column, setColumn\] = useState<false \| 'read' \| 'write'>\(false\);/);
    expect(app).not.toMatch(/localStorage[^;\n]*column/);
    expect(app).toMatch(/if \(open\) setColumn\(false\);/);
    expect(app).toMatch(/const turnColumn = \(\): void => \{ setCurtain\('closed'\); setColumn\(\(c\) => \(c \? false : 'read'\)\); \};/);
  });
  it('keep what was begun when the works turn, and a new release waits for it', () => {
    expect(src).toMatch(/useState\(\(\) => drafts\.get\(page\.id\) \?\? draftOf\(saidOf\(page\.id\)\)\)/);
    expect(app).toMatch(/calm\.current && !drafting\(\)\) location\.reload\(\)/);
  });
  it('keep it on the device too, apart from what is said to change the work', () => {
    const kept = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } });
    keepDraft('pg_aaaaaaaaaaaa', 'Make it blue'); keepDraft(saidOf('pg_aaaaaaaaaaaa'), 'Lovely');
    expect([draftOf('pg_aaaaaaaaaaaa'), draftOf(saidOf('pg_aaaaaaaaaaaa'))]).toEqual(['Make it blue', 'Lovely']);
    keepDraft(saidOf('pg_aaaaaaaaaaaa'), ''); expect([draftOf('pg_aaaaaaaaaaaa'), draftOf(saidOf('pg_aaaaaaaaaaaa'))]).toEqual(['Make it blue', '']);
    expect(src).toMatch(/keepDraft\(saidOf\(page\.id\), draft\)/); vi.unstubAllGlobals();
  });
});
