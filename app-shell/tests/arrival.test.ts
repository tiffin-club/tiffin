import { describe, expect, it } from 'vitest';
import { arrivalOf, holdWorking } from '../web/src/hermes.js';

describe('a Hermes just approved', () => {
  it('is here only once its gateway asks for words (a live seat)', () => {
    expect(arrivalOf({ seats: [{ name: 'e0a4ed90819d', live: true }] }, 'e0a4ed90819d')).toBe('live');
  });
  it('a seat with its token but no gateway asking is asleep: it needs a restart, not "is here"', () => {
    expect(arrivalOf({ seats: [{ name: 'e0a4ed90819d', live: false }] }, 'e0a4ed90819d')).toBe('asleep');
  });
  it('no seat for it, or another machine’s, is none', () => {
    expect(arrivalOf({ seats: [{ name: 'other', live: true }] }, 'e0a4ed90819d')).toBe('none');
    expect(arrivalOf(null, 'e0a4ed90819d')).toBe('none');
  });
});

// Owner 12-10 (staging, Hermes): a page took 30 to 110 s with an empty bubble,.
describe('Hermes at work', () => {
  it('names what it is doing in a few words, and nothing for a step it does not know', async () => {
    const { doingOf } = await import('../web/src/hermes.js');
    expect(doingOf('look')).toBe('Finding pictures');
    expect(doingOf('write')).toBe('Building the page');
    expect(doingOf('guide')).toBe('Planning the page');
    for (const odd of [null, undefined, '', 'toString', '__proto__', 7]) expect(doingOf(odd)).toBeNull();
  });
  it('a page that comes after the person spoke to Hermes opens in Mine; one nobody asked for, or long after, does not', async () => {
    const { opensOnArrival, ASKED_FOR_MS } = await import('../web/src/hermes.js');
    const at = 1_000_000_000;
    expect(opensOnArrival(at, at + 40_000)).toBe(true);
    expect(opensOnArrival(at, at + ASKED_FOR_MS + 1)).toBe(false);
    expect(opensOnArrival(0, at)).toBe(false);
  });
  // Marathon 12-11: Hermes's lines were polled by a timer alone; the talk's own listening already asked at once on return.
  it('asks for its lines at once when the window is back, one look at a time', async () => {
    const { readFileSync } = await import('node:fs');
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    const effect = app.slice(app.indexOf('if (!me?.person || !hermes?.seats.length) return;'), app.indexOf('One talk in every window'));
    expect(effect).toContain("document.addEventListener('visibilitychange', back)");
    expect(effect).toContain("addEventListener('pageshow', back)");
    expect(effect).toContain("addEventListener('online', back)");
    expect(effect).toContain("removeEventListener('online', back)");
    expect(effect).toMatch(/if \(looking\) return;/);
  });
  // Marathon 12-11 (R10-T1): Hermes took 91 s to answer 63 characters; with no word from it the umbrella has no end.
  it('goes quiet only when the person spoke, nothing shows Hermes at work, and 90 s passed since the last sign', async () => {
    const { hasGoneQuiet, QUIET_MS } = await import('../web/src/hermes.js');
    const at = 1_000_000_000;
    expect(QUIET_MS).toBe(90_000);
    expect(hasGoneQuiet(at, false, at + QUIET_MS + 1)).toBe(true);
    expect(hasGoneQuiet(at, false, at + QUIET_MS)).toBe(false);
    expect(hasGoneQuiet(at, true, at + 10 * QUIET_MS)).toBe(false);
    expect(hasGoneQuiet(0, false, at)).toBe(false);
  });
  it('says so in the person\'s language, with the line to say again', async () => {
    const { hermesSilent } = await import('../web/src/talked.js');
    expect(hermesSilent('What is on tonight?', 'en-GB')).toEqual({ lines: ['Hermes isn’t answering just now.'], choices: [{ label: 'Try again', kind: 'quiet', retry: 'What is on tonight?' }] });
    expect(hermesSilent('오늘 뭐 있어요?', 'en-GB')).toMatchObject({ lines: ['지금 Hermes가 답하지 않습니다.'], choices: [{ label: '다시 시도', retry: '오늘 뭐 있어요?' }] });
  });
  it('the umbrella waiting under no words comes down once it has gone quiet, and a sign of life or an answer starts the count again', async () => {
    const { readFileSync } = await import('node:fs');
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    const effect = app.slice(app.indexOf('if (!me?.person || !hermes?.seats.length) return;'), app.indexOf('One talk in every window'));
    expect(effect).toContain('hasGoneQuiet(quietAt.current, Boolean(r.working))');
    expect(effect).toContain('hermesSilent(');
    expect(effect).toMatch(/if \(r\.working\) quietAt\.current = Date\.now\(\)/);
    expect(app).toContain('saidToHermes.current = text; askedHermes.current = Date.now()');
  });
  it('the app asks it of each page, and a page once opened is not asked for again', async () => {
    const { readFileSync } = await import('node:fs');
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toContain('opensOnArrival(askedHermes.current)');
    expect(app).toContain('if (l.page && asked) { askedHermes.current = 0; openPage(l.page.id); continue; }');
    expect(app).toContain('askedHermes.current = Date.now(); void api.hermesSay(text, pages[at]?.id)');
  });
});

/* Owner 12-10: "답변할때 우산 안보이던데" — Hermes spoke, kept working, and nothing said so. */
describe('the umbrella stays while Hermes works after it has spoken', () => {
  const spoke = [{ step: 'talk', answer: 'hi' }, { step: 'talk' }];
  it('stands under its words while it works for someone who asked', () => {
    expect(holdWorking(spoke, true, true, 'Building the page').at(-1)).toMatchObject({ step: 'working', waiting: true, doing: 'Building the page' });
  });
  it('not for a Hermes nobody spoke to (a cron job), and not twice', () => {
    expect(holdWorking(spoke, true, false, null)).toHaveLength(2);
    const held = holdWorking(spoke, true, true, null);
    expect(holdWorking(held, true, true, null)).toHaveLength(3);
  });
  it('goes when Hermes is done, and a stale one the person answered past stops waiting', () => {
    const held = holdWorking(spoke, true, true, null);
    expect(holdWorking(held, false, true, null)).toHaveLength(2);
    const past = [...held.map((x, i) => (i === 2 ? { ...x, answer: 'more' } : x)), { step: 'talk', waiting: true }];
    expect(holdWorking(past, true, true, null)[2]).toMatchObject({ waiting: false });
  });
});
