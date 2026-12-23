import { useEffect, useRef, useState, type JSX } from 'react';

/**
 * A card's moving cover (src/page/loop.ts), laid over its still one: fetched when half the card is on screen, let go when
 * it leaves, so nothing off screen is fetched or played. Never where the person asked for less motion or less data.
 */
export function Loop({ src }: { src: string }): JSX.Element {
  const at = useRef<HTMLSpanElement>(null), [seen, setSeen] = useState(false), [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)'), saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
    let on = false;
    const say = (): void => { const play = on && !still.matches && !saving; setSeen(play); if (!play) setDrawn(false); };
    const eye = new IntersectionObserver((es) => { on = es[es.length - 1]!.isIntersecting; say(); }, { threshold: 0.5 });
    eye.observe(at.current!);
    still.addEventListener('change', say);
    return () => { eye.disconnect(); still.removeEventListener('change', say); };
  }, []);
  return <span ref={at} className="card-loop" aria-hidden="true">{seen && <img src={src} alt="" decoding="async" data-drawn={drawn || undefined} onLoad={() => setDrawn(true)} />}</span>;
}
