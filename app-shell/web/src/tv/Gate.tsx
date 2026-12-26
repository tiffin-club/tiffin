import { useEffect, useRef, type JSX } from 'react';
import { Kbd, Kicker } from './Bits.js';
import { Qr } from './Qr.js';
import { pairUrl } from './tvData.js';

/**
 * The first screen at `/tv`: the gate. A big QR (the phone's pair address, Step 2's page) and a 4-digit code stand on a
 * liquid-glass card; OK on the remote starts the public Lounge at once — no sign-in, no pairing backend yet, and the
 * status line says so. Two columns lying down (1920×1080), one standing up (1080×1920 on the rotating stand).
 */
export function Gate({ code, origin, onBrowse }: { code: string; origin: string; onBrowse: () => void }): JSX.Element {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => { button.current?.focus(); }, []);
  const url = pairUrl(origin, code);
  return (
    <div className="tv-gate tv-safe">
      <div className="tv-gate-copy">
        <Kicker>TIFFIN TV</Kicker>
        <h1 className="tv-gate-title">거실에서,<br />티핀을 틀다</h1>
        <p className="tv-gate-lead">폰으로 QR을 찍어 연결하거나, 리모컨 <Kbd>OK</Kbd> 한 번으로 공개 Lounge를 바로 시청하세요.</p>
        <ol className="tv-gate-steps">
          <li><span>1</span>폰 카메라로 QR 찍기</li>
          <li><span>2</span>화면의 4자리 코드 확인</li>
        </ol>
        <div className="tv-gate-status" data-pending="true">
          <i aria-hidden="true" />
          <span>폰 페어링은 준비 중 · 지금은 <b>그냥 둘러보기</b>로 바로 시청</span>
        </div>
        <button ref={button} type="button" className="tv-btn tv-btn-primary tv-gate-go" onClick={onBrowse}>
          그냥 둘러보기 <span aria-hidden="true">→</span>
        </button>
        <div className="tv-hints">
          <span><Kbd>OK</Kbd> 둘러보기</span>
          <span><Kbd>↩</Kbd> 종료</span>
        </div>
      </div>
      <div className="tv-qr-card tv-glass">
        <div className="tv-qr-mount">
          <Qr text={url} />
        </div>
        <div className="tv-qr-code" aria-label={`페어링 코드 ${code.split('').join(' ')}`}>
          {code.split('').map((digit, i) => <span key={i}>{digit}</span>)}
        </div>
        <div className="tv-qr-url">{url.replace(/^https?:\/\//, '')}</div>
      </div>
    </div>
  );
}
