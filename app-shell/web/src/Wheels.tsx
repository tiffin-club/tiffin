import { useEffect, useRef, useState, type JSX } from 'react';

/*
 * The birth date on wheels, ported from Campsite (Age.tsx; owner 12-07: rolling, not typing; no Month/Day/Year words,
 * no empty row). The wheels start on January 1 of this year, a date that cannot pass, and Continue lights only once
 * the year has been rolled, so a careless tap sends nothing. A month or day never touched is not sent: the server
 * then reads the year alone, the safe way.
 */
const ROW = 44;
type Part = 'year' | 'month' | 'day';
const ORDER: Part[] = (() => {
  const o = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric' }).formatToParts(new Date(2000, 0, 2))
    .map((p) => p.type).filter((t): t is Part => t === 'year' || t === 'month' || t === 'day');
  return o.length === 3 ? o : ['month', 'day', 'year'];
})();
const MONTHS = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(2000, i, 1)));

/** One rolling column. A pick is the row it comes to rest on after the person rolls it. */
function Wheel({ name, items, onPick }: { name: string; items: string[]; onPick: (i: number) => void }): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const pick = useRef(onPick); pick.current = onPick;
  const [at, setAt] = useState(0);
  const goal = useRef<number | null>(null);
  useEffect(() => {
    const el = ref.current!;
    let frame = 0, rest = 0;
    const paint = (): void => {
      frame = 0;
      const mid = el.scrollTop + el.clientHeight / 2;
      for (const c of Array.from(el.children) as HTMLElement[]) {
        const d = (c.offsetTop + ROW / 2 - mid) / ROW;
        c.style.transform = `rotateX(${Math.max(-70, Math.min(70, -d * 22))}deg)`;
        c.style.opacity = String(Math.max(0, 1 - Math.abs(d) * .32));
      }
    };
    const scroll = (): void => {
      if (!frame) frame = requestAnimationFrame(paint);
      clearTimeout(rest);
      rest = window.setTimeout(() => { const i = Math.round(el.scrollTop / ROW); goal.current = null; setAt(i); pick.current(i); }, 80);
    };
    paint();
    el.addEventListener('scroll', scroll, { passive: true });
    return () => { el.removeEventListener('scroll', scroll); cancelAnimationFrame(frame); clearTimeout(rest); };
  }, [items.length]);
  const step = (by: number): void => {
    const el = ref.current!;
    goal.current = Math.max(0, Math.min(items.length - 1, (goal.current ?? Math.round(el.scrollTop / ROW)) + by));
    el.scrollTo({ top: goal.current * ROW, behavior: 'smooth' });
  };
  return <div ref={ref} className="wheel" tabIndex={0} role="spinbutton" aria-label={name} aria-valuetext={items[at]}
    onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1); } }}>
    {items.map((t, i) => <div key={i} className="wheel-item" aria-hidden="true">{t}</div>)}
  </div>;
}

export function Wheels({ onDone }: { onDone: (born: { year: number; month?: number; day?: number }) => Promise<void> }): JSX.Element {
  const [busy, setBusy] = useState(false);
  const now = new Date().getFullYear();
  const years = Array.from({ length: 101 }, (_, i) => String(now - i));
  const [pick, setPick] = useState<Record<Part, number>>({ year: -1, month: -1, day: -1 });
  const year = now - Math.max(0, pick.year), month = Math.max(0, pick.month) + 1, days = new Date(year, month, 0).getDate();
  const day = Math.min(Math.max(0, pick.day) + 1, days);
  const rolled = pick.year > 0;
  const dated = pick.month >= 0 && pick.day >= 0;
  const columns: Record<Part, { name: string; items: string[] }> = {
    year: { name: 'Year', items: years },
    month: { name: 'Month', items: MONTHS },
    day: { name: 'Day', items: Array.from({ length: days }, (_, i) => String(i + 1)) },
  };
  const send = (): void => {
    if (busy || !rolled) return;
    setBusy(true);
    void onDone(dated ? { year, month, day } : { year }).catch(() => setBusy(false));
  };
  return <div className="form">
    <div className="wheels" aria-busy={busy}>
      {ORDER.map((p) => <Wheel key={p} name={columns[p].name} items={columns[p].items} onPick={(i) => setPick((o) => ({ ...o, [p]: i }))} />)}
    </div>
    <button className="btn solid tap" type="button" disabled={!rolled || busy} onClick={send}>Continue</button>
  </div>;
}
