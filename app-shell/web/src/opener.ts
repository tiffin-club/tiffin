/*
 * The one way out of the app (owner 12-11: a link or a clip in the talk left the app, while the same link in a page
 * played in the player or opened the in-app browser). Whatever asks to open an address, the talk's words or a page's
 * bridge, hands it here; the Player (Player.tsx) decides: a clip plays in its curtain, any other https page opens in
 * the in-app browser.
 */
export const OUT = 'tiffin:out';

export function openOut(url: string, at: EventTarget = globalThis as unknown as EventTarget): void {
  at.dispatchEvent(new CustomEvent(OUT, { detail: url }));
}

/** A plain tap is the app's to route; a tap with a modifier or another button is the browser's own (a new tab). */
export const inApp = (e: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }): boolean =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

interface Hist { readonly state: unknown; pushState(s: unknown, unused: string): void; back(): void }

/**
 * A layer the system's back closes (a phone's back gesture or button): it takes one history entry while it is open,
 * and back closes it. Closed any other way, the returned function takes the entry back, so back is not spent twice.
 */
export function backCloses(close: () => void, h: Hist = (globalThis as unknown as { history: Hist }).history, at: EventTarget = globalThis as unknown as EventTarget): () => void {
  // history.state comes back as a copy, so the entry is known by its token, not by identity.
  const token = Math.random(), mine = (): boolean => (h.state as { tiffinLayer?: number } | null)?.tiffinLayer === token;
  h.pushState({ tiffinLayer: token }, '');
  let popped = false;
  // A layer opened above this one was closed: this one is the entry shown again, and stays.
  const on = (): void => { if (mine()) return; popped = true; at.removeEventListener('popstate', on); close(); };
  at.addEventListener('popstate', on);
  return () => {
    if (popped) return;
    at.removeEventListener('popstate', on);
    if (mine()) h.back();
  };
}
