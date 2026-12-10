import { describe, expect, it } from 'vitest';
import { LENS, lensIn, lensPart } from '../src/make/lens.js';

describe('the lens: the expert a page needs, chosen by the model and read as material', () => {
  it('takes any expert the model invents: there is no list to fall in', () => {
    for (const expert of ['a pace coach', 'a semiconductor supply-chain analyst', 'a harbour pilot']) {
      expect(lensIn(JSON.stringify({ expert, judge: 'Go at seven.', check: [] }))?.expert).toBe(expert);
    }
    expect(LENS).toMatch(/there is no list to choose from/);
  });
  it('reads the JSON out of an answer with words around it, and refuses one with no expert or no judgement', () => {
    expect(lensIn('Here: {"expert": "a pace coach", "judge": "Easy run today."} done')).toMatchObject({ expert: 'a pace coach', judge: 'Easy run today.', drop: '', check: [] });
    expect(lensIn('no json')).toBeNull();
    expect(lensIn('{"expert": "x"}')).toBeNull();
    expect(lensIn('{"judge": "x"}')).toBeNull();
    expect(lensIn('{broken')).toBeNull();
  });
  it('keeps four checks at most, and a fact with nothing found stays not found, never filled', () => {
    const l = lensIn(JSON.stringify({ expert: 'e', judge: 'j', check: [1, 2, 3, 4, 5].map((n) => ({ fact: 'f' + n, found: n === 2 ? null : 'seen ' + n })) }))!;
    expect(l.check).toHaveLength(4);
    expect(l.check[1]).toEqual({ fact: 'f2', found: null });
    expect(lensIn(JSON.stringify({ expert: 'e', judge: 'j', check: [{ fact: 'f', found: 'null' }] }))!.check[0]!.found).toBeNull();
  });
  it('is one plain line however it was written: invisible characters and line breaks are taken out', () => {
    const l = lensIn(JSON.stringify({ expert: 'a coach\u200b', judge: 'Go.\n\nNow.' }))!;
    expect(l.expert).toBe('a coach');
    expect(l.judge).toBe('Go. Now.');
  });
  it('goes to the page as one named part, with what was checked and what was not found', () => {
    const p = lensPart({ expert: 'a pace coach', judge: 'Easy run.', drop: 'shoe talk', tools: [], check: [{ fact: 'rain at 6', found: 'dry until 9' }, { fact: 'race date', found: null }] });
    expect(p.name).toBe('lens');
    expect(p.text.split('\n')).toEqual(['Expert: a pace coach', 'Judgement: Easy run.', 'Leave out: shoe talk', 'Checked: rain at 6 — dry until 9', 'Checked: race date — not found']);
  });
});
