import { useEffect, useLayoutEffect, useRef, useState, type JSX, type PointerEvent as Press } from 'react';
import type { Attachment } from './api.js';
import { PAGE_HTML_MAX } from '../../src/page/limits.js';
import { pasted } from './pasted.js';
import { Camera, Clip, Close, Mic, Photo, Plug, Plus, Up } from './icons.js';
import { HEAR_MAX_MS, START_MS, ended } from './mic.js';
import { hearingHere, listen, SLIP_MS, type Hold, type Miss, type Words } from './listen.js';

/** How many go with one line, the longest edge a photo is shrunk to (what a model reads), and the largest a file may be. */
const MAX = 3, EDGE = 1568, RAW = 3_600_000;
/** A click this soon after the microphone was let go is the lift itself, landing on the send button now in its place. */
const LIFT_MS = 600;

const b64 = (b: Blob): Promise<string> => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1] ?? '');
  r.onerror = () => no(r.error);
  r.readAsDataURL(b);
});

const isHtml = (f: File): boolean => f.type === 'text/html' || /\.html?$/i.test(f.name);

/** A photo shrunk and turned the right way up, as a JPEG; a PDF, a GIF or an html page as it is. Null when it cannot go. */
export async function prepare(f: File): Promise<Attachment | null> {
  // A page they made elsewhere goes as it is: tiffin puts it in without a model reading it.
  if (isHtml(f)) {
    return f.size > PAGE_HTML_MAX ? null : { name: f.name, type: 'text/html', data: await b64(f), url: URL.createObjectURL(f) };
  }
  if (f.type === 'application/pdf' || f.type === 'image/gif') {
    return f.size > RAW ? null : { name: f.name, type: f.type, data: await b64(f), url: URL.createObjectURL(f) };
  }
  if (!f.type.startsWith('image/')) return null;
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, EDGE / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
    if (!blob || blob.size > RAW) return null;
    return { name: f.name.replace(/\.[^.]+$/, '') + '.jpg', type: 'image/jpeg', data: await b64(blob), url: URL.createObjectURL(blob) };
  } catch { return null; }
}

/**
 * Where the person talks back: + for a photo, the camera, a file or an app; the words; then the microphone, which
 * becomes the send button once there is something to send. The microphone both holds and taps (owner 12-14, after
 * Pickle's recording bar): held, it hears while the finger is down and the words stay when it lifts; tapped once, it
 * goes on hearing by itself, with a bar of the voice beside the line and the button marked to stop, and a second tap
 * ends it, the words in the line. Either way a tap is not a send: sending is the person's own. Nothing is said in
 * words about it: a microphone refused, spent for the day, or not set up on this server shows on the button itself.
 */
export function Composer({ placeholder, busy, onSend, onApps, onRefuse, focus, hint = '' }: {
  placeholder: string; busy: boolean; /** The cursor is in the line as it comes (a panel beside the stage, with a mouse). */ focus?: boolean;
  /** The agent's last line: what Scribe is told came before, so it leans toward the talk's language. */ hint?: string;
  onSend: (text: string, files: Attachment[]) => void; onApps: () => void; onRefuse: (why: 'file' | { html: number }) => void;
}): JSX.Element {
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState<Attachment[]>([]);
  const [menu, setMenu] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [heard, setHeard] = useState<Words>({ said: '', soon: '' });
  /**
   * What the microphone can do: ready, off (this server has no hearing), refused by the phone, spent for the day, or
   * none (the question could not be asked at all, so nothing is drawn about it).
   */
  const [mic, setMic] = useState<'none' | 'ready' | 'off' | Miss>('none');
  /** The bar of the voice, and whether a tap (not a hold) is what has the microphone. */
  const [tapped, setTapped] = useState(false);
  const tappedNow = useRef(false);
  const bars = useRef<HTMLDivElement>(null);
  const voice = useRef<number[]>(Array(16).fill(0));
  const pressedAt = useRef(0);
  /** A hearing stops by itself at its minute, keeping its words (mic.ts). */
  const cap = useRef(0);
  const [shake, setShake] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const pick = { photos: useRef<HTMLInputElement>(null), camera: useRef<HTMLInputElement>(null), file: useRef<HTMLInputElement>(null) };
  // One hold: what was in the line when it began, and the hearing itself.
  const h = useRef<{ base: string; hold: Hold } | null>(null);
  const words = useRef<Words>({ said: '', soon: '' });
  /** When the finger last lifted off the microphone: the send button takes its place, and the lift's own click must not send.
   * Never lifted is -Infinity, not 0: performance.now() counts from the load, so 0 refused every send for 600 ms after it. */
  const lifted = useRef(-Infinity);
  // Asked once: where the server has no hearing at all, the button says so (off) instead of quietly not being there.
  useEffect(() => { let on = true; void hearingHere().then((here) => { if (!on) return; setMic((m) => (m !== 'none' ? m : here === 'unknown' ? 'none' : here)); }); return () => { on = false; }; }, []);

  // The menu folds at a tap anywhere else, or Escape.
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent): void => { if (!form.current?.contains(e.target as Node)) setMenu(false); };
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); setMenu(false); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key, true); };
  }, [menu]);
  useEffect(() => () => h.current?.hold.cancel(), []);
  // The newest words are the ones in sight: the line keeps to its end as it grows.
  useLayoutEffect(() => { const l = line.current; if (l) l.scrollLeft = l.scrollWidth; }, [heard]);

  const add = async (list: FileList | File[] | null): Promise<void> => {
    const room = MAX - files.length;
    const got = await Promise.all([...(list ?? [])].slice(0, room).map(prepare));
    const ok = got.filter((a): a is Attachment => a !== null);
    // A page too large says its own size and the limit (#558), not the line about photos.
    const big = [...(list ?? [])].slice(0, room).find((f) => isHtml(f) && f.size > PAGE_HTML_MAX);
    if (big) onRefuse({ html: big.size });
    else if (ok.length < got.length || (list?.length ?? 0) > room) onRefuse('file');
    if (ok.length) setFiles((f) => [...f, ...ok].slice(0, MAX));
  };
  const open = (which: keyof typeof pick): void => { setMenu(false); pick[which].current?.click(); };

  /**
   * How loud, straight onto the line's edge, the button and the bar of the voice, not through React: the bar keeps the
   * last sixteen moments, newest on the right, so it reads as a voice rather than a light that pulses.
   */
  const level = (v: number): void => {
    box.current?.style.setProperty('--lvl', v.toFixed(3));
    const h = voice.current; h.push(v); h.shift();
    const el = bars.current;
    if (!el) return;
    for (let i = 0; i < el.children.length && i < h.length; i++) (el.children[i] as HTMLElement).style.transform = `scaleY(${(0.14 + h[i]! * 0.86).toFixed(3)})`;
  };
  const join = (base: string, words: string): string => [base, words].filter(Boolean).join(' ');
  const heardNow = (): string => [words.current.said, words.current.soon].filter(Boolean).join(' ');
  const press = (e: Press<HTMLButtonElement>): void => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    // A tap while it is hearing on its own is the second tap: it ends, and the words are the line's.
    if (h.current) { if (tappedNow.current) stop(); return; }
    pressedAt.current = performance.now();
    begin();
  };
  const begin = (): void => {
    setMenu(false);
    setMic((m) => m === 'down' ? 'ready' : m);
    const base = draft.trim();
    words.current = { said: '', soon: '' };
    setHeard(words.current); setHearing(true); level(0);
    const hold = listen({
      hint, onLevel: level, onWords: (w) => { words.current = w; setHeard(w); },
      onMiss: (why) => { if (h.current?.hold !== hold) return; h.current = null; tappedNow.current = false; setTapped(false); setHearing(false); setMic(why); setShake((n) => n + 1); },
      // Its minute ran out under the finger: what was heard stays, as if it had lifted.
      onEnd: () => { if (h.current?.hold !== hold) return; h.current = null; tappedNow.current = false; setTapped(false); setHearing(false); level(0); setDraft(join(base, heardNow())); },
    });
    h.current = { base, hold };
    clearTimeout(cap.current); cap.current = window.setTimeout(() => { if (h.current) stop(); }, HEAR_MAX_MS);
  };
  /**
   * The finger came off. Off at once it was a tap, and the microphone stays: the bar goes on, and the next tap ends it.
   * Held past a slip, it is the hold it always was, and the words settle as it lifts.
   */
  const lift = (): void => {
    const now = h.current;
    if (!now || tappedNow.current) return;
    if (performance.now() - pressedAt.current < SLIP_MS) {
      tappedNow.current = true;
      setTapped(true);
      return;
    }
    stop();
  };
  /** ✕: what was heard is dropped, and the line is back as it was before the tap (mic.ts ended). */
  const cancel = (): void => {
    const now = h.current;
    if (!now) return;
    clearTimeout(cap.current);
    h.current = null; tappedNow.current = false; setTapped(false); setHearing(false); level(0);
    voice.current = Array(16).fill(0);
    now.hold.cancel(); setDraft(ended('cancel', now.base, '').draft);
  };
  /** ↑ while it hears: stops, waits for the settled words, and sends the line with them. A double tap's second tap is not a send. */
  const sendNow = (): void => {
    const now = h.current;
    if (!now || busy || performance.now() - pressedAt.current < START_MS) return;
    clearTimeout(cap.current);
    h.current = null; tappedNow.current = false; setTapped(false); setHearing(false); level(0);
    voice.current = Array(16).fill(0);
    setDraft(join(now.base, heardNow()));
    void now.hold.stop().then((text) => {
      const out = ended('send', now.base, text || heardNow());
      if (out.send) { onSend(out.send, files); setDraft(''); setFiles([]); } else setDraft(out.draft);
    });
  };
  const stop = (): void => {
    const now = h.current;
    if (!now) return;
    clearTimeout(cap.current);
    h.current = null;
    tappedNow.current = false;
    setTapped(false);
    lifted.current = performance.now();
    // The words go into the line the moment the finger lifts; the settled ones replace them when they come.
    setDraft(join(now.base, heardNow()));
    setHearing(false); level(0);
    voice.current = Array(16).fill(0);
    setMic((m) => m === 'refused' || m === 'spent' ? 'ready' : m);
    void now.hold.stop().then((text) => { if (text) setDraft(join(now.base, text)); });
  };

  const ready = Boolean(draft.trim() || files.length);
  const send = (): void => {
    if (hearing || !ready || busy || performance.now() - lifted.current < LIFT_MS) return;
    onSend(draft.trim(), files);
    setDraft(''); setFiles([]);
  };

  // The menu opens in place above the line, so the curtain grows to hold it, as it does with the talk.
  return <form className="col compose-wrap" ref={form} onSubmit={(e) => { e.preventDefault(); send(); }}>
    {menu && <div className="adds" role="menu" aria-label="Add">
      <button className="tap" type="button" role="menuitem" onClick={() => open('photos')}><Photo /><span>Photos</span></button>
      <button className="tap" type="button" role="menuitem" onClick={() => open('camera')}><Camera /><span>Camera</span></button>
      <button className="tap" type="button" role="menuitem" onClick={() => open('file')}><Clip /><span>Files</span></button>
      <button className="tap" type="button" role="menuitem" aria-label="Connected apps" onClick={() => { setMenu(false); onApps(); }}><Plug /><span>Apps</span></button>
    </div>}
    <div className="compose" ref={box} data-hearing={hearing ? '' : undefined}>
      {files.length > 0 && <div className="attached">
        {files.map((f) => <span key={f.url} className="att">
          {f.type === 'application/pdf' || f.type === 'text/html' ? <span className="doc"><Clip /><span>{f.name}</span></span> : <img src={f.url} alt={f.name} />}
          <button className="x tap" type="button" aria-label={'Remove ' + f.name} onClick={() => setFiles((fs) => fs.filter((x) => x !== f))}><Close /></button>
        </span>)}
      </div>}
      <div className="compose-row">
        {hearing && tapped
          ? <button className="icon tap drop" type="button" data-sound="none" aria-label="Cancel" onClick={cancel}><Close /></button>
          : <button className="icon tap plus" type="button" aria-label="Add" aria-haspopup="menu" aria-expanded={menu} disabled={files.length >= MAX || hearing} onClick={() => setMenu((m) => !m)}><Plus /></button>}
        <span className="typed">
          <input type="text" autoFocus={focus} enterKeyHint="send" aria-label={placeholder} placeholder={hearing ? '' : placeholder} value={draft} readOnly={hearing} onChange={(e) => setDraft(e.target.value)}
            onPaste={(e) => { const p = pasted(e.clipboardData); if (!p.files.length) return; if (!p.keepText) e.preventDefault(); void add(p.files); }} />
          {hearing && <span className="said" ref={line} aria-live="polite"><span>{join(draft.trim(), heard.said)}</span>{heard.soon && <span className="soon">{(heard.said || draft.trim() ? ' ' : '') + heard.soon}</span>}</span>}
        </span>
        {hearing && <div className="hear-bars" ref={bars} aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} />)}</div>}
        {hearing || (!ready && mic !== 'none')
          ? <>{tapped && <button className="icon tap go" type="button" aria-label="Send now" disabled={busy} onClick={sendNow}><Up /></button>}<button key={shake} className="icon tap hear" type="button" data-sound="none"
            aria-label={hearing ? (tapped ? 'Stop listening' : 'Let go to keep the words') : mic === 'off' ? 'No microphone on this server' : mic === 'refused' ? 'Microphone off' : mic === 'spent' ? 'Speaking used up for today' : mic === 'down' ? 'Hearing is down, hold to try again' : 'Tap or hold to speak'}
            aria-pressed={hearing ? tapped : undefined} disabled={!hearing && mic === 'off'}
            data-on={hearing ? '' : undefined} data-tap={tapped ? '' : undefined} data-miss={!hearing && mic !== 'ready' ? mic : undefined} data-shake={shake ? '' : undefined}
            onPointerDown={press} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift} onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); if (h.current && tappedNow.current) stop(); else if (!h.current) { pressedAt.current = performance.now(); begin(); } } }}
            onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') lift(); }}>{tapped ? <i className="stop-mark" /> : <Mic />}</button></>
          : <button className="icon tap go" type="submit" aria-label="Send" disabled={!ready || busy}><Up /></button>}
      </div>
    </div>
    <input ref={pick.photos} hidden type="file" accept="image/*" multiple onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
    <input ref={pick.camera} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
    <input ref={pick.file} hidden type="file" accept="image/*,application/pdf,text/html,.html,.htm" multiple onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
  </form>;
}
