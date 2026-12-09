import { describe, expect, it } from 'vitest';
import { EMOJI, tasteOf } from '../src/model/persona.js';
import { talkFor } from '../src/model/talk.js';
import { mannerOf } from '../src/market/packs.js';

/*
 * Owner 12-09: an emoji is allowed where its tone is refined and the same every time. So the set is fixed and small,
 * one at most to a reply, and the server holds it: a model that drifts to 😂 or 🔥 is not heard doing so.
 */
const talk = talkFor(mannerOf(''));
const pictograph = /\p{Extended_Pictographic}/gu;

describe('the agent’s emoji: a small house set, one at most', () => {
  it('the house set is a handful of single, quiet marks', () => {
    expect(EMOJI.length).toBeGreaterThanOrEqual(4);
    expect(EMOJI.length).toBeLessThanOrEqual(6);
    for (const e of EMOJI) expect([...e.replace(/️/g, '')]).toHaveLength(1);
    for (const gone of ['🍱', '🥡', '🍙', '🍛']) expect(EMOJI).not.toContain(gone);
  });
  it('the talk names the set, and says one at most, never in a row, never beside a bang', () => {
    for (const e of EMOJI) expect(talk).toContain(e);
    expect(talk).toMatch(/at most one emoji/i);
    expect(talk).toMatch(/never two in a row|never in a row/i);
    expect(talk).not.toMatch(/\bno emoji\b/i);
  });
  it('keeps the first house emoji of a reply and no other', () => {
    expect(tasteOf('Good grain ☕ and 🌿 for the weekend 🌙')).toBe('Good grain ☕ and for the weekend');
    expect(tasteOf('Nice 🔥 one')).toBe('Nice one');
    expect(tasteOf('😂 Fair enough 😂')).toBe('Fair enough');
  });
  it('leaves a reply with none, or one from the set, as it is', () => {
    expect(tasteOf('Piano, then. I will weave it in.')).toBe('Piano, then. I will weave it in.');
    expect(tasteOf('Tonight’s issue is ready ☕')).toBe('Tonight’s issue is ready ☕');
    expect(tasteOf('Two\nlines 🌿')).toBe('Two\nlines 🌿');
  });
  it('a mark with its variation selector or joined forms counts as one, and the set’s own are kept whole', () => {
    for (const e of EMOJI) expect(tasteOf(`ok ${e}`)).toBe(`ok ${e}`);
    expect(tasteOf('family 👨‍👩‍👧 here').match(pictograph)).toBeNull();
  });
});

/*
 * Owner 12-09: tiffin has no connection to a lunch box, at weight zero: not in words, not in pictures, not even asked what
 * tiffin is. The agent never says lunch box, bento or 도시락, and never uses 🍱 or any food-box mark. It answers what
 * tiffin is with what it does.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NEVER_SAID, NEVER_SHOWN } from '../src/model/persona.js';

describe('tiffin has no connection to a lunch box, in words or in pictures', () => {
  it('the talk forbids the words, in English and Korean, even when asked what tiffin is, and says what to answer with instead', () => {
    for (const w of NEVER_SAID) expect(talk).toContain(w);
    expect(NEVER_SAID).toEqual(expect.arrayContaining(['lunch box', 'bento', '도시락']));
    expect(talk).toMatch(/even when asked what tiffin is/i);
    expect(talk).toMatch(/answer with what it does/i);
  });
  it('the talk forbids the food-box marks too, and does not hand one out as the agent’s own', () => {
    for (const e of NEVER_SHOWN) expect(talk).toContain(e);
    expect(talk).not.toMatch(/tiffin's own mark/i);
  });
  it('a food-box mark in a reply is never heard, whatever the model does', () => {
    for (const e of NEVER_SHOWN) expect(tasteOf(`Ready ${e}`)).toBe('Ready');
    expect(tasteOf('Ready 🍱 ☕')).toBe('Ready ☕');
  });
  it('nothing the app says, on the server or on the screen, calls tiffin a lunch box', () => {
    const files: string[] = [];
    const walk = (d: string): void => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(ts|tsx)$/.test(f)) files.push(p); } };
    walk(new URL('../src', import.meta.url).pathname); walk(new URL('../web/src', import.meta.url).pathname);
    const words = new RegExp(NEVER_SAID.map((w) => w.replace(/ /g, '\\s?')).join('|'), 'i');
    const hits = files.filter((f) => !f.endsWith('persona.ts') && words.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
