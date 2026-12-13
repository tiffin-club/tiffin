/*
 * Where a link a page asks for leads (ported from Campsite next/worker/wiring.ts and web/src/Outlink.tsx, owner 12-03:
 * "as much as possible experienced in-app"). A YouTube video, a YouTube playlist, Spotify, Apple Music and SoundCloud play in the
 * app's own player curtain; every other https link opens in the in-app browser; anything else goes nowhere.
 * Pure: no browser, no network, so tests hold it.
 */
export type Out =
  | { kind: 'video'; id: string; url: string; start?: number; embed?: boolean }
  /** A player that is only an address. `h` is its height in px where it is not the default. */
  | { kind: 'audio'; from: 'spotify' | 'apple' | 'youtube' | 'soundcloud'; src: string; url: string; h?: number }
  | { kind: 'link'; url: string };
export type Media = Exclude<Out, { kind: 'link' }>;

/** Seconds from a YouTube start parameter: "5564", "5564s" or "1h32m44s". */
export function secondsOf(raw: string | null): number | undefined {
  if (!raw) return undefined;
  if (/^\d+s?$/.test(raw)) return parseInt(raw, 10) || undefined;
  const m = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  const s = m ? (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + (+(m[3] ?? 0)) : 0;
  return s > 0 ? s : undefined;
}

export function outOf(raw: unknown): Out | null {
  let u: URL;
  try { u = new URL(String(raw ?? '')); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname.replace(/^(www|m)\./, '');
  const yt = host === 'youtube.com' || host === 'music.youtube.com';
  const id = yt ? (u.pathname === '/watch' ? u.searchParams.get('v') : u.pathname.match(/^\/(?:shorts|live)\/([\w-]{6,})/)?.[1]) : host === 'youtu.be' ? u.pathname.slice(1) : null;
  if (id && /^[\w-]{6,20}$/.test(id)) {
    const start = secondsOf(u.searchParams.get('t') ?? u.searchParams.get('start'));
    return { kind: 'video', id, url: u.toString(), ...(start ? { start } : {}) };
  }
  const list = yt && (u.pathname === '/playlist' || u.pathname === '/watch') ? u.searchParams.get('list') : null;
  if (list && /^[\w-]{10,64}$/.test(list)) return { kind: 'audio', from: 'youtube', src: `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`, url: u.toString() };
  const sp = host === 'open.spotify.com' ? u.pathname.match(/^\/(?:intl-[\w-]+\/)?(episode|show|track|album|playlist|artist)\/([A-Za-z0-9]{22})$/) : null;
  if (sp) return { kind: 'audio', from: 'spotify', src: `https://open.spotify.com/embed/${sp[1]}/${sp[2]}`, url: u.toString() };
  const ap = host === 'music.apple.com' ? u.pathname.match(/^\/[a-z]{2}\/(album|playlist|song|station)\/[^?#]+$/i) : null;
  if (ap) {
    const track = u.searchParams.get('i');
    const q = track && /^\d+$/.test(track) ? `?i=${track}` : '';
    return { kind: 'audio', from: 'apple', src: `https://embed.music.apple.com${u.pathname}${q}`, url: u.toString(), h: ap[1]!.toLowerCase() === 'song' || q ? 175 : 380 };
  }
  const sc = host === 'soundcloud.com' ? u.pathname.replace(/\/$/, '').match(/^\/([\w-]+)\/(?:sets\/([\w-]+)|([\w-]+))$/) : null;
  if (sc && !SC_NOT_PEOPLE.has(sc[1]!) && !SC_NOT_TRACKS.has(sc[3] ?? '')) {
    const page = `https://soundcloud.com/${sc[1]}/${sc[2] ? 'sets/' + sc[2] : sc[3]}`;
    return { kind: 'audio', from: 'soundcloud', src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(page)}`, url: u.toString(), h: sc[2] ? 450 : 166 };
  }
  return { kind: 'link', url: u.toString() };
}

/** SoundCloud's own pages, which are not a person, and a person's pages, which are not a track. */
const SC_NOT_PEOPLE = new Set(['discover', 'search', 'stream', 'you', 'upload', 'charts', 'pages', 'settings', 'messages', 'notifications', 'people', 'tags', 'signin', 'mobile', 'jobs', 'imprint', 'terms-of-use']);
const SC_NOT_TRACKS = new Set(['likes', 'reposts', 'tracks', 'albums', 'sets', 'popular-tracks', 'followers', 'following', 'comments', 'spotlight']);

/**
 * The player's address. YouTube starts muted, because a phone lets a frame start on its own only without sound; the app
 * unmutes it at once (Player.tsx). Its own full-screen button is off (fs=0): the app's turns the curtain sideways.
 */
export function playerSrc(o: Media, origin: string): string {
  const yt = `autoplay=1&mute=1&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(origin)}`;
  return o.kind === 'video'
    ? `https://www.youtube-nocookie.com/embed/${o.id}?${yt}&fs=0${o.start ? `&start=${o.start}` : ''}`
    : o.from === 'youtube' ? `${o.src}&${yt}`
    : o.from === 'soundcloud' ? `${o.src}&auto_play=true&visual=false&show_comments=false&hide_related=true` : o.src;
}

/** Where the episode is, from a player's own message: YouTube's info delivery, Spotify's playback update or SoundCloud's widget events. */
export function playtimeOf(origin: string, data: unknown): { t: number; playing: boolean } | null {
  if (origin === 'https://www.youtube-nocookie.com' && typeof data === 'string') {
    try {
      const m = JSON.parse(data) as { event?: string; info?: { currentTime?: number; playerState?: number } };
      const t = m.info?.currentTime;
      return m.event === 'infoDelivery' && typeof t === 'number' ? { t, playing: m.info?.playerState !== 2 } : null;
    } catch { return null; }
  }
  if (origin === 'https://w.soundcloud.com' && typeof data === 'string') {
    try {
      const m = JSON.parse(data) as { method?: string; value?: { currentPosition?: number } };
      const t = m.value?.currentPosition;
      return typeof t === 'number' && ['play', 'pause', 'finish', 'playProgress'].includes(m.method ?? '')
        ? { t: t / 1000, playing: m.method === 'play' || m.method === 'playProgress' } : null;
    } catch { return null; }
  }
  const m = data as { type?: string; payload?: { position?: number; isPaused?: boolean } } | null;
  if (origin === 'https://open.spotify.com' && m?.type === 'playback_update' && typeof m.payload?.position === 'number') {
    return { t: m.payload.position / 1000, playing: m.payload.isPaused !== true };
  }
  return null;
}

/** The hosts whose players the app frames (the shell's frame-src lists exactly these). */
export const PLAYER_HOSTS = ['https://www.youtube-nocookie.com', 'https://open.spotify.com', 'https://embed.music.apple.com', 'https://w.soundcloud.com'] as const;

/** How long the episode is, in seconds, from a player's own message: YouTube's info delivery tells it once, Spotify with every update. */
export function lengthOf(origin: string, data: unknown): number | null {
  if (origin === 'https://www.youtube-nocookie.com' && typeof data === 'string') {
    try {
      const d = (JSON.parse(data) as { event?: string; info?: { duration?: number } }).info?.duration;
      return typeof d === 'number' && d > 0 ? d : null;
    } catch { return null; }
  }
  const m = data as { type?: string; payload?: { duration?: number } } | null;
  if (origin === 'https://open.spotify.com' && m?.type === 'playback_update' && typeof m.payload?.duration === 'number' && m.payload.duration > 0) return m.payload.duration / 1000;
  return null;
}

/** A time as a player's clock shows it: 0:07, 4:05, 1:02:09. */
export function clockOf(s: number): string {
  const t = Math.max(0, Math.floor(Number.isFinite(s) ? s : 0)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), ss = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Where on the episode a point on the scrubber falls: x across a track from `left`, `width` wide, of an episode `d` seconds long. */
export function seekOf(x: number, left: number, width: number, d: number): number {
  if (!(width > 0) || !(d > 0)) return 0;
  return Math.min(d, Math.max(0, ((x - left) / width) * d));
}
