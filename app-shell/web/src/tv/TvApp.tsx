import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { Gate } from './Gate.js';
import { Shelf, type Feed } from './Shelf.js';
import { Stage, type SafeBox } from './Stage.js';
import { ExitModal, Guide } from './Overlays.js';
import { VoiceOverlay } from './VoiceOverlay.js';
import { Kbd, Kicker } from './Bits.js';
import { useVoice } from './useVoice.js';
import { actionOf, exitTv, tizenOf, type TvAction } from './tvKeys.js';
import { arrival, colsFor, loungeFeed, randomPairCode, safeFor, type TvPage, type TvQuery } from './tvData.js';
import { matchLounge, voiceCommandOf } from './tvVoice.js';

type Mode = 'gate' | 'shelf' | 'stage' | 'opening' | 'closed';
/** How long the HUD stays after the last key (owner's 4s), the way a player's controls leave. */
export const HUD_FOR = 4000;

function useView(): { safe: SafeBox; cols: number } {
  const read = (): { safe: SafeBox; cols: number } => ({ safe: safeFor(innerWidth, innerHeight), cols: colsFor(innerWidth, innerHeight) });
  const [view, setView] = useState(read);
  useEffect(() => {
    const on = (): void => setView(read());
    addEventListener('resize', on);
    addEventListener('orientationchange', on);
    return () => { removeEventListener('resize', on); removeEventListener('orientationchange', on); };
  }, []);
  return view;
}

/**
 * Tiffin TV at `/tv`: the gate (QR + 4-digit code + 그냥 둘러보기), the channel shelf (the public Lounge), the stage (the
 * work in the app's own sandboxed frame, with the 4s HUD), the 🎤 말하기 voice panel (the app's own hearing.ts), and the
 * exit question on the remote's Return. One key map for the whole screen (tvKeys.ts), one place the remote's keys land.
 */
export function TvApp({ query }: { query: TvQuery }): JSX.Element {
  const view = useView();
  const tizen = useMemo(() => tizenOf(window), []);
  const [mode, setMode] = useState<Mode>(() => (query.p ? 'opening' : query.code ? 'shelf' : 'gate'));
  const [code, setCode] = useState(() => query.code ?? randomPairCode());
  const [shelfFrom, setShelfFrom] = useState<'gate' | 'stage'>('gate');
  const [feed, setFeed] = useState<Feed>({ state: 'idle', pages: [] });
  const [shelfFocus, setShelfFocus] = useState(0);
  const [playlist, setPlaylist] = useState<TvPage[]>([]);
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [closed, setClosed] = useState<'private' | 'missing' | null>(null);
  const [exitOpen, setExitOpen] = useState(false);
  const [exitFocus, setExitFocus] = useState<'cancel' | 'exit'>('cancel');
  const [guide, setGuide] = useState(query.guide);
  const [hudOn, setHudOn] = useState(false);
  const [micFocused, setMicFocused] = useState(false);
  const [turn, setTurn] = useState(0);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  const hudTimer = useRef<number | undefined>(undefined);
  const toastTimer = useRef<number | undefined>(undefined);
  const shelfWants = useRef<string | null>(null);
  const micFocusNow = useRef(micFocused);
  micFocusNow.current = micFocused;
  const playing = playlist[at] ?? null;

  const say = useCallback((text: string): void => {
    setToast({ id: Date.now(), text });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const pokeHud = useCallback((): void => {
    if (hudTimer.current) clearTimeout(hudTimer.current);
    setHudOn(true);
    hudTimer.current = window.setTimeout(() => { if (!micFocusNow.current) setHudOn(false); }, HUD_FOR);
  }, []);
  const hudOff = useCallback((): void => {
    if (hudTimer.current) { clearTimeout(hudTimer.current); hudTimer.current = undefined; }
    setHudOn(false);
  }, []);
  useEffect(() => () => { if (hudTimer.current) clearTimeout(hudTimer.current); if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const loadFeed = useCallback((): void => {
    setFeed({ state: 'loading', pages: [] });
    loungeFeed().then((pages) => setFeed({ state: 'ready', pages }), () => setFeed({ state: 'error', pages: [] }));
  }, []);
  useEffect(() => { if (mode === 'shelf' && feed.state === 'idle') loadFeed(); }, [mode, feed.state, loadFeed]);

  // A shelf opened over the stage starts on the channel that is playing, once the feed is in; a shorter feed keeps focus on it.
  useEffect(() => {
    if (mode !== 'shelf' || feed.state !== 'ready') return;
    const want = shelfWants.current;
    if (want) {
      shelfWants.current = null;
      const i = feed.pages.findIndex((p) => p.id === want);
      if (i >= 0) { setShelfFocus(i); return; }
    }
    setShelfFocus((f) => Math.max(0, Math.min(f, feed.pages.length - 1)));
  }, [mode, feed.state, feed.pages]);

  // A page asked for by its address (`/tv?p=…&k=…`) opens first, before any feed: the app's own rule (arrive.ts).
  useEffect(() => {
    if (!query.p) return;
    let live = true;
    void arrival(query.p, query.k).then((res) => {
      if (!live) return;
      if (res && 'page' in res) { setPlaylist([res.page]); setAt(0); setPaused(false); setMode('stage'); pokeHud(); }
      else { setClosed(res && 'closed' in res ? res.closed : 'missing'); setMode('closed'); hudOff(); }
    });
    return () => { live = false; };
  }, [query.p, query.k, pokeHud, hudOff]);

  const browse = useCallback((): void => {
    shelfWants.current = null; setShelfFocus(0); setShelfFrom('gate'); setMode('shelf');
  }, []);
  const clearDirectUrl = (): void => { if (location.search || location.pathname !== '/tv') history.replaceState(null, '', '/tv'); };
  const openShelf = useCallback((): void => {
    shelfWants.current = playing?.id ?? null; setShelfFocus(0); setShelfFrom('stage'); setMode('shelf'); hudOff();
  }, [playing, hudOff]);
  const closeShelf = useCallback((): void => {
    if (shelfFrom === 'stage') { setMode('stage'); pokeHud(); } else setMode('gate');
  }, [shelfFrom, pokeHud]);
  const playAt = useCallback((i: number): void => {
    const p = feed.state === 'ready' ? feed.pages[i] : undefined;
    if (!p) return;
    setPlaylist(feed.pages); setAt(i); setPaused(false); setMicFocused(false); setMode('stage'); pokeHud();
  }, [feed, pokeHud]);
  const step = useCallback((d: 1 | -1): boolean => {
    const next = at + d;
    if (next < 0 || next >= playlist.length) { say(d < 0 ? '처음 채널이에요' : '마지막 채널이에요'); pokeHud(); return false; }
    setAt(next); setPaused(false); pokeHud();
    return true;
  }, [at, playlist.length, say, pokeHud]);
  const rePair = useCallback((): void => {
    setPlaylist([]); setAt(0); setPaused(false); setMicFocused(false); setCode(randomPairCode()); setExitOpen(false); setClosed(null); setShelfFrom('gate'); setMode('gate'); hudOff();
  }, [hudOff]);
  const askExit = useCallback((): void => { setExitOpen(true); setExitFocus('cancel'); hudOff(); }, [hudOff]);
  const cancelExit = useCallback((): void => { setExitOpen(false); if (mode === 'stage') pokeHud(); }, [mode, pokeHud]);
  const confirmExit = useCallback((): void => {
    if (exitTv(tizen)) return;
    setExitOpen(false);
    say('삼성 TV 앱에서만 종료돼요 · 브라우저 미리보기');
  }, [tizen, say]);

  // ----- the voice: what was heard, done -----
  const searchAndPlay = useCallback(async (q: string, said: string): Promise<void> => {
    if (!q) return;
    let pages = feed.state === 'ready' ? feed.pages : [];
    if (!pages.length) {
      try { pages = await loungeFeed(); setFeed({ state: 'ready', pages }); } catch { say('Lounge를 불러오지 못했어요'); return; }
    }
    const hit = matchLounge(pages, q);
    if (!hit) { say(`공개 Lounge에서 “${said}”를 찾지 못했어요 · 페어링되면 폰에서 바로 보낼 수 있어요`); return; }
    const i = pages.findIndex((p) => p.id === hit.id);
    setPlaylist(pages); setAt(i); setPaused(false); setMicFocused(false); setMode('stage'); pokeHud();
    say(`“${said}” → ${hit.title}`);
  }, [feed, say, pokeHud]);

  const applyHeardRef = useRef<(text: string) => void>(() => {});
  const voice = useVoice((text) => applyHeardRef.current(text));
  const applyHeard = useCallback((text: string): void => {
    const cmd = voiceCommandOf(text);
    const said = text.length > 22 ? `${text.slice(0, 22)}…` : text;
    switch (cmd.kind) {
      case 'next': if (step(1)) say(`“${said}” → 다음 채널`); break;
      case 'prev': if (step(-1)) say(`“${said}” → 이전 채널`); break;
      case 'play': setPaused(false); pokeHud(); say(`“${said}” → 재생`); break;
      case 'pause': setPaused(true); pokeHud(); say(`“${said}” → 일시정지`); break;
      case 'again': setTurn((t) => t + 1); setPaused(false); pokeHud(); say(`“${said}” → 처음부터`); break;
      case 'shelf': if (mode === 'stage') openShelf(); else if (mode === 'gate') browse(); say(`“${said}” → 채널 선반`); break;
      case 'exit': askExit(); say(`“${said}” → 종료 확인`); break;
      case 'listen': void voice.start(); break;
      case 'search': void searchAndPlay(cmd.q, said); break;
    }
  }, [step, pokeHud, say, mode, openShelf, browse, askExit, searchAndPlay, voice]);
  applyHeardRef.current = applyHeard;
  const voiceOpen = voice.state !== 'idle';
  // Once the mic's turn is over (a command done, or the card dismissed), the focus goes back to the stage, so the remote's ↩ and OK are the stage's again.
  const voiceWas = useRef(false);
  useEffect(() => {
    if (voiceWas.current && voice.state === 'idle') setMicFocused(false);
    voiceWas.current = voiceOpen;
  }, [voice.state, voiceOpen]);
  const onMic = useCallback((): void => {
    if (voice.state === 'listening' || voice.state === 'starting') void voice.stop();
    else if (voice.state === 'error') voice.dismiss();
    else void voice.start();
  }, [voice]);

  // ----- the remote -----
  const moveShelf = (a: TvAction): void => {
    const n = feed.pages.length;
    if (!n) return;
    const by = (d: number): void => setShelfFocus((f) => Math.max(0, Math.min(n - 1, f + d)));
    if (a === 'left') by(-1);
    else if (a === 'right') by(1);
    else if (a === 'up') by(-view.cols);
    else if (a === 'down') by(view.cols);
    // The channel rocker on the shelf: a row of channels at a time, as a channel list's page does.
    else if (a === 'chup') by(view.cols);
    else if (a === 'chdown') by(-view.cols);
  };

  const act = (a: TvAction): void => {
    if (exitOpen) {
      if (a === 'left' || a === 'right' || a === 'up' || a === 'down' || a === 'chup' || a === 'chdown') { setExitFocus((f) => (f === 'cancel' ? 'exit' : 'cancel')); return; }
      if (a === 'ok') { if (exitFocus === 'cancel') cancelExit(); else confirmExit(); return; }
      if (a === 'back') cancelExit();
      return;
    }
    if (voice.state === 'error') { if (a === 'ok' || a === 'back' || a === 'playpause') voice.dismiss(); return; }
    if (voice.state === 'listening' || voice.state === 'starting') {
      if (a === 'ok' || a === 'playpause' || a === 'voice' || a === 'play') { void voice.stop(); return; }
      if (a === 'back' || a === 'pause') voice.cancel();
      return;
    }
    if (guide) { setGuide(false); return; }
    if (a === 'yellow') { setGuide(true); return; }
    if (a === 'voice') { if (mode === 'stage' || mode === 'shelf') void voice.start(); return; }
    if (mode === 'gate') {
      if (a === 'ok') browse();
      else if (a === 'back') askExit();
      else if (a === 'blue') { setCode(randomPairCode()); say('새 페어링 코드를 만들었어요'); }
      return;
    }
    if (mode === 'opening') return;
    if (mode === 'closed') {
      if (a === 'ok') { setClosed(null); clearDirectUrl(); browse(); }
      else if (a === 'back') askExit();
      return;
    }
    if (mode === 'shelf') {
      if (a === 'back') { closeShelf(); return; }
      if (a === 'up' || a === 'down' || a === 'left' || a === 'right' || a === 'chup' || a === 'chdown') { moveShelf(a); return; }
      if (a === 'ok') { if (feed.state === 'error') loadFeed(); else if (feed.state === 'ready') playAt(shelfFocus); return; }
      if (a === 'blue') rePair();
      return;
    }
    if (mode === 'stage') {
      pokeHud();
      if (micFocused) {
        if (a === 'ok') { void voice.start(); return; }
        if (a === 'back') { setMicFocused(false); return; }
        if (a === 'down') return;
        setMicFocused(false);
      }
      if (a === 'left' || a === 'rew' || a === 'chdown') { step(-1); return; }
      if (a === 'right' || a === 'ff' || a === 'chup') { step(1); return; }
      if (a === 'up' || a === 'green') { openShelf(); return; }
      if (a === 'down') { setMicFocused(true); return; }
      if (a === 'ok' || a === 'playpause' || a === 'red') { setPaused((p) => !p); return; }
      if (a === 'play') { setPaused(false); return; }
      if (a === 'pause') { setPaused(true); return; }
      if (a === 'back') { askExit(); return; }
      if (a === 'blue') rePair();
    }
  };
  const actRef = useRef(act);
  actRef.current = act;

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const a = actionOf(e.key, e.keyCode);
      if (!a) return;
      e.preventDefault();
      e.stopPropagation();
      actRef.current(a);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  // A pointer (a mouse, a trackpad, a finger on the Smart Monitor) works the same buttons the remote does.
  const hudShown = hudOn && mode === 'stage' && !exitOpen && !voiceOpen && !guide;
  return (
    <div className="tv" data-mode={mode} data-heavy={playing?.heavy ? 'true' : undefined}>
      {playing ? (
        <Stage
          page={playing}
          index={at}
          total={playlist.length}
          paused={paused}
          hudOn={hudShown}
          safe={view.safe}
          micFocused={micFocused && hudShown}
          listening={voiceOpen}
          turn={turn}
          onMic={onMic}
          onActivity={pokeHud}
        />
      ) : null}
      {mode === 'stage' && !hudShown && !exitOpen && !voiceOpen && !guide ? (
        // An invisible band across the top: a mouse or a trackpad moving there wakes the HUD, and nothing is drawn over the work.
        <div className="tv-wake" onPointerEnter={pokeHud} onPointerMove={pokeHud} aria-hidden="true" />
      ) : null}
      {mode === 'gate' ? <Gate code={code} origin={location.origin} onBrowse={browse} /> : null}
      {mode === 'shelf' ? <Shelf feed={feed} focus={shelfFocus} cols={view.cols} playingId={playing?.id} onPlay={playAt} onRetry={loadFeed} /> : null}
      {mode === 'opening' ? (
        <div className="tv-opening"><Kicker>TIFFIN TV</Kicker><p>티핀을 여는 중…</p></div>
      ) : null}
      {mode === 'closed' ? (
        <div className="tv-closed tv-safe">
          <div className="tv-glass tv-closed-card">
            <Kicker>TIFFIN TV</Kicker>
            <h1>{closed === 'private' ? '이 페이지는 비공개예요' : '페이지를 찾을 수 없어요'}</h1>
            <p><Kbd>OK</Kbd>를 누르면 공개 Lounge를 바로 볼 수 있어요.</p>
            <div className="tv-hints"><span><Kbd>OK</Kbd> 공개 Lounge 둘러보기</span><span><Kbd>↩</Kbd> 종료</span></div>
          </div>
        </div>
      ) : null}
      {exitOpen ? <ExitModal focus={exitFocus} onTv={Boolean(tizen?.application)} onCancel={cancelExit} onExit={confirmExit} /> : null}
      {guide ? <Guide safe={view.safe} /> : null}
      <VoiceOverlay voice={voice} />
      {toast ? <div key={toast.id} className="tv-toast tv-glass" role="status">{toast.text}</div> : null}
    </div>
  );
}
