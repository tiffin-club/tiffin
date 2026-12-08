import { useEffect, useRef, useState, type JSX } from 'react';
import type { Attachment } from './api.js';
import { Camera, Clip, Close, Mic, Photo, Plug, Plus, Up } from './icons.js';

/** How many go with one line, the longest edge a photo is shrunk to (what a model reads), and the largest a file may be. */
const MAX = 3, EDGE = 1568, RAW = 3_600_000;

const b64 = (b: Blob): Promise<string> => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1] ?? '');
  r.onerror = () => no(r.error);
  r.readAsDataURL(b);
});

/** A photo shrunk and turned the right way up, as a JPEG; a PDF or a GIF as it is. Null when it cannot go. */
export async function prepare(f: File): Promise<Attachment | null> {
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
}
const Speech = (globalThis as { SpeechRecognition?: new () => Hearing; webkitSpeechRecognition?: new () => Hearing }).SpeechRecognition
  ?? (globalThis as { webkitSpeechRecognition?: new () => Hearing }).webkitSpeechRecognition;

/**
 * Where the person talks back: + for a photo, the camera, a file or an app; the words; then the microphone, which
 * becomes the send button once there is something to send. Speaking writes into the line as it is heard; nothing is
 * sent until the person sends it.
 */
export function Composer({ placeholder, busy, onSend, onApps, onRefuse }: {
  placeholder: string; busy: boolean;
  onSend: (text: string, files: Attachment[]) => void; onApps: () => void; onRefuse: (why: 'file' | 'mic') => void;
}): JSX.Element {
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState<Attachment[]>([]);
  const [menu, setMenu] = useState(false);
  const [hearing, setHearing] = useState(false);
  const rec = useRef<Hearing | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const pick = { photos: useRef<HTMLInputElement>(null), camera: useRef<HTMLInputElement>(null), file: useRef<HTMLInputElement>(null) };

  // The menu folds at a tap anywhere else, or Escape.
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent): void => { if (!form.current?.contains(e.target as Node)) setMenu(false); };
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); setMenu(false); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key, true); };
  }, [menu]);
  useEffect(() => () => rec.current?.stop(), []);

  const add = async (list: FileList | null): Promise<void> => {
    const room = MAX - files.length;
    const got = await Promise.all([...(list ?? [])].slice(0, room).map(prepare));
    const ok = got.filter((a): a is Attachment => a !== null);
    if (ok.length < got.length || (list?.length ?? 0) > room) onRefuse('file');
    if (ok.length) setFiles((f) => [...f, ...ok].slice(0, MAX));
  };
  const open = (which: keyof typeof pick): void => { setMenu(false); pick[which].current?.click(); };

  const hear = (): void => {
    if (hearing) { rec.current?.stop(); return; }
    if (!Speech) return;
    const r = new Speech();
    const base = draft.trim();
    r.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-US';
    r.interimResults = true;
    r.continuous = true;
    r.onresult = (e) => {
      let t = '';
      for (let i = 0; i < e.results.length; i++) t += e.results[i]![0]!.transcript;
      setDraft([base, t.trim()].filter(Boolean).join(' '));
    };
    r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') onRefuse('mic'); };
    r.onend = () => { setHearing(false); rec.current = null; };
    rec.current = r;
    try { r.start(); setHearing(true); } catch { rec.current = null; }
  };

  const ready = Boolean(draft.trim() || files.length);
  const send = (): void => {
    if (!ready || busy) return;
    rec.current?.stop();
    onSend(draft.trim(), files);
    setDraft(''); setFiles([]);
  };

  // The menu opens in place above the line, so the curtain grows to hold it, as it does with the talk.
  return <form className="col compose-wrap" ref={form} onSubmit={(e) => { e.preventDefault(); send(); }}>
    {menu && <div className="adds" role="menu" aria-label="Add">
      <button className="tap" type="button" role="menuitem" onClick={() => open('photos')}><Photo />Photos</button>
      <button className="tap" type="button" role="menuitem" onClick={() => open('camera')}><Camera />Camera</button>
      <button className="tap" type="button" role="menuitem" onClick={() => open('file')}><Clip />Files</button>
      <button className="tap" type="button" role="menuitem" onClick={() => { setMenu(false); onApps(); }}><Plug />Connected apps</button>
    </div>}
    <div className="compose">
      {files.length > 0 && <div className="attached">
        {files.map((f) => <span key={f.url} className="att">
          {f.type === 'application/pdf' ? <span className="doc"><Clip /><span>{f.name}</span></span> : <img src={f.url} alt={f.name} />}
          <button className="x tap" type="button" aria-label={'Remove ' + f.name} onClick={() => setFiles((fs) => fs.filter((x) => x !== f))}><Close /></button>
        </span>)}
      </div>}
      <div className="compose-row">
        <button className="icon tap plus" type="button" aria-label="Add" aria-haspopup="menu" aria-expanded={menu} disabled={files.length >= MAX} onClick={() => setMenu((m) => !m)}><Plus /></button>
        <input ref={field} type="text" enterKeyHint="send" aria-label={placeholder} placeholder={hearing ? 'Listening' : placeholder} value={draft} onChange={(e) => setDraft(e.target.value)} />
        {hearing || (!ready && Speech)
          ? <button className="icon tap hear" type="button" aria-label={hearing ? 'Stop listening' : 'Speak'} aria-pressed={hearing} onClick={hear}><Mic /></button>
          : <button className="icon tap go" type="submit" aria-label="Send" disabled={!ready || busy}><Up /></button>}
      </div>
    </div>
    <input ref={pick.photos} hidden type="file" accept="image/*" multiple onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
    <input ref={pick.camera} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
    <input ref={pick.file} hidden type="file" accept="image/*,application/pdf" multiple onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
  </form>;
}
