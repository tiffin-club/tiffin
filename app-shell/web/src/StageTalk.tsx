import { useEffect, useRef, useState, type JSX } from 'react';
import { api, type HermesLine, type HermesView, type PageChange, type PageInfo, type PageVersion } from './api.js';
import { Brolly } from './Brolly.js';
import { doingOf, hasGoneQuiet } from './hermes.js';
import { HermesMark } from './HermesMark.js';
import { Up } from './icons.js';
import { ago } from './living.js';
import { nameOf } from './madeby.js';
import { howOf, talkOf, waitingOn, withBack, type Beat, type Kept, type Way } from './stage-talk.js';

/** How often the page's changes and Hermes's words are asked for: while something is asked of it, and while nothing is. */
const SOON = 2000, IDLE = 10_000;
/** What the talk stands on, read together. */
type Past = { id: string; changes: PageChange[]; versions: PageVersion[]; kept: Kept | null };
type Told = Awaited<ReturnType<typeof api.hermesLines>> | null;
const toldFrom = (seated: boolean, after: number): Promise<Told> => (seated ? api.hermesLines(after).catch(() => null) : Promise.resolve(null));
const pastOf = async (id: string): Promise<Past | null> => { const [changes, versions, kept] = await Promise.all([api.changes(id), api.versions(id), api.keptAs(id)]); return changes && { id, changes, versions, kept }; };
/** Read as the page comes to Focus, so the curtain comes down with its words on it. */
const AHEAD_MS = 60_000;
let ahead: { id: string; seated: boolean; at: number; got: Promise<[Past | null, Told]> } | null = null;
export const readAhead = (id: string, seated: boolean): void => { ahead = { id, seated, at: Date.now(), got: Promise.all([pastOf(id), toldFrom(seated, 0)]) }; };
const whoOf = (by: string): string => (by === 'person' ? 'You' : by === 'tiffin' || by === 'pipe' || by === 'worker' ? 'tiffin' : nameOf(by.replace(/^app:/, '')));

/*
 * The curtain over a page playing in Focus (hermes.tiffin.club, the person's own page): a few words with Hermes about this
 * page. It opens on why the page is alive and what last moved it; the person asks about that, or for a change, and what comes
 * of it stands in the talk where it was asked while the stage shows it, in place (Pages.tsx `fresh`). What plays now can be
 * undone there, and what was undone brought back. No list of versions: that is in the page's Details.
 */
export function StageTalk({ page, hermes, onFresh, onConnect, onOpen, onFail }: {
  page: PageInfo; hermes: HermesView | null; /** The page changed: the stage shows it as it is at `at`. */ onFresh: (id: string, at: number) => void;
  onConnect: () => void; /** A page Hermes made beside this one. */ onOpen: (p: PageInfo) => void; onFail: () => void;
}): JSX.Element {
  const id = page.id, seated = Boolean(hermes?.seats.length);
  const [past, setPast] = useState<Past | null>(null);
  const [lines, setLines] = useState<HermesLine[]>([]);
  const [step, setStep] = useState<{ working: boolean; step: string | null }>({ working: false, step: null });
  const [going, setGoing] = useState<{ way: Way; at: number } | null>(null);
  const [text, setText] = useState(''), [sending, setSending] = useState<string | null>(null);
  const known = useRef<number | null>(null), cursor = useRef(0), sign = useRef(0), shown = useRef(0);
  const list = past?.id === id ? past : null;
  const said = list ? talkOf(lines, id, going ? withBack(list.changes, going.way, going.at) : list.changes, list.versions) : [];
  const beats: Beat[] = sending !== null ? [...said, { key: 'sending', at: Date.now(), is: 'ask', text: sending }] : said;
  const asked = waitingOn(beats);

  const look = async (): Promise<void> => {
    const first = known.current === null, early = first && ahead?.id === id && ahead.seated === seated && Date.now() - ahead.at < AHEAD_MS ? ahead.got : null;
    ahead = null;
    const [past, told] = await (early ?? Promise.all([first ? pastOf(id) : api.changes(id).then((changes) => changes && { id, changes, versions: null, kept: null }), toldFrom(seated, cursor.current)]));
    if (told) {
      cursor.current = told.cursor;
      // The last sign of it: at work now, or its last line, which may be from before the curtain came down.
      sign.current = told.working ? Date.now() : Math.max(sign.current, ...told.lines.map((l) => l.at));
      setStep({ working: told.working, step: told.step });
      if (told.lines.length) { setLines((l) => [...l, ...told.lines.filter((x) => !l.some((y) => y.n === x.n))]); setSending(null); }
    }
    if (!past) return;
    const { changes } = past, top = changes[0]?.id ?? 0, moved = known.current !== null && top > known.current;
    if (moved && changes[0]!.at > shown.current) onFresh(id, shown.current = changes[0]!.at);
    if (past.versions) setPast(past);
    else if (moved) { const [versions, kept] = await Promise.all([api.versions(id), api.keptAs(id)]); setPast({ id, changes, versions, kept }); setGoing(null); }
    known.current = top;
    // What was read ahead may be a minute old.
    if (early) void now.current();
  };
  const now = useRef(look); now.current = look;
  useEffect(() => { known.current = null; setGoing(null); setSending(null); void now.current(); }, [id]);
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) void now.current(); }, asked ? SOON : IDLE);
    return () => clearInterval(t);
  }, [id, Boolean(asked)]);

  const say = (words: string): void => {
    if (!words.trim()) return;
    sign.current = Date.now(); setSending(words.trim()); setText('');
    // The keys go, so the stage is in sight while Hermes works on it.
    (document.activeElement as HTMLElement | null)?.blur();
    void api.hermesSay(words.trim(), id).then((ok) => { if (ok) void now.current(); else { setSending(null); setText(words); onFail(); } });
  };
  const back = (b: Beat): void => {
    if (b.is !== 'change' || !b.way || going) return;
    setGoing({ way: b.way, at: Date.now() });
    void api.bringBack(id, b.way).then((at) => { if (at === null) { setGoing(null); onFail(); return; } if (at > shown.current) onFresh(id, shown.current = at); void now.current().finally(() => setGoing(null)); });
  };
  const quiet = asked !== null && hasGoneQuiet(sign.current || asked.at, step.working);
  const doing = quiet ? 'Hermes isn’t answering just now' : doingOf(step.step) ?? (step.working ? 'Hermes is on it' : 'Sent to Hermes');
  const last = beats.at(-1), next = !asked && last?.is === 'words' ? last.next : [];

  return <div className="st">
    {list?.kept && <p className="st-how">{howOf(list.kept)}</p>}
    <ol className="st-talk" aria-live="polite" aria-busy={going !== null || undefined}>
      {beats.map((b) => <li key={b.key} data-is={b.is} data-now={b.is === 'change' && b.now ? '' : undefined} data-why={b.is === 'change' && b.why ? '' : undefined}>
        {b.is === 'ask' ? <p>{b.text}</p>
          : b.is === 'words' ? <>{b.text && <p>{b.text}</p>}{b.made && <button className="st-act tap" type="button" onClick={() => onOpen({ ...b.made!, likes: 0 })}>Open {b.made.title}</button>}</>
            : <><p><b>{b.text}</b><span>{whoOf(b.by)} · {ago(b.at)}</span></p>
              {b.why && seated && !asked && last === b && <button className="st-act tap" type="button" onClick={() => say('Why did this change?')}>Why</button>}
              {b.way && <button className="st-act tap" type="button" disabled={going !== null} aria-label={`${b.now ? 'Undo' : 'Bring back'}: ${b.text}`} onClick={() => back(b)}>{b.now ? 'Undo' : 'Bring back'}</button>}</>}
      </li>)}
      {asked && <li key="doing" data-is="doing">{!quiet && <Brolly />}<p>{doing}</p>{quiet && <button className="st-act tap" type="button" onClick={() => say(asked.text)}>Try again</button>}</li>}
    </ol>
    {next.length > 0 && <div className="st-next">{next.map((n) => <button key={n} className="tap" type="button" onClick={() => say(n)}>{n}</button>)}</div>}
    {hermes && (seated
      ? <form className="st-ask" onSubmit={(e) => { e.preventDefault(); say(text); }}>
        <HermesMark size={24} />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask, or change this page" aria-label="Ask Hermes about this page, or what to change in it" enterKeyHint="send" autoComplete="off" />
        {text.trim() && <button className="tap" type="submit" aria-label="Send"><i><Up /></i></button>}
      </form>
      : <button className="st-ask tap" type="button" onClick={onConnect}><HermesMark size={24} /><span>Connect Hermes</span></button>)}
  </div>;
}
