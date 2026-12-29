/*
 * One glass that becomes another: it begins as the button that was pressed and draws out into what the press opens, in one move with no
 * stop in it, and back by as much as it had grown. It lies over both and stands in for them while it moves; it holds nothing and hears no press.
 */
export interface Spot { left: number; top: number; width: number; height: number; round: number }
/** Slow at both ends, quickest in the middle. */
export const GROWS = 'cubic-bezier(.37, 0, .63, 1)';
export interface Growing { /** It stands where it was going. */ done: Promise<boolean>; /** What is left of the way, in ms. */ left: () => number; back: () => void; /** Away at once, or over so many ms. */ drop: (ms?: number) => void }

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Where a tray stands once it is up: it is drawn small until then. */
export const trayOf = (e: HTMLElement): Omit<Spot, 'round'> => { const was = e.style.transform, now = e.style.transition; e.style.transition = 'none'; e.style.transform = 'none'; const r = e.getBoundingClientRect(); e.style.transform = was; e.style.transition = now; return { left: r.left, top: r.top, width: r.width, height: r.height }; };
const roundOf = (e: Element, r: DOMRect): number => Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, r.height / 2, r.width / 2);
/** Where a mark stands now, as it is seen. */
export const spotOf = (e: Element, of: Element = e): Spot => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height, round: /%$/.test(getComputedStyle(of).borderTopLeftRadius) ? Math.min(r.width, r.height) / 2 : roundOf(of, r) }; };

/** From where `from` stands to `to`, in the glass of `look`. Its mark goes along at the right end where `mark` is given. None for a person who asked for less motion. */
export function grow(from: Element, to: Spot, o: { ms: number; look?: Element; mark?: Element | undefined; name: string; host?: Element | null; ease?: string; /** Where it begins, where that is not where `from` is seen. */ from?: Spot }): Growing | null {
  const host = o.host ?? document.querySelector('.app'), look = o.look ?? from; if (calm() || !host || !from.animate) return null;
  const a = o.from ?? spotOf(from, look), g = getComputedStyle(look), e = document.createElement('i'), at = host.getBoundingClientRect();
  e.className = `grows ${o.name}`; e.ariaHidden = 'true';
  Object.assign(e.style, { background: g.background, boxShadow: g.boxShadow, backdropFilter: g.backdropFilter, webkitBackdropFilter: g.backdropFilter, color: g.color });
  if (o.mark) { const m = o.mark.cloneNode(true) as HTMLElement, k = (from as HTMLElement).offsetWidth ? a.width / (from as HTMLElement).offsetWidth : 1; Object.assign(m.style, { width: a.width / k + 'px', height: a.height / k + 'px', scale: String(k) }); e.append(m); }
  host.append(e);
  const box = (s: Spot): Keyframe => ({ left: s.left - at.left + 'px', top: s.top - at.top + 'px', width: s.width + 'px', height: s.height + 'px', borderRadius: s.round + 'px' });
  const run = e.animate([box(a), box(to)], { duration: o.ms, easing: o.ease ?? GROWS, fill: 'both' }), ends: ((yes: boolean) => void)[] = [], done = new Promise<boolean>((ok) => ends.push(ok));
  let away = false;
  run.onfinish = () => { if (run.playbackRate < 0) { e.remove(); ends[0]!(false); } else ends[0]!(true); };
  return {
    done, left: () => Math.max(0, o.ms - Number(run.currentTime ?? o.ms)),
    back: () => { if (away) return; away = true; if (!Number(run.currentTime)) { e.remove(); ends[0]!(false); } else run.reverse(); },
    drop: (ms = 0) => { away = true; ends[0]!(false); if (!ms) { e.remove(); return; } e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).onfinish = () => e.remove(); },
  };
}

/* A press on the way to say something: the button draws out into the field from the moment the finger is on it (Door.tsx, Talk.tsx). */
export const SAY_GROWS_MS = 600;
let saying: Growing | null = null;
/** The press begins. */
export function sayGrows(button: Element, to: (Spot & { bottom?: string })): void {
  saying?.drop(); const i = button.querySelector(':scope > i'), look = i && getComputedStyle(button).boxShadow === 'none' ? i : button;
  if (to.bottom) { const p = document.createElement('i'); Object.assign(p.style, { position: 'absolute', left: '0', width: '0', bottom: to.bottom, height: to.height + 'px' }); document.querySelector('.app')!.append(p); to = { ...to, top: p.getBoundingClientRect().top }; p.remove(); }
  const g = grow(button, to, { ms: SAY_GROWS_MS, look, mark: i ?? undefined, name: 'say-grows door' }); if (!g) return;
  saying = g; button.setAttribute('data-grows', ''); void g.done.then((stands) => { if (!stands) { button.removeAttribute('data-grows'); if (saying === g) saying = null; } });
}
/** Let go before it was a held press: back by as much as it had grown. */
export const sayShrinks = (): void => { saying?.back(); };
/** The field takes it over: what is left of the way, in ms, and the glass goes as it stands there. */
export function sayStands(held: boolean): number | null {
  const g = saying; saying = null; if (!g) return null; if (!held) { g.drop(); return null; }
  const left = g.left(); void g.done.then((yes) => { if (yes) g.drop(160); }); return left;
}
