import { useEffect, useLayoutEffect, useRef, useState, type JSX, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { outOf, playerSrc, playtimeOf, type Media } from './out.js';
import { backCloses, OUT } from './opener.js';
import { Close } from './icons.js';
import { cornerOf, DOUBLE_MS, footShrinks, isDouble, LIFT_MS, OUT_AT, stillPress, tuckOf, type Corner, type Side } from './mini.js';

/*
 * Links out of a page (ported from Campsite next/web/src/Outlink.tsx, as its PRs #96–#353 left it). A page runs
 * sandboxed with no popups, so its bridge asks the app: postMessage({tiffin:'open', url}), only for a person's tap.
 *   - A YouTube video, a playlist, Spotify, Apple Music and SoundCloud play in the app's own player curtain. It comes down from the
 *     top, full width with no bezel and no grip, and the whole app steps down under it, still in use. It plays at once:
 *     the person tapped to watch, so the frame is there at the tap, not after asking whether it may play elsewhere. It
 *     keeps playing from page to page. A press on the page under it closes it (owner 2026-12-26: "고유 페이지를 누르면은 … 커튼이 다시
 *     위로 닫히면서"), as do a pull up on it, Escape and the system's back: it goes up through the edge it came from, the app rising with
 *     it, and a small window comes out there and goes on playing (owner 2026-12-20: "유튜브 앱인앱"). That press does nothing else;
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
const EASE = 'cubic-bezier(.22, 1, .36, 1)', GLIDE = 'cubic-bezier(.32, .72, 0, 1)';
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
  // mini: the small window floating over the app; corner: where it stands; tuck: put away at that corner's side; move: the finger
  // carrying it, in pixels; lifting: the curtain on its way up, the small window not out yet.
  const [mini, setMini] = useState(false), [corner2, setCorner2] = useState<Corner>('tr'), [wide, setWide] = useState(false);
  const [tuck, setTuck] = useState(false), [lifting, setLifting] = useState(false);
  const lastTap = useRef(0), tapT = useRef<number | undefined>(undefined);
  const [drag, setDrag] = useState(0), [move2, setMove2] = useState<{ x: number; y: number } | null>(null);
  const carry = useRef<{ x: number; y: number; moved: boolean; pts: [number, number][] } | null>(null), flipFrom = useRef<{ x: number; y: number } | null>(null);
  const [full, setFull] = useState(false), [paused, setPaused] = useState(false), [corner, setCorner] = useState(false);
  const asker = useRef<Window | null>(null), player = useRef<HTMLIFrameElement | null>(null);
  const pull = useRef<{ y: number; dy: number; moved: boolean; pts: [number, number][] } | null>(null);
  const curtain = useRef<HTMLDivElement | null>(null), cornerT = useRef<number | undefined>(undefined);
  /** The finger that came down on the ✕ carried the window: its lift is no press of the ✕. */
  const carried = useRef(false);
  const unmuted = useRef(0), rescued = useRef(false);
  const rise = useRef<{ a: Animation; t: number } | null>(null), upRef = useRef(false);

  /** Closes the curtain: up through the edge it came from, the app rising with it as one piece (styles.css), then out comes the small window. */
  const lift = (): void => {
    const el = curtain.current; if (!el || el.dataset.mini === 'true' || rise.current) return;
    if (el.dataset.full === 'true' || calm() || !el.animate) { setFull(false); setMini(true); return; }
    const from = getComputedStyle(el).translate;
    rise.current = { a: el.animate([{ translate: from && from !== 'none' ? from : '0 0' }, { translate: '0 -100%' }], { duration: LIFT_MS, easing: EASE, fill: 'forwards' }),
      t: window.setTimeout(() => { setMini(true); setLifting(false); }, OUT_AT) };
    setLifting(true);
  };
  // Up, or called back down by another clip: the way up is over, in the same draw as what follows it.
  useLayoutEffect(() => { if (!lifting && rise.current) { clearTimeout(rise.current.t); rise.current.a.cancel(); rise.current = null; } }, [lifting]);
  useEffect(() => () => clearTimeout(rise.current?.t), []);

  const flash = (): void => { setCorner(true); clearTimeout(cornerT.current); cornerT.current = window.setTimeout(() => setCorner(false), CORNER_MS); };
  const goFull = (): void => {
    setFull(true); flash();
    const el = curtain.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    const ask = el?.requestFullscreen ?? el?.webkitRequestFullscreen;
    if (!el || !ask) return;   // an iPhone: the curtain is turned sideways by CSS instead
    void (async () => { try { await ask.call(el); await (screen.orientation as Lockable | undefined)?.lock?.('landscape'); } catch { /* refused: CSS turns it */ } })();
  };
  const leaveFull = (): void => {
    setFull(false); flash();
    try { (screen.orientation as Lockable | undefined)?.unlock?.(); } catch { /* not lockable */ }
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  };

  // The browser's own way out of full screen brings the curtain back too.
  useEffect(() => {
    const left = (): void => { if (!document.fullscreenElement) setFull(false); };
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
  useEffect(() => { if (!media) { setFull(false); setPaused(false); setWide(false); setTuck(false); } rescued.current = false; unmuted.current = 0; }, [media]);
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
      asker.current = from; setMini(false); setTuck(false); setLifting(false);
      if (o.kind === 'audio') { setMedia(o); return; }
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
      const at = playtimeOf(e.origin, e.data);
      if (at) setPaused(!at.playing);
      // the phone paused it for being unmuted without a tap: on it goes, muted, once
      if (at && !at.playing && !rescued.current && Date.now() - unmuted.current < 1500 && player.current.contentWindow) {
        rescued.current = true; yt(player.current.contentWindow, 'mute'); yt(player.current.contentWindow, 'playVideo');
      }
      if (at && media) asker.current?.postMessage({ tiffin: 'playtime', url: media.url, t: at.t, playing: at.playing }, '*');
    };
    addEventListener('message', heard); addEventListener('message', played); addEventListener(OUT, asked);
    return () => { removeEventListener('message', heard); removeEventListener('message', played); removeEventListener(OUT, asked); };
  }, [media]);
  const up_ = Boolean(media) && !mini && !lifting, open = up_ || Boolean(link);
  upRef.current = up_;
  useEffect(() => { onUp?.(open); }, [open]);
  // Like the agent curtain, the app steps down under the player by the curtain's height.
  useEffect(() => {
    const root = document.documentElement;
    document.body.toggleAttribute('data-player', Boolean(media));
    document.body.toggleAttribute('data-player-open', up_);
    document.body.toggleAttribute('data-player-lift', lifting);
    if (!up_) { root.style.setProperty('--player-h', '0px'); return; }
    const el = curtain.current; if (!el) return;
    // sideways full screen covers everything: the app stays where the curtain left it
    const read = (): void => { if (el.dataset.full !== 'true') root.style.setProperty('--player-h', el.offsetHeight + 'px'); };
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, [media, up_, lifting]);
  // The pages under it are told, each as it comes too ('ready', above): a still press on one is then the curtain's (the bridge's 'under').
  useEffect(() => { document.querySelectorAll<HTMLIFrameElement>('.app iframe').forEach((f) => f.contentWindow?.postMessage({ tiffin: 'under', on: up_ }, '*')); }, [up_]);
  // Out of Focus the works are the app's own buttons: a still press on one closes the curtain as well, and opens nothing.
  useEffect(() => {
    if (!media) return;
    let at: PointerEvent | null = null, spent = false;
    const down = (e: PointerEvent): void => { spent = false; at = upRef.current && e.isPrimary && e.target instanceof Element && e.target.closest('.cube') ? e : null; };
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
  // The small window let go of, or tucked by a key, glides from where it was to where it stands now (a transform: nothing in its layout moves).
  useLayoutEffect(() => {
    const from = flipFrom.current, el = curtain.current; flipFrom.current = null;
    if (!from || !el || calm()) return;
    const b = el.getBoundingClientRect();
    el.animate?.([{ transform: `translate(${from.x - b.left}px, ${from.y - b.top}px)` }, { transform: 'none' }], { duration: 320, easing: GLIDE });
  });
  // Turned wide or back, it grows from its corner: a scale from the old width to the new (nothing in its layout is animated).
  const wasW = useRef(0);
  useLayoutEffect(() => {
    const el = curtain.current; if (!el || !mini) { wasW.current = 0; return; }
    const from = wasW.current, w = el.offsetWidth; wasW.current = w;
    if (!from || from === w || calm()) return;
    el.animate?.([{ scale: String(from / w) }, { scale: '1' }], { duration: 320, easing: GLIDE });
  }, [wide, mini]);
  // The system's back (a phone's gesture or button) closes the sheet, then lifts the player away (src/opener.ts).
  useEffect(() => (link ? backCloses(() => setLink(null)) : undefined), [link]);
  useEffect(() => (up_ ? backCloses(lift) : undefined), [up_]);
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
  // A tap on the curtain's foot, or a pull up on it, closes it into the small window. The pull is kept in a ref: a flick let go
  // before the next draw is still read whole.
  const down = (e: RPointerEvent): void => { pull.current = { y: e.clientY, dy: 0, moved: false, pts: [[e.timeStamp, e.clientY]] }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); };
  const move = (e: RPointerEvent): void => {
    const p = pull.current; if (!p) return;
    if (Math.abs(e.clientY - p.y) > 8) p.moved = true;
    p.dy = Math.max(-200, Math.min(0, e.clientY - p.y)); p.pts.push([e.timeStamp, e.clientY]);
    while (p.pts.length > 2 && e.timeStamp - p.pts[0]![0] > 100) p.pts.shift();
    setDrag(p.dy);
  };
  const up = (e: RPointerEvent): void => {
    const p = pull.current; pull.current = null; setDrag(0);
    if (!p || e.type === 'pointercancel') return;
    const a = p.pts[0]!, b = p.pts[p.pts.length - 1]!, v = e.timeStamp - b[0] > 160 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]);
    const el = curtain.current;
    if (footShrinks(p.dy, v, el?.offsetHeight ?? 0, p.moved)) lift();
  };
  /** Changes where the small window stands, and lets it glide there from where it is. */
  const glide = (change: () => void): void => {
    const b = curtain.current?.getBoundingClientRect(); if (b) flipFrom.current = { x: b.left, y: b.top };
    setMove2(null); change();
  };
  const tuckAt = (s: Side): void => { setTuck(true); setCorner2((c) => `${c[0]}${s}` as Corner); };
  /** The ✕: it draws in on itself and is gone, and the media with it. */
  const end = (): void => {
    if (carried.current) return;
    const a = calm() ? undefined : curtain.current?.animate?.([{ scale: '1', opacity: 1 }, { scale: '.9', opacity: 0 }], { duration: 160, easing: EASE, fill: 'forwards' });
    window.setTimeout(() => { a?.cancel(); setMedia((cur) => (cur === media ? null : cur)); setMini(false); }, a ? 160 : 0);
  };
  // The small window: carried by the finger, let go near a corner it goes there; slid to a side it is tucked away there, and a tap or
  // a pull brings it out; out, a tap grows it back and a double tap turns it wide (the phone's width) or back.
  const hold = (e: RPointerEvent): void => { carried.current = false; carry.current = { x: e.clientX, y: e.clientY, moved: false, pts: [[e.timeStamp, e.clientX]] }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); };
  const carryOn = (e: RPointerEvent): void => {
    const c = carry.current; if (!c) return;
    const x = e.clientX - c.x, y = e.clientY - c.y;
    c.pts.push([e.timeStamp, e.clientX]); while (c.pts.length > 2 && e.timeStamp - c.pts[0]![0] > 100) c.pts.shift();
    if (!c.moved && Math.hypot(x, y) < 8) return;
    c.moved = carried.current = true; setMove2({ x, y });
  };
  const letGo = (e: RPointerEvent): void => {
    const c = carry.current; carry.current = null; if (!c) return;
    if (e.type === 'pointercancel') { if (c.moved) glide(() => undefined); return; }
    if (!c.moved) {
      if (e.currentTarget.classList.contains('pc-end')) return;   // its click ends it
      if (tuck) { glide(() => setTuck(false)); return; }
      const now = Date.now();
      if (isDouble(lastTap.current, now)) { clearTimeout(tapT.current); lastTap.current = 0; setWide((w) => !w); return; }
      lastTap.current = now; clearTimeout(tapT.current);
      tapT.current = window.setTimeout(() => { lastTap.current = 0; setMini(false); }, DOUBLE_MS);
      return;
    }
    const box = curtain.current?.getBoundingClientRect(); if (!box) { setMove2(null); return; }
    const a = c.pts[0]!, b = c.pts[c.pts.length - 1]!, v = e.timeStamp - b[0] > 160 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]);
    const side = tuckOf(box, innerWidth, v, tuck ? { side: corner2[1] as Side, dx: e.clientX - c.x } : null);
    const to = cornerOf(box.left + box.width / 2, box.top + box.height / 2, innerWidth, innerHeight);
    glide(() => { setCorner2(side ? `${to[0]}${side}` as Corner : to); setTuck(side !== null); });
  };
  const keyed = (e: RKeyboardEvent): void => {
    if (e.key === 'Enter' || e.key === ' ') { if (tuck) glide(() => setTuck(false)); else setMini(false); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const s: Side = e.key === 'ArrowLeft' ? 'l' : 'r'; glide(() => (tuck && corner2[1] !== s ? setTuck(false) : tuckAt(s))); }
    else if ((e.key === 'w' || e.key === 'W') && !tuck) setWide((w) => !w);
    else return;
    e.preventDefault(); e.stopPropagation();
  };
  return <>{sheet}{createPortal(<>
    <div className="pcurtain" role="region" aria-label={`${name} player`} data-kind={media.kind === 'video' ? 'video' : media.from} data-mini={mini} data-wide={wide} data-tuck={mini && tuck} data-corner={corner2} data-full={full} ref={curtain}
      style={drag ? { translate: `0 ${drag}px`, transition: 'none' } : move2 ? { transform: `translate(${move2.x}px, ${move2.y}px)`, transition: 'none' } : undefined}>
      <div className="pc-stage">
        {shown && <div className="pc-frame" style={media.kind === 'audio' && media.h ? { height: media.h } : undefined}>
          <iframe ref={player} src={playerSrc(media, location.origin)} title={name} onLoad={started} referrerPolicy="strict-origin-when-cross-origin"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowFullScreen />
          {media.kind === 'video' && !mini && <button className="pc-full" type="button" data-shown={corner || paused}
            aria-label={full ? 'Back to the player' : 'Full screen'} onClick={full ? leaveFull : goFull}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}</svg></button>}</div>}
        {media.kind === 'video' && media.embed === false && <a className="pc-out" href={media.url} target="_blank" rel="noopener noreferrer" onClick={() => setMedia(null)}>Watch on YouTube</a>}
      </div>
      {!mini && !full && <div className="pc-pull" aria-hidden="true" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />}
      {mini && <>
        <i className="pc-back" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={corner2[1] === 'r' ? 'M14 6l-6 6 6 6' : 'M10 6l6 6-6 6'} /></svg></i>
        <button className="pc-hit" type="button" aria-label={tuck ? `Bring the ${name} player back` : `Show the ${name} player`} onPointerDown={hold} onPointerMove={carryOn} onPointerUp={letGo} onPointerCancel={letGo}
          aria-keyshortcuts="W ArrowLeft ArrowRight" onKeyDown={keyed} />
        <button className="pc-end tap" type="button" aria-label={`Close the ${name} player`} tabIndex={tuck ? -1 : 0} onPointerDown={hold} onPointerMove={carryOn} onPointerUp={letGo} onPointerCancel={letGo} onClick={end}><i><Close /></i></button>
      </>}
    </div>
  </>, document.body)}</>;
}
