import { describe, expect, it } from 'vitest';
import { PLUGIN_TREE } from '../src/claude/files.js';
import { DIRECTIVES_TEXT } from '../src/connector/directives.js';
import { glossaryFor } from '../src/connector/glossary.js';
import { modelGuide } from '../src/connector/guide.js';
import { LOOK, RETOUCH } from '../src/connector/look.js';
import { skillText } from '../src/connector/skill.js';

/*
 * How a work is looked at (2026-12-30, src/connector/look.ts): the principles an agent reads in /mcp/skill itself, with no
 * second call, at the two moments they change something: as it makes the work, and before it puts it up.
 */
const skill = skillText('https://staging.tiffin.club'), at = (s: string): number => skill.indexOf(s);

describe('art direction is read in the skill itself', () => {
  it('says weight, tone and the way in where the work is made, once each, before anything is put up', () => {
    for (const line of LOOK) {
      expect(skill.split(line), line).toHaveLength(2);
      expect(at(line)).toBeGreaterThan(at('## 6. MAKE'));
      expect(at(line)).toBeLessThan(at('put up:'));
    }
    expect(LOOK.join(' ')).toMatch(/lead alone holds the strongest colour/);
    expect(LOOK.join(' ')).toMatch(/not flat black/);
    expect(LOOK.join(' ')).toMatch(/not a badge, an arrow or "tap here"/);
  });
  it('asks for one pass that takes away, between the preview and publishing, and counts it in DONE', () => {
    expect(skill.split(RETOUCH)).toHaveLength(2);
    expect(at(RETOUCH)).toBeGreaterThan(at('1. preview_page({html|upload_id'));
    expect(at(RETOUCH)).toBeLessThan(at('2. publish_page -> puts it'));
    expect(RETOUCH).toMatch(/What can come out\? Take it out, preview again\.$/);
    expect(skill.slice(at('## 1. DONE'), at('## 2. ROUTE'))).toMatch(/- retouched \(§6\)/);
  });
  it('leads to the terms behind the lines, and the call it writes gives both groups', () => {
    expect(skill).toContain('find_capabilities({about: "glossary: art direction"})');
    expect(glossaryFor('art direction').narrowed_to).toEqual(['Art direction & restraint', 'Spatial guidance & affordance']);
  });
  it('gives principles and no number to hit, and leaves the shared directives as they are', () => {
    for (const line of [...LOOK, RETOUCH]) { expect(line).not.toMatch(/\d/); expect(line.length).toBeLessThan(320); expect(DIRECTIVES_TEXT).not.toContain(line); }
  });
});

describe('the same words elsewhere', () => {
  it('the model guide quotes them: the look with the craft, the pass in the step that previews', () => {
    const g = modelGuide();
    for (const line of [...LOOK, RETOUCH]) expect(g.said.split(line), line).toHaveLength(2);
    expect(g.order.find((o) => o.do === 'Craft one edition')!.with).toContain(RETOUCH);
    expect(g.about).toContain('"glossary: art direction"');
  });
  it('the installed skills lead to them on the server and copy none', () => {
    for (const plugin of ['tiffin', 'tiffin-hermes']) for (const name of ['make-page', 'see-it-play']) {
      const text = PLUGIN_TREE[`plugins/${plugin}/skills/${name}/SKILL.md`]!.replace(/\s+/g, ' ');
      expect(text, name).toMatch(/kind `glossary` (?:and|with) about `art direction`/i);
      for (const line of [...LOOK, RETOUCH]) expect(text).not.toContain(line);
    }
  });
});
