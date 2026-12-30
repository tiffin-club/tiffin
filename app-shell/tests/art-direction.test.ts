import { describe, expect, it } from 'vitest';
import { PLUGIN_TREE } from '../src/claude/files.js';
import { glossaryFor } from '../src/connector/glossary.js';
import { modelGuide } from '../src/connector/guide.js';
import { skillText } from '../src/connector/skill.js';

/*
 * Art direction is a vocabulary an agent may ask for by name, never a rule it is handed (2026-12-30): how dense, loud or
 * quiet a work is belongs to who makes it. The terms are in the glossary (src/connector/glossary.ts).
 */
const told: Record<string, string> = {
  '/mcp/skill': skillText('https://staging.tiffin.club'),
  get_model_guide: JSON.stringify(modelGuide()),
  ...Object.fromEntries(Object.entries(PLUGIN_TREE).filter(([n]) => /\/skills\/(make-page|see-it-play)\/SKILL\.md$/.test(n))),
};

describe('art direction is asked for, not told', () => {
  it('no skill or guide asks for a pass that takes away, or says how loud a work may be', () => {
    expect(Object.keys(told)).toHaveLength(6);
    for (const [name, text] of Object.entries(told)) expect(text.replace(/\s+/g, ' '), name).not.toMatch(/retouch|only takes away|what can come out|the lead alone|what stays quiet|flat black/i);
  });
  it('the terms still answer by name', () => {
    expect(glossaryFor('art direction').narrowed_to).toEqual(['Art direction & restraint', 'Spatial guidance & affordance']);
    expect(modelGuide().about).toContain('"glossary: art direction"');
  });
});
