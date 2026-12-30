import { useCallback, useEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import { GOES, type Goes } from './agents.js';
import { api, type PageInfo } from './api.js';
import { Ai, groundFrom, Who } from './Beside.js';
import { Over } from './Came.js';
import { lookOf, type Look } from './firstlook.js';
import { copySoon } from './copy-soon.js';
import { asAsk, cameTo, DOOR, doorOn, heartsKept, keepHearts, keepLine, LATE_MS, lineFor, lineKept, LOOKS_MS, madeHere, othersOf, shut, stood, underWay, type Carried, type CarriedLine, type DoorAt, type Other } from './guest.js';
import { Heart, Lock, Pen, Person } from './icons.js';
import { OnCloth, type Line } from './PasteAgent.js';
import type { Ground } from './sidework.js';

/*
 * Somebody who came by a link and has no account (src/carried/visit.ts): what they would change goes to an AI of theirs by a line they
 * paste, and what it makes plays here, in this browser alone. Nothing on the way asks them to sign in; that comes first where a version
 * of their own is playing, to keep it. What was said and what came is the server's, so a tab the phone let go of is where it was.
 */
export interface GuestTalk { /** What others said they would change. */ others: readonly Other[]; /** Whose work it is, for the head of a wide window. */ of: Pick<PageInfo, 'maker' | 'subtitle'>; /** Nothing under way, said and not with an AI yet, or with one. */ is: 'none' | 'said' | 'with'; said: string | null; /** Their AI has had it for a while: the file it may have given them is taken here. */ late: boolean; /** To this AI, or to the choice of them. */ onYours: (to: Goes | null) => void; onFile: () => void }

/** What they said, with a face that is nobody's yet; a press on it changes it. */
export const Said = ({ words, onEdit }: { words: string; onEdit: () => void }): JSX.Element => <div className="tk-said"><i className="who" aria-hidden="true"><Person /></i><button type="button" dir="auto" aria-label={`Change your words: ${words}`} onClick={onEdit}><span>{words}</span></button><i className="tk-lock" role="img" aria-label="Only you see it"><Lock /></i></div>;
/** What others would change: who, the words, and how many said me too. */
export function Others({ of }: { of: readonly Other[] }): JSX.Element {
  const [mine, setMine] = useState(() => heartsKept(localStorage)), press = (id: string): void => { const l = mine.includes(id) ? mine.filter((x) => x !== id) : [...mine, id]; keepHearts(localStorage, l); setMine(l); };
  return <>{of.map((c) => { const on = mine.includes(c.id), n = c.likes + Number(on); return <div key={c.id} className="tk-said"><Who name={c.name} picture={c.picture} /><p dir="auto"><span>{c.text}</span></p><button type="button" className="tk-too tap" aria-label={`Me too, ${n}`} aria-pressed={on} onClick={() => press(c.id)}><Heart on={on} size={24} />{n > 0 && n}</button></div>; })}</>;
}
/** The way to all of that, by the faces of who has said something. */
export const VisitDoor = ({ said, others, onPress }: { said: boolean; others: readonly Other[]; onPress: () => void }): JSX.Element => {
  const faces = [...(said ? [<i key="own" className="who" aria-hidden="true"><Person /></i>] : []), ...others.map((c) => <Who key={c.id} name={c.name} picture={c.picture} />)].slice(0, 2);
  return <button className="focus-say door visit-door tap" type="button" aria-label="What would you change?" onClick={onPress}><i>{faces.length > 0 && <span>{faces}</span>}<Pen /></i></button>;
};
/** What of the app stands over a work opened by its link: nothing, until their hand has been on it twice and rests. */
export function useDoor(on: boolean, said: boolean, talks: boolean): DoorAt['is'] | null {
  const [d, setD] = useState<DoorAt>(shut);
  useEffect(() => { if (on && (said || talks)) setD(stood); }, [on, said, talks]);
  useEffect(() => {
    if (!on || talks) return; let t = 0;
    const touch = (): void => { setD((x) => doorOn(x, 'touch')); clearTimeout(t); t = window.setTimeout(() => setD((x) => doorOn(x, 'rest')), DOOR.rest); };
    // The work's touches are its own: the app hears that they were (src/play/bridge.client.js 'touch', 'passes'). A key pressed here is one who has no finger on it.
    const told = (e: MessageEvent): void => { if (e.data?.tiffin === 'touch' || e.data?.tiffin === 'passes') touch(); }, key = (e: KeyboardEvent): void => { if (e.key === 'Tab') setD((x) => (x.is === 'none' ? { ...x, is: 'up' } : x)); };
    addEventListener('message', told); addEventListener('keydown', key, true); return () => { clearTimeout(t); removeEventListener('message', told); removeEventListener('keydown', key, true); };
  }, [on, talks]);
  useEffect(() => { if (!on || d.is !== 'up') return; const t = setTimeout(() => setD((x) => doorOn(x, 'stayed')), DOOR.stays); return () => clearTimeout(t); }, [on, d.is]);
  return on ? d.is : null;
}
/** The one thing left to do, in the glass the words were written in. */
export const Yours = ({ onPress }: { onPress: (to: Goes | null) => void }): JSX.Element => <div className="tk-yours"><button type="button" onClick={() => onPress(null)}>Make yours</button>{GOES.slice(0, 3).map((g) => <button key={g.id} type="button" aria-label={`Make yours with ${g.name}`} onClick={() => onPress(g)}><Ai app={g.wears} /></button>)}</div>;

/** Over a version of theirs that is nobody's yet. */
const LOOK_MS = 900;
export interface CameFrom { cover: string; name: string; picture: string }
export function KeepIt({ page, from, onKeep }: { page: PageInfo; /** The one it came from: held, it is seen in its place. */ from: CameFrom | null; onKeep: () => void }): JSX.Element {
  const [was, setWas] = useState(false);
  const [look, setLook] = useState<Look | null>(null), [ground, setGround] = useState<Ground | null>(null), seen = page.cover ?? look?.url;
  // It has begun to move by then.
  useEffect(() => { let is = true; const t = setTimeout(() => { const f = document.querySelector<HTMLIFrameElement>(`.player-stage iframe[src*="${page.id}"]`); if (f) void lookOf(f, page.id).then((l) => { if (is && l) setLook(l); }); }, LOOK_MS); return () => { is = false; clearTimeout(t); }; }, [page.id, page.cover]);
  useEffect(() => { let is = true; void groundFrom(seen, page.color).then((g) => { if (is) setGround(g); }); return () => { is = false; }; }, [seen, page.color]);
  const dark = matchMedia('(min-width: 900px)').matches && look ? look.low >= .2 : ground?.ink === '#161614';
  return <>{from && <Over picture={from.cover} on={was} className="focus-over" />}<div className="keepit" data-ink={dark ? 'dark' : 'light'} data-seen={look ? '' : undefined} style={{ '--ground': ground?.c ?? page.color } as CSSProperties}><i aria-hidden="true" />{from && seen && <div className="keepit-two"><button type="button" aria-label="The one it came from: hold to see it" aria-pressed={was} onPointerDown={(e) => { if (!e.button) { e.currentTarget.setPointerCapture(e.pointerId); setWas(true); } }} onPointerUp={() => setWas(false)} onPointerCancel={() => setWas(false)} onContextMenu={(e) => e.preventDefault()} onClick={(e) => { if (e.detail === 0) setWas(!was); }}><i style={{ backgroundImage: `url("${from.cover}")` }} /><Who name={from.name} picture={from.picture} /></button><svg viewBox="0 0 40 8" aria-hidden="true"><path d="M1 4h38" /></svg><span><i style={{ backgroundImage: `url("${seen}")` }} /><b className="who"><Person /></b></span></div>}<h2>This one is yours</h2><button className="tap" type="button" onClick={onKeep}>Sign in to keep it</button></div></>;
}

interface Hangs { to: Goes | null; ask: string; /** One object for as long as it hangs: the cloth begins anew with another. */ line: Line; copied: { ok: boolean } | null; n: number }
const NOBODY: Other[] = [];
export interface Guest { /** Something may be said here with no account. */ may: boolean; talk: GuestTalk | undefined; ask: ReturnType<typeof asAsk> | null; say: (words: string) => Promise<boolean>; stop: () => void; cloth: JSX.Element | null; /** The work a version of theirs came from, as it was seen here. */ from: CameFrom | null; others: readonly Other[]; said: boolean }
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
  // What others said stands beside theirs; the work it came from, beside the version.
  const asked = on && mayAsk && page && !page.draft ? page.id : null, [heard, setHeard] = useState<{ of: string; l: Other[] } | null>(null);
  useEffect(() => { if (!asked) return; let is = true; void api.comments(asked).then((t) => { if (is) setHeard({ of: asked, l: othersOf(t.items) }); }, () => undefined); return () => { is = false; }; }, [asked]);
  const root = useRef<{ of: string; is: CameFrom } | null>(null); if (page && !page.draft && page.cover) root.current = { of: page.id, is: { cover: page.cover, name: page.maker?.name ?? '', picture: page.maker?.picture ?? '' } };
  const others = heard && heard.of === page?.id ? heard.l : NOBODY;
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
    others, said: Boolean(its), from: came && root.current && (root.current.of === came.page || root.current.of === came.as) ? root.current.is : null,
    talk: may ? { others, of: { ...(page?.maker ? { maker: page.maker } : {}), ...(page?.subtitle ? { subtitle: page.subtitle } : {}) }, is: !its ? 'none' : its.state === 'taken' ? 'with' : 'said', said: its && its.state !== 'taken' ? its.words : null, late: Boolean(since.current && its?.state === 'taken' && Date.now() - since.current.at > LATE_MS), onYours: press, onFile: choose } : undefined,
    cloth: hangs && its && page ? <OnCloth line={hangs.line} copied={hangs.copied} first={hangs.to} of={{ words: its.words, color: page.color, name: page.title, ...(page.cover ? { cover: page.cover } : {}) }}
      waits={async () => { const a = (await read())?.find((x) => x.ask === hangs.ask); return a ? { waits: a.state === 'out' || a.state === 'expired', ...(a.app ? { by: a.app } : {}) } : null; }}
      onHand={() => press(null)} onTo={(g) => void api.carryFor(hangs.ask, g.name)} onFile={file} onClose={() => setHangs(null)} /> : null,
  };
}
