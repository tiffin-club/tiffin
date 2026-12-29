import { DRAW, DROP, drawAt, dropAt, liftAt, outline, pullAt, type Box, type Seat } from './draw.js';

/*
 * The button to an AI, which draws out into the field they write in (Door.tsx, Talk.tsx; the numbers are draw.ts's): one glass from the press
 * to the field and back, cut to its outline each frame, with its edge drawn on that line and its shadow only outside it. It takes the look of
 * the one from that of the other on the way, and stands in for both until it is there.
 */
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
type Look = { fill: string; edge: string; filter: string };
const FILTERS = { blur: 0, brightness: 1, saturate: 1 } as const;
const filterOf = (s: string): number[] => Object.entries(FILTERS).map(([k, none]) => parseFloat(new RegExp(k + '\\(([\\d.]+)').exec(s)?.[1] ?? String(none)));
const lookOf = (e: Element): Look => { const g = getComputedStyle(e); return { fill: g.backgroundColor, edge: /(?:rgba?|color)\([^)]*\)/.exec(g.boxShadow)?.[0] ?? 'transparent', filter: g.backdropFilter || g.getPropertyValue('-webkit-backdrop-filter') }; };
/** The glass of a button is its own, or that of the mark in it. */
const glassOf = (b: Element): Element => { const i = b.querySelector(':scope > i'); return i && getComputedStyle(b).boxShadow === 'none' ? i : b; };
const boxOf = (e: Element): Box => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; };
const NS = 'http://www.w3.org/2000/svg';

interface Glass { put: (parts: Parameters<typeof outline>[0], a: Look, b: Look, k: number) => void; mark: (from: Element, at: Box, on: number) => void; gone: () => void }
function glass(host: Element): Glass {
  const root = document.createElement('i'), body = document.createElement('i'), svg = (): [SVGSVGElement, SVGPathElement] => { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.append(p); return [s, p]; }, [under, dark] = svg(), [over, line] = svg();
  root.className = 'say-draws'; root.ariaHidden = 'true'; root.append(under, body, over); host.append(root); let m: HTMLElement | null = null; const at = host.getBoundingClientRect();
  root.style.translate = `${-at.left}px ${-at.top}px`;
  const mix = (a: string, b: string, k: number): string => `color-mix(in srgb, ${b} ${(k * 100).toFixed(1)}%, ${a})`, go = ([a, b]: readonly [number, number], k: number): number => a + (b - a) * k;
  return {
    put: (parts, a, b, k) => {
      const d = outline(parts), fa = filterOf(a.filter), fb = filterOf(b.filter), f = Object.keys(FILTERS).map((n, i) => `${n}(${go([fa[i]!, fb[i]!], k).toFixed(2)}${n === 'blur' ? 'px' : ''})`).join(' ');
      body.style.clipPath = `path("${d}")`; body.style.background = mix(a.fill, b.fill, k); body.style.setProperty('-webkit-backdrop-filter', f); body.style.backdropFilter = f;
      line.setAttribute('d', d); line.style.stroke = mix(a.edge, b.edge, k); over.style.clipPath = `path("${d}")`;
      dark.setAttribute('d', d); dark.style.cssText = `opacity:${go(DRAW.shadow, k)};filter:blur(${go(DRAW.blur, k) / 2}px);transform:translateY(${go(DRAW.y, k)}px)`; under.style.clipPath = `path(evenodd, "M-99 -99H9999V9999H-99Z${d}")`;
    },
    mark: (from, r, on) => {
      if (!m) { m = from.cloneNode(true) as HTMLElement; m.removeAttribute('aria-label'); m.className += ' say-mark'; root.append(m); m.style.color = getComputedStyle(from).color; }
      Object.assign(m.style, { left: r[0] + 'px', top: r[1] + 'px', width: r[2] + 'px', height: r[3] + 'px', opacity: String(on) });
    },
    gone: () => root.remove(),
  };
}

interface Saying { button: Element; look: Look; g: Glass; /** Where it stands now. */ now: Box; /** The field has it. */ drawn?: boolean; stop: () => void }
let saying: Saying | null = null;
/** Each frame, with the ms since it began, until it says it is done. */
function frames(each: (ms: number) => boolean): () => void { const t = performance.now(); let on = 0; const f = (): void => { if (!each(performance.now() - t)) on = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(on); }
const ends = (s: Saying): void => { s.stop(); s.g.gone(); s.button.removeAttribute('data-grows'); for (const e of document.querySelectorAll('[data-melts]')) e.removeAttribute('data-melts'); if (saying === s) saying = null; };
const begins = (button: Element): Saying | null => {
  const host = document.querySelector('.app'), now = boxOf(button); if (saying) ends(saying); if (calm() || !host || !now[2]) return null;
  const s: Saying = { button, look: lookOf(glassOf(button)), g: glass(host), now, stop: () => undefined }; button.setAttribute('data-grows', ''); return (saying = s);
};
/** What stands beside the button and close to it melts into it as it is pulled. */
const besideIt = (button: Element, [x, y]: Box): Element | null => [...button.parentElement?.querySelectorAll('.view-acts, .beside-acts') ?? []].find((e) => { const r = e.getBoundingClientRect(); return Math.abs(r.top - y) < 4 && x - r.right >= 0 && x - r.right < DRAW.press + 10; }) ?? null;

/** The press begins: its left end is pulled. What it gives back lets it go, where no field has taken it over by then. */
export function sayPulls(button: Element): () => void {
  const s = begins(button); if (!s) return () => undefined; const from = s.now, beside = besideIt(button, from), next = beside && boxOf(beside), mark = glassOf(button).matches('i') ? glassOf(button) : button.querySelector(':scope > i'); beside?.setAttribute('data-melts', '');
  s.stop = frames((ms) => { const p = pullAt(ms, from); s.now = p.box; s.g.put([p, ...(next ? [{ box: next }] : [])], s.look, s.look, 0); if (mark) s.g.mark(mark, p.box, 1); return ms > DRAW.pressMs; });
  return () => { if (saying === s && !s.drawn) lets(s); };
}
/** Let go with nothing opened: the button is itself again. */
function lets(s: Saying): void {
  if (!s.button.isConnected) { ends(s); return; } s.stop(); const from = s.now, to = boxOf(s.button), mark = s.button.querySelector(':scope > i');
  s.stop = frames((ms) => { if (ms > 220) { ends(s); return true; } const k = 1 - (1 - ms / 220) ** 3, at = from.map((v, i) => v + (to[i]! - v) * k) as unknown as Box; s.now = at; s.g.put([{ box: at }], s.look, s.look, 0); if (mark) s.g.mark(mark, at, 1); return false; });
}
/** The faces over the field, which come out of its glass as one drop (Faces.tsx). `data-seats` says where they stand. */
interface Out { at: Seat[]; put: (ms: number, bar: Box) => ReturnType<typeof dropAt>; done: () => void }
function outOf(field: HTMLElement): Out | null {
  const el = field.parentElement?.querySelector<HTMLElement>('.tk-picks'), at = JSON.parse(el?.dataset.seats ?? '[]') as Seat[]; if (!el || !at.length) return null; el.setAttribute('data-draws', '');
  const faces = [...el.querySelectorAll<HTMLElement>(':scope > button')];
  return { at, done: () => { el.removeAttribute('data-draws'); for (const f of faces) { f.style.opacity = ''; for (const n of ['--dx', '--dy', '--grows']) f.style.removeProperty(n); } }, put: (ms, bar) => {
    const d = dropAt(ms, bar, at), r = el.getBoundingClientRect(); d.faces.forEach((f, i) => { const b = faces[i]; if (!b) return; b.style.setProperty('--dx', `${bar[0] + bar[2] - r.right}px`); b.style.setProperty('--dy', `${d.a[1] - r.top - DROP.r[0]}px`); b.style.opacity = String(f.on); b.style.setProperty('--grows', String(f.d / at[i]![1])); }); return d;
  } };
}
/** The field is there: the glass draws out into it, wherever the keys have it, and what is written in it comes once there is room. */
export function sayDraws(field: HTMLElement): void {
  const seen = (e: Element): boolean => e.getBoundingClientRect().width > 0, s = saying ?? ((b): Saying | null => (b ? begins(b) : null))([...document.querySelectorAll('.focus-say, .beside-talk')].find(seen)); if (!s) return; s.drawn = true;
  const from = s.now, look = lookOf(field), mark = s.button.querySelector(':scope > i'); s.stop(); for (const e of document.querySelectorAll('[data-melts]')) e.removeAttribute('data-melts');
  field.setAttribute('data-draws', ''); const out = outOf(field);
  s.stop = frames((ms) => {
    if (ms > DRAW.ms || !field.isConnected) { out?.done(); field.removeAttribute('data-draws'); field.style.removeProperty('--drawn'); ends(s); return true; }
    const p = drawAt(ms, from, boxOf(field)); s.now = p.box; s.g.put([p.box[3] > 64 ? { box: p.box, r: 32 } : p, ...(out ? [out.put(ms, p.box)] : [])], s.look, look, liftAt(ms)); if (mark) s.g.mark(mark, [p.box[0] + p.box[2] - from[2], p.box[1], from[2], p.box[3]], Math.max(0, 1 - ms / 90)); field.style.setProperty('--drawn', String(Math.min(1, Math.max(0, (ms / DRAW.ms - .42) / .3)))); return false;
  });
}
/** How long the faces take to be the field's again as it goes. */
const IN = 220;
/** The field goes: back into the button it came from, where that is still there. */
export function sayGoes(field: HTMLElement): void {
  if (saying) ends(saying); const b = [...document.querySelectorAll('.focus-say')].find((e) => e.getBoundingClientRect().width > 0), from = boxOf(field), look = lookOf(field); if (!b || !from[2]) return; const s = begins(b); if (!s) return; s.drawn = true;
  const seats = JSON.parse(field.parentElement?.querySelector<HTMLElement>('.tk-picks')?.dataset.seats ?? '[]') as Seat[], to = s.now, mark = b.querySelector(':scope > i'), beside = b.parentElement?.querySelector<HTMLElement>('.view-acts, .beside-acts');
  s.stop = frames((ms) => { const on = Math.min(1, Math.max(0, (ms / DRAW.ms - .42) / .3)); if (beside) beside.style.opacity = on < 1 && b.isConnected ? String(on) : ''; if (ms > DRAW.ms || !b.isConnected) { ends(s); return true; } const p = drawAt(ms, from, to); s.now = p.box; s.g.put([p.box[3] > 64 ? { box: p.box, r: 32 } : p, ...(seats.length && ms < IN ? [dropAt((1 - ms / IN) * DROP.ms, p.box, seats)] : [])], look, s.look, liftAt(ms)); if (mark) s.g.mark(mark, [p.box[0] + p.box[2] - to[2], p.box[1], to[2], p.box[3]], on); return false; });
}
