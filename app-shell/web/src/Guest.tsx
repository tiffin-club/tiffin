import { useCallback, useEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import { GOES, type Goes } from './agents.js';
import { api, type PageInfo } from './api.js';
import { Ai, groundFrom } from './Beside.js';
import { copySoon } from './copy-soon.js';
import { asAsk, cameTo, keepLine, LATE_MS, lineFor, lineKept, LOOKS_MS, madeHere, underWay, type Carried, type CarriedLine } from './guest.js';
import { Lock, Person } from './icons.js';
import { OnCloth, type Line } from './PasteAgent.js';
import type { Ground } from './sidework.js';

/*
 * Somebody who came by a link and has no account (src/carried/visit.ts): what they would change goes to an AI of theirs by a line they
 * paste, and what it makes plays here, in this browser alone. Nothing on the way asks them to sign in; that comes first where a version
 * of their own is playing, to keep it. What was said and what came is the server's, so a tab the phone let go of is where it was.
 */
export interface GuestTalk { /** Nothing under way, said and not with an AI yet, or with one. */ is: 'none' | 'said' | 'with'; said: string | null; /** Their AI has had it for a while: the file it may have given them is taken here. */ late: boolean; /** To this AI, or to the choice of them. */ onYours: (to: Goes | null) => void; onFile: () => void }

/** What they said, with a face that is nobody's yet; a press on it changes it. */
export const Said = ({ words, onEdit }: { words: string; onEdit: () => void }): JSX.Element => <div className="tk-said"><i className="who" aria-hidden="true"><Person /></i><button type="button" dir="auto" aria-label={`Change your words: ${words}`} onClick={onEdit}><span>{words}</span></button><i className="tk-lock" role="img" aria-label="Only you see it"><Lock /></i></div>;
/** The one thing left to do, in the glass the words were written in. */
export const Yours = ({ onPress }: { onPress: (to: Goes | null) => void }): JSX.Element => <div className="tk-yours"><button type="button" onClick={() => onPress(null)}>Make yours</button>{GOES.slice(0, 3).map((g) => <button key={g.id} type="button" aria-label={`Make yours with ${g.name}`} onClick={() => onPress(g)}><Ai app={g.wears} /></button>)}</div>;

/** Over a version of theirs that is nobody's yet. */
export function KeepIt({ page, onKeep }: { page: PageInfo; onKeep: () => void }): JSX.Element {
  const [ground, setGround] = useState<Ground | null>(null); useEffect(() => { let is = true; void groundFrom(page.cover, page.color).then((g) => { if (is) setGround(g); }); return () => { is = false; }; }, [page.cover, page.color]);
  return <div className="keepit" data-ink={ground?.ink === '#161614' ? 'dark' : 'light'} style={{ '--ground': ground?.c ?? page.color } as CSSProperties}><i aria-hidden="true" /><h2>This one is yours</h2><button className="tap" type="button" onClick={onKeep}>Sign in to keep it</button></div>;
}

interface Hangs { to: Goes | null; ask: string; /** One object for as long as it hangs: the cloth begins anew with another. */ line: Line; copied: { ok: boolean } | null; n: number }
export interface Guest { /** Something may be said here with no account. */ may: boolean; talk: GuestTalk | undefined; ask: ReturnType<typeof asAsk> | null; say: (words: string) => Promise<boolean>; stop: () => void; cloth: JSX.Element | null }
export function useGuest({ on, page, pageKey, mayAsk, onMiss, onBack, onMade }: {
  /** Nobody is signed in, and the place makes versions for them. */ on: boolean; page: PageInfo | null; pageKey: string | null; /** Its maker lets others make versions of it. */ mayAsk: boolean;
  onMiss: (why: string) => void; /** The file came back: why. */ onBack: (why: string) => void; /** A version came of it, or the next one of it. */ onMade: (page: string, v: number) => void;
}): Guest {
  const [all, setAll] = useState<Carried[] | null>(null), [line, setLine] = useState(() => lineKept(localStorage)), [hangs, setHangs] = useState<Hangs | null>(null), [busy, setBusy] = useState(false), [, tick] = useState(0);
  const read = useCallback(async (): Promise<Carried[] | null> => { const l = await api.carried(); if (l) setAll(l); return l; }, []);
  // Only a browser that has asked something is asked about.
  useEffect(() => { if (on && line) void read(); else if (!on) { setAll(null); setHangs(null); } }, [on]);
  const its = on && page ? underWay(all, page.id) : null, came = on && page ? cameTo(all, page.id) : null;
  const waits = on && Boolean(all?.some((a) => a.state === 'out' || a.state === 'taken'));
  useEffect(() => {
    if (!waits) return;
    const look = (): void => { if (document.visibilityState === 'visible') { void read(); tick((n) => n + 1); } }, t = window.setInterval(look, LOOKS_MS);
    document.addEventListener('visibilitychange', look); return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, [waits]);
  const held = (l: CarriedLine): void => { keepLine(localStorage, l); setLine(l); };
  /** When it was first seen to be with an AI. */
  const since = useRef<{ ask: string; at: number } | null>(null); if (its?.state === 'taken' && since.current?.ask !== its.ask) since.current = { ask: its.ask, at: Date.now() };
  // What came plays at once where it was asked for, and again as its next version comes.
  const shown = useRef(''), made = useRef(onMade); made.current = onMade;
  useEffect(() => { if (!came) return; const at = `${came.made!.page} ${came.made!.v}`; if (shown.current === at) return; shown.current = at; setHangs(null); made.current(came.made!.page, came.made!.v); }, [came?.made?.page, came?.made?.v]);

  const say = async (words: string): Promise<boolean> => {
    if (!page) return false; const was = its, r = await api.carry(page.id, pageKey, words); if ('error' in r) { onMiss(r.error); return false; }
    held({ ask: r.ask, line: r.line, until: r.until }); if (was && was.ask !== r.ask) await api.carryStop(was.ask); return Boolean(await read());
  };
  const press = (to: Goes | null): void => {
    if (!its || busy) return; const ask = its.ask, l = lineFor(line, ask), n = (hangs?.n ?? 0) + 1, hang = (x: CarriedLine): void => setHangs((h) => ({ to: h ? h.to : to, ask: x.ask, line: { text: x.line, until: x.until }, copied: null, n })), tell = (ok: boolean): void => setHangs((h) => (h?.n === n ? { ...h, copied: { ok } } : h));
    if (l) { hang(l); if (to) void api.carryFor(ask, to.name); void copySoon(Promise.resolve(l.line)).then(tell); return; }
    // The one they had is over, and only then is there a new one: it ends the one before.
    setBusy(true); const next = api.carryAgain(ask, to?.name ?? null).then((r) => { if ('error' in r) throw new Error(r.error); return r; }), got = copySoon(next.then((r) => r.line));
    void next.then((r) => { held(r); hang(r); void read(); void got.then(tell); }, (e: Error) => { onMiss(e.message); void read(); }).then(() => setBusy(false));
  };
  const file = (f: File): void => { const ask = its?.ask; if (!ask) return; void api.carryFile(ask, f).then(async (r) => { if ('error' in r) { const why = r.problems || (r.error === 'NOT_YET' && r.fix); if (why) onBack(why); else onMiss(r.error); return; } setHangs(null); await read(); }); };
  const choose = (): void => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.html,.htm,text/html'; i.onchange = () => { if (i.files?.[0]) file(i.files[0]); }; i.click(); };
  const may = on && Boolean(page) && (page!.draft ? madeHere(all, page!.id) : mayAsk);
  return {
    may, say, ask: its?.state === 'taken' ? asAsk(its) : null, stop: () => { if (its) void api.carryStop(its.ask).then(read); },
    talk: may ? { is: !its ? 'none' : its.state === 'taken' ? 'with' : 'said', said: its && its.state !== 'taken' ? its.words : null, late: Boolean(since.current && its?.state === 'taken' && Date.now() - since.current.at > LATE_MS), onYours: press, onFile: choose } : undefined,
    cloth: hangs && its && page ? <OnCloth line={hangs.line} copied={hangs.copied} first={hangs.to} of={{ words: its.words, color: page.color, name: page.title, ...(page.cover ? { cover: page.cover } : {}) }}
      waits={async () => { const a = (await read())?.find((x) => x.ask === hangs.ask); return a ? { waits: a.state === 'out' || a.state === 'expired', ...(a.app ? { by: a.app } : {}) } : null; }}
      onHand={() => press(null)} onTo={(g) => void api.carryFor(hangs.ask, g.name)} onFile={file} onClose={() => setHangs(null)} /> : null,
  };
}
