import { useEffect, useRef } from 'react';
import { backCloses } from './opener.js';

/*
 * A work over the whole screen, where the browser can give it (not an iPhone). The screen is asked for the box that holds the
 * work's frame, so nothing of tiffin's stands over the work and the keys stay the work's. Escape twice leaves the screen and
 * the work. Where the browser keeps the first press for itself (not Chromium), it leaves the screen and the second the work.
 *
 * On a phone it is the app's own (`useWhole`): an iPhone gives the screen to nothing but a film, so the work is laid out to every edge of the app instead,
 * where it stands, and the row goes (styles.css `data-whole`). A browser that can give the screen is asked for the app itself, so the way out stays over the work.
 */
type Doc = Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null };
type El = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

/** How long the second Esc leaves the work, once the screen is given back. */
export const AGAIN_MS = 4000;
const fine = (): boolean => matchMedia('(hover: hover) and (pointer: fine)').matches;

export const canFull = (d: Doc | undefined = globalThis.document as Doc | undefined): boolean => Boolean(d && (d.fullscreenEnabled || d.webkitFullscreenEnabled));
/** What has the screen, and whether the app asked for it itself (`useWhole`). */
let own = false;
const holder = (d: Doc = document as Doc): Element | null => d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
const isFull = (): boolean => !own && Boolean(holder());
const giveBack = (): void => { void (document.exitFullscreen ?? (document as Document & { webkitExitFullscreen?: () => Promise<void> }).webkitExitFullscreen)?.call(document); };
/** Whether a work goes over the whole screen by the app's own means: wherever a finger is what there is, and where the browser cannot give the screen. */
export const byApp = (): boolean => !canFull() || !fine();

/** The frame of the work on the stage: the one of the works' frames that is in sight. */
export function stageFrame(): HTMLElement | null {
  return [...document.querySelectorAll<HTMLElement>('.pages > iframe[aria-hidden="false"]')].find((f) => { const r = f.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return r.width > 0 && x > 0 && y > 0 && x < innerWidth && y < innerHeight; }) ?? null;
}

/** What says how to leave: the key, and twice. `once` when one of the two is already pressed. */
export function keys(into: HTMLElement, once = false): HTMLElement {
  const d = into.ownerDocument, box = d.createElement('div'), k = d.createElement('kbd'), say = d.createElement('span');
  box.className = 'whole-keys'; box.setAttribute('role', 'status'); if (once) box.dataset['once'] = '';
  k.textContent = 'esc'; say.textContent = once ? 'once more to exit' : '×2 to exit';
  box.append(k, say); into.append(box);
  return box;
}

/** Two presses this close together are the two that lead out. */
export const TWICE_MS = 1500;
type Lock = { lock?: (codes: string[]) => Promise<void>; unlock?: () => void };
const keyboard = (): Lock | undefined => (navigator as Navigator & { keyboard?: Lock }).keyboard;

/** `leave` leaves the work. */
export function useFullScreen(frame: () => HTMLElement | null, leave: () => void): () => void {
  const is = useRef({ full: false, pressed: 0, until: 0, out: false, hint: null as HTMLElement | null, timer: 0, frame, leave });
  is.current.frame = frame; is.current.leave = leave;
  useEffect(() => {
    const s = is.current;
    const clear = (): void => { s.hint?.remove(); s.hint = null; clearTimeout(s.timer); };
    const show = (into: Element, once: boolean, ms: number): void => { clear(); if (!fine()) return; s.hint = keys(into as HTMLElement, once); s.timer = window.setTimeout(clear, ms); };
    const changed = (): void => {
      const now = isFull();
      if (now === s.full) return;
      s.full = now; clear();
      // Where the browser can keep Escape for the page (Chromium), one press stays with the work; held down, the browser still leaves.
      if (now) { void keyboard()?.lock?.(['Escape']).catch(() => undefined); show(document.fullscreenElement ?? document.documentElement, false, 5000); return; }
      keyboard()?.unlock?.();
      // The keys come back from the work, so the second Esc is heard here.
      (document.activeElement as HTMLElement | null)?.blur(); window.focus();
      if (s.out) { s.out = false; s.leave(); return; }
      s.until = Date.now() + AGAIN_MS;
      show(document.body, true, AGAIN_MS);
    };
    /** A press of Escape over the whole screen: the second of two close together leaves the screen and the work. */
    const press = (): void => {
      const now = Date.now();
      if (now - s.pressed > TWICE_MS) { s.pressed = now; show(document.fullscreenElement ?? document.documentElement, true, TWICE_MS); return; }
      s.pressed = 0; s.out = true; giveBack();
    };
    // Heard before any other: added when the app starts.
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.repeat) return;
      if (isFull()) { e.preventDefault(); e.stopImmediatePropagation(); press(); return; }
      if (Date.now() > s.until) return;
      e.preventDefault(); e.stopImmediatePropagation(); s.until = 0; clear(); s.leave();
    };
    // Pressed inside the work, it is told by the work's frame (src/play/bridge.client.js).
    const told = (e: MessageEvent): void => { if (isFull() && (e.data as { tiffin?: unknown } | null)?.tiffin === 'esc' && e.source === (s.frame() as HTMLIFrameElement | null)?.contentWindow) press(); };
    for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, changed);
    addEventListener('keydown', key, true); addEventListener('message', told);
    return () => { clear(); for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.removeEventListener(n, changed); removeEventListener('keydown', key, true); removeEventListener('message', told); };
  }, []);
  return () => {
    const s = is.current, f = s.frame(), el = (f?.parentElement ?? document.documentElement) as El, ask = el.requestFullscreen ?? el.webkitRequestFullscreen;
    s.until = 0; s.pressed = 0; s.out = false;
    void (async () => {
      try { await ask?.call(el); } catch { return; /* not given: the work stays where it is */ }
      f?.focus({ preventScroll: true });
    })();
  };
}

/** An iPad takes quick taps over a screen it gave for typing, and stops the work to ask about it: there it is the app's own alone, as on an iPhone. */
const asks = (): boolean => canFull() && !('standalone' in navigator);

/** The app's own whole screen, for as long as it `is`: the system's back closes it alone, and so does the browser as it takes back a screen it gave. */
export function useWhole(is: boolean, out: () => void): void {
  const now = useRef(out); now.current = out;
  useEffect(() => {
    if (!is) return;
    let given = false, over = false; own = true;
    const el = document.documentElement as El, undo = backCloses(() => now.current()), changed = (): void => { if (holder() === el) { given = true; if (over) giveBack(); } else if (given) now.current(); };
    for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, changed);
    if (asks()) void (async () => { try { await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen?.()); } catch { /* not given: it has all of the app */ } })();
    return () => { over = true; undo(); if (holder() === el) giveBack(); for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.removeEventListener(n, changed); window.setTimeout(() => { if (!holder()) own = false; }, 600); };
  }, [is]);
}
