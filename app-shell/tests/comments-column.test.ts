import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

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
  it('are of the work on stage, in the Lounge and in Focus, and of none on Mine', () => {
    expect(read('InPlace.tsx')).toMatch(/if \(staged === 0\) onStage\?\.\(p\.id\);/);
    expect(app).toMatch(/const about = closed \? undefined : focused \? \(commentable \? page : undefined\) : tab === 'lounge' \? lounge\.find\(\(p\) => p\.id === \(talked \?\? stand\)\) : undefined;/);
    expect(app).toMatch(/<Comments key=\{about\.id\} docked/);
  });
  it('leave the work playing: neither the Lounge nor Focus waits on the column', () => {
    for (const wait of [/quiet=\{([^}]*)\}/, /covered=\{([^}]*)\}/, /calm\.current = quietFor\(([^)]*\)[^)]*)\)/]) { const m = wait.exec(app)?.[1]; expect(m).toBeTruthy(); expect(m).not.toMatch(/column|beside'?\b(?!')/); }
    expect(app).toMatch(/data-beside=\{stage === 'beside' \|\| beside \? '' : undefined\}/);
    expect(src).toMatch(/\{!docked && <button className="veil tap"/);
  });
  it('open from the header from a tablet\'s width, and by the slash straight into the field', () => {
    expect(header).toMatch(/className="round say-btn tap"[^>]*aria-label="Comments"[^>]*aria-expanded=\{say\.on\}/);
    expect(css).toMatch(/@media \(min-width: 720px\) \{ \.header \.say-btn \{ display: grid; \} \}/);
    expect(app).toMatch(/did === 'open' && slash\.current\(\)/);
    expect(src).toMatch(/autoFocus=\{write\}/);
  });
  it('keep what was begun when the works turn, and a new release waits for it', () => {
    expect(src).toMatch(/useState\(\(\) => drafts\.get\(page\.id\) \?\? ''\)/);
    expect(app).toMatch(/calm\.current && !drafting\(\)\) location\.reload\(\)/);
  });
  it('offer an order only where there are two to put in order', () => {
    expect(src).toMatch(/\{items\.length > 1 && <div className="c-chips">/);
  });
});
