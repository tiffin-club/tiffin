import { useEffect, useRef, useState, type JSX, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { clockOf, lengthOf, outOf, playerSrc, playtimeOf, seekOf, type Media } from './out.js';
import { backCloses, OUT } from './opener.js';

/*
 * Links out of a page (ported from Campsite next/web/src/Outlink.tsx, as its PRs #96–#353 left it). A page runs
 * sandboxed with no popups, so its bridge asks the app: postMessage({tiffin:'open', url}), only for a person's tap.
 *   - A YouTube video, a playlist, Spotify, Apple Music and SoundCloud play in the app's own player curtain. It comes down from the
 *     top and the whole app steps down under it, still in use. It plays at once: the person tapped to
 *     watch. It keeps playing from page to page. A tap on the app below, or a pull on its grip, lifts it away and the
 *     app comes back up while the episode goes on; the tab left at the top brings it back. A YouTube address's start (&t=) is where it starts. Media streams from its owner; tiffin keeps none.
 *   - Full screen is sideways, as in YouTube's own app. An iPhone's own full screen stays upright under the
 *     rotation lock, so YouTube's button is off (fs=0) and the app's, in the same corner, turns the curtain sideways.
 *   - Every other https link opens at once in the in-app browser (on a home-screen app, window.open is the system's
 *     in-app browser). A browser opens one only on a person's tap; when it holds one back, a sheet names where it goes.
 * Only messages from the app's own frames count, and only https addresses.
 */

const NAME = { video: 'YouTube', youtube: 'YouTube', spotify: 'Spotify', apple: 'Apple Music', soundcloud: 'SoundCloud' } as const;
const CORNER_MS = 3000;
/** An iPhone with a Dynamic Island, by its screen's height in points: nothing is drawn under the island. */
const ISLAND = typeof navigator !== 'undefined' && /iPhone/.test(navigator.userAgent) && [852, 874, 912, 932, 956].includes(Math.max(screen.width, screen.height));

type Lockable = ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void };

/** A command to a YouTube player through its iframe API. */
function yt(w: Window, func: string, args: unknown[] = []): void {
  const m = func === 'listening' ? { event: 'listening', id: 1, channel: 'widget' } : { event: 'command', func, args };
  w.postMessage(JSON.stringify(m), 'https://www.youtube-nocookie.com');
}

/** A command to a SoundCloud widget through its widget API. */
function sc(w: Window, method: string, value?: string): void {
  w.postMessage(JSON.stringify(value ? { method, value } : { method }), 'https://w.soundcloud.com');
}

/** Listens for pages asking to open something: plays it in the player curtain, or opens the in-app browser. */
export function Player(): JSX.Element | null {
  const [media, setMedia] = useState<Media | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [tucked, setTucked] = useState(false);
  const [drag, setDrag] = useState(0);
  const [full, setFull] = useState(false), [paused, setPaused] = useState(false), [corner, setCorner] = useState(false);
  const asker = useRef<Window | null>(null), player = useRef<HTMLIFrameElement | null>(null), pull = useRef<number | null>(null);
  const curtain = useRef<HTMLDivElement | null>(null), cornerT = useRef<number | undefined>(undefined);
  const unmuted = useRef(0), rescued = useRef(false);
  /** Where the episode is and how long it is (its player tells both), what YouTube calls it, and a scrub under the finger. */
  const [time, setTime] = useState(0), [length, setLength] = useState(0), [about, setAbout] = useState<{ title?: string; author?: string }>({});
  const [scrub, setScrub] = useState<number | null>(null);
  const track = useRef<HTMLDivElement | null>(null);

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
  useEffect(() => { if (!media) { setFull(false); setPaused(false); } rescued.current = false; unmuted.current = 0; }, [media]);
  const playing = media?.kind === 'video' ? media.id : media?.src;
  useEffect(() => { setTime(0); setLength(0); setScrub(null); setAbout({}); }, [playing]);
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
      asker.current = from; setTucked(false);
      if (o.kind === 'audio') { setMedia(o); return; }
      // Whether its owner lets it play elsewhere: until the answer comes the frame waits, then plays or hands over.
      setMedia({ ...o, embed: undefined });
      const mine = (cur: Media | null): boolean => cur?.kind === 'video' && cur.id === o.id;
      void fetch(`/api/youtube/${o.id}`).then((r) => r.json() as Promise<{ embeddable?: boolean; title?: string; author?: string }>)
        .then((j) => { setMedia((cur) => (mine(cur) ? { ...o, embed: j.embeddable === true } : cur)); setAbout({ title: j.title, author: j.author }); })
        .catch(() => setMedia((cur) => (mine(cur) ? { ...o, embed: false } : cur)));
    };
    const heard = (e: MessageEvent): void => {
      const m = e.data as { tiffin?: string; url?: unknown } | null;
      if (m?.tiffin !== 'open' || !e.source) return;
      if (![...document.querySelectorAll('iframe')].some((f) => f.contentWindow === e.source && f !== player.current)) return;
      route(m.url, e.source as Window);
    };
    const asked = (e: Event): void => route((e as CustomEvent<unknown>).detail, null);
    // The player's time goes to the page that asked for it, and only to that one.
    const played = (e: MessageEvent): void => {
      if (!player.current || e.source !== player.current.contentWindow) return;
      const at = playtimeOf(e.origin, e.data), d = lengthOf(e.origin, e.data);
      if (d) setLength(d);
      if (at) { setPaused(!at.playing); setTime(at.t); }
      // the phone paused it for being unmuted without a tap: on it goes, muted, once
      if (at && !at.playing && !rescued.current && Date.now() - unmuted.current < 1500 && player.current.contentWindow) {
        rescued.current = true; yt(player.current.contentWindow, 'mute'); yt(player.current.contentWindow, 'playVideo');
      }
      if (at && media) asker.current?.postMessage({ tiffin: 'playtime', url: media.url, t: at.t, playing: at.playing }, '*');
    };
    addEventListener('message', heard); addEventListener('message', played); addEventListener(OUT, asked);
    return () => { removeEventListener('message', heard); removeEventListener('message', played); removeEventListener(OUT, asked); };
  }, [media]);
  // Like the agent curtain, the app steps down under the player by the curtain's height.
  useEffect(() => {
    const root = document.documentElement;
    document.body.toggleAttribute('data-player', Boolean(media));
    document.body.toggleAttribute('data-ptab', Boolean(media && tucked && !ISLAND));
    document.body.toggleAttribute('data-player-open', Boolean(media && !tucked));
    if (!media || tucked) { root.style.setProperty('--player-h', '0px'); return; }
    const el = curtain.current; if (!el) return;
    // sideways full screen covers everything: the app stays where the curtain left it
    const read = (): void => { if (el.dataset.full !== 'true') root.style.setProperty('--player-h', el.offsetHeight + 'px'); };
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, [media, tucked]);
  // The system's back (a phone's gesture or button) closes the sheet, then lifts the player away (src/opener.ts).
  const up_ = Boolean(media) && !tucked;
  useEffect(() => (link ? backCloses(() => setLink(null)) : undefined), [link]);
  useEffect(() => (up_ ? backCloses(() => { setFull(false); setTucked(true); }) : undefined), [up_]);
  useEffect(() => {
    if (!media && !link) return;
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { if (link) setLink(null); else if (full) leaveFull(); else setTucked(true); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [media, link, full]);

  const sheet = link && createPortal(<div className="out" role="dialog" aria-label="Link">
    <button className="out-veil" type="button" aria-label="Close" onClick={() => setLink(null)} />
    <div className="out-link"><span>{new URL(link).hostname.replace(/^www\./, '')}</span>
      <a href={link} target="_blank" rel="noopener noreferrer" onClick={() => setLink(null)}>Open
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg></a></div>
  </div>, document.body);
  if (!media) return sheet || null;

  const name = media.kind === 'video' ? NAME.video : NAME[media.from];
  const shown = media.kind === 'audio' || media.embed === true;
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
  // The grip at the curtain's foot lifts it away (a pull up or a tap); the tab left at the top brings it back.
  const down = (e: RPointerEvent): void => { pull.current = e.clientY; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); };
  const move = (e: RPointerEvent): void => { if (pull.current !== null) setDrag(Math.max(-160, Math.min(0, e.clientY - pull.current))); };
  const up = (): void => { if (pull.current === null) return; pull.current = null; if (drag < -36 || Math.abs(drag) < 6) setTucked(true); setDrag(0); };
  // The scrubber: a press or a drag along it shows where the finger is; letting go seeks the player there (YouTube's seekTo).
  const seekable = media.kind === 'video' && media.embed === true && length > 0;
  const seek = (t: number): void => { const w = player.current?.contentWindow; if (!w) return; yt(w, 'seekTo', [t, true]); setTime(t); };
  const scrubAt = (x: number): number => { const b = track.current?.getBoundingClientRect(); return b ? seekOf(x, b.left, b.width, length) : 0; };
  const shownT = scrub ?? time, frac = length > 0 ? Math.min(1, shownT / length) : 0;
  const toggle = (): void => { const w = player.current?.contentWindow; if (!w) return; yt(w, paused ? 'playVideo' : 'pauseVideo'); setPaused(!paused); };
  const card = media.kind === 'video' && media.embed === true && <div className="pc-card">
    <div className="pc-about"><b>{about.title ?? name}</b>{about.title && <span>{about.author ?? name}</span>}</div>
    <div className="pc-scrub" ref={track} role="slider" tabIndex={seekable ? 0 : -1} aria-label="Seek" aria-valuemin={0} aria-valuemax={Math.round(length)} aria-valuenow={Math.round(shownT)} aria-valuetext={clockOf(shownT)} aria-disabled={!seekable}
      data-held={scrub !== null ? '' : undefined}
      onPointerDown={(e) => { if (!seekable) return; e.currentTarget.setPointerCapture?.(e.pointerId); setScrub(scrubAt(e.clientX)); }}
      onPointerMove={(e) => { if (scrub !== null) setScrub(scrubAt(e.clientX)); }}
      onPointerUp={() => { if (scrub !== null) { seek(scrub); setScrub(null); } }} onPointerCancel={() => setScrub(null)}
      onKeyDown={(e) => { if (!seekable) return; const k = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0; if (k) { e.preventDefault(); seek(Math.min(length, Math.max(0, time + k))); } }}>
      <i className="pc-track"><i className="pc-fill" style={{ transform: `scaleX(${frac})` }} /></i><i className="pc-knob" style={{ left: `${frac * 100}%` }} />
    </div>
    <div className="pc-times"><span className="pc-time">{clockOf(shownT)}</span><span className="pc-time">{length > 0 ? clockOf(length) : '–:––'}</span></div>
    <div className="pc-bar" role="group" aria-label="Playback">
      <button type="button" aria-label="Back 10 seconds" disabled={!seekable} onClick={() => seek(Math.max(0, time - 10))}><Skip back /></button>
      <button type="button" aria-label={paused ? 'Play' : 'Pause'} onClick={toggle}>{paused
        ? <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
        : <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z" fill="currentColor" /></svg>}</button>
      <button type="button" aria-label="Forward 10 seconds" disabled={!seekable} onClick={() => seek(Math.min(length, time + 10))}><Skip /></button>
    </div>
  </div>;
  return <>{sheet}{createPortal(<>
    {!tucked && !full && <button className="pc-catch" type="button" aria-label="Back to the app" onClick={() => setTucked(true)} />}
    <div className="pcurtain" role="region" aria-label={`${name} player`} data-kind={media.kind === 'video' ? 'video' : media.from} data-away={tucked} data-full={full} ref={curtain}
      style={drag ? { translate: `0 ${drag}px`, transition: 'none' } : undefined}>
      <div className="pc-stage">
        {media.kind === 'video' && media.embed === undefined && <div className="pc-frame" role="status" aria-busy="true" aria-label="Loading video" />}
        {shown && <div className="pc-frame" style={media.kind === 'audio' && media.h ? { height: media.h } : undefined}>
          <iframe ref={player} src={playerSrc(media, location.origin)} title={name} onLoad={started} referrerPolicy="strict-origin-when-cross-origin"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowFullScreen />
          {media.kind === 'video' && <button className="pc-full" type="button" data-shown={corner || paused}
            aria-label={full ? 'Back to the player' : 'Full screen'} onClick={full ? leaveFull : goFull}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}</svg></button>}</div>}
        {card}
        {media.kind === 'video' && media.embed === false && <a className="pc-out" href={media.url} target="_blank" rel="noopener noreferrer" onClick={() => setMedia(null)}>Watch on YouTube</a>}
      </div>
      <div className="pc-grip" data-held={drag ? '' : undefined} role="button" tabIndex={0} aria-label="Lift the player away" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setTucked(true); }}><i /></div>
    </div>
    {tucked && (ISLAND
      ? <button className="pc-isle" type="button" aria-label={`Show the ${name} player`} onClick={() => setTucked(false)} />
      : <button className="pc-tab" type="button" aria-label={`Show the ${name} player`} data-paused={paused ? '' : undefined} onClick={() => setTucked(false)}><span className="pc-eq" aria-hidden="true"><i /><i /><i /></span>
        {length > 0 && <i className="pc-tab-line" aria-hidden="true" style={{ transform: `scaleX(${frac})` }} />}</button>)}
  </>, document.body)}</>;
}

/** Ten seconds back, or on: a turning arrow round the number. */
function Skip({ back = false }: { back?: boolean }): JSX.Element {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
    style={back ? undefined : { transform: 'scaleX(-1)' }}>
    <path d="M5 12a7 7 0 1 0 2.05-4.95" /><path d="M5 4.5v3.2h3.2" />
    <text x="12" y="15.2" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="currentColor" stroke="none" style={back ? undefined : { transform: 'scaleX(-1)', transformOrigin: '12px 12px' }}>10</text>
  </svg>;
}
