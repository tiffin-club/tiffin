import { DRAW, DROP, drawAt, dropAt, liftAt, outline, pullAt, tugAt, type Box, type Seat } from './draw.js';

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

/** `f`, of the way from the button to the field its glass is. */
interface Saying { button: Element; look: Look; /** The field's, once there is one. */ field: Look; f: number; g: Glass; /** Where it stands now. */ now: Box; /** The field has it. */ drawn?: boolean; stop: () => void }
let saying: Saying | null = null;
/** Each frame, with the ms since it began, until it says it is done. */
function frames(each: (ms: number) => boolean): () => void { const t = performance.now(); let on = 0; const f = (): void => { if (!each(performance.now() - t)) on = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(on); }
/** The button is there again at once, under the glass that goes: it does not come up by its own fade. */
const ends = (s: Saying): void => {
  s.stop(); s.g.gone(); const b = s.button as HTMLElement; b.removeAttribute('data-grows'); b.style.opacity = ''; b.setAttribute('data-grown', ''); requestAnimationFrame(() => requestAnimationFrame(() => b.removeAttribute('data-grown')));
  for (const e of document.querySelectorAll('[data-melts]')) e.removeAttribute('data-melts'); if (saying === s) saying = null;
};
/** Taken up from where the glass is, where it is still on its way. */
const begins = (button: Element): Saying | null => {
  const host = document.querySelector('.app'), was = saying?.button === button ? saying : null, now = was?.now ?? boxOf(button); if (saying) ends(saying); if (calm() || !host || !now[2]) return null;
  const look = was?.look ?? lookOf(glassOf(button)), s: Saying = { button, look, field: was?.field ?? look, f: was?.f ?? 0, g: glass(host), now, stop: () => undefined }; button.removeAttribute('data-grown'); button.setAttribute('data-grows', ''); return (saying = s);
};
const seen = (e: Element): boolean => e.getBoundingClientRect().width > 0;
/** The way to say something that is on the screen: over a work, or beside one. */
const doorSeen = (): Element | undefined => [...document.querySelectorAll('.focus-say, .beside-talk')].find(seen);
/** What is drawn on the button's glass goes with it; beside a work it is the button's own words, and stays. */
const markOf = (b: Element): Element | null => b.querySelector(':scope > i');
/** What stands beside the button and close to it melts into it as it is pulled. */
const besideIt = (button: Element, [x, y]: Box, pulled: number = DRAW.press): Element | null => [...button.parentElement?.querySelectorAll('.view-acts, .beside-acts') ?? []].find((e) => { const r = e.getBoundingClientRect(); return Math.abs(r.top - y) < 4 && x - r.right >= 0 && x - r.right < pulled + 10; }) ?? null;

export interface Pull { /** The finger has gone so far to the left of where it came down. */ to: (d: number) => void; /** Let go of: where no field has taken it over by then, it is itself again. */ free: () => void }
/** The press begins: its left end is pulled. */
export function sayPulls(pressed: Element): Pull {
  const button = pressed.closest('.beside-talk') ?? pressed, s = begins(button); if (!s) return { to: () => undefined, free: () => undefined };
  const from = s.now, mark = markOf(button); let next: Box | null = null;
  const meets = (pulled?: number): void => { const e = next ? null : besideIt(button, from, pulled); if (e) { next = boxOf(e); e.setAttribute('data-melts', ''); } }; meets();
  const put = (p: ReturnType<typeof pullAt>): void => { s.now = p.box; s.g.put([p, ...(next ? [{ box: next }] : [])], s.look, s.field, s.f); if (mark) s.g.mark(mark, p.box, 1); };
  s.stop = frames((ms) => { put(pullAt(ms, from)); return ms > DRAW.pressMs; });
  return { to: (d) => { if (saying === s && !s.drawn) { s.stop(); const p = tugAt(d, from, 16); meets(from[0] - p.box[0]); put(p); } }, free: () => { if (saying === s && !s.drawn) lets(s); } };
}
/** Let go with nothing opened: the button is itself again. */
function lets(s: Saying): void {
  if (!s.button.isConnected) { ends(s); return; } s.stop(); const from = s.now, f = s.f, to = boxOf(s.button), mark = markOf(s.button);
  s.stop = frames((ms) => { if (ms > 220) { ends(s); return true; } const k = 1 - (1 - ms / 220) ** 3, at = from.map((v, i) => v + (to[i]! - v) * k) as unknown as Box; s.now = at; s.f = f * (1 - k); s.g.put([{ box: at }], s.look, s.field, s.f); if (mark) s.g.mark(mark, at, 1); return false; });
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
/** How soon the glass follows the keys, which carry the field up under it. */
const KEYS = 40;
/** The field is there: the glass draws out into it, wherever the keys have it, and what is written in it comes once there is room. */
export function sayDraws(field: HTMLElement): void {
  const s = saying ?? ((b): Saying | null => (b ? begins(b) : null))(doorSeen()); if (!s) return; s.drawn = true;
  const from = s.now, f = s.f, mark = markOf(s.button); s.field = lookOf(field); s.stop(); for (const e of document.querySelectorAll('[data-melts]')) e.removeAttribute('data-melts');
  field.setAttribute('data-draws', ''); const out = outOf(field); let y = boxOf(field)[1], was = 0;
  s.stop = frames((ms) => {
    if (ms > DRAW.ms || !field.isConnected) { out?.done(); field.removeAttribute('data-draws'); field.style.removeProperty('--drawn'); ends(s); return true; }
    const to = boxOf(field); y += (to[1] - y) * (1 - Math.exp(-(ms - was) / KEYS)); was = ms; const p = drawAt(ms, from, [to[0], y, to[2], to[3]]); s.now = p.box; s.f = f + (1 - f) * liftAt(ms); s.g.put([p.box[3] > 64 ? { box: p.box, r: 32 } : p, ...(out ? [out.put(ms, p.box)] : [])], s.look, s.field, s.f); if (mark) s.g.mark(mark, [p.box[0] + p.box[2] - from[2], p.box[1], from[2], p.box[3]], Math.max(0, 1 - ms / 90)); field.style.setProperty('--drawn', String(Math.min(1, Math.max(0, (ms / DRAW.ms - .42) / .3)))); return false;
  });
}
/** How long the faces take to be the field's again as it goes. */
const IN = 220;
/** The field goes: back into the button it came from, where that is still there, from as far as it had come. The button is looked at each frame: it may be coming back to its size. */
export function sayGoes(field: HTMLElement): void {
  const half = saying?.drawn ? { now: saying.now, f: saying.f, look: saying.look, field: saying.field } : null; if (saying) ends(saying); const b = doorSeen() as HTMLElement | undefined, from = half?.now ?? boxOf(field), look = lookOf(field); if (!b || !from[2]) return; const s = begins(b); if (!s) return; s.drawn = true; s.field = half?.field ?? look; if (half) s.look = half.look;
  const f = half?.f ?? 1, seats = JSON.parse(field.parentElement?.querySelector<HTMLElement>('.tk-picks')?.dataset.seats ?? '[]') as Seat[], mark = markOf(b), beside = b.parentElement?.querySelector<HTMLElement>('.view-acts, .beside-acts');
  s.stop = frames((ms) => { const on = Math.min(1, Math.max(0, (ms / DRAW.ms - .42) / .3)); if (beside) beside.style.opacity = on < 1 && b.isConnected ? String(on) : ''; if (!mark) b.style.opacity = String(on); if (ms > DRAW.ms || !b.isConnected) { ends(s); return true; } const to = boxOf(b), p = drawAt(ms, from, to); s.now = p.box; s.f = f * (1 - liftAt(ms)); s.g.put([p.box[3] > 64 ? { box: p.box, r: 32 } : p, ...(seats.length && !half && ms < IN ? [dropAt((1 - ms / IN) * DROP.ms, p.box, seats)] : [])], s.look, s.field, s.f); if (mark) s.g.mark(mark, [p.box[0] + p.box[2] - to[2], p.box[1], to[2], p.box[3]], on); return false; });
}
