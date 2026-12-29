import { useEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { api, type HermesLine, type HermesView, type PageChange, type PageInfo, type PageVersion } from './api.js';
import { Brolly } from './Brolly.js';
import { doingOf, hasGoneQuiet } from './hermes.js';
import { HermesMark } from './HermesMark.js';
import { listen, missSaid, whole, type Hearing, type Words } from './hearing.js';
import { Close, Mic, Up } from './icons.js';
import { useVoice } from './PhoneAsk.js';
import { ago, sayOf } from './living.js';
import { nameOf } from './madeby.js';
import { howOf, talkOf, waitingOn, withBack, workedOn, type Beat, type Kept, type Way } from './stage-talk.js';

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
/** What was asked of a page: `top` its newest change then (null: not read yet), `cursor` the last line of the talk. */
export interface Asked { page: PageInfo; top: number | null; cursor: number }
const WAIT_MS = 20 * 60_000, WAIT_STEP = 4000;
/** The person went on to something else: what comes of an ask is waited for, its change or, before that, Hermes's own words. */
export function waitFor({ page: { id }, top, cursor }: Asked, came: (what: { change: string; at: number } | { words: string }) => void): () => void {
  let on = true, t = 0, from = top, line = cursor;
  const until = Date.now() + WAIT_MS;
  const ask = async (): Promise<void> => {
    if (!document.hidden) {
      const [changes, told] = await Promise.all([api.changes(id).catch(() => null), api.hermesLines(line).catch(() => null)]);
      if (!on) return;
      if (changes) from ??= changes[0]?.id ?? 0;
      const new_ = changes?.filter((c) => c.id > from!);
      if (new_ && workedOn(new_)) { came({ change: sayOf(new_[0]!.line), at: new_[0]!.at }); return; }
      const said = told?.lines.filter((l) => l.who !== 'me' && l.thread === id && l.text).at(-1);
      if (told) line = told.cursor;
      if (said) came({ words: said.text });
    }
    if (on && Date.now() < until) t = window.setTimeout(() => void ask(), WAIT_STEP);
  };
  void ask();
  return () => { on = false; clearTimeout(t); };
}
const whoOf = (by: string): string => (by === 'person' ? 'You' : by === 'tiffin' || by === 'pipe' || by === 'worker' ? 'tiffin' : nameOf(by.replace(/^app:/, '')));

/*
 * The curtain over a page playing in Focus (hermes.tiffin.club, the person's own page): a few words with Hermes about this
 * page. It opens on why the page is alive and what last moved it; the person asks about that, or for a change, and what comes
 * of it stands in the talk where it was asked while the stage shows it, in place (Pages.tsx `fresh`). What plays now can be
 * undone there, and what was undone brought back. No list of versions: that is its line (Tree.tsx).
 *
 * Over someone else's work that is open to spin-offs, the first words make one of the person's own (`onSpin`) and are said
 * about that. The work goes on playing until Hermes has changed theirs, which then takes its place on the stage.
 *
 * It can be spoken to (hearing.ts): the words stand in the line as they come, and go when the person has gone quiet.
 */
export function StageTalk({ page, hermes, waiting, onSpin, behind = false, awake, hears, hear, onAsked, onFresh, onConnect, onOpen, onFail }: {
  /** What the talk is about. */ page: PageInfo; hermes: HermesView | null; /** A change of it that waits for their word (AskTalk.tsx). */ waiting?: ReactNode;
  /** The page is someone else's: makes the person's own from it, or null where that did not go through. */ onSpin?: () => Promise<string | null>;
  /** The page is theirs, and the stage still plays the work it was made from. */ behind?: boolean;
  /** The curtain is down over the page. */ awake: boolean; /** This place can hear. */ hears: boolean; /** Set by the press that opened it to speak, and taken once. */ hear: { current: boolean };
  onAsked: (a: Asked) => void;
  /** The page changed: the stage shows it as it is at `at`. */ onFresh: (id: string, at: number) => void;
  onConnect: () => void; /** A page Hermes made beside this one. */ onOpen: (p: PageInfo) => void; onFail: (why?: string) => void;
}): JSX.Element {
  const id = page.id, seated = Boolean(hermes?.seats.length);
  const [past, setPast] = useState<Past | null>(null);
  const [lines, setLines] = useState<HermesLine[]>([]);
  const [step, setStep] = useState<{ working: boolean; step: string | null }>({ working: false, step: null });
  const [going, setGoing] = useState<{ way: Way; at: number } | null>(null);
  const [text, setText] = useState(''), [sending, setSending] = useState<string | null>(null);
  const [heard, setHeard] = useState<Words | null>(null), ear = useRef<Hearing | null>(null), wave = useRef<HTMLElement>(null);
  /** Words are on their way to a page that is only now being made. */
  const making = useRef(false);
  const known = useRef<number | null>(null), cursor = useRef(0), sign = useRef(0), shown = useRef(0);
  const list = past?.id === id ? past : null;
  const said = list ? talkOf(lines, id, going ? withBack(list.changes, going.way, going.at) : list.changes, list.versions) : [];
  const beats: Beat[] = sending !== null ? [...said, { key: 'sending', at: Date.now(), is: 'ask', text: sending }] : said;
  const asked = waitingOn(beats);

  const look = async (): Promise<void> => {
    if (onSpin) return;
    const first = known.current === null, early = first && ahead?.id === id && ahead.seated === seated && Date.now() - ahead.at < AHEAD_MS ? ahead.got : null;
    ahead = null;
    const [past, told] = await (early ?? Promise.all([first ? pastOf(id) : api.changes(id).then((changes) => changes && { id, changes, versions: null, kept: null }), toldFrom(seated, cursor.current)]));
    if (told) {
      cursor.current = told.cursor;
      // The last sign of it: at work now, or its last line, which may be from before the curtain came down.
      sign.current = told.working ? Date.now() : Math.max(sign.current, ...told.lines.map((l) => l.at));
      setStep({ working: told.working, step: told.step });
      if (told.lines.length) { setLines((l) => [...l, ...told.lines.filter((x) => !l.some((y) => y.n === x.n))]); setSending((s) => (told.lines.some((l) => l.who === 'me' && l.text === s) ? null : s)); }
    }
    if (!past) return;
    const { changes } = past, top = changes[0]?.id ?? 0, moved = behind ? workedOn(changes) : known.current !== null && top > known.current;
    if (moved && changes[0]!.at > shown.current) onFresh(id, shown.current = changes[0]!.at);
    if (past.versions) setPast(past);
    else if (moved) { const [versions, kept] = await Promise.all([api.versions(id), api.keptAs(id)]); setPast({ id, changes, versions, kept }); setGoing(null); }
    known.current = top;
    // What was read ahead may be a minute old.
    if (early) void now.current();
  };
  const now = useRef(look); now.current = look;
  useEffect(() => { known.current = null; setGoing(null); if (!making.current) setSending(null); void now.current(); }, [id]);
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) void now.current(); }, asked ? SOON : IDLE);
    return () => clearInterval(t);
  }, [id, Boolean(asked)]);

  const say = async (words: string): Promise<void> => {
    if (!words.trim() || making.current) return;
    sign.current = Date.now(); setSending(words.trim()); setText('');
    // The keys go, so the stage is in sight while Hermes works on it.
    (document.activeElement as HTMLElement | null)?.blur();
    making.current = true;
    const top = onSpin ? 0 : known.current, to = onSpin ? await onSpin() : id;
    const ok = to !== null && await api.hermesSay(words.trim(), to);
    making.current = false;
    if (!ok) { setSending(null); setText(words); onFail(); return; }
    onAsked({ page: { ...page, id: to }, top, cursor: cursor.current });
    void now.current();
  };
  const drop = (): void => { ear.current?.cancel(); ear.current = null; setHeard(null); };
  /** What was heard goes to Hermes, or stays in the line where its time ran out. */
  const take = async (send: boolean): Promise<void> => {
    const e = ear.current; if (!e) return;
    ear.current = null;
    const line = [text.trim(), (await e.stop()).trim()].filter(Boolean).join(' ');
    setHeard(null);
    if (send) void say(line); else setText(line);
  };
  const taken = useRef(take); taken.current = take;
  const voice = useVoice({ title: page.title, color: page.color, cover: page.cover }, () => undefined, onFail);
  const start = (): void => {
    if (ear.current || !voice.gate(start)) return;
    (document.activeElement as HTMLElement | null)?.blur();
    setHeard({ said: '', soon: '' });
    ear.current = listen({
      onWords: setHeard, onLevel: (v) => wave.current?.style.setProperty('--level', String(v)),
      onRest: () => void taken.current(true), onEnd: () => void taken.current(false),
      onMiss: (why) => { ear.current = null; setHeard(null); if (why === 'refused') voice.off(); else onFail(missSaid(why)); },
    });
  };
  // Opened to speak, it hears at once; folded, or gone, it hears nothing.
  useEffect(() => { if (awake && hear.current) { hear.current = false; if (hears && seated) start(); } if (!awake) drop(); }, [awake]);
  useEffect(() => drop, []);
  const back = (b: Beat): void => {
    if (b.is !== 'change' || !b.way || going) return;
    setGoing({ way: b.way, at: Date.now() });
    void api.bringBack(id, b.way).then((at) => { if (at === null) { setGoing(null); onFail(); return; } if (at > shown.current) onFresh(id, shown.current = at); void now.current().finally(() => setGoing(null)); });
  };
  const quiet = asked !== null && hasGoneQuiet(sign.current || asked.at, step.working);
  const doing = quiet ? 'Hermes isn’t answering just now' : doingOf(step.step) ?? (step.working ? 'Hermes is on it' : 'Sent to Hermes');
  const last = beats.at(-1), next = !asked && last?.is === 'words' ? last.next : [];

  return <div className="st">
    {voice.sheet}
    {list?.kept && <p className="st-how">{howOf(list.kept)}</p>}
    <ol className="st-talk" aria-live="polite" aria-busy={going !== null || undefined}>
      {beats.map((b) => <li key={b.key} data-is={b.is} data-now={b.is === 'change' && b.now ? '' : undefined} data-why={b.is === 'change' && b.why ? '' : undefined}>
        {b.is === 'ask' ? <p dir="auto">{b.text}</p>
          : b.is === 'words' ? <>{b.text && <p dir="auto">{b.text}</p>}{b.made && <button className="st-act tap" type="button" onClick={() => onOpen({ ...b.made!, likes: 0 })}>Open {b.made.title}</button>}</>
            : <><p><b>{b.text}</b><span>{whoOf(b.by)} · {ago(b.at)}</span></p>
              {b.why && seated && !asked && last === b && <button className="st-act tap" type="button" onClick={() => void say('Why did this change?')}>Why</button>}
              {b.way && <button className="st-act tap" type="button" disabled={going !== null} aria-label={`${b.now ? 'Undo' : 'Bring back'}: ${b.text}`} onClick={() => back(b)}>{b.now ? 'Undo' : 'Bring back'}</button>}</>}
      </li>)}
      {waiting}
      {asked && <li key="doing" data-is="doing">{!quiet && <Brolly />}<p>{doing}</p>{quiet && <button className="st-act tap" type="button" onClick={() => void say(asked.text)}>Try again</button>}</li>}
    </ol>
    {next.length > 0 && <div className="st-next">{next.map((n) => <button key={n} className="tap" type="button" onClick={() => void say(n)}>{n}</button>)}</div>}
    {hermes && (seated
      ? heard
        ? <div className="st-ask" data-hearing="" role="group" aria-label="Listening">
          <button className="tap" type="button" aria-label="Stop listening" onClick={drop}><Close /></button>
          <p aria-live="off">{whole(heard) || 'Listening'}</p>
          <i className="st-wave" ref={wave} aria-hidden="true"><b /><b /><b /><b /></i>
          <button className="tap" type="button" aria-label="Send" disabled={!whole(heard)} onClick={() => void take(true)}><i><Up /></i></button>
        </div>
        : <form className="st-ask" onSubmit={(e) => { e.preventDefault(); void say(text); }}>
          <HermesMark size={24} />
          <input dir="auto" value={text} onChange={(e) => setText(e.target.value)} placeholder={onSpin ? 'Change it, as your spin-off' : 'Ask, or change this page'} aria-label={onSpin ? 'Ask Hermes for your own spin-off of this page, and what to change in it' : 'Ask Hermes about this page, or what to change in it'} enterKeyHint="send" autoComplete="off" />
          {text.trim() ? <button className="tap" type="submit" aria-label="Send"><i><Up /></i></button> : hears && <button className="tap" type="button" aria-label="Speak" onClick={start}><Mic /></button>}
        </form>
      : <button className="st-ask tap" type="button" onClick={onConnect}><HermesMark size={24} /><span>Connect Hermes</span></button>)}
  </div>;
}
