/**
 * The colours of the page that plays in the reel, for the ink of what stands over it, as Focus takes them from its own page
 * (App.tsx `tone`). Every leaf's page says its colours once as it loads, on stage or not, so each is remembered by its window.
 */
import { useEffect, useRef } from 'react';

interface Said { c?: string; foot?: string; more?: string }
const ON_STAGE = '.reel .leaf[data-rel="0"] iframe';

export function useReelTone(on: boolean, at: string | null, tone: (c: string, where?: 'foot' | 'more') => void): void {
  const said = useRef(new WeakMap<object, Said>()), live = useRef(on);
  live.current = on;
  const put = (w: object): void => {
    const s = said.current.get(w);
    // What the last one said is not this one's: white ink until it has spoken.
    tone(s?.c ?? '#000000');
    tone(s?.foot ?? s?.c ?? '#000000', 'foot'); tone(s?.more ?? s?.c ?? '#000000', 'more');
  };
  useEffect(() => {
    const hear = (e: MessageEvent): void => {
      const m = e.data as { tiffin?: unknown; c?: unknown; more?: unknown } | null, w = e.source;
      if (!w || !m || (m.tiffin !== 'tone' && m.tiffin !== 'foot') || typeof m.c !== 'string') return;
      if (![...document.querySelectorAll<HTMLIFrameElement>('.reel .leaf iframe')].some((f) => f.contentWindow === w)) return;
      said.current.set(w, { ...said.current.get(w), ...(m.tiffin === 'tone' ? { c: m.c } : { foot: m.c, more: typeof m.more === 'string' ? m.more : m.c }) });
      if (live.current && document.querySelector<HTMLIFrameElement>(ON_STAGE)?.contentWindow === w) put(w);
    };
    addEventListener('message', hear);
    return () => removeEventListener('message', hear);
  }, []);
  useEffect(() => { const w = on ? document.querySelector<HTMLIFrameElement>(ON_STAGE)?.contentWindow : null; if (w) put(w); }, [on, at]);
}
