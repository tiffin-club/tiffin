import { useRef, type JSX } from 'react';
import { Kbd, Kicker } from './Bits.js';
import { useFocusLens } from './lens.js';

export type SafeBox = { top: number; right: number; bottom: number; left: number };

/** The remote's Return at the root: the exit question a Samsung TV app is expected to ask before it closes. */
export function ExitModal({ focus, onTv, onCancel, onExit }: {
  focus: 'cancel' | 'exit'; onTv: boolean; onCancel: () => void; onExit: () => void;
}): JSX.Element {
  const buttons = useRef<HTMLDivElement>(null);
  const lens = useFocusLens(buttons, '[data-focus]', focus);
  return (
    <div className="tv-scrim" role="dialog" aria-modal="true" aria-label="티핀 종료 확인">
      <div className="tv-modal tv-glass">
        <Kicker>TIFFIN TV</Kicker>
        <h2>티핀을 종료할까요?</h2>
        <p className="tv-modal-lead">리모컨 <Kbd>◀</Kbd> <Kbd>▶</Kbd>로 고르고 <Kbd>OK</Kbd>로 확인, <Kbd>↩</Kbd>로 돌아갑니다.</p>
        {!onTv ? <p className="tv-modal-note">삼성 TV 앱(Tizen) 밖에서는 종료가 실행되지 않아요. 브라우저 미리보기에서는 탭을 닫아 주세요.</p> : null}
        <div className="tv-modal-buttons" ref={buttons}>
          {lens ? <div className="tv-lens tv-lens-btn" style={lens} aria-hidden="true" /> : null}
          <button type="button" className="tv-btn tv-modal-btn" data-focus={focus === 'cancel' ? '' : undefined} onClick={onCancel}>계속 보기</button>
          <button type="button" className="tv-btn tv-modal-btn" data-focus={focus === 'exit' ? '' : undefined} onClick={onExit}>종료</button>
        </div>
      </div>
    </div>
  );
}

/** The overscan guide (Yellow, or `?guide=1`): the 5% box the TV keeps every word inside, drawn over the screen it is on. */
export function Guide({ safe }: { safe: SafeBox }): JSX.Element {
  return (
    <div className="tv-guide" aria-hidden="true">
      <div className="tv-guide-out">
        <span>TV 화면 {typeof innerWidth === 'number' ? `${innerWidth}×${innerHeight}` : '1920×1080'} · 가장자리 5%는 세트에 따라 잘릴 수 있음</span>
      </div>
      <div className="tv-guide-box" style={{ top: safe.top, right: safe.right, bottom: safe.bottom, left: safe.left }}>
        <span className="tv-guide-tag">오버스캔 안전영역 5% · {1920 - safe.left - safe.right}×{1080 - safe.top - safe.bottom} (L/R {safe.left}px · T/B {safe.top}px)</span>
        {(['tl', 'tr', 'bl', 'br'] as const).map((c) => <i key={c} className={`tv-guide-corner ${c}`} />)}
      </div>
    </div>
  );
}

/** What `/tv/pair` says today: the address the gate's QR carries exists and tells the truth — phone pairing is Step 2. */
export function PairPhone({ code }: { code: string | null }): JSX.Element {
  return (
    <div className="tv-pair tv-safe">
      <div className="tv-pair-card tv-glass">
        <Kicker>TIFFIN TV</Kicker>
        <h1 className="tv-gate-title">TV 연결</h1>
        {code ? (
          <div className="tv-qr-code tv-pair-code" aria-label={`페어링 코드 ${code.split('').join(' ')}`}>
            {code.split('').map((digit, i) => <span key={i}>{digit}</span>)}
          </div>
        ) : null}
        <p className="tv-gate-lead">이 화면에서 TV를 연결하는 기능은 아직 준비 중입니다.</p>
        <p className="tv-pair-note">
          TV 화면의 4자리 코드와 이 주소는 다음 업데이트(폰 페어링)에서 쓰입니다. 지금은 TV에서 리모컨 <Kbd>OK</Kbd>로 <b>그냥 둘러보기</b>를 눌러 공개 Lounge를 바로 시청할 수 있어요.
        </p>
        <a className="tv-btn tv-btn-primary tv-gate-go" href="/">티핀 앱 열기 <span aria-hidden="true">→</span></a>
        <p className="tv-dim">tiffin.club/tv</p>
      </div>
    </div>
  );
}
