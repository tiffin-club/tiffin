import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * A card's name breaks between words, never inside one: Korean otherwise breaks at any syllable, so a Lounge card
 * read "올해가 가기 전/에" and "얼마/가 돌아올까" (measured on staging, 390 px, 2026-12-20). A word longer than the line
 * still wraps rather than run past the card.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rule = (sel: string): string => {
  const m = new RegExp(`(^|\\n)${sel.replace(/[.[\]]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(css);
  return m ? m[2]! : '';
};

describe('a card name breaks between words', () => {
  it('.card-name keeps words whole and still wraps one longer than the line', () => {
    const r = rule('.card-name');
    expect(r).toMatch(/word-break:\s*keep-all/);
    expect(r).toMatch(/overflow-wrap:\s*break-word/);
  });
});
