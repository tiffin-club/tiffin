import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { saidFor } from '../src/page/said.js';
import { d1 } from './d1.js';

const A = 'pg_aaaaaaaaaaaa', COPY = 'pg_aaaaaaaaaaab', B = 'pg_bbbbbbbbbbbb';
const made = () => {
  const { db, raw } = d1();
  for (const [id, name] of [['p1', 'Ana Bell'], ['p2', 'Ben Cole']]) raw.prepare("INSERT INTO people (id, email, name, picture, created_at, agreed_at) VALUES (?, ?, ?, '', 0, 0)").run(id!, id + '@x.co', name!);
  const say = (id: string, page: string, text: string, at: number, who = 'p1', under: string | null = null): void => { raw.prepare('INSERT INTO comments (id, page_id, person_id, parent_id, text, at) VALUES (?, ?, ?, ?, ?, ?)').run(id, page, who, under, text, at); };
  const vote = (id: string, v: string, who = 'p2'): void => { raw.prepare('INSERT INTO comment_votes (comment_id, person_id, vote) VALUES (?, ?, ?)').run(id, who, v); };
  return { db, raw, say, vote };
};
const groups = new Map([[A, [A, COPY]], [B, [B]]]);

describe('what a card in the Lounge carries of its talk', () => {
  it('is the most loved, then the newest, by a first name, and never a reply', async () => {
    const { db, say, vote } = made();
    say('c1', A, 'Loved\n  words', 1); say('c2', A, 'Newer', 5); say('c3', A, 'A reply', 9, 'p2', 'c1'); vote('c1', 'up'); vote('c3', 'up'); vote('c3', 'up', 'p1');
    expect((await saidFor(db, groups)).get(A)).toMatchObject({ name: 'Ana', text: 'Loved words' });
    expect((await saidFor(db, groups)).has(B)).toBe(false);
  });
  it('counts what was said under its copy with its own', async () => {
    const { db, say, vote } = made();
    say('c1', A, 'Here', 5); say('c2', COPY, 'There', 1, 'p2'); vote('c2', 'up', 'p1');
    expect((await saidFor(db, groups)).get(A)).toMatchObject({ name: 'Ben', text: 'There' });
  });
  it('leaves out what anybody reported, and what more turn a thumb down on', async () => {
    const { db, raw, say, vote } = made();
    say('c1', B, 'Reported', 9); say('c2', B, 'Unloved', 8); raw.prepare('INSERT INTO comment_reports (comment_id, person_id, at) VALUES (?, ?, 1)').run('c1', 'p2'); vote('c2', 'down');
    expect((await saidFor(db, groups)).has(B)).toBe(false);
    say('c3', B, 'Fine', 1); expect((await saidFor(db, groups)).get(B)?.text).toBe('Fine');
  });

  it('stands under a card of any width, and is a whole tap', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(css).toMatch(/^\.work-said \{[^}]*display: flex;[^}]*min-height: 44px/m); expect(css).not.toMatch(/^[^{}\n]*\.work-said \{[^}]*display: none/m);
  });
});
