import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LINES } from '../src/page/changes.js';
import { howOf, talkOf, TALK_MS, waitingOn, withBack } from '../web/src/stage-talk.js';

/*
 * The curtain over a page playing in Focus: a few words with Hermes about this page, not the list of its versions (owner
 * 2026-12-22). On hermes.tiffin.club alone; staging, the product without agents, neither draws it nor asks for it.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
type Args = Parameters<typeof talkOf>; type Change = Args[2][number]; type Line = Args[0][number];
const change = (id: number, x: Partial<Change> = {}): Change => ({ id, at: id * 100, by: 'person', via: 'update', version: id, data_sha: null, line: 'line ' + id, moved: null, ...x });
const versions = (...v: number[]): Args[3] => v.map((version) => ({ version, at: version * 100, change_id: version }));
const line = (n: number, who: string, text = '', x: Partial<Line> = {}): Line => ({ n, who, text, at: n * 100 + 50, thread: 'pg_1', ...x });
const refill = (id: number): Change => change(id, { by: 'pipe', via: 'pipe', version: null, data_sha: 's' + id, line: LINES.pipe(['price']), moved: [['price', id, id + 1]] });
const talk = (lines: Line[], changes: Change[], v = versions(...changes.flatMap((c) => c.version ?? [])), now = 5000) => talkOf(lines, 'pg_1', changes, v, now);

describe('the talk over a page', () => {
  it('opens on what last moved the page, by its values, however many times it was refilled', () => {
    expect(talk([], Array.from({ length: 12 }, (_, i) => refill(20 - i)))).toEqual([{ key: 'c20', at: 2000, is: 'change', text: 'Price 20 → 21', by: 'pipe', why: true, now: true, way: { data_sha: 's19' } }]);
  });
  it('puts what Hermes did where it was asked, and a refill after it at the end', () => {
    const beats = talk([line(3, 'me', 'Make it dusk'), line(4, 'hermes', 'Dusk it is')], [refill(6), change(5, { by: 'hermes', line: 'Dusk light' }), change(2), change(1)]);
    expect(beats.map((b) => [b.is, b.text])).toEqual([['ask', 'Make it dusk'], ['words', 'Dusk it is'], ['change', 'Dusk light'], ['change', 'Price 6 → 7']]);
    expect(beats.map((b) => b.is === 'change' && [b.now, b.way])).toEqual([false, false, [false, null], [true, { version: 5 }]]);
  });
  it('says an undo as the finger lifts, in the words and under the key it keeps once the server has done it', () => {
    const did = change(3, { by: 'hermes', line: 'Night blue sky' }), was = [did, change(2), change(1)], done = change(9, { via: 'restore', line: LINES.back(2) });
    const at = (c: Change[]) => talk([line(2, 'me', 'Night, please')], c, versions(1, 2, 3)).map((b) => [b.key, b.is === 'change' && b.text, b.is === 'change' && b.way]);
    expect(at(withBack(was, { version: 2 }, 900))).toEqual(at([done, ...was]));
    expect(withBack(was, { data_sha: 's1' }, 0)[0]).toMatchObject({ line: LINES.dataBack, at: did.at + 1 });
    expect(read('StageTalk.tsx')).toMatch(/if \(at === null\) \{ setGoing\(null\); onFail\(\); return; \}/);
  });
  it('is read as the page comes to Focus, so the curtain comes down with its words on it', () => {
    expect(read('App.tsx')).toMatch(/if \(ofMine && page && hermes\) void extras\(\)\.then\(\(x\) => x\.readAhead\(page\.id, hermes\.seats\.length > 0\)\);/);
  });
  it('undoes what plays by the change before it, and says which change was taken away', () => {
    const did = change(3, { by: 'hermes', line: 'Night blue sky' }), undone = change(4, { via: 'restore', line: LINES.back(2) });
    expect(talk([line(2, 'me', 'Night, please')], [did, change(2), change(1)]).at(-1)).toMatchObject({ text: 'Night blue sky', now: true, way: { version: 2 } });
    expect(talk([line(2, 'me', 'Night, please')], [undone, did, change(2), change(1)]).slice(1)).toMatchObject([{ text: 'Night blue sky', now: false, way: { version: 3 } }, { text: '“Night blue sky” undone', why: false, now: true, way: null }]);
    expect(talk([], [change(5, { via: 'restore', line: LINES.back(1) }), change(4), change(3), change(1)])[0]).toMatchObject({ text: 'Back to “line 1”' });
  });
  it('leads to one look by one way: what Hermes brought back, since passed, is not offered beside the change it brought back', () => {
    const night = change(3, { by: 'hermes', line: 'Night blue sky' }), again = change(5, { by: 'hermes', via: 'restore', line: LINES.back(3) });
    const beats = talk([line(2, 'me', 'Night, please'), line(4, 'me', 'Bring the night back')], [refill(6), again, change(4, { via: 'restore', line: LINES.back(1) }), night, change(1)]);
    expect(beats.filter((b) => b.is === 'change').map((b) => [b.text, b.way !== null])).toEqual([['Night blue sky', true], ['Back to “Night blue sky”', false], ['Price 6 → 7', true]]);
  });
  it('offers no way back that could only fail', () => {
    expect(talk([], [change(2), change(1)], versions(2))[0]).toMatchObject({ way: null });
    expect(talk([], [change(3)], versions(3, 2))[0]).toMatchObject({ way: { version: 2 } });
  });
  it('begins at what moved the page since, once the asks before it are old', () => {
    const asks = [line(1, 'me', 'one'), line(2, 'hermes', 'a')], moved = refill(9);
    expect(talk(asks, [moved]).map((b) => b.is)).toEqual(['ask', 'words', 'change']);
    expect(talk(asks, [moved], [], 20 * 60_000).map((b) => b.is)).toEqual(['change']);
    expect(talk(asks, [change(1, { by: 'hermes', at: 260 })], [], 20 * 60_000).map((b) => b.is)).toEqual(['ask', 'words', 'change']);
  });
  it('is short: the last two asks of the day, over this page alone', () => {
    const lines = [line(1, 'me', 'one'), line(2, 'hermes', 'a'), line(3, 'me', 'two'), line(4, 'me', 'three'), line(5, 'me', 'elsewhere', { thread: 'pg_2' })];
    expect(talk(lines, []).map((b) => b.text)).toEqual(['two', 'three']);
    expect(talk(lines, [], [], TALK_MS + 1000)).toEqual([]);
  });
});

describe('what was asked', () => {
  const ask = line(3, 'me', 'Make it dusk');
  it('waits until Hermes speaks or changes the page', () => {
    expect(waitingOn(talk([ask], [change(1)]))).toEqual({ text: 'Make it dusk', at: 350 });
    expect(waitingOn(talk([ask, line(4, 'hermes', 'Which evening?')], [change(1)]))).toBeNull();
    expect(waitingOn(talk([ask], [change(4, { by: 'hermes' }), change(1)]))).toBeNull();
  });
  it('is not answered by a refill, or by the person bringing something back', () => {
    expect(waitingOn(talk([ask], [refill(4), change(1)]))).not.toBeNull();
    expect(waitingOn(talk([ask], [change(4, { via: 'restore', line: LINES.back(1) }), change(1)]))).not.toBeNull();
  });
});

describe('why the page is alive', () => {
  it('is said in one line, from how it is kept', () => {
    const keep = { host: 'api.weather.gov' };
    expect([
      { mode: 'keep' as const, keep }, { mode: null, keep: { ...keep, every: 60 } }, { mode: 'both' as const, trigger: 'schedule', every_s: 86_400, keep }, { mode: 'agent' as const, trigger: 'source_changed', keep },
      { mode: 'agent' as const, trigger: 'schedule', every_s: 21_600, state: 'breaker', keep: null }, { mode: 'paused' as const, keep }, { mode: null, keep: null },
    ].map(howOf)).toEqual(['Kept up from api.weather.gov', 'Live from api.weather.gov', 'Kept up from api.weather.gov. Hermes updates it every day', 'Hermes updates it when its source moves', 'Hermes stopped updating it', 'Resting until you say so', 'Changes when you ask']);
  });
});

describe('where it is', () => {
  const app = read('App.tsx'), pages = read('Pages.tsx'), rail = read('Rail.tsx'), css = read('styles.css');
  it('is over the person’s own page in Focus, where the place has agents: never on staging', () => {
    expect(app).toMatch(/const ofMine = Boolean\(agents && focus && [^;]*mine\.some\(\(p\) => p\.id === page\.id && !p\.kept\)\);/);
    expect(app).toMatch(/onTalk=\{mayTalk && withHermes \? \(\) => talkOver\(\) : undefined\}/);
    expect(app).toMatch(/e\.key === '\/' && mayTalkNow\.current/);
    expect(rail).toMatch(/\{onTalk && <button className="tap"/);
  });
  it('is over someone else’s work where that is open to spin-offs, on the same place alone, and is spoken to by one press', () => {
    expect(app).toMatch(/others = Boolean\(agents && seated && focus && [^;]*&& !ofMine\);/);
    expect(app).toMatch(/if \(on && d\?\.remix\) setOpens\(id\);/);
    expect(app).toMatch(/mayTalk = withHermes \? ofMine \|\| Boolean\(others && page && \(opens === page\.id \|\| copy\)\) : Boolean\(asks\?\.may\);/);
    expect(app).toMatch(/mayHear = Boolean\(agents \? seated : me\?\.person && focus\); useEffect\(\(\) => \{ if \(mayHear\) void hearingHere\(\)\.then\(setHears\);/);
    expect(app).toMatch(/\{\(withHermes \? mayTalk && seated && hears : spoken && atFoot === 'door'\) && !closed && !paused && \(withHermes \? <button className="focus-say tap"/);
  });
  it('makes one spin-off for one ask, and says what was said about that one', () => {
    expect(app).toMatch(/spinning\.current \?\?= api\.remix\(/);
    expect(read('StageTalk.tsx')).toMatch(/to = onSpin \? await onSpin\(\) : id;\n\s+const ok = to !== null && await api\.hermesSay\(words\.trim\(\), to\);/);
    expect(read('StageTalk.tsx')).toMatch(/if \(!ok\) \{ setSending\(null\); setText\(words\); onFail\(\); return; \}/);
  });
  it('asks after Hermes only where the place has agents: staging has no such route to ask', () => {
    expect(app).toMatch(/if \(agents\) void api\.hermes\(\)\.then\(setHermes\); else setHermes\(null\);/);
    expect(app).not.toMatch(/if \(me\?\.person\) void api\.hermes\(\)/);
  });
  it('keeps the page playing in Focus; the curtain about connecting still ends Focus', () => {
    expect(app).toMatch(/if \(\(curtain !== 'closed' && !over\) \|\| profile\) setFocused\(null\);/);
    expect(app).toMatch(/covered=\{\(stage === 'pushed' && !talking\)/);
    expect(app).toMatch(/onAgents=\{\(\) => \{ setOver\(false\); setCurtain\('open'\); \}\}/);
  });
  it('Escape and the system back fold it before they leave Focus', () => {
    expect(app).toMatch(/if \(talkNow\.current\) \{ setCurtain\('closed'\); return; \}/);
    expect(app).toMatch(/if \(talking\) return backCloses\(\(\) => setCurtain\('closed'\)\);/);
  });
  it('a card back from Focus holds the version it says: a new version is a new frame, never a step in the history', () => {
    expect(read('InPlace.tsx')).toMatch(/<iframe key=\{version \?\? 0\} ref=\{frame\} className="card-live"/);
  });
  it('the new version stays unseen until it has drawn, and only its opacity moves', () => {
    expect(pages).toMatch(/if \(!swap \|\| !came\) return;/);
    // What the old frame said is forgotten, or the new one would count as drawn before it is.
    expect(pages).toMatch(/for \(const set of \[setDrew, setStood\]\) set\(\(d\) => new Map\(\[\.\.\.d\]\.filter\(\(\[k\]\) => k !== id\)\)\);\n\s+setSwap\(/);
    // The old frame, taken out, says it left (left.ts): measured, it had the new one loaded again, twice, and blank meanwhile.
    expect(pages).toMatch(/letGo\.current\[swap\.id\] = Date\.now\(\); setSwap\(null\);/);
    expect(pages).toMatch(/if \(f && e\.source !== f\.contentWindow && Date\.now\(\) - \(letGo\.current\[m\.page\] \?\? 0\) < LET_GO_MS\) return;/);
    expect(css).toMatch(/\.pages iframe\[data-coming=''\] \{ opacity: 0 !important; \}/);
    expect(css).toMatch(/\.pages iframe\[data-coming\] \{ transition: opacity 320ms/);
  });
});
