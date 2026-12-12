import { describe, expect, it } from 'vitest';
import { FRONT_MOTIONS, LENS, SOUNDS, STACKS, lensIn, lensPart } from '../src/make/lens.js';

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
  it('names the stack the page is built on, from a closed set, and the spec in plain words', () => {
    const l = lensIn(JSON.stringify({ expert: 'a die maker', judge: 'Throw it.', stack: 'threejs', spec: 'A die on a felt table.\nThe finger throws it; it settles by physics and its top face picks the next screen.' }))!;
    expect(l.stack).toEqual(['threejs']);
    expect(l.spec).toBe('A die on a felt table. The finger throws it; it settles by physics and its top face picks the next screen.');
    for (const stack of STACKS) expect(lensIn(JSON.stringify({ expert: 'e', judge: 'j', stack }))?.stack).toEqual([stack]);
    expect(LENS).toContain('"stack"');
    for (const stack of STACKS) expect(LENS).toContain(stack);
  });
  it('keeps no stack the model made up, and a lens with neither stack nor spec is the lens it was', () => {
    for (const stack of ['rust', 'Three.js', '', null, 3, [], ['rust', 7], '__proto__', 'constructor', ['constructor']]) expect(lensIn(JSON.stringify({ expert: 'e', judge: 'j', stack }))).not.toHaveProperty('stack');
    const plain = lensIn(JSON.stringify({ expert: 'e', judge: 'j' }))!;
    expect(plain).not.toHaveProperty('stack');
    expect(plain).not.toHaveProperty('spec');
    expect(lensIn(JSON.stringify({ expert: 'e', judge: 'j', spec: '  \u200b ' }))).not.toHaveProperty('spec');
  });
  it('cuts a spec at 500 characters and reads a whole answer with every field filled', () => {
    const full = { expert: 'a pace coach', check: [1, 2, 3, 4].map((n) => ({ fact: 'fact ' + n, found: 'x'.repeat(300) })), tools: [{ tool: 'weather', place: 'Busan' }], judge: 'j'.repeat(300), drop: 'd'.repeat(200), stack: 'chart', spec: 's'.repeat(900) };
    const l = lensIn(JSON.stringify(full))!;
    expect(l.spec).toHaveLength(500);
    expect(l.stack).toEqual(['chart']);
    expect(l.check).toHaveLength(4);
  });
  it('carries the spec to the page as material beside the judgement, and the stack not at all (the stack is its own part)', () => {
    const p = lensPart({ expert: 'a die maker', judge: 'Throw it.', drop: '', tools: [], check: [], stack: ['threejs'], spec: 'A die on felt.' });
    expect(p.text.split('\n')).toEqual(['Expert: a die maker', 'Judgement: Throw it.', 'Spec: A die on felt.']);
  });

  const e = { expert: 'a pace coach', judge: 'Easy run.' };
  const scenario = { frontMotion: 'threejs', audio: { use: true, kind: 'tts', script: 'Easy today.' }, backApp: 'A pace table; a tap on a split shows its heart rate.' };
  it('reads the strategy and the scenario: a front of ours, a back said, and a sound only where it is fully named', () => {
    const l = lensIn(JSON.stringify({ ...e, strategy: 'Open on the one number\nthat decides the week.', scenario, stack: ['chart'] }))!;
    expect(l.strategy).toBe('Open on the one number that decides the week.');
    expect(l.scenario).toEqual({ frontMotion: 'threejs', audio: { use: true, kind: 'tts', script: 'Easy today.' }, backApp: 'A pace table; a tap on a split shows its heart rate.' });
    expect(lensIn(JSON.stringify({ ...e, scenario: { ...scenario, frontMotion: ' Canvas2D ' } }))!.scenario!.frontMotion).toBe('canvas2d');
    for (const frontMotion of FRONT_MOTIONS) expect(lensIn(JSON.stringify({ ...e, scenario: { ...scenario, frontMotion } }))!.scenario!.frontMotion).toBe(frontMotion);
  });
  it('keeps no scenario whose front is not ours or whose back is not said, and no strategy that is not a string', () => {
    for (const bad of [{ ...scenario, frontMotion: 'webgl' }, { ...scenario, frontMotion: undefined }, { ...scenario, backApp: '' }, { ...scenario, backApp: 4 }, 'threejs', [], null, 7]) expect(lensIn(JSON.stringify({ ...e, scenario: bad }))).not.toHaveProperty('scenario');
    for (const strategy of ['', '  ', 3, ['a'], null]) expect(lensIn(JSON.stringify({ ...e, strategy }))).not.toHaveProperty('strategy');
    const plain = lensIn(JSON.stringify(e))!;
    expect(plain).not.toHaveProperty('scenario');
    expect(plain).not.toHaveProperty('strategy');
  });
  it('turns a sound on only for use: true with a kind of ours and a script; anything else is silence, and the scenario stands', () => {
    const audio = (a: unknown) => lensIn(JSON.stringify({ ...e, scenario: { ...scenario, audio: a } }))!.scenario!.audio;
    expect(audio({ use: true, kind: 'sfx', script: 'a soft click' })).toEqual({ use: true, kind: 'sfx', script: 'a soft click' });
    for (const a of [{ use: 'true', kind: 'tts', script: 'x' }, { use: 1, kind: 'tts', script: 'x' }, { use: true, kind: 'music', script: 'x' }, { use: true, kind: 'tts' }, { use: true, kind: 'tts', script: '  ' }, { use: false, kind: 'tts', script: 'x' }, undefined, null, 'tts', []]) expect(audio(a)).toEqual({ use: false });
    expect(audio({ use: true, kind: 'tts', script: 's'.repeat(700) }).script).toHaveLength(300);
  });
  it('keeps up to two stacks, one word each, none twice, from a list or one word', () => {
    expect(lensIn(JSON.stringify({ ...e, stack: ['chart', 'commerce', 'canvas'] }))!.stack).toEqual(['chart', 'commerce']);
    expect(lensIn(JSON.stringify({ ...e, stack: ['chart', 'chart', 'rust', 'editorial'] }))!.stack).toEqual(['chart', 'editorial']);
    expect(lensIn(JSON.stringify({ ...e, stack: 'canvas' }))!.stack).toEqual(['canvas']);
  });
  it('carries the strategy, the spec, the front and the back app to the page, and the sound not at all', () => {
    const p = lensPart({ ...e, drop: '', tools: [], check: [], strategy: 'Open on the one number.', spec: 'A die on felt.', scenario: scenario as never, stack: ['chart'] });
    expect(p.text.split('\n')).toEqual(['Expert: a pace coach', 'Judgement: Easy run.', 'Strategy: Open on the one number.', 'Spec: A die on felt.', 'Front: threejs', 'Back app: A pace table; a tap on a split shows its heart rate.']);
    expect(p.text).not.toMatch(/Easy today|tts|audio/i);
  });
  it('the lens call is told the scenario, the sound kinds and the two-stack limit, and is still one call', () => {
    for (const w of ['"strategy"', '"scenario"', '"frontMotion"', '"audio"', '"backApp"', 'up to two']) expect(LENS).toContain(w);
    for (const w of [...FRONT_MOTIONS, ...SOUNDS]) expect(LENS).toContain(w);
  });
});
