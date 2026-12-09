import { useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react';
import { LAPS, START_YEAR, detent, lapRow, recentre, startRow, ticks, valueOf, yearsBack } from './wheel.js';

/*
 * The birth date on wheels, ported from Campsite (Age.tsx; owner 12-07: rolling, not typing; no Month/Day/Year words,
 * no empty row). Owner 12-09: the year wheel rests on 2000, and a roll is a ratchet: every row it passes clicks, a
 * short tick heard and, where the phone can, felt, and the row coming into the window gives a small kick. Continue
 * lights once a wheel has been rolled by hand, so a careless tap sends nothing. A month or day never touched is not
 * sent: the server then reads the year alone, the safe way. Owner 12-09 ("대칭감 없고"): the card fills the column, edge
 * to edge with the talk, and the month and day wheels go round, so every column shows rows above and below its window.
 */
const ROW = 44;
type Part = 'year' | 'month' | 'day';
const ORDER: Part[] = (() => {
  const o = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric' }).formatToParts(new Date(2000, 0, 2))
    .map((p) => p.type).filter((t): t is Part => t === 'year' || t === 'month' || t === 'day');
  return o.length === 3 ? o : ['month', 'day', 'year'];
})();
const MONTHS = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(2000, i, 1)));

/**
 * The ratchet's click: a few milliseconds of a high, quickly dying tone, and a short buzz where the phone can: the
 * vibration API, or on iOS (Safari 18+, which has none) the tick a switch gives when its label is pressed.
 */
let audio: AudioContext | null = null;
const wake = (): void => {
  try { audio ??= new AudioContext(); if (audio.state === 'suspended') void audio.resume(); } catch { audio = null; }
};
let tap: HTMLLabelElement | null = null;
const buzz = (): void => {
  if (navigator.vibrate) { navigator.vibrate(4); return; }
  if (!tap) {
    tap = document.createElement('label'); tap.ariaHidden = 'true'; tap.style.display = 'none';
    const s = document.createElement('input'); s.type = 'checkbox'; s.setAttribute('switch', ''); s.tabIndex = -1;
    tap.append(s); document.body.append(tap);
  }
  tap.click();
};
const click = (): void => {
  buzz();
  if (!audio || audio.state !== 'running') return;
  const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(2400, t); o.frequency.exponentialRampToValueAtTime(900, t + .012);
  g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.0001, t + .018);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .02);
};

/** One rolling column. A pick is the row it comes to rest on; `hand` says whether the person rolled it there. */
function Wheel({ name, items, start, round = false, onPick }: { name: string; items: string[]; start: number; round?: boolean; onPick: (i: number, hand: boolean) => void }): JSX.Element {
  const n = items.length;
  const rows = round ? Array.from({ length: n * LAPS }, (_, i) => items[i % n]!) : items;
  const value = (row: number): number => (round ? valueOf(row, n) : row);
  const ref = useRef<HTMLDivElement>(null);
  const pick = useRef(onPick); pick.current = onPick;
  const [at, setAt] = useState(start);
  const goal = useRef<number | null>(null);
  const hand = useRef(false);
  const seen = useRef(start);
  // On mount, and when the days in a month change, the wheel sits on its value (in the middle lap where it goes round).
  useLayoutEffect(() => { ref.current!.scrollTop = (round ? lapRow(Math.min(seen.current, n - 1), n) : seen.current) * ROW; }, [n]);
  useEffect(() => {
    const el = ref.current!;
    let frame = 0, rest = 0, last = el.scrollTop;
    const paint = (): void => {
      frame = 0;
      // Drawn by the detent: the rows sit where the ratchet holds them, not where the roll is.
      const pos = el.scrollTop / ROW, held = (Math.floor(pos) + detent(pos - Math.floor(pos))) * ROW;
      const mid = held + el.clientHeight / 2, shift = el.scrollTop - held;
      for (const c of Array.from(el.children) as HTMLElement[]) {
        const d = (c.offsetTop + ROW / 2 - mid) / ROW;
        c.style.transform = `translateY(${shift}px) rotateX(${Math.max(-70, Math.min(70, -d * 22))}deg)`;
        c.style.opacity = String(Math.max(0, 1 - Math.abs(d) * .32));
      }
      // The ratchet: a click for the rows passed, and the row now in the window kicks.
      if (hand.current && ticks(last, el.scrollTop, ROW)) {
        click();
        const row = el.children[Math.round(el.scrollTop / ROW)] as HTMLElement | undefined;
        row?.animate([{ scale: 1.12 }, { scale: 1 }], { duration: 140, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
      last = el.scrollTop;
    };
    const scroll = (): void => {
      if (!frame) frame = requestAnimationFrame(paint);
      clearTimeout(rest);
      rest = window.setTimeout(() => {
        const r = Math.round(el.scrollTop / ROW), i = value(r);
        if (round && r !== recentre(r, n)) { last = recentre(r, n) * ROW; el.scrollTop = last; }
        goal.current = null; seen.current = i; setAt(i); pick.current(i, hand.current);
      }, 80);
    };
    const touched = (): void => { hand.current = true; wake(); };
    paint();
    el.addEventListener('scroll', scroll, { passive: true });
    for (const e of ['pointerdown', 'wheel', 'keydown', 'touchstart'] as const) el.addEventListener(e, touched, { passive: true });
    return () => {
      el.removeEventListener('scroll', scroll); cancelAnimationFrame(frame); clearTimeout(rest);
      for (const e of ['pointerdown', 'wheel', 'keydown', 'touchstart'] as const) el.removeEventListener(e, touched);
    };
  }, [rows.length]);
  const step = (by: number): void => {
    const el = ref.current!;
    goal.current = Math.max(0, Math.min(rows.length - 1, (goal.current ?? Math.round(el.scrollTop / ROW)) + by));
    el.scrollTo({ top: goal.current * ROW, behavior: 'smooth' });
  };
  return <div ref={ref} className="wheel" tabIndex={0} role="spinbutton" aria-label={name} aria-valuetext={items[at]}
    onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1); } }}>
    {rows.map((t, i) => <div key={i} className="wheel-item" aria-hidden="true">{t}</div>)}
  </div>;
}

export function Wheels({ onDone, onSkip }: { onDone: (born: { year: number; month?: number; day?: number }) => Promise<void>; onSkip: () => void }): JSX.Element {
  const [busy, setBusy] = useState(false);
  const now = new Date().getFullYear();
  const years = yearsBack(now), yearRow = startRow(years, START_YEAR);
  const [pick, setPick] = useState<Record<Part, number>>({ year: yearRow, month: 0, day: 0 });
  const [rolled, setRolled] = useState<Record<Part, boolean>>({ year: false, month: false, day: false });
  const year = Number(years[pick.year] ?? now), month = pick.month + 1, days = new Date(year, month, 0).getDate();
  const day = Math.min(pick.day + 1, days);
  const ready = rolled.year || rolled.month || rolled.day;
  const dated = rolled.month && rolled.day;
  const columns: Record<Part, { name: string; items: string[]; start: number; round?: boolean }> = {
    year: { name: 'Year', items: years, start: yearRow },
    month: { name: 'Month', items: MONTHS, start: 0, round: true },
    day: { name: 'Day', items: Array.from({ length: days }, (_, i) => String(i + 1)), start: 0, round: true },
  };
  const send = (): void => {
    if (busy || !ready) return;
    setBusy(true);
    void onDone(dated ? { year, month, day } : { year }).catch(() => setBusy(false));
  };
  return <div className="form">
    <div className="wheels" aria-busy={busy}>
      {ORDER.map((p) => <Wheel key={p} name={columns[p].name} items={columns[p].items} start={columns[p].start} round={columns[p].round}
        onPick={(i, hand) => { setPick((o) => ({ ...o, [p]: i })); if (hand) setRolled((r) => (r[p] ? r : { ...r, [p]: true })); }} />)}
    </div>
    <button className="btn solid tap" type="button" disabled={!ready || busy} onClick={send}>Continue</button>
    {/* Owner 12-09: the birth date is not required; skipping is a small way past, not an equal choice. */}
    <button className="btn skip tap" type="button" disabled={busy} onClick={onSkip}>Skip</button>
  </div>;
}
