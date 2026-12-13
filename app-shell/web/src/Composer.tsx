import { useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react';
import type { Attachment } from './api.js';
import { pasted } from './pasted.js';
import { Camera, Clip, Close, Mic, Photo, Plug, Plus, Stop, Up } from './icons.js';
import { hearingHere, listen, type Hold, type Miss, type Words } from './listen.js';
import { HEAR_MAX_MS, START_MS, WAVE, barOf, ended, type MicEnd } from './mic.js';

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

/**
 * Where the person talks back: + for a photo, the camera, a file or an app; the words; then the microphone, which
 * becomes the send button once there is something to send. The microphone is tapped (owner 12-13, mic.ts): while it
 * hears, the row is ✕, the voice's wave with the words as they are heard (the ones still forming faint), ■ and ↑.
 * Nothing is said in words about it: a microphone refused or a day spent shows on the button itself.
 */
export function Composer({ placeholder, busy, onSend, onApps, onRefuse, focus, hint = '' }: {
  placeholder: string; busy: boolean; /** The cursor is in the line as it comes (a panel beside the stage, with a mouse). */ focus?: boolean;
  /** The agent's last line: what Scribe is told came before, so it leans toward the talk's language. */ hint?: string;
  onSend: (text: string, files: Attachment[]) => void; onApps: () => void; onRefuse: (why: 'file') => void;
}): JSX.Element {
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState<Attachment[]>([]);
  const [menu, setMenu] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [heard, setHeard] = useState<Words>({ said: '', soon: '' });
  /** What the microphone can do: nothing here (no hearing on this server), ready, refused by the phone, or spent for the day. */
  const [mic, setMic] = useState<'none' | 'ready' | Miss>('none');
  const [shake, setShake] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const pick = { photos: useRef<HTMLInputElement>(null), camera: useRef<HTMLInputElement>(null), file: useRef<HTMLInputElement>(null) };
  // One hearing: what was in the line when it began, the hearing itself, when it began, and its minute.
  const h = useRef<{ base: string; hold: Hold; at: number; cap: number } | null>(null);
  const words = useRef<Words>({ said: '', soon: '' });
  const wave = useRef<HTMLSpanElement>(null);
  const levels = useRef<number[]>([]);
  useEffect(() => { let on = true; void hearingHere().then((ok) => { if (on && ok) setMic((m) => m === 'none' ? 'ready' : m); }); return () => { on = false; }; }, []);

  // The menu folds at a tap anywhere else, or Escape.
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent): void => { if (!form.current?.contains(e.target as Node)) setMenu(false); };
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); setMenu(false); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key, true); };
  }, [menu]);
  useEffect(() => () => { clearTimeout(h.current?.cap); h.current?.hold.cancel(); }, []);
  // The newest words are the ones in sight: the line keeps to its end as it grows.
  useLayoutEffect(() => { const l = line.current; if (l) l.scrollLeft = l.scrollWidth; }, [heard]);

  const add = async (list: FileList | File[] | null): Promise<void> => {
    const room = MAX - files.length;
    const got = await Promise.all([...(list ?? [])].slice(0, room).map(prepare));
    const ok = got.filter((a): a is Attachment => a !== null);
    if (ok.length < got.length || (list?.length ?? 0) > room) onRefuse('file');
    if (ok.length) setFiles((f) => [...f, ...ok].slice(0, MAX));
  };
  const open = (which: keyof typeof pick): void => { setMenu(false); pick[which].current?.click(); };

  /** How loud, straight onto the line's edge and the wave's bars, not through React. */
  const level = (v: number): void => {
    box.current?.style.setProperty('--lvl', v.toFixed(3));
    const l = levels.current; l.push(v); if (l.length > WAVE) l.shift();
    const bars = wave.current?.children;
    if (bars) for (let i = 0; i < bars.length; i++) (bars[i] as HTMLElement).style.transform = `scaleY(${barOf(l[i - (bars.length - l.length)] ?? 0)})`;
  };
  const join = (base: string, words: string): string => [base, words].filter(Boolean).join(' ');
  const heardNow = (): string => [words.current.said, words.current.soon].filter(Boolean).join(' ');
  const begin = (): void => {
    if (h.current) return;
    setMenu(false);
    const base = draft.trim();
    words.current = { said: '', soon: '' }; levels.current = [];
    setHeard(words.current); setHearing(true); level(0);
    const hold = listen({
      hint, onLevel: level, onWords: (w) => { words.current = w; setHeard(w); },
      onMiss: (why) => { if (h.current?.hold !== hold) return; clearTimeout(h.current.cap); h.current = null; setHearing(false); setMic(why === 'down' ? 'ready' : why); setShake((n) => n + 1); },
      // Scribe closed it at its minute: what was heard stays, as ■ keeps it.
      onEnd: () => { if (h.current?.hold === hold) end('keep'); },
    });
    h.current = { base, hold, at: performance.now(), cap: window.setTimeout(() => end('keep'), HEAR_MAX_MS) };
  };
  /** ✕ drops what was heard, ■ keeps it in the line, ↑ sends the line with it (mic.ts ended). */
  const end = (how: MicEnd): void => {
    const now = h.current;
    if (!now) return;
    // ↑ where the microphone was, tapped twice: the second tap is the first's, not a send.
    if (how === 'send' && (performance.now() - now.at < START_MS || busy)) return;
    h.current = null; clearTimeout(now.cap);
    setHearing(false); level(0);
    setMic((m) => m === 'refused' || m === 'spent' ? 'ready' : m);
    if (how === 'cancel') { now.hold.cancel(); setDraft(now.base); return; }
    // The words go into the line at once; the settled ones replace them when they come, and ↑ waits for them.
    setDraft(ended('keep', now.base, heardNow()).draft);
    void now.hold.stop().then((text) => {
      const out = ended(how, now.base, text || heardNow());
      if (out.send !== null) { if (out.send || files.length) onSend(out.send, files); setDraft(''); setFiles([]); }
      else if (text) setDraft(out.draft);
    });
  };

  const ready = Boolean(draft.trim() || files.length);
  const send = (): void => {
    if (hearing || !ready || busy) return;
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
        {hearing
          ? <button className="icon tap drop" type="button" data-sound="none" aria-label="Cancel" onClick={() => end('cancel')}><Close /></button>
          : <button className="icon tap plus" type="button" aria-label="Add" aria-haspopup="menu" aria-expanded={menu} disabled={files.length >= MAX} onClick={() => setMenu((m) => !m)}><Plus /></button>}
        {hearing && <span className="wave" ref={wave} aria-hidden="true">{Array.from({ length: WAVE }, (_, i) => <i key={i} />)}</span>}
        <span className="typed">
          <input type="text" autoFocus={focus} enterKeyHint="send" aria-label={placeholder} placeholder={hearing ? '' : placeholder} value={draft} readOnly={hearing} onChange={(e) => setDraft(e.target.value)}
            onPaste={(e) => { const p = pasted(e.clipboardData); if (!p.files.length) return; if (!p.keepText) e.preventDefault(); void add(p.files); }} />
          {hearing && <span className="said" ref={line} aria-live="polite"><span>{join(draft.trim(), heard.said)}</span>{heard.soon && <span className="soon">{(heard.said || draft.trim() ? ' ' : '') + heard.soon}</span>}</span>}
        </span>
        {hearing ? <>
          <button className="icon tap halt" type="button" data-sound="none" aria-label="Stop" onClick={() => end('keep')}><Stop /></button>
          <button className="icon tap go" type="button" aria-label="Send now" disabled={busy} onClick={() => end('send')}><Up /></button>
        </> : !ready && mic !== 'none'
          ? <button key={shake} className="icon tap hear" type="button" data-sound="none" aria-label={mic === 'refused' ? 'Microphone off' : mic === 'spent' ? 'Speaking used up for today' : 'Speak'}
            data-miss={mic !== 'ready' ? mic : undefined} data-shake={shake ? '' : undefined} onContextMenu={(e) => e.preventDefault()} onClick={begin}><Mic /></button>
          : <button className="icon tap go" type="submit" aria-label="Send" disabled={!ready || busy}><Up /></button>}
      </div>
    </div>
    <input ref={pick.photos} hidden type="file" accept="image/*" multiple onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
    <input ref={pick.camera} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
    <input ref={pick.file} hidden type="file" accept="image/*,application/pdf,text/html,.html,.htm" multiple onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
  </form>;
}
