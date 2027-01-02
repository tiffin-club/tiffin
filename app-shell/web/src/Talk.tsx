import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import { api, type Thread } from './api.js';
import { AGENT_LINKS, markFor } from './agents.js';
import { calledIn, offers, passTo, wayOf, type Ai, type Mate } from './ais.js';
import { isOpen, type Ask, type AsksOn, type Given, type Second, takesMore } from './asking.js';
import { Ai as Mark, groundFrom } from './Beside.js';
import { draftOf, keepDraft, MOST } from './draft.js';
import { givenOf, keepGiven } from './given.js';
import { Dots, mateSays, UP, useHeld } from './Door.js';
import { Face, Faces, first } from './Faces.js';
import { Who } from './Beside.js';
import { Others, Said, Yours, type GuestTalk } from './Guest.js';
import { sayDraws, sayGoes } from './grows.js';
import { beginsOf } from './guest.js';
import { layOver } from './inplace.js';
import { listen, whole, type Hearing, type Miss, type Words } from './hearing.js';
import { Back, Beside, Close, Doc, LeadPlay, Mic, Pen, Plus, Up } from './icons.js';
import { KEYBOARD_MIN, lift } from './keyboard.js';
import { nameOf } from './madeby.js';
import { phoneSays, voiceMay } from './consent.js';
import { useVoice } from './PhoneAsk.js';
import { backCloses } from './opener.js';
import { Seconds } from './Second.js';
import type { Ground } from './sidework.js';
import { lastHeard, lastOf, leftOf, standSays, stateOf, talkAt, turnsOf, type TalkMode, type Turn } from './talkplace.js';

/*
 * The talk with an AI over the work it is about (talkplace.ts): the work stays where it is and gives way to its own colour, and on that
 * stand the words. Written in the field, or said while a finger is held on it, they go to one of the person's AIs, whose face is lit over
 * the field. What becomes of them stands in the same place: the words come over to the face as it takes them, what it says stands under
 * them, and what it asks back is answered there. tiffin says nothing itself: every line is the person's or the AI's.
 */

/** How many pictures and files go with what is said, and how big one may be (src/ask/says.ts). */
const FILES = 10, FILE_SIZE = 10_000_000, ALL_SIZE = 25_000_000;
/** How long what was said aloud stands before it goes, in ms: as long as the ring takes to close (styles.css). */
export const SURE_MS = 2400;
const brought = new Map<string, Second>(), given = new Map<string, Gift[]>();
interface Gift { file: File; /** Its picture, where it is one. */ url?: string }
const giftOf = (file: File): Gift => ({ file, ...(file.type.startsWith('image/') ? { url: URL.createObjectURL(file) } : {}) });

/** Whether what they said went; held, it waits for them to sign in, and is their draft until it goes. */
export type Went = boolean | 'held';
/** Why what they said did not go. */
export const askMiss = (why: string | undefined, to: string | null): string => (why === 'ASK_LIMIT' ? 'Too many wait already' : why === 'TOO_MANY_FILES' ? 'Up to 10 at once' : why === 'FILE_TOO_BIG' ? 'Up to 10 MB each, 25 MB in all' : why === 'NOT_CONNECTED' && to ? `${nameOf(to)} is not connected now` : 'That did not go through');

/** The voice as it is heard: as high as it is loud (`--level`), and still where nothing is said. */
const Hears = (): JSX.Element => <i className="tk-hears" aria-hidden="true"><u /><u /><u /><u /></i>;
const Given = ({ files }: { files: readonly { src?: string | undefined }[] }): JSX.Element | null => (files.length ? <span className="tk-given">{files.slice(0, 4).map((f, i) => <i key={i} data-doc={f.src ? undefined : ''} style={f.src ? { backgroundImage: `url("${f.src}")` } : undefined}>{!f.src && <Doc />}</i>)}</span> : null);
const srcs = (files: readonly Given[]): { src?: string }[] => files.map((f) => (f.image ? { src: f.src } : {}));

export function TalkOver({ page, title, color, cover, own, full, on, ais, mates, to, words, hears, speak, held, room: opened, pageKey, seen, bring, onMiss, onWhere, onTo, onSay, onMore, onStop, onGive, onPutAway, onUndo, onConnect, onCopied, onPlay, onRefused, onClose, guest, card = false }: {
  page: string; title: string; color: string; cover?: string | undefined; /** Their own page: it is changed; someone else's comes to a spin-off of theirs. */ own: boolean; /** The work has the whole screen. */ full: boolean;
  on: AsksOn | null; ais: readonly Ai[]; /** The same, with what each is at; none where nobody is signed in. */ mates: readonly Mate[] | null; to: string | null; /** Said before, and to be said again. */ words?: string | undefined;
  /** This place can hear them. */ hears: boolean; /** Opened to speak: it hears at once. */ speak?: boolean | undefined; /** By a finger that is still down, which came down at this height. */ held?: number | undefined; /** Opened on what was said, not on what is to be. */ room?: boolean | undefined;
  /** The key its link carries. */ pageKey: string | null; /** What they had on the stage before it, the last first; none where nobody is signed in. */ seen: readonly string[] | null; /** Opened to put another work with it. */ bring?: boolean | undefined;
  onMiss: (why: Miss) => void; /** Where the microphone is turned on, said. */ onWhere: (line: string) => void; onTo: (to: string) => void; /** Kept, or not. */ onSay: (words: string, to: string | null, second: Second | null, files: File[]) => Promise<Went>; /** Over what is open. */ onMore: (a: Ask, words: string, files: File[]) => Promise<Went>;
  onStop: (a: Ask) => void; /** What no AI is on, to this one. */ onGive: (a: Ask, to: string) => Promise<boolean>; /** What this AI noticed, put away. */ onPutAway: (app: string) => void; /** The change that waits for their word, taken back. */ onUndo?: () => void;
  onConnect: () => void; onCopied: (app: string) => void; onPlay: () => void; /** More than may go with words, or too big. */ onRefused: (why: 'TOO_MANY_FILES' | 'FILE_TOO_BIG') => void; onClose: () => void;
  /** Nobody is signed in, and it is made all the same: what they said, if anything of it is under way, and the ways on from there (Guest.tsx). */ guest?: GuestTalk | undefined; /** Come to by Back from the work: its name stands over the words, Play is the way in again, and Back leaves. */ card?: boolean | undefined;
}): JSX.Element {
  const [mode, setMode] = useState<TalkMode>(speak && hears && voiceMay() && phoneSays('mic') !== 'denied' ? 'speak' : opened || guest?.is === 'with' ? 'room' : guest?.said ? 'yours' : 'type'), [over, setOver] = useState(Boolean(opened || guest?.is === 'with')), [size, setSize] = useState<[number, number]>([innerWidth, innerHeight]), [keys, setKeys] = useState(0);
  const [text, setText] = useState(() => words ?? draftOf(page)), [files, setFiles] = useState<Gift[]>(() => given.get(page) ?? []), field = useRef<HTMLTextAreaElement>(null), bar = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null), [tall, setTall] = useState(1);
  // Words that were put there and not touched are nobody's draft.
  const put0 = useRef(words); useEffect(() => { keepDraft(page, text === put0.current ? '' : text); }, [text, page]);
  // On the device too (given.ts), and from there where the app was opened anew since; what they give or take out first stands.
  const had = useRef(files); useEffect(() => { if (files.length) given.set(page, files); else given.delete(page); if (files !== had.current) void keepGiven(page, (had.current = files).map((g) => g.file)); }, [files, page]);
  useEffect(() => { let is = true; if (!files.length) void givenOf(page).then((l) => { if (is && l.length && had.current === files) setFiles(had.current = l.map(giftOf)); }); return () => { is = false; }; }, [page]);
  const [ground, setGround] = useState<Ground | null>(null); useEffect(() => { let is = true; void groundFrom(cover, color).then((g) => { if (is) setGround(g); }); return () => { is = false; }; }, [cover, color]);

  /** What was said over it, the last last; words on their way to the server stand as they will. */
  const mine = on?.mine ?? [], last = lastOf(mine), [going, setGoing] = useState<Turn | null>(null), all = turnsOf(mine), live = going ? [...all, going] : all;
  const [second, setSecond] = useState(() => brought.get(page) ?? null);
  /** While they write or speak to it, what it says waits. */
  const still = useRef(live), writes = over && mode !== 'room'; if (!writes) still.current = live;
  const turns = writes ? still.current : live, linesIn = (t: readonly Turn[]): number => t.reduce((n, x) => n + x.its.length, 0), waits = writes && linesIn(live) > linesIn(turns), turn = turns.at(-1);
  const state = going || !last ? 'told' : stateOf(last, ais), app = (going && !(last && isOpen(last)) ? to : last?.app ?? last?.told?.app ?? last?.for ?? to) ?? ais[0]?.name ?? null, who = app && nameOf(app), open = last && isOpen(last) && !going;
  /** Who the next words go to: over what is open, the AI that has it, until they turn to another. */
  const [turned, setTurned] = useState(false), aim = open && over && !turned ? app : to;
  const grown = mode === 'type' ? (tall - 1) * 24 + (files.length || second ? 72 : 0) : 0, z = talkAt(size[0], size[1], { mode, room: over, full, keys, grown, rows: guest && (mode === 'type' || mode === 'yours') ? guest.others.length + (mode === 'yours' ? 1 : 0) + (card && !keys && innerWidth < innerHeight ? 2 : 0) : undefined }), shift = z.across ? Math.round((z.x - (z.big ? 40 : 8) - size[0]) / 2) : 0;
  // The work stands in the middle of what the column leaves it.
  useEffect(() => { const s = document.documentElement.style; if (shift) s.setProperty('--tk-shift', `${shift}px`); else s.removeProperty('--tk-shift'); return () => { s.removeProperty('--tk-shift'); }; }, [shift]);

  // On the keys. Where the window itself shrinks to them (a Home Screen app), the work and this keep the height they had, under them: nothing is laid out anew.
  /** How far Safari has carried what is seen down the page, for the field's sake: Back goes with it. */
  const [pan, setPan] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport, scene = document.querySelector<HTMLElement>('.scene'); let calm = Math.max(innerHeight, vv?.height ?? 0), wide = innerWidth;
    const hold = (): boolean => { const up = innerWidth === wide && calm - innerHeight >= KEYBOARD_MIN; if (scene) scene.style.height = up ? calm + 'px' : ''; return up; };
    const follow = (): void => {
      const typing = document.activeElement === field.current; if (innerWidth !== wide) { wide = innerWidth; calm = 0; }
      if (!typing || !calm) calm = Math.max(calm, innerHeight, vv?.height ?? 0);
      const l = vv && lift({ calm, inner: innerHeight, vvHeight: vv.height, vvTop: vv.offsetTop, typing }); setKeys(l ? l.bottom + calm - innerHeight : 0); setPan(l && calm - innerHeight < KEYBOARD_MIN ? Math.round(vv!.offsetTop) : 0); setSize([innerWidth, calm]); hold();
    };
    const free = (): void => { if (!hold()) removeEventListener('resize', free); };
    follow(); vv?.addEventListener('resize', follow); vv?.addEventListener('scroll', follow); addEventListener('resize', follow); document.addEventListener('focusin', follow); document.addEventListener('focusout', follow);
    return () => { vv?.removeEventListener('resize', follow); vv?.removeEventListener('scroll', follow); removeEventListener('resize', follow); document.removeEventListener('focusin', follow); document.removeEventListener('focusout', follow); addEventListener('resize', free); free(); };
  }, []);

  const back = (): void => { if (writer.current) void written(); else quiet(); if (writes) { setMode('room'); return; } onClose(); }, backs = useRef(back); backs.current = back;
  useEffect(() => { const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !e.isComposing) { if (document.querySelector('.phone-ask, .cl-paste')) return; e.stopPropagation(); backs.current(); } }; addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true); }, []);
  useEffect(() => backCloses(onClose), [onClose]);

  /** What is heard now: large on the colour while they speak, and in the field at the caret while they write. */
  const [heard, setHeard] = useState<Words | null>(null), [hears1, setHears1] = useState(false), ear = useRef<Hearing | null>(null), root = useRef<HTMLDivElement>(null);
  const quiet = (): void => { ear.current?.cancel(); ear.current = null; writer.current = null; setHeard(null); setHears1(false); setLive(false); };
  /** The microphone gives sound: until it does, nothing says that it hears. */
  const [live1, setLive] = useState(false), heardAt = (v: number): void => { setLive(true); level(v); };
  /** What stands in the field, at once; what the voice last wrote there, while nobody has changed it; and the last words, on their way. */
  const field1 = useRef(text), writer = useRef<((w: string) => void) | null>(null), ending = useRef<Promise<string> | null>(null); field1.current = text;
  /** The microphone in the field is let go: what was said last still comes, unless the person has written since. */
  const written = (): Promise<string> => {
    const e = ear.current, put = writer.current; if (!e || !put) return ending.current ?? Promise.resolve(field1.current);
    ear.current = null; writer.current = null; setHears1(false); setLive(false); level(0);
    return (ending.current = e.stop().then((w) => { ending.current = null; if (w.trim()) put(w.trim()); return field1.current; }));
  };
  /** What is said of a voice before the microphone is first on; until then, and after a no, they write. */
  const voice = useVoice({ title, color, cover }, () => { setMode('type'); field.current?.focus({ preventScroll: true }); }, onWhere, keys), missed = (why: Miss): void => { if (why === 'refused') voice.off(); else onMiss(why); };
  const level = (v: number): void => root.current?.style.setProperty('--level', v.toFixed(2));
  /** Let go, what was said stands a moment before it goes: until then it can be changed, dropped, or sent at once. */
  const settle = async (): Promise<void> => { const e = ear.current; if (!e) return; ear.current = null; setLive(false); const w = (await e.stop()).trim(); level(0); if (!w) { setHeard(null); backs.current(); return; } setHeard({ said: w, soon: '' }); setMode('sure'); };
  const talkTo = (): void => {
    if (ear.current) return; if (!voice.gate(talkTo)) { setHold(null); return; } field.current?.blur(); setHeard({ said: '', soon: '' }); setMode('speak');
    ear.current = listen({ onWords: setHeard, onLevel: heardAt, onRest: () => { if (!now.current.hold) void now.current.settle(); }, onEnd: () => void now.current.settle(), onMiss: (why) => { quiet(); missed(why); setMode('type'); } });
  };
  /** The microphone in the field writes into the field, where the caret is. A press, a key or a silence ends it, and nothing goes until it is sent. */
  const dictate = (): void => {
    if (ear.current) { void written(); return; } if (ending.current || !voice.gate(dictate)) return;
    const i = field.current!, a = i.value.slice(0, i.selectionStart), b = i.value.slice(i.selectionEnd), gap = a && !/\s$/.test(a) ? ' ' : '';
    let was = i.value; const put = (w: string): void => { if (field1.current !== was) return; was = field1.current = (a + gap + w + b).slice(0, MOST); setText(was); };
    setHears1(true); writer.current = put; ear.current = listen({ onWords: (w) => put(whole(w)), onLevel: heardAt, onRest: () => void written(), onEnd: () => void written(), onMiss: (why) => { quiet(); missed(why); } });
  };
  /** Spoken for as long as a finger is down: let go, and it is said; let go over the ✕, and it is taken back. */
  const [hold, setHold] = useState<'goes' | 'back' | null>(held === undefined || !voice.ready() ? null : 'goes'), from = useRef(held ?? 0), now = useRef({ hold, settle }); now.current = { hold, settle };
  useEffect(() => {
    if (!hold) return;
    const move = (e: PointerEvent): void => setHold(from.current - e.clientY > UP ? 'back' : 'goes'), up = (): void => { const off = now.current.hold === 'back'; setHold(null); if (off) backs.current(); else void now.current.settle(); };
    // The phone took the finger for something of its own, as its question about the microphone: it goes on hearing, with no hand to it.
    const lost = (): void => setHold(null), no = (e: Event): void => e.preventDefault();
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', lost); addEventListener('contextmenu', no);
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', lost); removeEventListener('contextmenu', no); };
  }, [Boolean(hold)]);
  useEffect(() => { if (speak && hears) talkTo(); return () => ear.current?.cancel(); }, []);
  const press = useHeld(hears && mode === 'room' ? (y) => { from.current = y; setHold('goes'); talkTo(); } : undefined);

  /** One called by its name, "@" and how it begins: the next words go to it, and its name is no part of them. */
  const called = calledIn(text, ais), [at, setAt] = useState(0), turnTo = (name: string, rest: string): void => { setText(rest); setTurned(true); onTo(name); field.current?.focus({ preventScroll: true }); };
  /** Another work put with it, and those that can be. */
  const [others, setOthers] = useState<Second[] | null>(null), [row, setRow] = useState(Boolean(bring));
  useEffect(() => { if (seen) void api.seconds(page, pageKey, seen).then(setOthers); }, [page]);
  const put = (s: Second | null): void => { if (s) brought.set(page, s); else brought.delete(page); setSecond(s); setRow(false); };
  const take = (l: Iterable<File>): void => {
    const next = [...files, ...[...l].map(giftOf)], sum = next.reduce((n, g) => n + g.file.size, 0);
    if (next.length > FILES) { onRefused('TOO_MANY_FILES'); return; } if (next.some((g) => g.file.size > FILE_SIZE) || sum > ALL_SIZE) { onRefused('FILE_TOO_BIG'); return; }
    setFiles(next); if (mode !== 'type') setMode('type'); field.current?.focus({ preventScroll: true });
  };
  const choose = (): void => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.onchange = () => { if (i.files?.length) take(i.files); }; i.click(); };
  const sending = useRef(false);
  const say = async (w: string): Promise<void> => {
    const t = w.trim(), gifts = mode === 'type' ? files : []; if ((!t && !second && !gifts.length) || sending.current) return;
    if (guest) { sending.current = true; const ok = await onSay(t, null, null, []); sending.current = false; if (ok) { keepDraft(page, ''); put0.current = undefined; setText(''); setOver(false); setMode('yours'); } return; }
    quiet(); sending.current = true; setGoing({ key: 'going', words: t || (second ? 'Put these two together' : gifts[0]!.url ? 'With a picture' : 'With a file'), files: gifts.map((g, n) => ({ n, name: g.file.name, ...(g.url ? { image: true as const } : {}), src: g.url ?? '' })), its: [] }); setOver(true); setMode('room');
    const more = over && last && takesMore(last) && aim === app, ok = await (more ? onMore(last, t, gifts.map((g) => g.file)) : onSay(t, aim, second, gifts.map((g) => g.file))); sending.current = false; setGoing(null); setTurned(false);
    if (ok === 'held') return;
    if (!ok) { setText(t); setOver(over); setMode('type'); return; }
    brought.delete(page); setSecond(null); keepDraft(page, ''); setText(''); if (gifts.length) { given.delete(page); void keepGiven(page, []); setFiles([]); }
  };
  const says = useRef(say); says.current = say;
  useEffect(() => { if (mode !== 'sure') return; const t = window.setTimeout(() => void say(whole(heard!)), SURE_MS); return () => clearTimeout(t); }, [mode]);
  const rewrite = (): void => { setText(whole(heard!)); setHeard(null); setMode('type'); };

  // Up to five lines, and on inside them.
  useLayoutEffect(() => { const i = field.current; if (!i) return; i.style.height = '24px'; const n = Math.max(1, Math.min(5, Math.round(i.scrollHeight / 24))); i.style.height = n * 24 + 'px'; setTall(n); }, [text, mode, size[0]]);
  // Come to by Back, nothing brings the keys up but a press on the field.
  const calm = useRef(card);
  useLayoutEffect(() => { if (calm.current) { calm.current = false; return; } if (mode === 'type') { const i = field.current!; i.focus({ preventScroll: true }); i.setSelectionRange(i.value.length, i.value.length); } }, [mode]);
  // Theirs with no account: once it is said, one thing is left; taken by an AI, it is the talk with it; and with nothing under way, it is the field.
  const gone = useRef(guest?.is); useEffect(() => { if (!guest || gone.current === guest.is) return; gone.current = guest.is; setOver(guest.is === 'with'); setMode(guest.is === 'with' ? 'room' : guest.is === 'said' ? 'yours' : 'type'); }, [guest?.is]);
  // The field is the button that was pressed, drawn out, and goes back into it.
  useLayoutEffect(() => { const el = bar.current!; sayDraws(el); return () => sayGoes(el); }, []);
  // What the rest of the screen gives way to it.
  useLayoutEffect(() => { const a = document.querySelector<HTMLElement>('.app'); if (a) a.dataset.talk = mode === 'yours' || (mode === 'type' && !over) ? 'type' : mode === 'room' || over ? 'room' : 'speak'; return () => { delete a?.dataset.talk; }; }, [mode, over]);

  // What was said stands off from the face until it is taken; how far, only the screen knows.
  const meet = useRef<HTMLDivElement>(null), flow = useRef<HTMLDivElement>(null), [below, setBelow] = useState(false);
  useLayoutEffect(() => { const m = meet.current, w = m?.querySelector<HTMLElement>('.tk-mine'); if (m && w) m.style.setProperty('--far', Math.max(22, m.clientWidth - 72 - w.offsetWidth) + 'px'); }, [turn?.key, turn?.words, size[0], over]);
  // Those it can go to end 12 px over the field: with more than there is room for, they stand as their faces in one row, and the one that had it whole over them.
  const hand = useRef<HTMLDivElement>(null), stop = useRef<HTMLButtonElement>(null), stops = mode === 'room' && Boolean(open) && state !== 'ask' && state !== 'mute';
  useEffect(() => (stops ? layOver(stop.current) : undefined), [stops]);
  useLayoutEffect(() => { const h = hand.current, b = bar.current; if (!h || !b) return; h.removeAttribute('data-faces'); if (h.offsetTop + h.offsetHeight + (h.offsetParent as HTMLElement).offsetTop > b.offsetTop - (parseFloat(getComputedStyle(b).translate.split(' ')[1] ?? '0') * -1) - 12) h.setAttribute('data-faces', ''); });
  const nudge = (): void => { const f = flow.current; if (f) setBelow(f.scrollHeight - f.scrollTop - f.clientHeight > 14); };
  useLayoutEffect(() => { const f = flow.current, t = f?.lastElementChild as HTMLElement | null; if (f && t) f.scrollTop = t.previousElementSibling ? t.offsetTop : 0; }, [turn?.key, over]);
  useLayoutEffect(nudge);

  const left = Boolean(!going && last && leftOf(last)), lost = !going && last && (state === 'none' || state === 'mute'), way = lost ? wayOf(last, ais) : null, rest = lost ? ais.filter((a) => a.name !== app) : [], answers = mode === 'room' && !going && state === 'ask' ? last!.asking!.answers : mode === 'room' && state === 'fail' ? ['Try again'] : [];
  const status = standSays(state, left ? null : who), said = turn?.its.at(-1)?.said;
  // What people said of it is somewhere to begin: pressed, their words are in the field, to be changed before they go.
  const [heardOf, setHeardOf] = useState<Thread['items']>([]);
  useEffect(() => { if (guest) return; let is = true; void api.comments(page).then((t) => { if (is) setHeardOf(t.items); }, () => undefined); return () => { is = false; }; }, [page, Boolean(guest)]);
  const ai = ais.find((a) => a.name === to), pass = second || over ? null : passTo(on, to), undo = second || over ? undefined : onUndo, noticed = second || over ? undefined : ai?.noticed, chips = second || over ? [] : offers(on, ai, text.trim()), pairs = !second && !over && !text.trim() && Boolean(others?.length), begins = second || over || text.trim() ? [] : beginsOf(heardOf, 3 - chips.length);
  const keep = (e: { preventDefault: () => void }): void => e.preventDefault(), off = AGENT_LINKS.filter((l) => !ais.some((a) => l.seen.test(a.name))), asks = Boolean((pass && to) || undo || chips.length || begins.length || noticed || pairs);
  const style = { ...(keys ? { height: size[1], bottom: 'auto', '--pan': `${pan}px` } : {}), '--ground': ground?.c ?? 'rgb(60 60 60)', '--on': ground?.ink ?? '#fff', '--no': ground?.ink === '#161614' ? '#fff' : '#161614', '--tk-a': `${z.ground[0] * 100}%`, '--tk-y': `${z.ground[1] * 100}%`, '--e': `${z.e}px`, '--b': `${z.b}px`, '--h': `${z.h}px`, '--x': `${z.x}px`, '--w': `${z.w}px`, '--low': z.low === null ? 'var(--foot)' : `${z.low}px`, '--tall': `${z.tall}px`, '--grown': `${z.tall + grown}px`, '--rx': `${z.rx}px`, '--rw': `${z.rw}px`, '--top': z.top === null ? 'calc(var(--head-y) + 64px)' : `${z.top}px` } as CSSProperties;
  return <div ref={root} className="tk" role="dialog" aria-label={`Change ${title}`} data-mode={mode} data-asks={asks && !row && !called ? '' : undefined} data-over={over ? '' : undefined} data-side={z.side ? '' : undefined} data-big={z.big ? '' : undefined} data-full={full ? '' : undefined} data-across={z.across ? '' : undefined} data-under={z.top === null ? '' : undefined} data-ink={ground?.ink === '#161614' ? 'dark' : 'light'} data-hold={hold ?? undefined} data-live={live1 ? '' : undefined} style={style}
    onDragOver={keep} onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) take(e.dataTransfer.files); }}>
    <i className="tk-ground" aria-hidden="true" />
    {voice.sheet}
    <button className="tk-out" type="button" tabIndex={-1} aria-hidden="true" onClick={card ? onPlay : back} />
    <button className="tk-back tap" type="button" aria-label="Back" onClick={back}><Back /></button>
    {over && <div className="tk-room" data-state={state} data-left={left ? '' : undefined}>
      <span className="tk-sr" role="status">{status}{said && state !== 'told' ? `. ${said}` : ''}</span>
      {turn && <div className="tk-meet" ref={meet}><span className="tk-face" data-waits={waits ? '' : undefined}>{app && <Face app={app} />}</span><div className="tk-mine"><Given files={going && turn === going ? turn.files.map((f) => (f.image ? { src: f.src } : {})) : srcs(turn.files)} /><span dir="auto">{turn.words}</span></div></div>}
      {mode === 'room' && lost && <div className="tk-hand" ref={hand}><p>{state === 'none' ? 'Not picked up yet' : lastHeard(last.heard ?? last.told?.at ?? last.at)}</p>
        {way && (way.open ? <a className="tap" href={way.open} target="_blank" rel="noopener" onClick={() => { if (way.copy) void navigator.clipboard?.writeText(way.copy).then(() => onCopied(nameOf(way.name)), () => undefined); }}><Face app={way.name} /><b>Open {nameOf(way.name)}</b></a>
          : <button className="tap" type="button" onClick={() => void navigator.clipboard?.writeText(way.copy!).then(() => onCopied(nameOf(way.name)), () => undefined)}><Face app={way.name} /><b>Copy for {nameOf(way.name)}</b></button>)}
        <div className="tk-rest">{rest.map((a, i) => <button key={a.name} className="tap" type="button" aria-label={nameOf(a.name)} title={nameOf(a.name)} style={{ '--n': i + 1 } as CSSProperties} onClick={() => { onTo(a.name); void onGive(last, a.name); }}><Face app={a.name} /><b>{nameOf(a.name)}</b></button>)}
        {!rest.length && <button className="tap" type="button" onClick={onConnect}><i className="tk-plus"><Plus /></i><b>{ais.length ? 'Connect another' : 'Connect your AI'}</b></button>}</div></div>}
      {mode === 'room' && left && <div className="tk-hand"><p>{status}</p></div>}
      <div className="tk-flow" ref={flow} tabIndex={0} role="log" aria-live="off" aria-label="What it said" onScroll={nudge}>{turns.map((t) => <div key={t.key} className="tk-turn">{t !== turn && <p className="tk-own" dir="auto"><Given files={srcs(t.files)} />{t.words}</p>}{t.its.map((i) => <p key={i.key} className="tk-its" dir="auto">{i.said}</p>)}{t === turn && state === 'on' && !waits && <Dots key={`dots ${t.its.length}`} late={t.its.length > 0} />}</div>)}</div>
      <button className="tk-nudge" type="button" aria-label="Read on" data-on={below ? '' : undefined} tabIndex={below ? 0 : -1} onClick={() => flow.current?.scrollBy({ top: flow.current.clientHeight * .8, behavior: 'smooth' })}><i /></button>
    </div>}
    {mode === 'room' && open && state !== 'ask' && state !== 'mute' && <button ref={stop} className="tk-stop tap" type="button" onClick={() => onStop(last)}>Stop</button>}
    {mode === 'room' && !going && state === 'done' && <button className="tk-play tap" type="button" aria-label={`Play ${title}`} onClick={onPlay}><LeadPlay />Play</button>}
    {(mode === 'speak' || mode === 'sure') && <>
      <p className="tk-words" dir="auto" data-far={hold === 'back' ? '' : undefined}>{heard && whole(heard)}</p>
      <button className="tk-cancel tap" type="button" aria-label="Do not send" data-on={hold === 'back' ? '' : undefined} onClick={back}><Close /></button></>}
    {card && !keys && mode !== 'room' && <button className="tk-play tk-on tap" type="button" aria-label={`Play ${title}`} onClick={onPlay}><LeadPlay />Play</button>}
    {guest && (z.across || (card && !z.side && !keys)) && mode !== 'room' && <div className="tk-of" style={{ '--rows': guest.others.length + (mode === 'yours' ? 1 : 0) } as CSSProperties}><h2 dir="auto">{title}</h2>{guest.of.maker && <span><Who name={guest.of.maker.name} picture={guest.of.maker.picture} />{guest.of.maker.name}</span>}{guest.of.subtitle && <p dir="auto">{guest.of.subtitle}</p>}</div>}
    {guest && (mode === 'yours' || (mode === 'type' && guest.others.length > 0 && !(keys && size[1] - keys < 420))) && <div className="tk-lines" role="group" aria-label="What people would change">{mode === 'yours' && guest.said && <Said words={guest.said} onEdit={() => { setText(guest.said!); setMode('type'); }} />}<Others of={guest.others} /></div>}
    {mode === 'type' && !guest && (row && others?.length ? <div className="tk-picks tk-row"><Seconds list={others} onPick={put} /></div> : <>
      <Faces wide={z.w} called={called ? at : null} onKeep={keep} faces={[...(called ? called.ais : first(mates ?? ais, aim)).map((a) => ({ key: a.name, name: a.name, says: 'says' in a ? mateSays(a as Mate) : nameOf(a.name), on: a.name === aim, noticed: Boolean(a.noticed), pick: () => turnTo(a.name, called ? called.rest : text) })),
        ...(called ? [] : off.map((l) => ({ key: l.id, name: l.name, says: `Connect ${l.name}`, off: true, pick: onConnect })))]} />
      {!called && asks && <div className="tk-chips tk-row" role="group" aria-label="Or one of these">
        {pass && to && <button className="tk-chip tap" type="button" onMouseDown={keep} onClick={() => void onGive(pass, to).then((ok) => { if (ok) { setOver(true); setMode('room'); } })}>Give it “{pass.words}”</button>}
        {undo && <button className="tk-chip tap" type="button" onMouseDown={keep} onClick={undo}>Undo the change</button>}
        {chips.map((w) => <button key={w} className="tk-chip tap" type="button" data-noticed={w === noticed?.words ? '' : undefined} onMouseDown={keep} onClick={() => void say(w)}>{w}</button>)}
        {begins.map((c) => <button key={c.id} className="tk-chip tk-from tap" type="button" aria-label={`${c.name} said: ${c.text}`} onMouseDown={keep} onClick={() => { setText(c.text.slice(0, MOST)); field.current?.focus({ preventScroll: true }); }}><Who name={c.name} picture={c.picture} /><span dir="auto">{c.text}</span></button>)}
        {noticed && <button className="tk-chip tap" type="button" aria-label={`Hide what ${nameOf(noticed.app)} noticed`} onMouseDown={keep} onClick={() => { if (text.trim() === noticed.words) setText(''); onPutAway(noticed.app); }}>Hide</button>}
        {pairs && <button className="tk-chip tap" type="button" onMouseDown={keep} onClick={() => setRow(true)}><Beside />Put another work with it</button>}</div>}</>)}
    {answers.map((w, i) => <button key={w} className="tk-answer tk-glass tap" type="button" data-of={answers.length} style={{ '--n': i } as CSSProperties} onClick={() => { void (state === 'ask' ? say(w) : say(last!.words)); }}><span>{w}</span></button>)}
    <div ref={bar} className="tk-bar tk-glass" data-short={answers.length ? '' : undefined} data-gone={guest && mode === 'room' && !guest.late ? '' : undefined}>
      {mode === 'type' ? <form onSubmit={(e) => { e.preventDefault(); if (called) turnTo(called.ais[at]!.name, called.rest); else if (ear.current || ending.current) void written().then((w) => says.current(w)); else void say(text); }} data-hear={hears1 ? '' : undefined}>
        {(files.length > 0 || second) && <div className="tk-tray">
          {second && <span className="tk-file" title={second.title} style={{ background: `${second.color} center / cover${second.cover ? ` url("${second.cover}")` : ''}` }}><button type="button" aria-label={`Take “${second.title}” off`} onMouseDown={keep} onClick={() => put(null)}><Close /></button></span>}
          {files.map((g, i) => <span key={i} className="tk-file" data-doc={g.url ? undefined : ''} style={g.url ? { backgroundImage: `url("${g.url}")` } : undefined}>{!g.url && <><Doc /><span>{g.file.name}</span></>}<button type="button" aria-label={`Take out ${g.file.name}`} onMouseDown={keep} onClick={() => { if (g.url) URL.revokeObjectURL(g.url); setFiles(files.filter((x) => x !== g)); }}><Close /></button></span>)}</div>}
        <div className="tk-line" ref={body}>
          {!guest && <button className="tap" type="button" aria-label="Add pictures or files" onMouseDown={keep} onClick={choose}><Plus size={24} /></button>}
          <textarea ref={field} dir="auto" rows={1} value={text} maxLength={MOST} data-lines={tall} placeholder={guest ? 'What would you change?' : 'Make it…'} aria-label={`Say what to change in ${title}${own ? '' : ', as your own spin-off'}${aim ? `, to ${nameOf(aim)}` : ''}`} autoComplete="off" enterKeyHint="send"
            onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); take(e.clipboardData.files); } }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              const step = called ? { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key] : undefined;
              if (step) { e.preventDefault(); setAt((at + step + called!.ais.length) % called!.ais.length); } else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form!.requestSubmit(); }
            }}
            onChange={(e) => { if (ear.current) quiet(); setAt(0); setRow(false); const next = field1.current = e.target.value, by = calledIn(next, ais); if (by?.sure) turnTo(by.ais[0]!.name, by.rest); else setText(next); }} />
          {hears && <button className="tap" type="button" aria-label="Dictate" aria-pressed={hears1} onMouseDown={keep} onClick={dictate}>{hears1 ? <Hears /> : <Mic size={24} />}</button>}
          <button className="tk-send tap" type="submit" aria-label="Send" onMouseDown={keep}><Up /></button>
        </div></form>
        : mode === 'yours' ? <Yours onPress={guest!.onYours} />
        : guest ? guest.late ? <button className="tk-more1" type="button" onClick={guest.onFile}>Add the file</button> : null
        : mode === 'speak' ? <button className="tk-say" type="button" aria-label={hold ? 'Let go to send' : 'Send'} onClick={() => { if (!hold) void settle(); }}><Hears />{aim && <i className="tk-mark"><Mark app={aim} bare /></i>}<Hears /></button>
          : mode === 'sure' ? <span className="tk-sure"><button className="tap" type="button" aria-label="Change the words" onClick={rewrite}><Pen /></button><button className="tap" type="button" aria-label="Send now" onClick={() => void say(whole(heard!))}><Up /><svg className="tk-tick" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" pathLength="100" /></svg></button></span>
            : answers.length ? <button className="tk-say" type="button" aria-label={`Say more to ${who}`} onClick={() => setMode('type')}><Pen /></button>
              : <><button className="tk-more1" type="button" aria-label={`Say more to ${who}`} {...press} onClick={() => setMode('type')}>{draftOf(page) || 'Say more'}</button>{hears && !matchMedia('(hover: none)').matches && <button className="tk-mic tap" type="button" aria-label="Speak" onClick={talkTo}><Mic size={24} /></button>}</>}
    </div>
  </div>;
}
