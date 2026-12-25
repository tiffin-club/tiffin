import { type CSSProperties, type JSX, useEffect, useRef, useState } from 'react';
import type { PageInfo } from './api.js';
import { playSrc, versionOf } from './inplace.js';
import { type Plays, playsOf, REST_MS } from './plays.js';
import { safeQuery } from './safe.js';

/*
 * A card of Mine that plays (owner 12-25: "유튜브 틱톡급 ui"): the page its picture is of, over that picture, from the start, as a
 * phone shows it, so it comes in where the picture stood. It is the picture's, not the stage's: small, silent (no autoplay is
 * allowed), out of reach of any press or key, never handed to Focus, and its asks for data are refused, as off stage. Playing
 * here is not looking at it. Until the page says it stands ('settled'), and where it never does, the picture stays.
 */
export const PHONE_W = 390, PHONE_H = 844;
/** The box a cover is shot in (src/page/covers.ts FOCUS_BOX): told the same, the page stands as in its picture. */
const SHOT_BOX = { top: 59, right: 56, bottom: 110, left: 0 };

export function Preview({ p, held }: { p: PageInfo; /** Another card plays, or something covers Mine: it stands still where it was. */ held: boolean }): JSX.Element {
  const at = useRef<HTMLSpanElement>(null), frame = useRef<HTMLIFrameElement>(null), [scale, setScale] = useState(0), [stood, setStood] = useState(false);
  useEffect(() => {
    const read = (): void => setScale(at.current!.clientWidth / PHONE_W), ro = new ResizeObserver(read);
    read(); ro.observe(at.current!); return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const on = (e: MessageEvent): void => {
      const w = frame.current?.contentWindow, m = e.data as { tiffin?: unknown; n?: unknown } | null;
      if (!w || e.source !== w || !m) return;
      if (m.tiffin === 'settled') setStood(true);
      else if (m.tiffin === 'ask' && typeof m.n === 'number') w.postMessage({ tiffin: 'answer', n: m.n, ok: false, body: { error: 'OFF_STAGE' } }, '*');
    };
    addEventListener('message', on); return () => removeEventListener('message', on);
  }, []);
  const hold = (): void => frame.current?.contentWindow?.postMessage({ tiffin: 'pause', on: held }, '*');
  useEffect(hold, [held, stood]);
  return <span ref={at} className="cover-live" aria-hidden="true" data-stood={stood ? '' : undefined}>{scale > 0 && <iframe ref={frame} src={playSrc(p.id, p.key, safeQuery(SHOT_BOX), versionOf(p))} title="" tabIndex={-1} sandbox="allow-scripts" onLoad={hold} style={{ width: PHONE_W, height: PHONE_H, transform: `scale(${scale})` } as CSSProperties} />}</span>;
}

/** Which card plays (plays.ts playsOf). `over` and `out` go on a card a mouse can rest on; a finger never does. */
export function usePlaying(first: string | null, on: boolean, clear: boolean): { of: (key: string) => Plays; over: (key: string) => void; out: () => void } {
  const [rests, setRests] = useState<string | null>(null), wait = useRef(0);
  const [calm, setCalm] = useState(true);
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)'), saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const say = (): void => setCalm(still.matches || saving);
    say(); still.addEventListener('change', say); return () => still.removeEventListener('change', say);
  }, []);
  const out = (): void => { clearTimeout(wait.current); setRests(null); };
  useEffect(() => { if (!on || !clear) out(); }, [on, clear]);
  useEffect(() => () => clearTimeout(wait.current), []);
  return {
    of: (key) => playsOf(key, { first, rests, on, clear, calm }),
    over: (key) => { clearTimeout(wait.current); if (on && clear) wait.current = window.setTimeout(() => setRests(key), REST_MS); }, out,
  };
}
