/* What is to be pressed in the browser's own menu to put a work on the Home Screen, which no page may open: the icon the work will be,
   and the three shapes in the order the browser has them. No words on it; said to a screen reader. A press anywhere, Back or Escape closes it alone. */
import { useEffect, useRef, type CSSProperties, type JSX } from 'react';
import { Chevron } from './CoverGrid.js';
import { backCloses } from './opener.js';

const SHAPES = [
  <><circle cx="6" cy="12" r=".9" fill="currentColor" /><circle cx="12" cy="12" r=".9" fill="currentColor" /><circle cx="18" cy="12" r=".9" fill="currentColor" /></>,
  <><path d="M12 14.5V3.5M8.5 6.7L12 3.2l3.5 3.5" /><path d="M8.5 10H7a1.5 1.5 0 0 0-1.5 1.5V19A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5v-7.5A1.5 1.5 0 0 0 17 10h-1.5" /></>,
  <><rect x="4" y="4" width="16" height="16" rx="4.5" /><path d="M12 8.5v7M8.5 12h7" /></>,
];

export function PinWay({ title, color, cover, from, onClose }: { title: string; color: string; cover: string | null; /** Where its picture stood on the postcard: it comes down from there. */ from: DOMRect | null; onClose: () => void }): JSX.Element {
  const icon = useRef<HTMLElement>(null), close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const el = icon.current, to = el?.getBoundingClientRect(); if (!el || !to || !from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }, []);
  useEffect(() => backCloses(() => close.current()), []);
  // They went to do it, and are gone from here.
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); close.current(); } }, left = (): void => { if (document.hidden) close.current(); };
    addEventListener('keydown', key, true); document.addEventListener('visibilitychange', left);
    return () => { removeEventListener('keydown', key, true); document.removeEventListener('visibilitychange', left); };
  }, []);
  return <button className="pin-way" type="button" autoFocus aria-label={`${title} on the Home Screen: Menu, Share, Add to Home Screen. Close`} onClick={onClose}>
    <span className="pin-bar"><i ref={icon} className="pin-icon" style={{ background: `${color}${cover ? ` center / cover url("${cover}")` : ''}` }} />
      <span className="pin-shapes">{SHAPES.map((s, i) => <span key={i} style={{ '--n': i } as CSSProperties}>{i > 0 && <Chevron />}<i><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{s}</svg></i></span>)}</span></span>
  </button>;
}
