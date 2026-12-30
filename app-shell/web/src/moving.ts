/*
 * When the app itself moves: a finger is down on it, or it scrolls, and for a moment after, while what was pressed opens or turns. On a
 * phone the works play on the app's own thread, so what can wait, waits: no new work begins to load beside the one on the screen, the
 * glass keeps the piece it has, and a work that costs much a frame draws every second one (src/play/bridge.client.js 'ease'). DOM-free but for `followsHands`.
 */
/** So long after the last of it the app is taken to be still: a turn, the box and a work opening are over by then (ms). */
export const SETTLES_MS = 450;
let moving = false, till: ReturnType<typeof setTimeout> | undefined;
const heard = new Set<(on: boolean) => void>();
export const movingNow = (): boolean => moving;
/** Hears it begin and end. */
export const onMoving = (f: (on: boolean) => void): (() => void) => { heard.add(f); return () => { heard.delete(f); }; };
const set = (on: boolean): void => { if (moving === on) return; moving = on; for (const f of [...heard]) f(on); };
/** The app begins to move, or goes on: still again SETTLES_MS after the last word of it. */
export const moves = (): void => { clearTimeout(till); set(true); till = setTimeout(() => set(false), SETTLES_MS); };
/** Once the app is still, now if it is. */
export const onceStill = (f: () => void): (() => void) => {
  if (!moving) { f(); return () => undefined; }
  const off = onMoving((on) => { if (!on) { off(); f(); } });
  return off;
};

/*
 * A phone gives a page so much memory and no more: past it, it is taken away and loaded anew from nothing. Away from the app, or with the
 * screen long covered, only the work on the screen is kept; those beside it are loaded again, from the phone's own copy, once it is come back to.
 */
export const LEFT_MS = 15_000;
let alone = false;
const near = new Set<() => void>();
export const aloneNow = (): boolean => alone;
export const onAlone = (f: () => void): (() => void) => { near.add(f); return () => { near.delete(f); }; };
export const setAlone = (on: boolean): void => { if (alone === on) return; alone = on; for (const f of [...near]) f(); };
/** A phone or a tablet: a finger, and little room. */
export const small = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/**
 * A work beside the one looked at keeps the size it is laid out in, though its place changes under a press (its card to the whole screen, and
 * back): laid out anew it draws itself anew, whole, on the thread the press waits for. It takes its new size once the app is still,
 * or as a finger begins to draw it in while its place has grown: it would come in short of its edges. Undone, it fits its place.
 */
export function pins(f: HTMLElement): () => void {
  /** As its place would have it now: on an upright screen the same in a card and over the whole of it (sidework.ts fromTop). */
  const place = f.parentElement, size = (): [number, number] => { const { width, height } = f.style; f.style.width = f.style.height = ''; const is: [number, number] = [f.offsetWidth, f.offsetHeight]; f.style.width = width; f.style.height = height; return is; };
  if (!place || typeof ResizeObserver !== 'function') return () => undefined;
  let at = size(), off = (): void => undefined;
  const lay = (): void => { at = size(); if (at[0] && at[1]) { f.style.width = `${at[0]}px`; f.style.height = `${at[1]}px`; } };
  let from: PointerEvent | null = null;
  const drawn = (e: PointerEvent): void => { if (!e.buttons) return; from ??= e; if (Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 10) { off(); lay(); } };
  const waits = (): (() => void) => {
    from = null; const [w, h] = size(), still = onceStill(() => { off(); lay(); }), grew = w > at[0] || h > at[1];
    if (grew) addEventListener('pointermove', drawn, { capture: true, passive: true });
    return () => { still(); removeEventListener('pointermove', drawn, { capture: true }); };
  };
  const ro = new ResizeObserver(() => { const [w, h] = size(); off(); if (w !== at[0] || h !== at[1]) off = waits(); });
  lay(); ro.observe(place);
  return () => { ro.disconnect(); off(); f.style.removeProperty('width'); f.style.removeProperty('height'); };
}

/** Watches the hands on the app, and tells the works on the screen. */
export function followsHands(host: Window & typeof globalThis): void {
  for (const k of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchmove', 'scroll', 'wheel', 'keydown'] as const) host.addEventListener(k, (e) => { if ((k !== 'pointermove' || (e as PointerEvent).buttons) && !(k === 'keydown' && (e as KeyboardEvent).repeat)) moves(); }, { capture: true, passive: true });
  if (small()) host.document.addEventListener('visibilitychange', () => { if (host.document.hidden) setAlone(true); else { moves(); onceStill(() => setAlone(host.document.hidden)); } });
  onMoving((on) => { for (const f of host.document.querySelectorAll<HTMLIFrameElement>('iframe.card-live, .page iframe')) f.contentWindow?.postMessage({ tiffin: 'ease', on }, '*'); });
}
