import { useEffect, useRef, type CSSProperties, type JSX } from 'react';
import { Kbd, Kicker } from './Bits.js';
import { useFocusLens } from './lens.js';
import type { TvPage } from './tvData.js';

export interface Feed { state: 'idle' | 'loading' | 'ready' | 'error'; pages: TvPage[] }
export type ShelfTab = 'mine' | 'lounge';

/**
 * The channel shelf: Mine (a paired TV's person) or the public Lounge, as cards on liquid glass, the focused one wearing
 * the warm ring through a lens that glides between tiles as the D-pad moves (lens.ts). Four columns lying down, two
 * standing up (TvApp's `cols`). Focus is the TV's (`focus`), so the remote's keys are read in one place (TvApp).
 *
 * The tabs at the head turn the shelf between Mine and 공개 Lounge: a press on them by pointer, or ▲ at the first row by
 * remote (TvApp). Before a phone claims the set only the Lounge stands, and the Mine tab says how to open it.
 */
export function Shelf({ feed, focus, cols, playingId, tab, paired, onPlay, onRetry, onTab }: {
  feed: Feed; focus: number; cols: number; playingId?: string; tab: ShelfTab; paired: boolean;
  onPlay: (i: number) => void; onRetry: () => void; onTab: (t: ShelfTab) => void;
}): JSX.Element {
  const grid = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const lens = useFocusLens(track, '[data-focus]', `${focus}:${cols}:${feed.pages.length}:${feed.state}:${tab}`);
  useEffect(() => {
    grid.current?.querySelector<HTMLElement>(`[data-i="${focus}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [focus, feed.pages]);
  const ready = feed.state === 'ready', mine = tab === 'mine';
  const emptyText = mine ? '아직 Mine에 작품이 없어요.' : '아직 공개된 채널이 없어요.';
  return (
    <div className="tv-shelf" role="dialog" aria-label={mine ? 'Mine 채널 선반' : '공개 Lounge 채널 선반'}>
      <header className="tv-shelf-head">
        <div className="tv-shelf-title">
          <Kicker>TIFFIN TV</Kicker>
          <h2>{mine ? 'Mine' : '공개 Lounge'}</h2>
        </div>
        <div className="tv-shelf-tabs tv-glass" role="tablist" aria-label="채널 선반 전환">
          <button type="button" role="tab" className="tv-shelf-tab" aria-selected={mine} data-on={mine ? '' : undefined} data-locked={paired ? undefined : ''} onClick={() => onTab('mine')}>
            Mine{paired ? '' : ' 🔒'}
          </button>
          <button type="button" role="tab" className="tv-shelf-tab" aria-selected={!mine} data-on={!mine ? '' : undefined} onClick={() => onTab('lounge')}>공개 Lounge</button>
        </div>
        <div className="tv-shelf-count tv-glass">{ready ? `채널 ${feed.pages.length}개` : feed.state === 'error' ? '불러오지 못함' : '불러오는 중…'}</div>
      </header>
      {feed.state === 'error' ? (
        <div className="tv-shelf-empty">
          <div className="tv-glass tv-shelf-note">
            <p>{mine ? 'Mine을 불러오지 못했어요 · 폰 연결을 확인해 주세요.' : 'Lounge 채널을 불러오지 못했어요.'}</p>
            <button type="button" className="tv-btn tv-btn-primary" data-focus="" onClick={onRetry}>다시 시도</button>
            <p className="tv-dim"><Kbd>OK</Kbd> 다시 시도 · <Kbd>↩</Kbd> 닫기</p>
          </div>
        </div>
      ) : !ready ? (
        <div className="tv-shelf-empty"><div className="tv-glass tv-shelf-note"><p>{mine ? 'Mine을 불러오는 중…' : 'Lounge 채널을 불러오는 중…'}</p></div></div>
      ) : feed.pages.length === 0 ? (
        <div className="tv-shelf-empty">
          <div className="tv-glass tv-shelf-note">
            <p>{emptyText}</p>
            {mine && paired ? <p className="tv-dim"><Kbd>▲</Kbd> 공개 Lounge로 가기</p> : null}
          </div>
        </div>
      ) : (
        <div className="tv-shelf-grid" ref={grid}>
          <div className="tv-shelf-track" ref={track} style={{ '--cols': cols } as CSSProperties}>
            {lens ? <div className="tv-lens" style={lens} aria-hidden="true" /> : null}
            {feed.pages.map((p, i) => (
              <button
                key={p.id}
                type="button"
                data-i={i}
                className="tv-card tv-glass"
                data-focus={i === focus ? '' : undefined}
                data-playing={p.id === playingId ? '' : undefined}
                data-heavy={p.heavy ? '' : undefined}
                onClick={() => onPlay(i)}
                style={{ '--card-color': p.color } as CSSProperties}
              >
                <span className="tv-card-cover">
                  {p.cover ? <img src={p.cover} alt="" draggable={false} loading={i < 12 ? 'eager' : 'lazy'} decoding="async" /> : null}
                  <span className="tv-card-no">{String(i + 1).padStart(2, '0')}</span>
                  {p.id === playingId ? <span className="tv-card-now">지금 재생 중</span> : null}
                </span>
                <span className="tv-card-title">{p.title}</span>
                <span className="tv-card-meta">{[p.maker, p.tiffin].filter(Boolean).join(' · ')}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <footer className="tv-shelf-foot">
        <span><Kbd>OK</Kbd> 재생</span>
        <span><Kbd>◀</Kbd><Kbd>▶</Kbd><Kbd>▲</Kbd><Kbd>▼</Kbd> 이동</span>
        <span><Kbd>채널 ▲▼</Kbd> 채널 넘기기</span>
        {paired ? <span><Kbd>▲</Kbd> 맨 윗줄에서 Mine ↔ 공개 Lounge</span> : null}
        <span><Kbd>↩</Kbd> 닫기</span>
      </footer>
    </div>
  );
}
