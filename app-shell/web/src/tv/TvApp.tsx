import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { Gate } from './Gate.js';
import { Shelf, type Feed } from './Shelf.js';
import { Stage, type SafeBox } from './Stage.js';
import { ExitModal, Guide } from './Overlays.js';
import { VoiceOverlay } from './VoiceOverlay.js';
import { Kbd, Kicker } from './Bits.js';
import type { Closed } from '../arrive.js';
import { useVoice } from './useVoice.js';
import { actionOf, exitTv, tizenOf, type TvAction } from './tvKeys.js';
import {
  API_ORIGIN, arrival, colsFor, loungeFeed, mineFeed, randomPairCode, safeFor, tvPair, tvPlaying, tvState,
  type TvCommand, type TvPage, type TvPlaying, type TvQuery, type TvSession,
} from './tvData.js';
import { matchLounge, voiceCommandOf } from './tvVoice.js';

type Mode = 'gate' | 'shelf' | 'stage' | 'opening' | 'closed';
type Tab = 'mine' | 'lounge';
/** How long the HUD stays after the last key (owner's 4s), the way a player's controls leave. */
export const HUD_FOR = 4000;
/** How often the TV asks the app what its phone sent and who claimed it. */
export const POLL_MS = 1500;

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

const EMPTY_FEED: Feed = { state: 'idle', pages: [] };

/**
 * Tiffin TV at `/tv`: the gate (QR + 4-digit code from the app, src/tv/tv.ts), the channel shelf (Mine once a phone
 * claimed the set, the public Lounge always), the stage (the work in the app's own sandboxed frame, with the 4s HUD), the
 * 🎤 말하기 voice panel (the app's own hearing.ts), and the exit question on the remote's Return. One key map for the whole
 * screen (tvKeys.ts), one place the remote's keys land.
 *
 * A paired phone is the remote: the set polls the app every 1.5 s for the commands its phone sent and says what it plays
 * (with the page's revision, so a change an agent sent is seen here as it arrives).
 */
export function TvApp({ query }: { query: TvQuery }): JSX.Element {
  const view = useView();
  const tizen = useMemo(() => tizenOf(window), []);
  const [mode, setMode] = useState<Mode>(() => (query.p ? 'opening' : query.code ? 'shelf' : 'gate'));
  const [code, setCode] = useState(() => query.code ?? randomPairCode());
  const [session, setSession] = useState<TvSession | null>(null);
  const [pairing, setPairing] = useState<'asking' | 'ready' | 'off'>('asking');
  const [paired, setPaired] = useState<{ name: string } | null>(null);
  const [tab, setTab] = useState<Tab>('lounge');
  const [feeds, setFeeds] = useState<{ mine: Feed; lounge: Feed }>({ mine: EMPTY_FEED, lounge: EMPTY_FEED });
  const feed = feeds[tab];
  const [shelfFrom, setShelfFrom] = useState<'gate' | 'stage'>('gate');
  const [shelfFocus, setShelfFocus] = useState(0);
  const [playlist, setPlaylist] = useState<TvPage[]>([]);
  const [origin, setOrigin] = useState<Tab>('lounge');
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [closed, setClosed] = useState<Closed | null>(null);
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

  // Refs the polling loop reads without being restarted on every render.
  const sessionRef = useRef<TvSession | null>(null); sessionRef.current = session;
  const pairedRef = useRef<{ name: string } | null>(null);
  const modeRef = useRef(mode); modeRef.current = mode;
  const playingIdRef = useRef<string | null>(playing?.id ?? null); playingIdRef.current = playing?.id ?? null;
  const revRef = useRef<string | null>(null);
  const seqRef = useRef(0);

  // ----- the pairing session: the gate asks the app for a code (src/tv/tv.ts) -----
  const askPair = useCallback((): void => {
    setPairing('asking');
    void tvPair().then((s) => {
      if (s) { setSession(s); setPairing('ready'); setCode(s.code); }
      else setPairing('off');
    });
  }, []);
  useEffect(() => { askPair(); }, [askPair]);

  // ----- feeds, one per tab; Mine needs the paired TV's bearer token -----
  const loadFeed = useCallback((which: Tab): void => {
    setFeeds((f) => ({ ...f, [which]: { state: 'loading', pages: [] } }));
    const s = sessionRef.current;
    const asked = which === 'mine' ? (s ? mineFeed(s.token) : Promise.reject(new Error('unpaired'))) : loungeFeed();
    asked.then(
      (pages) => setFeeds((f) => ({ ...f, [which]: { state: 'ready', pages } })),
      () => setFeeds((f) => ({ ...f, [which]: { state: 'error', pages: [] } })),
    );
  }, []);
  useEffect(() => { if (mode === 'shelf' && feeds[tab].state === 'idle') loadFeed(tab); }, [mode, tab, feeds, loadFeed]);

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
  const [asks, setAsks] = useState(0);
  useEffect(() => {
    if (!query.p) return;
    let live = true;
    void arrival(query.p, query.k).then((res) => {
      if (!live) return;
      if ('page' in res) { setPlaylist([res.page]); setAt(0); setPaused(false); setMode('stage'); pokeHud(); }
      else { setClosed(res.closed); setMode('closed'); hudOff(); }
    });
    return () => { live = false; };
  }, [query.p, query.k, asks, pokeHud, hudOff]);

  const browse = useCallback((which: Tab = 'lounge'): void => {
    shelfWants.current = null; setShelfFocus(0); setShelfFrom('gate'); setTab(which); setMode('shelf');
  }, []);
  const clearDirectUrl = (): void => { if (location.search || location.pathname !== '/tv') history.replaceState(null, '', '/tv'); };
  const openShelf = useCallback((): void => {
    shelfWants.current = playing?.id ?? null; setShelfFocus(0); setShelfFrom('stage'); setMode('shelf'); hudOff();
  }, [playing, hudOff]);
  const closeShelf = useCallback((): void => {
    if (shelfFrom === 'stage') { setMode('stage'); pokeHud(); } else setMode('gate');
  }, [shelfFrom, pokeHud]);
  const playAt = useCallback((i: number, fromTab: Tab = tab): void => {
    if (tab !== fromTab) setTab(fromTab);
    const fl = feeds[fromTab];
    const p = fl.state === 'ready' ? fl.pages[i] : undefined;
    if (!p) return;
    setPlaylist(fl.pages); setOrigin(fromTab); setAt(i); setPaused(false); setMicFocused(false); revRef.current = null; setMode('stage'); pokeHud();
  }, [feeds, tab, pokeHud]);
  const switchTab = useCallback((next: Tab): void => {
    if (next === 'mine' && !pairedRef.current) { say('폰을 연결하면 Mine이 열려요'); return; }
    if (next === tab) return;
    shelfWants.current = null; setShelfFocus(0); setTab(next);
  }, [tab, say]);
  const step = useCallback((d: 1 | -1): boolean => {
    const next = at + d;
    if (next < 0 || next >= playlist.length) { say(d < 0 ? '처음 채널이에요' : '마지막 채널이에요'); pokeHud(); return false; }
    setAt(next); setPaused(false); revRef.current = null; pokeHud();
    return true;
  }, [at, playlist.length, say, pokeHud]);
  const rePair = useCallback((): void => {
    pairedRef.current = null;
    setPaired(null); setPlaylist([]); setAt(0); setPaused(false); setMicFocused(false); setCode(randomPairCode()); setExitOpen(false); setClosed(null);
    setShelfFrom('gate'); setTab('lounge'); setFeeds({ mine: EMPTY_FEED, lounge: EMPTY_FEED }); setMode('gate'); hudOff();
    seqRef.current = 0; revRef.current = null;
    askPair();
  }, [hudOff, askPair]);
  const askExit = useCallback((): void => { setExitOpen(true); setExitFocus('cancel'); hudOff(); }, [hudOff]);
  const cancelExit = useCallback((): void => { setExitOpen(false); if (mode === 'stage') pokeHud(); }, [mode, pokeHud]);
  const confirmExit = useCallback((): void => {
    if (exitTv(tizen)) return;
    setExitOpen(false);
    say('삼성 TV 앱에서만 종료돼요 · 브라우저 미리보기');
  }, [tizen, say]);

  // ----- the paired phone: who claimed the set, the commands it sent, the revision of what plays -----
  const onPaired = useCallback((name: string): void => {
    pairedRef.current = { name };
    setPaired({ name });
    say(`폰 연결됨 · ${name}`);
    // Un paired gate is closed by itself: on to Mine (or the shelf already open, which gains its Mine tab).
    if (modeRef.current === 'gate') { shelfWants.current = null; setShelfFocus(0); setShelfFrom('gate'); setTab('mine'); setMode('shelf'); }
  }, [say]);

  const openById = useCallback(async (id: string): Promise<void> => {
    for (const t of ['mine', 'lounge'] as const) {
      const i = feeds[t].state === 'ready' ? feeds[t].pages.findIndex((p) => p.id === id) : -1;
      if (i >= 0) { setPlaylist(feeds[t].pages); setOrigin(t); setAt(i); setPaused(false); setMicFocused(false); revRef.current = null; setMode('stage'); pokeHud(); return; }
    }
    // Not in what is held now: ask both feeds once.
    const s = sessionRef.current;
    const [l, m] = await Promise.all([loungeFeed().catch(() => [] as TvPage[]), s && pairedRef.current ? mineFeed(s.token).catch(() => [] as TvPage[]) : Promise.resolve([] as TvPage[])]);
    if (l.length) setFeeds((f) => ({ ...f, lounge: { state: 'ready', pages: l } }));
    if (m.length) setFeeds((f) => ({ ...f, mine: { state: 'ready', pages: m } }));
    for (const [t, list] of [['mine', m], ['lounge', l]] as const) {
      const i = list.findIndex((p) => p.id === id);
      if (i >= 0) { setPlaylist(list); setOrigin(t); setAt(i); setPaused(false); setMicFocused(false); revRef.current = null; setMode('stage'); pokeHud(); return; }
    }
    say('TV에서 그 작품을 찾지 못했어요');
  }, [feeds, pokeHud, say]);

  const applyCommand = useCallback((c: TvCommand): void => {
    const inStage = modeRef.current === 'stage';
    switch (c.kind) {
      case 'next': if (inStage && step(1)) say('폰 → 다음 채널'); break;
      case 'prev': if (inStage && step(-1)) say('폰 → 이전 채널'); break;
      case 'play': if (inStage) { setPaused(false); pokeHud(); say('폰 → 재생'); } break;
      case 'pause': if (inStage) { setPaused(true); pokeHud(); say('폰 → 일시정지'); } break;
      case 'again': if (inStage) { setTurn((t) => t + 1); setPaused(false); pokeHud(); say('폰 → 처음부터'); } break;
      case 'shelf': if (inStage) openShelf(); else if (modeRef.current === 'gate') browse(pairedRef.current ? 'mine' : 'lounge'); say('폰 → 채널 선반'); break;
      case 'reloadCurrent': if (inStage) { setTurn((t) => t + 1); pokeHud(); say('폰 → 새로고침'); } break;
      case 'openPage': if (c.page) void openById(c.page); break;
    }
  }, [step, pokeHud, say, openShelf, browse, openById]);
  const applyCommandRef = useRef(applyCommand);
  applyCommandRef.current = applyCommand;

  // The page's revision as the app knows it: another one means an agent's change arrived (src/tv/tv.ts `refreshed`).
  const onRemotePlaying = useCallback((remote: TvPlaying | null): void => {
    const now = playingIdRef.current;
    if (!remote || !now || remote.id !== now) return;
    if (revRef.current === null) { revRef.current = remote.rev; return; }
    if (remote.rev === revRef.current) return;
    revRef.current = remote.rev;
    setPlaylist((pl) => pl.map((p, i) => (p.id === remote.id && p.title !== remote.title ? { ...p, title: remote.title } : p)));
    setTurn((t) => t + 1);
    say('새 수정본이 도착했어요');
    pokeHud();
  }, [say, pokeHud]);
  const onRemotePlayingRef = useRef(onRemotePlaying);
  onRemotePlayingRef.current = onRemotePlaying;

  useEffect(() => {
    if (!session) return;
    let live = true, timer: number | undefined;
    const tick = async (): Promise<void> => {
      const st = await tvState(session.tv, session.token, seqRef.current);
      if (!live) return;
      if (st) {
        if (st.paired && st.user) {
          if (!pairedRef.current || pairedRef.current.name !== st.user.name) onPaired(st.user.name);
        } else if (pairedRef.current) { pairedRef.current = null; setPaired(null); }
        for (const c of st.commands) { if (c.seq <= seqRef.current) continue; seqRef.current = c.seq; applyCommandRef.current(c); }
        if (st.seq > seqRef.current) seqRef.current = st.seq;
        onRemotePlayingRef.current(st.playing);
      }
      if (live) timer = window.setTimeout(() => { void tick(); }, POLL_MS);
    };
    void tick();
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, [session, onPaired]);

  // The set tells the app what it plays and whether it is paused; the answer carries the page's revision as it stands.
  useEffect(() => {
    if (!session || !playing) return;
    let live = true;
    const id = playing.id;
    void tvPlaying(session.token, id, paused).then((p) => { if (live && p && p.id === id) revRef.current = p.rev; });
    return () => { live = false; };
  }, [session, playing?.id, paused]); // eslint-disable-line react-hooks/exhaustive-deps

  // ----- the voice: what was heard, done -----
  const searchAndPlay = useCallback(async (q: string, said: string): Promise<void> => {
    if (!q) return;
    let pages = feeds.lounge.state === 'ready' ? feeds.lounge.pages : [];
    if (!pages.length) {
      try { pages = await loungeFeed(); setFeeds((f) => ({ ...f, lounge: { state: 'ready', pages } })); } catch { say('Lounge를 불러오지 못했어요'); return; }
    }
    let hit = matchLounge(pages, q);
    if (!hit && pairedRef.current && sessionRef.current) {
      // A paired TV looks in its person's Mine too.
      const mine = feeds.mine.state === 'ready' ? feeds.mine.pages : await mineFeed(sessionRef.current.token).catch(() => [] as TvPage[]);
      const m = matchLounge(mine, q);
      if (m) { setFeeds((f) => ({ ...f, mine: { state: 'ready', pages: mine } })); const i = mine.findIndex((p) => p.id === m.id); setPlaylist(mine); setOrigin('mine'); setAt(i); setPaused(false); setMicFocused(false); revRef.current = null; setMode('stage'); pokeHud(); say(`“${said}” → ${m.title}`); return; }
    }
    if (!hit) { say(`“${said}”를 찾지 못했어요 · 페어링되면 폰에서 바로 보낼 수 있어요`); return; }
    const i = pages.findIndex((p) => p.id === hit!.id);
    setPlaylist(pages); setOrigin('lounge'); setAt(i); setPaused(false); setMicFocused(false); revRef.current = null; setMode('stage'); pokeHud();
    say(`“${said}” → ${hit.title}`);
  }, [feeds, say, pokeHud]);

  const applyHeardRef = useRef<(text: string) => void>(() => {});
  const voicePlace = useMemo(() => ({ base: API_ORIGIN, headers: session ? { authorization: 'Bearer ' + session.token } : undefined }), [session]);
  const voice = useVoice((text) => applyHeardRef.current(text), voicePlace);
  const applyHeard = useCallback((text: string): void => {
    const cmd = voiceCommandOf(text);
    const said = text.length > 22 ? `${text.slice(0, 22)}…` : text;
    switch (cmd.kind) {
      case 'next': if (step(1)) say(`“${said}” → 다음 채널`); break;
      case 'prev': if (step(-1)) say(`“${said}” → 이전 채널`); break;
      case 'play': setPaused(false); pokeHud(); say(`“${said}” → 재생`); break;
      case 'pause': setPaused(true); pokeHud(); say(`“${said}” → 일시정지`); break;
      case 'again': setTurn((t) => t + 1); setPaused(false); pokeHud(); say(`“${said}” → 처음부터`); break;
      case 'shelf': if (mode === 'stage') openShelf(); else if (mode === 'gate') browse(pairedRef.current ? 'mine' : 'lounge'); say(`“${said}” → 채널 선반`); break;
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
      if (a === 'ok') browse(pairedRef.current ? 'mine' : 'lounge');
      else if (a === 'back') askExit();
      else if (a === 'blue') rePair();
      return;
    }
    if (mode === 'opening') return;
    if (mode === 'closed') {
      // No answer came: OK asks for the same page again, and only the person's own way back leads elsewhere.
      if (closed === 'unanswered' && a === 'ok') { setClosed(null); setMode('opening'); setAsks((n) => n + 1); return; }
      if (closed === 'unanswered' && a === 'back') { setClosed(null); clearDirectUrl(); browse(pairedRef.current ? 'mine' : 'lounge'); return; }
      if (a === 'ok') { setClosed(null); clearDirectUrl(); browse(pairedRef.current ? 'mine' : 'lounge'); }
      else if (a === 'back') askExit();
      return;
    }
    if (mode === 'shelf') {
      if (a === 'back') { closeShelf(); return; }
      // ▲ at the first row turns the shelf to the other tab: Mine ↔ 공개 Lounge (a paired set only has Mine to turn to).
      if (a === 'up' && shelfFocus < view.cols) { switchTab(tab === 'mine' ? 'lounge' : 'mine'); return; }
      if (a === 'up' || a === 'down' || a === 'left' || a === 'right' || a === 'chup' || a === 'chdown') { moveShelf(a); return; }
      if (a === 'ok') { if (feed.state === 'error') loadFeed(tab); else if (feed.state === 'ready') playAt(shelfFocus); return; }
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
  const gateOrigin = API_ORIGIN || location.origin;
  return (
    <div className="tv" data-mode={mode} data-heavy={playing?.heavy ? 'true' : undefined}>
      {playing ? (
        <Stage
          page={playing}
          frameKey={session?.frame ?? null}
          source={origin}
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
        // Only a pointer that moves wakes the HUD: a band that appeared under a resting pointer (a layout change) must not.
        <div className="tv-wake" onPointerMove={pokeHud} aria-hidden="true" />
      ) : null}
      {mode === 'gate' ? <Gate code={code} origin={gateOrigin} status={pairing} onBrowse={() => browse('lounge')} /> : null}
      {mode === 'shelf' ? (
        <Shelf
          feed={feed} focus={shelfFocus} cols={view.cols} playingId={playing?.id} tab={tab} paired={Boolean(paired)}
          onPlay={(i) => playAt(i)} onRetry={() => loadFeed(tab)} onTab={switchTab}
        />
      ) : null}
      {mode === 'opening' ? (
        <div className="tv-opening"><Kicker>TIFFIN TV</Kicker><p>티핀을 여는 중…</p></div>
      ) : null}
      {mode === 'closed' ? (
        <div className="tv-closed tv-safe">
          <div className="tv-glass tv-closed-card">
            <Kicker>TIFFIN TV</Kicker>
            <h1>{closed === 'private' ? '이 페이지는 비공개예요' : closed === 'unanswered' ? '페이지를 불러오지 못했어요' : '페이지를 찾을 수 없어요'}</h1>
            {closed === 'unanswered'
              ? <div className="tv-hints"><span><Kbd>OK</Kbd> 다시 시도</span><span><Kbd>↩</Kbd> 공개 Lounge</span></div>
              : <><p><Kbd>OK</Kbd>를 누르면 공개 Lounge를 바로 볼 수 있어요.</p>
                <div className="tv-hints"><span><Kbd>OK</Kbd> 공개 Lounge 둘러보기</span><span><Kbd>↩</Kbd> 종료</span></div></>}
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
