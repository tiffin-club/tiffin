import type { JSX } from 'react';
import { Kbd, MicIcon } from './Bits.js';
import { heardText, missText, type Voice } from './useVoice.js';

/** The bars under the mic that follow the room's sound (the level hearing.ts reports). */
function Level({ level }: { level: number }): JSX.Element {
  const bars = [0.5, 0.8, 1, 0.72, 0.45];
  return (
    <span className="tv-voice-level" aria-hidden="true">
      {bars.map((b, i) => <i key={i} style={{ transform: `scaleY(${Math.max(0.18, Math.min(1, level * b * 1.6 + 0.12)).toFixed(2)})` }} />)}
    </span>
  );
}

/**
 * What the 🎤 말하기 pill opens into: a liquid-glass card over the work with the words as Scribe hears them (settled in
 * bright ink, the ones it may still change in dimmer), the level bars, and — when the TV cannot hear — the reason in plain
 * Korean, never a silent mic. 10-foot type; the same card in landscape and upright.
 */
export function VoiceOverlay({ voice }: { voice: Voice }): JSX.Element | null {
  if (voice.state === 'idle') return null;
  const { state, words, level, miss } = voice;
  const text = heardText(words);
  return (
    <div className="tv-voice tv-glass" data-state={state} role="status" aria-live="polite">
      <div className="tv-voice-head">
        <span className="tv-voice-dot" data-on={state === 'listening' ? 'true' : 'false'}><MicIcon size={36} /></span>
        <span className="tv-voice-label">
          {state === 'error' ? '말하기' : state === 'starting' ? '마이크를 여는 중…' : '듣고 있어요…'}
        </span>
        {state === 'listening' ? <Level level={level} /> : null}
        {state === 'error' ? null : (
          <span className="tv-voice-keys">
            <span><Kbd>OK</Kbd> 멈추기</span>
            <span><Kbd>↩</Kbd> 취소</span>
          </span>
        )}
      </div>
      {state === 'error' ? (
        <>
          <div className="tv-voice-text tv-voice-error">{missText(miss)}</div>
          <div className="tv-voice-keys tv-voice-keys-foot"><span><Kbd>OK</Kbd> 확인</span></div>
        </>
      ) : (
        <div className="tv-voice-text" data-empty={text ? undefined : ''}>
          {text ? (
            <>
              {words.said ? <span>{words.said}</span> : null}
              {words.soon ? <em>{words.said ? ' ' : ''}{words.soon}</em> : null}
            </>
          ) : (
            <span className="tv-voice-wait">“다음 채널”, “재생”, “정지”, “처음부터”, “선반”, “종료” — 또는 채널 이름</span>
          )}
        </div>
      )}
    </div>
  );
}
