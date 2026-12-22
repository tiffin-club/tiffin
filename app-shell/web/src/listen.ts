import { AUDIO } from './listened.js';

/*
 * The journal's voice, played by the app and not by its page (spec §3-3-3): the page plays sandboxed with no origin and
 * cannot read the owner's audio route, so one <audio> in the app does, with the person's session and ranges. The lock
 * screen shows it and drives it (Media Session). Leaving Focus or covering the page pauses it; the screen locking does not.
 */
export type Rate = 1 | 1.25 | 1.5;
export type ListenState = { url: string | null; t: number; d: number; playing: boolean; rate: Rate; state: 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error' };

export const RATES: readonly Rate[] = [1, 1.25, 1.5];

let audio: HTMLAudioElement | null = null;
let st: ListenState = { url: null, t: 0, d: 0, playing: false, rate: 1, state: 'idle' };
const fns = new Set<() => void>();
const tell = (s: Partial<ListenState>): void => { st = { ...st, ...s }; for (const f of fns) f(); };

type Meta = { title: string; album?: string; artwork?: string };
function session(meta: Meta | null): void {
  const ms = (navigator as Navigator & { mediaSession?: MediaSession }).mediaSession;
  if (!ms) return;
  try {
    if (meta && typeof MediaMetadata !== 'undefined') ms.metadata = new MediaMetadata({ title: meta.title, artist: 'tiffin', album: meta.album ?? '', artwork: meta.artwork && /^data:image\/(jpeg|png|webp);base64,/.test(meta.artwork) ? [{ src: meta.artwork, sizes: '160x160', type: meta.artwork.slice(5, meta.artwork.indexOf(';')) }] : [] });
    ms.setActionHandler('play', () => { void listen.play(); });
    ms.setActionHandler('pause', () => listen.pause());
    ms.setActionHandler('seekbackward', () => listen.seek(st.t - 15));
    ms.setActionHandler('seekforward', () => listen.seek(st.t + 15));
    ms.setActionHandler('seekto', (d) => { if (typeof d.seekTime === 'number') listen.seek(d.seekTime); });
  } catch { /* a browser without part of it */ }
}
function position(): void {
  const ms = (navigator as Navigator & { mediaSession?: MediaSession }).mediaSession;
  try { if (ms?.setPositionState && audio && Number.isFinite(audio.duration)) ms.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: audio.playbackRate }); } catch { /* not there */ }
}

function element(): HTMLAudioElement {
  if (audio) return audio;
  const a = document.createElement('audio');
  a.preload = 'metadata'; a.setAttribute('playsinline', ''); a.hidden = true;
  a.addEventListener('timeupdate', () => { tell({ t: a.currentTime, d: Number.isFinite(a.duration) ? a.duration : st.d }); position(); });
  a.addEventListener('loadedmetadata', () => { tell({ d: a.duration }); position(); });
  a.addEventListener('playing', () => tell({ playing: true, state: 'playing' }));
  a.addEventListener('pause', () => tell({ playing: false, state: a.ended ? 'ended' : 'paused' }));
  a.addEventListener('ended', () => tell({ playing: false, state: 'ended' }));
  a.addEventListener('ratechange', () => position());
  a.addEventListener('error', () => tell({ playing: false, state: 'error' }));
  document.body.appendChild(a);
  return (audio = a);
}

export const listen = {
  /** Readies a recording: the journal's own route only, else nothing. */
  load(url: string, meta: Meta): boolean {
    if (!AUDIO.test(url)) return false;
    const a = element();
    if (st.url !== url) { a.src = url; tell({ url, t: 0, d: 0, playing: false, state: 'loading' }); }
    session(meta);
    return true;
  },
  async play(): Promise<void> { if (!audio || !st.url) return; audio.playbackRate = st.rate; await audio.play().catch(() => tell({ state: 'error' })); },
  pause(): void { audio?.pause(); },
  seek(t: number): void { if (audio && Number.isFinite(t)) audio.currentTime = Math.max(0, Math.min(t, Number.isFinite(audio.duration) ? audio.duration : t)); },
  setRate(r: number): void { const rate = RATES.find((x) => x === r) ?? 1; if (audio) audio.playbackRate = rate; tell({ rate }); position(); },
  /** The next rate in turn: 1, 1.25, 1.5, then 1 again. */
  nextRate(): Rate { return RATES[(RATES.indexOf(st.rate) + 1) % RATES.length]!; },
  stop(): void { if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); } tell({ url: null, t: 0, d: 0, playing: false, state: 'idle' }); },
  current(): ListenState { return st; },
  subscribe(fn: () => void): () => void { fns.add(fn); return () => { fns.delete(fn); }; },
};
