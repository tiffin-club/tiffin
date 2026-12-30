import { useEffect, useRef } from 'react';

/*
 * A work over the whole screen, where the browser can give it (not an iPhone). The screen is asked for the box that holds the
 * work's frame, so nothing of tiffin's stands over the work and the keys stay the work's. The browser's Esc leaves the screen;
 * a second Esc leaves the work. Two keycaps say so, with no words to read.
 */
type Doc = Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null };
type El = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

/** How long the second Esc leaves the work, once the screen is given back. */
export const AGAIN_MS = 4000;
const fine = (): boolean => matchMedia('(hover: hover) and (pointer: fine)').matches;

export const canFull = (d: Doc | undefined = globalThis.document as Doc | undefined): boolean => Boolean(d && (d.fullscreenEnabled || d.webkitFullscreenEnabled));
const isFull = (d: Doc = document as Doc): boolean => Boolean(d.fullscreenElement ?? d.webkitFullscreenElement);

/** The frame of the work on the stage: the one of the works' frames that is in sight. */
export function stageFrame(): HTMLElement | null {
  return [...document.querySelectorAll<HTMLElement>('.pages > iframe[aria-hidden="false"]')].find((f) => { const r = f.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return r.width > 0 && x > 0 && y > 0 && x < innerWidth && y < innerHeight; }) ?? null;
}

/** Two Esc keys: `both` pressed one after the other on the way in; `one`, the first gone down and the second waiting. */
export function keys(into: HTMLElement, at: 'both' | 'one'): HTMLElement {
  const box = into.ownerDocument.createElement('div');
  box.className = 'whole-keys'; box.dataset['at'] = at; box.setAttribute('role', 'status'); box.setAttribute('aria-label', at === 'both' ? 'Press Escape twice to leave' : 'Press Escape once more to leave');
  for (let i = 0; i < 2; i++) { const k = into.ownerDocument.createElement('kbd'); k.textContent = 'esc'; k.setAttribute('aria-hidden', 'true'); box.append(k); }
  into.append(box);
  return box;
}

/** `frame` finds the work's frame on the stage; `leave` leaves the work. */
export function useFullScreen(frame: () => HTMLElement | null, leave: () => void): () => void {
  const is = useRef({ full: false, until: 0, hint: null as HTMLElement | null, timer: 0, frame, leave });
  is.current.frame = frame; is.current.leave = leave;
  useEffect(() => {
    const s = is.current;
    const clear = (): void => { s.hint?.remove(); s.hint = null; clearTimeout(s.timer); };
    const changed = (): void => {
      const now = isFull();
      if (now === s.full) return;
      s.full = now; clear();
      // The hint goes into what took the screen: nothing outside it is shown.
      if (now) { if (fine()) { const h = s.hint = keys((document.fullscreenElement ?? document.documentElement) as HTMLElement, 'both'); s.timer = window.setTimeout(() => h.remove(), 3200); } return; }
      // The keys come back from the work, so the second Esc is heard here.
      (document.activeElement as HTMLElement | null)?.blur(); window.focus();
      s.until = Date.now() + AGAIN_MS;
      if (fine()) { s.hint = keys(document.body, 'one'); s.timer = window.setTimeout(clear, AGAIN_MS); }
    };
    // Heard before any other: added when the app starts.
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.repeat || isFull() || Date.now() > s.until) return;
      e.preventDefault(); e.stopImmediatePropagation(); s.until = 0; clear(); s.leave();
    };
    for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, changed);
    addEventListener('keydown', key, true);
    return () => { clear(); for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.removeEventListener(n, changed); removeEventListener('keydown', key, true); };
  }, []);
  return () => {
    const s = is.current, f = s.frame(), el = (f?.parentElement ?? document.documentElement) as El, ask = el.requestFullscreen ?? el.webkitRequestFullscreen;
    s.until = 0;
    void (async () => {
      try { await ask?.call(el); } catch { return; /* not given: the work stays where it is */ }
      f?.focus({ preventScroll: true });
    })();
  };
}
