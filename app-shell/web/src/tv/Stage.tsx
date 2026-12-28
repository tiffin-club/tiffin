import { useEffect, useRef, useState, type JSX } from 'react';
import { Kbd, MicIcon, PlayPauseIcon } from './Bits.js';
import { clock, playSrc, progressOf, type TvPage } from './tvData.js';

export type SafeBox = { top: number; right: number; bottom: number; left: number };

/**
 * The lean-back stage: the work plays in the app's own sandboxed frame (the same `/play/<id>` route and sandbox the app
 * uses; nothing of the CSP is loosened), over the whole screen, with the 5% overscan box told to the page (`tfsafe`,
 * and again over the bridge whenever the set turns on its stand). The HUD is liquid glass over the work: title, channel
 * count, the work's own clock, the 🎤 말하기 pill and hints for the buttons the white SolarCell remote really has.
 */
export function Stage({ page, frameKey, source, index, total, paused, hudOn, safe, micFocused, listening, turn, onMic, onActivity }: {
  page: TvPage; /** The paired TV's frame key (src/tv/frame.ts): it lets the set play its person's Mine, and the packaged bundle frame the page from file://. */
  frameKey?: string | null; source: 'mine' | 'lounge';
  index: number; total: number; paused: boolean; hudOn: boolean; safe: SafeBox;
  micFocused: boolean; listening: boolean; turn: number; onMic: () => void; onActivity: () => void;
}): JSX.Element {
  const frame = useRef<HTMLIFrameElement>(null);
  const loaded = useRef(false);
  const [time, setTime] = useState<{ t: number; d: number } | null>(null);

  useEffect(() => { loaded.current = false; setTime(null); }, [page.id, turn]);

  useEffect(() => {
    const onMsg = (e: MessageEvent): void => {
      const f = frame.current;
      if (!f || e.source !== f.contentWindow) return;
      const d = e.data as { tiffin?: string; t?: number; d?: number } | null;
      if (d && d.tiffin === 'time' && typeof d.t === 'number' && typeof d.d === 'number' && d.d > 0) setTime({ t: d.t, d: d.d });
    };
    addEventListener('message', onMsg);
    return () => removeEventListener('message', onMsg);
  }, []);

  // The overscan box is the set's own (landscape or upright): told again when the stand turns it.
  useEffect(() => {
    if (loaded.current) frame.current?.contentWindow?.postMessage({ tiffin: 'safe', ...safe }, '*');
  }, [safe.top, safe.right, safe.bottom, safe.left]);

  // Pause and resume are the app's own word to the bridge ({tiffin:'pause'}, web/src/Pages.tsx).
  useEffect(() => {
    if (loaded.current) frame.current?.contentWindow?.postMessage({ tiffin: 'pause', on: paused }, '*');
  }, [paused]);

  const onLoad = (): void => {
    loaded.current = true;
    const w = frame.current?.contentWindow;
    if (w) {
      w.postMessage({ tiffin: 'safe', ...safe }, '*');
      w.postMessage({ tiffin: 'named', title: page.title }, '*');
      w.postMessage({ tiffin: 'stage', on: true, turns: 'y' }, '*');
      w.postMessage({ tiffin: 'inside', on: true, game: false }, '*');
      w.postMessage({ tiffin: 'shown' }, '*');
      w.postMessage({ tiffin: 'pause', on: paused }, '*');
    }
    // The remote's keys are the TV's (TvApp): the frame never keeps the focus a click inside it would give.
    frame.current?.blur();
  };

  const pct = progressOf(time, index, total);
  return (
    <div className="tv-stage" onPointerMove={onActivity} onTouchStart={onActivity}>
      <iframe
        key={`${page.id}:${turn}`}
        ref={frame}
        className="tv-frame"
        src={playSrc(page, frameKey)}
        title={page.title}
        sandbox="allow-scripts allow-pointer-lock"
        allow="fullscreen"
        tabIndex={-1}
        onLoad={onLoad}
      />
      <div className="tv-paused" data-on={paused ? 'true' : 'false'} aria-hidden={!paused}>
        <span aria-hidden="true">❚❚</span> 일시정지
      </div>
      <div className="tv-hud" data-on={hudOn ? 'true' : 'false'} aria-hidden={!hudOn}>
        <div className="tv-hud-inner">
          <div className="tv-hud-main">
            <div className="tv-kicker"><i aria-hidden="true" />TIFFIN TV · {source === 'mine' ? 'Mine' : '공개 Lounge'}</div>
            <div className="tv-hud-title">{page.title}</div>
            <div className="tv-hud-meta">
              {page.tiffin ? <span>{page.tiffin}</span> : null}
              {page.maker ? <span>{page.maker}</span> : null}
              <span className="tv-hud-num">채널 {index + 1} / {total}</span>
              {time ? <span className="tv-hud-time">{clock(time.t)} / {clock(time.d)}</span> : null}
            </div>
          </div>
          <div className="tv-hud-side">
            <button
              type="button"
              className="tv-voice-pill tv-glass"
              data-focus={micFocused ? '' : undefined}
              data-listen={listening ? '' : undefined}
              onClick={onMic}
              aria-label="말하기 — 음성으로 채널을 바꾸고 재생을 조절합니다"
            >
              <MicIcon size={30} />
              <span>말하기</span>
              <em aria-hidden="true">▼</em>
            </button>
            <div className="tv-hud-keys">
              <span><Kbd>◀</Kbd><Kbd>▶</Kbd> 채널</span>
              <span><Kbd>▲</Kbd> 선반</span>
              <span><Kbd>OK</Kbd><Kbd><PlayPauseIcon /></Kbd> 재생/정지</span>
              <span><Kbd>↩</Kbd> 뒤로</span>
            </div>
            <div className="tv-hud-keys tv-hud-keys-sub">
              <span><Kbd>채널 ▲▼</Kbd> 다음 · 이전 채널</span>
            </div>
          </div>
        </div>
        <div className="tv-progress" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}
