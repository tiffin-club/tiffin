import { describe, expect, it } from 'vitest';
import { askedOf, capabilitiesFor } from '../src/connector/capabilities.js';
import { QUALITY_CHAPTER, QUALITY_LINE } from '../src/connector/quality.js';
import { openText } from '../src/connector/open.js';
import { READS } from '../src/make/kept.js';

/*
 * The quality chapter (2026-12-24): an outside agent read every chapter there was and still needed four corrections from
 * a person, none of them from tiffin. These hold that each thing it was corrected on is said, and said once.
 */
describe('find_capabilities, kind quality', () => {
  it('is one chapter, reached by kind, by infographic, and by an app holding an old tool list', () => {
    const only = capabilitiesFor('Global Voices', 'quality', true);
    expect(only.quality).toBe(QUALITY_CHAPTER);
    expect(Object.keys(only)).toEqual(['subject', 'grammar', 'quality']);
    expect(askedOf({ about: 'voices', kind: 'infographic' }).kind).toBe('quality');
    expect(askedOf({ about: 'quality: Global Voices' })).toEqual({ subject: 'Global Voices', kind: 'quality' });
  });
  it('is a line where the whole answer was asked for', () => {
    expect(capabilitiesFor('Global Voices', undefined, true).quality).toBe(QUALITY_LINE);
    expect(QUALITY_LINE.length).toBeLessThan(500);
  });
  it('says what a person had to say four times: motion with data, honest scales, few words, media, sources, no basis', () => {
    const q = QUALITY_CHAPTER, says = (part: readonly string[], re: RegExp): void => expect(part.join(' ')).toMatch(re);
    says(q.infographic, /Motion carries data.*globe that only turns/s);
    says(q.infographic, /Few words/);
    says(q.honest_scale, /starts at zero, or says.*invented fact/s);
    says(q.reads_as_generated, /gold.*rounded card.*no scale.*no system/s);
    says(q.media, /generated says so/);
    says(q.rights, /licence.*Credit it.*exact words.*paid for/s);
    says(q.sure, /primary source.*second, independent source.*conflict.*not known/s);
    says(q.leads_on, /one next step/);
    says(q.for_one_person, /never says why it was chosen/);
  });
  it('sends a clip to the app\'s player, since a player frame in a page cannot load', () => {
    expect(QUALITY_CHAPTER.media.join(' ')).toMatch(/link the clip itself.*its own player/);
    expect(JSON.stringify(QUALITY_CHAPTER)).not.toMatch(/embed|iframe/i);
  });
  it('repeats none of how people read a page, and names no library or technique', () => {
    for (const line of READS) expect(JSON.stringify(QUALITY_CHAPTER)).not.toContain(line);
    expect(JSON.stringify(QUALITY_CHAPTER)).not.toMatch(/three\.js|webgl|canvas|gsap|css|svg/i);
  });
  it('is told to connected apps only, never on the public page', () => {
    for (const line of [QUALITY_CHAPTER.bar, ...QUALITY_CHAPTER.honest_scale, ...QUALITY_CHAPTER.reads_as_generated]) expect(openText('https://staging.tiffin.club')).not.toContain(line);
  });
});
