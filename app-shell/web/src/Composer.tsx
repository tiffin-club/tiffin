import { useEffect, useRef, useState, type JSX } from 'react';
import type { Attachment } from './api.js';
import { pasted } from './pasted.js';
import { Camera, Clip, Close, Mic, Photo, Plug, Plus, Stop, Up } from './icons.js';

/** How many go with one line, the longest edge a photo is shrunk to (what a model reads), and the largest a file may be. */
const MAX = 3, EDGE = 1568, RAW = 3_600_000, RAW_HTML = 9_000_000;

const b64 = (b: Blob): Promise<string> => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1] ?? '');
  r.onerror = () => no(r.error);
  r.readAsDataURL(b);
});

/** A photo shrunk and turned the right way up, as a JPEG; a PDF, a GIF or an html page as it is. Null when it cannot go. */
export async function prepare(f: File): Promise<Attachment | null> {
  // A page they made elsewhere goes as it is: tiffin puts it in without a model reading it.
  if (f.type === 'text/html' || /\.html?$/i.test(f.name)) {
    return f.size > RAW_HTML ? null : { name: f.name, type: 'text/html', data: await b64(f), url: URL.createObjectURL(f) };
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

/* The browser's own speech-to-text, where it has one (Chrome, Edge, Safari). */
interface Heard { readonly length: number; readonly [i: number]: { readonly length: number; readonly [j: number]: { transcript: string } } }
interface Hearing {
  lang: string; interimResults: boolean; continuous: boolean;
  start(): void; stop(): void;
  onresult: ((e: { results: Heard }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
  abort(): void;
}
const Speech = (globalThis as { SpeechRecognition?: new () => Hearing; webkitSpeechRecognition?: new () => Hearing }).SpeechRecognition
  ?? (globalThis as { webkitSpeechRecognition?: new () => Hearing }).webkitSpeechRecognition;

interface Hold { rec: Hearing; base: string; words: string; then: 'keep' | 'send' | 'drop'; levels: number[]; quit?: () => void }
/** How many bars the hearing line holds; the newest is on the right and the older ones move left. */
const BARS = 48;
/** iPhone and iPad give the microphone to speech recognition alone; there the line moves with the words as they arrive. */
const sharedMic = !/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

/**
 * Where the person talks back: + for a photo, the camera, a file or an app; the words; then the microphone, which
 * becomes the send button once there is something to send. While it hears, the line becomes a cancel, a live line of
 * how loud they are, a stop that keeps the words to edit, and send.
 */
export function Composer({ placeholder, busy, onSend, onApps, onRefuse, focus }: {
  placeholder: string; busy: boolean; /** The cursor is in the line as it comes (a panel beside the stage, with a mouse). */ focus?: boolean;
  onSend: (text: string, files: Attachment[]) => void; onApps: () => void; onRefuse: (why: 'file' | 'mic') => void;
}): JSX.Element {
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState<Attachment[]>([]);
  const [menu, setMenu] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [heard, setHeard] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const wave = useRef<HTMLSpanElement>(null);
  const pick = { photos: useRef<HTMLInputElement>(null), camera: useRef<HTMLInputElement>(null), file: useRef<HTMLInputElement>(null) };
  // What one hearing holds: the recognizer, the meter, the words so far, and what to do with them when it ends.
  const h = useRef<Hold | null>(null);
  const latest = useRef({ files, onSend }); latest.current = { files, onSend };

  // The menu folds at a tap anywhere else, or Escape.
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent): void => { if (!form.current?.contains(e.target as Node)) setMenu(false); };
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); setMenu(false); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key, true); };
  }, [menu]);
  useEffect(() => () => { if (h.current) { h.current.then = 'drop'; h.current.rec.abort(); h.current.quit?.(); } }, []);

  const add = async (list: FileList | File[] | null): Promise<void> => {
    const room = MAX - files.length;
    const got = await Promise.all([...(list ?? [])].slice(0, room).map(prepare));
    const ok = got.filter((a): a is Attachment => a !== null);
    if (ok.length < got.length || (list?.length ?? 0) > room) onRefuse('file');
    if (ok.length) setFiles((f) => [...f, ...ok].slice(0, MAX));
  };
  const open = (which: keyof typeof pick): void => { setMenu(false); pick[which].current?.click(); };

  /** The line of bars: each one's height is how loud a moment was. Painted straight to the bars, not through React. */
  const paint = (levels: number[]): void => {
    const bars = wave.current?.children;
    if (!bars) return;
    for (let i = 0; i < bars.length; i++) (bars[i] as HTMLElement).style.transform = `scaleY(${1 + (levels[i] ?? 0) * 5})`;
  };
  const push = (level: number): void => {
    const now = h.current;
    if (!now) return;
    now.levels.shift(); now.levels.push(Math.min(1, level));
    paint(now.levels);
  };
  /** How loud, from the microphone itself where it can be shared with the recognizer. */
  const meter = async (): Promise<void> => {
    if (!sharedMic || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (!h.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      const ac = new AudioContext(), an = ac.createAnalyser();
      an.fftSize = 1024;
      ac.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize);
      let raf = 0, last = 0;
      const tick = (t: number): void => {
        if (t - last > 64) {
          an.getByteTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += ((v - 128) / 128) ** 2;
          push(Math.sqrt(sum / buf.length) * 6);
          last = t;
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      h.current.quit = () => { cancelAnimationFrame(raf); stream.getTracks().forEach((t) => t.stop()); void ac.close(); };
    } catch { /* no meter: the line still moves with the words */ }
  };

  const hear = (): void => {
    if (!Speech || h.current) return;
    const rec = new Speech();
    const now: Hold = { rec, base: draft.trim(), words: '', then: 'keep', levels: Array<number>(BARS).fill(0) };
    rec.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-US';
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = (e) => {
      let t = '';
      for (let i = 0; i < e.results.length; i++) t += e.results[i]![0]!.transcript;
      const grew = t.trim().length - now.words.length;
      now.words = t.trim();
      setHeard(now.words);
      if (!now.quit && grew > 0) push(0.3 + Math.min(0.7, grew / 12));
    };
    rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') onRefuse('mic'); };
    rec.onend = () => {
      now.quit?.();
      h.current = null;
      setHearing(false); setHeard('');
      const text = [now.base, now.words].filter(Boolean).join(' ');
      if (now.then === 'drop') return;
      if (now.then === 'send' && (text || latest.current.files.length)) { latest.current.onSend(text, latest.current.files); setDraft(''); setFiles([]); return; }
      setDraft(text);
    };
    h.current = now;
    try { rec.start(); setMenu(false); setHearing(true); void meter(); } catch { h.current = null; }
  };
  /** Cancel drops what was heard; stop keeps it in the line to edit; send sends it as soon as the last words are in. */
  const end = (then: 'keep' | 'send' | 'drop'): void => {
    const now = h.current;
    if (!now) return;
    now.then = then;
    if (then === 'drop') now.rec.abort(); else now.rec.stop();
  };

  const ready = Boolean(draft.trim() || files.length);
  const send = (): void => {
    if (hearing) { if (!busy) end('send'); return; }
    if (!ready || busy) return;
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
    <div className="compose" data-hearing={hearing ? '' : undefined}>
      {files.length > 0 && <div className="attached">
        {files.map((f) => <span key={f.url} className="att">
          {f.type === 'application/pdf' || f.type === 'text/html' ? <span className="doc"><Clip /><span>{f.name}</span></span> : <img src={f.url} alt={f.name} />}
          <button className="x tap" type="button" aria-label={'Remove ' + f.name} onClick={() => setFiles((fs) => fs.filter((x) => x !== f))}><Close /></button>
        </span>)}
      </div>}
      {hearing && heard && <p className="heard" aria-live="polite"><span>{[draft.trim(), heard].filter(Boolean).join(' ')}</span></p>}
      {hearing
        ? <div className="compose-row">
          <button className="icon tap quiet" type="button" aria-label="Cancel" onClick={() => end('drop')}><Close /></button>
          <span className="wave" ref={wave} aria-hidden="true">{Array.from({ length: BARS }, (_, i) => <i key={i} />)}</span>
          <button className="icon tap quiet" type="button" aria-label="Stop listening" onClick={() => end('keep')}><Stop /></button>
          <button className="icon tap go" type="submit" aria-label="Send" disabled={busy}><Up /></button>
        </div>
        : <div className="compose-row">
          <button className="icon tap plus" type="button" aria-label="Add" aria-haspopup="menu" aria-expanded={menu} disabled={files.length >= MAX} onClick={() => setMenu((m) => !m)}><Plus /></button>
          <input type="text" autoFocus={focus} enterKeyHint="send" aria-label={placeholder} placeholder={placeholder} value={draft} onChange={(e) => setDraft(e.target.value)}
            onPaste={(e) => { const p = pasted(e.clipboardData); if (!p.files.length) return; if (!p.keepText) e.preventDefault(); void add(p.files); }} />
          {!ready && Speech
            ? <button className="icon tap hear" type="button" aria-label="Speak" onClick={hear}><Mic /></button>
            : <button className="icon tap go" type="submit" aria-label="Send" disabled={!ready || busy}><Up /></button>}
        </div>}
    </div>
    <input ref={pick.photos} hidden type="file" accept="image/*" multiple onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
    <input ref={pick.camera} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
    <input ref={pick.file} hidden type="file" accept="image/*,application/pdf,text/html,.html,.htm" multiple onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
  </form>;
}
