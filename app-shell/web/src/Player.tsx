import { useEffect, useLayoutEffect, useRef, useState, type JSX, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { outOf, playerSrc, playtimeOf, type Media } from './out.js';
import { backCloses, OUT } from './opener.js';
import { Close } from './icons.js';
import { FALL, hem, LIFT, swell, type Shape } from './cloth-shape.js';
import { cloth, clothLit, screenNow, tween, type Hung } from './cloth.js';
import { cornerOf, DOUBLE_MS, hangs, isDouble, pulledTo, small, stillPress, tuckOf, whole, type Corner, type Place, type Rect, type Side } from './mini.js';

/*
 * Links out of a page (ported from Campsite next/web/src/Outlink.tsx, as its PRs #96–#353 left it). A page runs
 * sandboxed with no popups, so its bridge asks the app: postMessage({tiffin:'open', url}), only for a person's tap.
 *   - A YouTube video, a playlist, Spotify, Apple Music and SoundCloud play in the app's own player. It comes down from the
 *     top on the cloth (cloth.ts), lit by the work under it, and the whole app steps down under its hem, still in use. It plays at once:
 *     the person tapped to watch, so the frame is there at the tap, not after asking whether it may play elsewhere. It
 *     keeps playing from page to page. A press on the page under it closes it (owner 2026-12-26: "고유 페이지를 누르면은 … 커튼이 다시
 *     위로 닫히면서"), as do a pull up on it, Escape and the system's back: the cloth goes up, the app rising with
 *     it, and what plays draws together into a small window and goes on playing (owner 2026-12-20: "유튜브 앱인앱"). That press does nothing else;
 *     a drag or a scroll of the page stays the page's (the bridge's 'under').
 *   - The small window goes to whichever corner it is let go near, and a tap brings the curtain back. The ✕ at its top right ends it
 *     (owner 12-26). Slid to a side it is not ended but tucked away there, a sliver of it in sight, playing on, sound and all; a
 *     press or a pull brings it back.
 *   - A YouTube address's start (&t=) is where it starts. Media streams from its owner; tiffin keeps none.
 *   - Full screen is sideways, as in YouTube's own app. An iPhone's own full screen stays upright under the
 *     rotation lock, so YouTube's button is off (fs=0) and the app's, in the same corner, turns the curtain sideways.
 *   - Every other https link opens at once in the in-app browser (on a home-screen app, window.open is the system's
 *     in-app browser), from a page or from the talk alike. Only when a browser holds it back does a sheet name where it goes.
 * Only messages from the app's own frames count, and only https addresses.
 */

const NAME = { video: 'YouTube', youtube: 'YouTube', spotify: 'Spotify', apple: 'Apple Music', soundcloud: 'SoundCloud' } as const;
const CORNER_MS = 3000;
const ROW = '.edge[data-side="top"]';
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

type Lockable = ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void };

/** A command to a YouTube player through its iframe API. */
function yt(w: Window, func: string): void {
  const m = func === 'listening' ? { event: 'listening', id: 1, channel: 'widget' } : { event: 'command', func, args: [] };
  w.postMessage(JSON.stringify(m), 'https://www.youtube-nocookie.com');
}

/** A command to a SoundCloud widget through its widget API. */
function sc(w: Window, method: string, value?: string): void {
  w.postMessage(JSON.stringify(value ? { method, value } : { method }), 'https://w.soundcloud.com');
}

/** Listens for pages asking to open something: plays it in the player curtain, or opens the in-app browser. */
/** Its curtain, or its link's sheet, lies over whatever is on screen: Escape is its own (docs/INTERACTION_SPEC.md §1.1). */
export const playerUp = (): boolean => document.body.hasAttribute('data-player-open') || document.querySelector('.out') !== null;

export function Player({ onUp }: { /** It lies over the screen, or no more. */ onUp?: (up: boolean) => void } = {}): JSX.Element | null {
  const [media, setMedia] = useState<Media | null>(null);
  const [link, setLink] = useState<string | null>(null);
  // mini: the small window floating over the app; corner: where it stands; tuck: put away at that corner's side.
  const [mini, setMini] = useState(false), [corner2, setCorner2] = useState<Corner>('tr'), [wide, setWide] = useState(false);
  const [tuck, setTuck] = useState(false);
  const lastTap = useRef(0), tapT = useRef<number | undefined>(undefined);
  const carry = useRef<{ from: Rect; x: number; y: number; moved: boolean; pts: [number, number][] } | null>(null);
  const [full, setFull] = useState(false), [paused, setPaused] = useState(false), [corner, setCorner] = useState(false);
  const asker = useRef<Window | null>(null), player = useRef<HTMLIFrameElement | null>(null);
  const curtain = useRef<HTMLDivElement | null>(null), cornerT = useRef<number | undefined>(undefined);
  /** The finger that came down on the ✕ carried the window: its lift is no press of the ✕. */
  const carried = useRef(false);
  const of = useRef(0), unmuted = useRef(0), rescued = useRef(false);
  const upRef = useRef(false), hung = useRef<Hung | null>(null), box = useRef<Rect>([0, 0, 0, 0, 0, 0]), going = useRef<(() => void) | null>(null), tall = useRef(152), keys = useRef(0), one = useRef(0), foot = useRef<HTMLDivElement>(null);
  /** Where it stands is worked out from this, whatever has been drawn. */
  const at = useRef({ mini, corner: corner2, wide, tuck, full: false }); at.current = { ...at.current, mini, corner: corner2, wide, tuck };

  const place = (): Place => ({ W: innerWidth, H: innerHeight, on: screenNow(), big: innerWidth >= 1200 && screenNow() === 'side', safe: cloth().safe, keys: keys.current });
  const kind = (): 'film' | 'song' => (hung.current?.kind === 'song' ? 'song' : 'film');
  const stand = (): Rect => (at.current.full ? whole(place()) : at.current.mini ? small(place(), kind(), Math.min(80, tall.current), at.current) : hangs(place(), kind(), tall.current).r);
  /** Puts it there. `as` is the size its frame is laid out at: on its way it is laid out once, at the larger of the two ends, and only drawn smaller. */
  const put = (r: Rect, as: [number, number] = [r[2], r[3]]): void => {
    const el = curtain.current, k = r[2] / as[0]; box.current = r; if (!el) return;
    el.style.width = `${as[0]}px`; el.style.height = `${as[1]}px`; el.style.transform = `translate(${r[0] + (r[2] - as[0]) / 2}px, ${r[1] + (r[3] - as[1]) / 2}px)${r[4] ? ` rotate(${r[4]}deg)` : ''}${k === 1 && r[3] === as[1] ? '' : ` scale(${k}, ${r[3] / as[1]})`}`; el.style.setProperty('--r-put', `${r[5] / k}px`);
  };
  const clip = (to: string): void => { const e = curtain.current?.firstElementChild as HTMLElement | null; if (e) e.style.clipPath = to; };
  /** It goes to another place by itself, growing or shrinking all the way. */
  const way = (to: Rect, ms: number): void => {
    going.current?.(); clip(''); const a = box.current, as: [number, number] = to[2] * to[3] > a[2] * a[3] ? [to[2], to[3]] : [a[2], a[3]];
    let over = false; const stop = tween(ms, (k) => { const e = swell(k); put(to.map((q, i) => a[i]! + (q - a[i]!) * e) as Rect, as); }, () => { over = true; going.current = null; put(to); });
    going.current = over ? null : stop;
  };
  /** While it hangs on the cloth it goes with it, and ends where the hem ends. */
  const hang = (h: number, o: Shape): void => {
    if (at.current.mini || at.current.full || going.current) return;
    const { r, H } = hangs(place(), kind(), tall.current), dy = h - H, [x, y, w, t] = r; put([x, y + dy, w, t, 0, r[5]]);
    if (kind() !== 'film' || (Math.abs(dy) < .5 && o.S < .05) || y + dy + t < o.H - o.B - o.S - 2) { clip(''); return; }
    const l = ['0 0', `${w}px 0`]; for (let i = 40; i >= 0; i--) { const q = i / 40 * w; l.push(`${q}px ${Math.max(0, hem((x + q) / innerWidth * 2 - 1, o) - y - dy)}px`); } clip(`polygon(${l.join(',')})`);
  };
  /** Closes the curtain: the cloth goes up, the app rising with it, and what plays draws together into the small window. `taken`: something else hangs on the cloth now. */
  const lift = (taken = false): void => {
    if (at.current.mini || !hung.current) return;
    at.current.mini = true; at.current.full = false; setFull(false); setMini(true); if (!taken) cloth().drop(hung.current, LIFT); way(stand(), 480);
  };
  /** Down on the cloth: from above, or grown back out of the small window. */
  const lower = (from: 'above' | 'small'): void => {
    const u = hung.current; if (!u) return; clothLit(); at.current.mini = at.current.tuck = at.current.wide = false; setMini(false); setTuck(false); setWide(false);
    if (from === 'above') { going.current?.(); going.current = null; const { r, H } = hangs(place(), kind(), tall.current); put([r[0], r[1] - H + Math.min(cloth().now === u ? cloth().h : 0, H), r[2], r[3], 0, r[5]]); } else way(stand(), FALL);
    cloth().take(u);
  };
  /** The small window goes to where it stands now. */
  const settle = (change: Partial<{ corner: Corner; wide: boolean; tuck: boolean }>, ms = 320): void => {
    Object.assign(at.current, change); setCorner2(at.current.corner); setWide(at.current.wide); setTuck(at.current.tuck); way(stand(), ms);
  };

  const flash = (): void => { setCorner(true); clearTimeout(cornerT.current); cornerT.current = window.setTimeout(() => setCorner(false), CORNER_MS); };
  const goFull = (): void => {
    if (at.current.full) return;
    at.current.full = true; setFull(true); flash(); way(stand(), 480);
    // The whole page has the screen, not the film alone: what is round the film stays there to be left by.
    const el = document.documentElement as (HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    const ask = el?.requestFullscreen ?? el?.webkitRequestFullscreen;
    if (!ask) return;   // an iPhone: the curtain is turned sideways by CSS instead
    void (async () => { try { await ask.call(el); await (screen.orientation as Lockable | undefined)?.lock?.('landscape'); } catch { /* refused: CSS turns it */ } })();
  };
  const leaveFull = (): void => {
    at.current.full = false; setFull(false); flash(); way(stand(), 440);
    try { (screen.orientation as Lockable | undefined)?.unlock?.(); } catch { /* not lockable */ }
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  };

  /** Between the cloth and the whole screen, as far as it is pulled; the dark comes with it. */
  const dark = useRef<HTMLDivElement>(null), part = (k: number): void => {
    const a = hangs(place(), kind(), tall.current).r, b = whole(place()); put(a.map((q, i) => q + (b[i]! - q) * k) as Rect, [b[2], b[3]]); if (dark.current) dark.current.style.opacity = String(k);
  };
  const goes = (to: ReturnType<typeof pulledTo>): boolean => { if (dark.current) dark.current.style.opacity = ''; if (to === 'full') goFull(); else if (to === 'small') lift(); else if (to === 'down') leaveFull(); return to !== null; };
  /** A film pulled further down has the whole screen; pushed up it goes into its small window (cloth.ts). */
  const more: NonNullable<Hung['more']> = { pull: (d) => { if (d > 0) { going.current?.(); going.current = null; clip(''); part(Math.min(1, d / 260)); } else if (dark.current?.style.opacity) { dark.current.style.opacity = ''; put(stand()); } }, let: (d, v) => { const to = pulledTo(d, v, false); if (!goes(to)) way(stand(), 300); return to !== null; } };
  // Over the whole screen, what is round the film is where a finger or a wheel leaves it by.
  useEffect(() => {
    const e = dark.current; if (!e || !full) return; let q: { x: number; y: number; on: boolean; d: number; l: [number, number][] } | null = null;
    const along = (x: PointerEvent): number => (whole(place())[4] ? -(x.clientX - q!.x) : x.clientY - q!.y);
    const down = (x: PointerEvent): void => { if (x.isPrimary && !x.button) { q = { x: x.clientX, y: x.clientY, on: false, d: 0, l: [] }; e.setPointerCapture(x.pointerId); } };
    const move = (x: PointerEvent): void => { if (!q) return; const d = along(x); if (!q.on) { if (Math.abs(d) < 8) return; q.on = true; going.current?.(); going.current = null; clip(''); } q.d = d; q.l.push([x.timeStamp, d]); while (q.l.length > 2 && x.timeStamp - q.l[0]![0] > 90) q.l.shift(); part(1 - Math.min(1, Math.abs(d) / 260)); };
    const up = (x: PointerEvent): void => { const o = q; q = null; if (!o?.on) return; const a = o.l[0]!, b = o.l.at(-1)!, v = x.timeStamp - b[0] > 160 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]) * 1000; if (!goes(x.type === 'pointerup' ? pulledTo(o.d, v, true) : null)) way(stand(), 300); };
    e.addEventListener('pointerdown', down); e.addEventListener('pointermove', move); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
    return () => { e.removeEventListener('pointerdown', down); e.removeEventListener('pointermove', move); e.removeEventListener('pointerup', up); e.removeEventListener('pointercancel', up); };
  }, [full]);
  // A wheel over the cloth or the dark goes the same way.
  useEffect(() => {
    if (!media) return; let sum = 0, last = 0;
    const wheel = (e: WheelEvent): void => {
      if (at.current.mini || e.ctrlKey || !(e.target instanceof Element) || !e.target.closest('.cloth, .pcurtain, .pc-dark')) return; e.preventDefault();
      if (e.timeStamp - last > 160) sum = 0; last = e.timeStamp; if (sum === Infinity) return; sum += e.deltaY; if (Math.abs(sum) <= 40) return;
      const up = sum > 0; sum = Infinity; if (at.current.full) goes('down'); else if (up) goes('small'); else if (kind() === 'film') goes('full');
    };
    addEventListener('wheel', wheel, { passive: false }); return () => removeEventListener('wheel', wheel);
  }, [media]);

  // The browser's own way out of full screen brings the curtain back too.
  useEffect(() => {
    const left = (): void => { if (!document.fullscreenElement && at.current.full) leaveFull(); else if (at.current.full) put(stand()); };
    document.addEventListener('fullscreenchange', left); return () => document.removeEventListener('fullscreenchange', left);
  }, []);
  // A touch on the video goes into YouTube's frame; the app sees only its own window losing focus. That shows the
  // corner, as YouTube shows its controls, and focus comes back so the next touch is seen too.
  useEffect(() => {
    if (!media) return;
    const touched = (): void => { setTimeout(() => {
      if (player.current && document.activeElement === player.current) { flash(); player.current.blur(); window.focus(); }
    }, 0); };
    addEventListener('blur', touched); return () => removeEventListener('blur', touched);
  }, [media]);
  useEffect(() => { if (!media) { at.current.full = false; setFull(false); setPaused(false); setWide(false); setTuck(false); } rescued.current = false; unmuted.current = 0; }, [media]);
  useEffect(() => () => clearTimeout(tapT.current), []);
  useEffect(() => { document.body.toggleAttribute('data-player-full', full); }, [full]);
  useEffect(() => {
    // Where an address goes, whoever asked: a page's frame (which then hears the player's time) or the app (src/opener.ts).
    const route = (url: unknown, from: Window | null): void => {
      const o = outOf(url); if (!o) return;
      if (o.kind === 'link') {
        const w = window.open(o.url, '_blank');
        if (w) { try { w.opener = null; } catch { /* other origin */ } return; }
        setLink(o.url); return;
      }
      asker.current = from; one.current++;
      if (o.kind === 'audio') { setMedia({ ...o }); return; }
      // It plays at once; whether its owner lets it play elsewhere is asked beside it, and a no hands it over to YouTube.
      setMedia({ ...o, embed: undefined });
      const mine = (cur: Media | null): boolean => cur?.kind === 'video' && cur.id === o.id;
      void fetch(`/api/youtube/${o.id}`).then((r) => r.json() as Promise<{ embeddable?: boolean }>)
        .then((j) => setMedia((cur) => (mine(cur) ? { ...o, embed: j.embeddable === true } : cur)))
        .catch(() => setMedia((cur) => (mine(cur) ? { ...o, embed: false } : cur)));
    };
    const heard = (e: MessageEvent): void => {
      const m = e.data as { tiffin?: string; url?: unknown } | null;
      if (!m || !e.source || !['open', 'under', 'ready'].includes(m.tiffin ?? '')) return;
      if (![...document.querySelectorAll('iframe')].some((f) => f.contentWindow === e.source && f !== player.current)) return;
      if (m.tiffin === 'open') route(m.url, e.source as Window);
      else if (upRef.current) { if (m.tiffin === 'under') lift(); else (e.source as Window).postMessage({ tiffin: 'under', on: true }, '*'); }
    };
    const asked = (e: Event): void => route((e as CustomEvent<unknown>).detail, null);
    // The player's time goes to the page that asked for it, and only to that one.
    const played = (e: MessageEvent): void => {
      if (!player.current || e.source !== player.current.contentWindow) return;
      const now = playtimeOf(e.origin, e.data);
      if (now) { setPaused(!now.playing); if (now.of) of.current = now.of; if (of.current) curtain.current?.style.setProperty('--q', String(Math.min(1, now.t / of.current))); }
      // the phone paused it for being unmuted without a tap: on it goes, muted, once
      if (now && !now.playing && !rescued.current && Date.now() - unmuted.current < 1500 && player.current.contentWindow) {
        rescued.current = true; yt(player.current.contentWindow, 'mute'); yt(player.current.contentWindow, 'playVideo');
      }
      if (now && media) asker.current?.postMessage({ tiffin: 'playtime', url: media.url, t: now.t, playing: now.playing }, '*');
    };
    addEventListener('message', heard); addEventListener('message', played); addEventListener(OUT, asked);
    return () => { removeEventListener('message', heard); removeEventListener('message', played); removeEventListener(OUT, asked); };
  }, [media]);
  const up_ = Boolean(media) && !mini, open = up_ || Boolean(link);
  upRef.current = up_;
  useEffect(() => { onUp?.(open); }, [open]);
  useEffect(() => { document.body.toggleAttribute('data-player', Boolean(media)); document.body.toggleAttribute('data-player-open', up_); }, [media, up_]);
  // What plays now hangs on the cloth and comes down with it. The same one asked for again comes back down as it is, playing on.
  const playing = media && (media.kind === 'audio' ? media.from + media.src : media.id + (media.start ?? '')), refused = media?.kind === 'video' && media.embed === false, asked = one.current;
  const held = useRef('');
  useLayoutEffect(() => {
    if (!media || !playing) return;
    const same = held.current === playing, was = hung.current; held.current = playing; tall.current = media.kind === 'audio' ? media.h ?? 152 : 72; if (!same) of.current = 0;
    hung.current = was ?? { kind: 'film', height: () => hangs(place(), kind(), tall.current).H, lay: hang, away: (why) => lift(why === 'taken') };
    hung.current.kind = media.kind === 'audio' || refused ? 'song' : 'film'; hung.current.more = hung.current.kind === 'film' ? more : undefined;
    lower(same && at.current.mini ? 'small' : 'above');
  }, [playing, asked, refused]);
  useEffect(() => { if (foot.current) cloth().pullBy(foot.current); }, [media && !mini && !full]);
  // The app's row over a work (rowed.ts) stands right under the hem: a pull on its own room is the curtain's as well, and a press, below.
  useEffect(() => { if (up_) document.querySelectorAll<HTMLElement>(ROW).forEach((e) => cloth().pullBy(e)); }, [up_]);
  // Another size of screen, or the keyboard come up over it: it stands where it would have there.
  useEffect(() => {
    if (!media) return;
    const fit = (): void => { const v = window.visualViewport, k = v ? innerHeight - v.height : 0; keys.current = k > 120 ? k : 0; if (keys.current && !at.current.mini && !at.current.full) { lift(); return; } going.current?.(); going.current = null; put(stand()); };
    addEventListener('resize', fit); window.visualViewport?.addEventListener('resize', fit);
    return () => { removeEventListener('resize', fit); window.visualViewport?.removeEventListener('resize', fit); };
  }, [media]);
  useEffect(() => () => { going.current?.(); if (hung.current) cloth().drop(hung.current, 1); }, []);
  // The pages under it are told, each as it comes too ('ready', above): a still press on one is then the curtain's (the bridge's 'under').
  useEffect(() => { document.querySelectorAll<HTMLIFrameElement>('.app iframe').forEach((f) => f.contentWindow?.postMessage({ tiffin: 'under', on: up_ }, '*')); }, [up_]);
  // Out of Focus the works are the app's own buttons: a still press on one closes the curtain as well, and opens nothing.
  useEffect(() => {
    if (!media) return;
    let at: PointerEvent | null = null, spent = false;
    const down = (e: PointerEvent): void => { spent = false; at = upRef.current && e.isPrimary && e.target instanceof Element && e.target.closest(`.cube, ${ROW}`) ? e : null; };
    const letUp = (e: PointerEvent): void => {
      const a = at; at = null;
      if (!a || !stillPress(e.timeStamp - a.timeStamp, e.clientX - a.clientX, e.clientY - a.clientY)) return;
      spent = true; e.stopPropagation();
      e.target?.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: true }));
      lift();
    };
    const click = (e: MouseEvent): void => { if (spent) { spent = false; e.stopPropagation(); e.preventDefault(); } };
    addEventListener('pointerdown', down, true); addEventListener('pointerup', letUp, true); addEventListener('click', click, true);
    return () => { removeEventListener('pointerdown', down, true); removeEventListener('pointerup', letUp, true); removeEventListener('click', click, true); };
  }, [media]);
  // The system's back (a phone's gesture or button) closes the sheet, then lifts the player away (src/opener.ts).
  useEffect(() => (link ? backCloses(() => setLink(null)) : undefined), [link]);
  useEffect(() => (up_ ? backCloses(() => lift()) : undefined), [up_]);
  useEffect(() => {
    if (!media && !link) return;
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { if (link || up_) e.preventDefault(); if (link) setLink(null); else if (!up_) return; else if (full) leaveFull(); else lift(); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [media, link, full, up_]);

  const sheet = link && createPortal(<div className="out" role="dialog" aria-label="Link">
    <button className="out-veil" type="button" aria-label="Close" onClick={() => setLink(null)} />
    <div className="out-link"><span>{new URL(link).hostname.replace(/^www\./, '')}</span>
      <a href={link} target="_blank" rel="noopener noreferrer" onClick={() => setLink(null)}>Open
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg></a></div>
  </div>, document.body);
  if (!media) return sheet || null;

  const name = media.kind === 'video' ? NAME.video : NAME[media.from];
  const shown = media.kind === 'audio' || media.embed !== false;
  // The person tapped to watch, so it plays at once: YouTube by its own autoplay and a playVideo command,
  // then unmuted; Spotify and SoundCloud by their embeds' play commands. Where the phone answers the unmute by pausing, it plays on muted.
  const started = (): void => {
    const w = player.current?.contentWindow; if (!w) return;
    if (media.kind === 'video' || media.from === 'youtube') {
      yt(w, 'listening'); yt(w, 'playVideo');
      for (const ms of [250, 900]) setTimeout(() => { const f = player.current?.contentWindow; if (f) { unmuted.current = Date.now(); yt(f, 'unMute'); } }, ms);
      if (media.kind === 'video') flash();
    } else if (media.from === 'soundcloud') for (const ms of [300, 1200]) setTimeout(() => {
      const f = player.current?.contentWindow; if (!f) return;
      for (const ev of ['play', 'pause', 'finish', 'playProgress']) sc(f, 'addEventListener', ev);
      sc(f, 'play');
    }, ms);
    else if (media.from === 'spotify') for (const ms of [300, 1200]) setTimeout(() => player.current?.contentWindow?.postMessage({ command: 'play' }, 'https://open.spotify.com'), ms);
  };
  /** The ✕: it draws in on itself and is gone, and the media with it. */
  const end = (): void => {
    if (carried.current) return;
    const a = calm() ? undefined : curtain.current?.animate?.([{ scale: '1', opacity: 1 }, { scale: '.9', opacity: 0 }], { duration: 160, easing: 'ease', fill: 'forwards' });
    window.setTimeout(() => { a?.cancel(); setMedia((cur) => (cur === media ? null : cur)); at.current.mini = false; setMini(false); hung.current = null; held.current = ''; }, a ? 160 : 0);
  };
  // The small window: carried by the finger, let go near a corner it goes there; slid to a side it is tucked away there, and a tap or
  // a pull brings it out; out, a tap grows it back and a double tap turns it wide (the phone's width) or back.
  const hold = (e: RPointerEvent): void => { going.current?.(); going.current = null; put(box.current); carried.current = false; carry.current = { from: box.current, x: e.clientX, y: e.clientY, moved: false, pts: [[e.timeStamp, e.clientX]] }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); };
  const carryOn = (e: RPointerEvent): void => {
    const c = carry.current; if (!c) return;
    const x = e.clientX - c.x, y = e.clientY - c.y;
    c.pts.push([e.timeStamp, e.clientX]); while (c.pts.length > 2 && e.timeStamp - c.pts[0]![0] > 100) c.pts.shift();
    if (!c.moved && Math.hypot(x, y) < 8) return;
    c.moved = carried.current = true; put([c.from[0] + x, c.from[1] + y, c.from[2], c.from[3], 0, c.from[5]]);
  };
  const letGo = (e: RPointerEvent): void => {
    const c = carry.current; carry.current = null; if (!c) return;
    if (e.type === 'pointercancel') { settle({}); return; }
    if (!c.moved) {
      if (e.currentTarget.classList.contains('pc-end')) return;   // its click ends it
      if (tuck) { settle({ tuck: false }, 360); return; }
      const now = Date.now();
      if (isDouble(lastTap.current, now)) { clearTimeout(tapT.current); lastTap.current = 0; if (kind() === 'song') lower('small'); else settle({ wide: !at.current.wide }); return; }
      lastTap.current = now; clearTimeout(tapT.current);
      tapT.current = window.setTimeout(() => { lastTap.current = 0; if (at.current.mini) lower('small'); }, DOUBLE_MS);
      return;
    }
    const [x, y, w, h] = box.current, a = c.pts[0]!, b = c.pts[c.pts.length - 1]!, v = e.timeStamp - b[0] > 160 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]);
    const side = tuckOf({ left: x, right: x + w, width: w }, innerWidth, v, tuck ? { side: corner2[1] as Side, dx: e.clientX - c.x } : null);
    const to = cornerOf(x + w / 2, y + h / 2, innerWidth, innerHeight);
    settle(side ? { corner: `${to[0]}${side}` as Corner, tuck: true, wide: false } : { corner: to, tuck: false }, side ? 360 : 320);
  };
  const keyed = (e: RKeyboardEvent): void => {
    const [v, s] = corner2, side = { ArrowLeft: 'l', ArrowRight: 'r' }[e.key], end_ = { ArrowUp: 't', ArrowDown: 'b' }[e.key];
    if (e.key === 'Enter' || e.key === ' ') { if (tuck) settle({ tuck: false }, 360); else lower('small'); }
    // Toward the side it stands at, it is put away there; put away, any of them brings it out.
    else if (side || end_) settle(tuck ? { tuck: false } : side === s ? { tuck: true, wide: false } : { corner: `${end_ ?? v}${side ?? s}` as Corner });
    else if ((e.key === 'w' || e.key === 'W') && !tuck && kind() === 'film') settle({ wide: !wide });
    else return;
    e.preventDefault(); e.stopPropagation();
  };
  return <>{sheet}{createPortal(<>
    <div className="pc-dark" data-on={full || undefined} aria-hidden="true" ref={dark} />
    <div className="pcurtain" role="region" aria-label={`${name} player`} data-kind={media.kind === 'video' ? 'video' : media.from} data-mini={mini} data-wide={wide} data-tuck={mini && tuck} data-corner={corner2} data-full={full} ref={curtain}>
      <div className="pc-stage">
        {shown && <div className="pc-frame">
          <iframe ref={player} src={playerSrc(media, location.origin)} title={name} onLoad={started} referrerPolicy="strict-origin-when-cross-origin"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowFullScreen />
          {media.kind === 'video' && !mini && <button className="pc-full" type="button" data-shown={corner || paused}
            aria-label={full ? 'Back to the player' : 'Full screen'} onClick={full ? leaveFull : goFull}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}</svg></button>}</div>}
        {media.kind === 'video' && media.embed === false && <a className="pc-out" href={media.url} target="_blank" rel="noopener noreferrer" onClick={() => setMedia(null)}>Watch on YouTube</a>}
      </div>
      {!mini && !full && <div className="pc-pull" aria-hidden="true" ref={foot} onClick={() => lift()} />}
      {mini && <>
        <i className="pc-line" aria-hidden="true" />
        <i className="pc-back" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={corner2[1] === 'r' ? 'M14 6l-6 6 6 6' : 'M10 6l6 6-6 6'} /></svg></i>
        <button className="pc-hit" type="button" aria-label={tuck ? `Bring the ${name} player back` : `Show the ${name} player`} onPointerDown={hold} onPointerMove={carryOn} onPointerUp={letGo} onPointerCancel={letGo}
          aria-keyshortcuts="W ArrowLeft ArrowRight ArrowUp ArrowDown" onKeyDown={keyed} />
        <button className="pc-end tap" type="button" aria-label={`Close the ${name} player`} tabIndex={tuck ? -1 : 0} onPointerDown={hold} onPointerMove={carryOn} onPointerUp={letGo} onPointerCancel={letGo} onClick={end}><i><Close /></i></button>
      </>}
    </div>
  </>, document.body)}</>;
}
