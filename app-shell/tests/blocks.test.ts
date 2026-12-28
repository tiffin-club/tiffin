import { describe, expect, it } from 'vitest';
import { askedOf, capabilitiesFor } from '../src/connector/capabilities.js';
import { COMPONENTS, SPEC, SPEC_LINE, blockFaults } from '../src/make/blocks.js';
import { QUALITY_CHAPTER } from '../src/connector/quality.js';
import { qualityOf } from '../src/make/reads.js';

/* The infographic components as typed data (spec 1, 2026-12-24): declared, a scale is read by code and not only by eye. */
const S = 'https://example.org/a', D = '2026-12-24';
const whole: Record<string, unknown>[] = [
  { kind: 'headline_number', value: 429.18, unit: 'ppm', label: 'CO2', source: S, as_of: D },
  { kind: 'bars', unit: '%', rows: [{ label: 'a', value: 3 }, { label: 'b', value: -2, pair: 1 }], source: S, as_of: D },
  { kind: 'timeline', events: [{ date: D, label: 'x', source: S }] },
  { kind: 'comparison', sides: ['a', 'b'], measures: [{ label: 'm', unit: 'kg', values: [1, null] }], source: S, as_of: D },
  { kind: 'map', unit: 'M', places: [{ name: 'Seoul', lat: 37.5, lon: 127, value: 5 }], source: S, as_of: D },
  { kind: 'verdict_table', claims: [{ claim: 'c', verdict: 'agree', sources: [S, 'https://example.com/b'] }, { claim: 'd', verdict: 'unknown', sources: [] }] },
  { kind: 'quote', words: 'So it is.', who: 'Ana', where: S, when: D },
  { kind: 'media', src: 'a.jpg', shows: 'a', credit: 'Ana', licence: 'CC BY 4.0' },
  { kind: 'next', href: S, label: 'Read on', price: 12, currency: 'USD', seller: 'Shop', as_of: D },
  { kind: 'disclosure', says: 'Paid for by Shop' },
];
const lacks = (i: number, more: Record<string, unknown>): string => blockFaults({ blocks: [{ ...whole[i], ...more }] })!.join();

describe('components', () => {
  it('each named in the spec is one the reader knows, and whole ones lack nothing', () => {
    expect(whole.map((b) => b.kind)).toEqual(Object.keys(COMPONENTS));
    expect(blockFaults({ blocks: whole })).toEqual([]);
  });
  it('says what an unfair or unsourced one lacks', () => {
    expect(lacks(1, { from: 40 })).toMatch(/starts at 40 and does not say so/);
    expect(lacks(1, { from: 40, from_label: 'from 40' })).toBe('');
    expect(lacks(0, { value: 'high' })).toMatch(/not a number/);
    expect(lacks(0, { source: undefined, as_of: undefined })).toMatch(/no source, no day/);
    expect(lacks(5, { claims: [{ claim: 'c', verdict: 'agree', sources: [S, S] }] })).toMatch(/fewer than two sources/);
    expect(lacks(4, { places: [{ name: 'x', lat: 137, lon: 0, value: 1 }] })).toMatch(/not on the earth/);
    expect(lacks(8, { currency: undefined })).toMatch(/price goes with its currency/);
    expect(blockFaults({ blocks: [whole[0], { kind: 'gauge' }] })).toEqual(['block 2 is no component ("gauge")']);
  });
  it('leaves a page that declares none alone, whatever else its data calls blocks', () => {
    for (const d of [null, {}, { blocks: [] }, { blocks: 3 }, { blocks: [{ kind: 'stone', x: 1 }] }, { blocks: ['a'] }]) expect(blockFaults(d)).toBeNull();
  });
  it('is one check of a preview, only where some are declared', () => {
    const of = (data: unknown) => qualityOf('<a href="https://e.org">s</a>', [], data, { frames: [], wall: null, measured: false }).checks.find((c) => c.name === 'components');
    expect(of(null)).toBeUndefined();
    expect(of({ blocks: whole })!.ok).toBe(true);
    expect(of({ blocks: [{ kind: 'bars', rows: [] }] })).toMatchObject({ ok: false });
  });
  it('is a kind of its own, offered and not asked for, and says tiffin draws none of them', () => {
    expect(capabilitiesFor('x', 'components', false).components).toBe(SPEC);
    expect(capabilitiesFor('x', undefined, false).components).toBe(SPEC_LINE);
    expect(SPEC_LINE.length).toBeLessThan(500);
    expect(askedOf({ about: 'components: voices' }).kind).toBe('components');
    expect(QUALITY_CHAPTER.see_also).toMatch(/kind components/);
    expect(SPEC.how).toMatch(/draws none of them itself yet.*offered, not asked for/);
  });
});
