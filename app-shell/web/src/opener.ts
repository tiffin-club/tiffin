/*
 * The one way out of the app (a link or a clip in the talk left the app, while the same link in a page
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

interface Hist { readonly state: unknown; pushState(s: unknown, unused: string): void; replaceState(s: unknown, unused: string): void; go(n: number): void }
/** One open layer: `entry`, it holds a history entry; closed but still holding one, it waits to give it back or hand it on. */
type Layer = { token: number; close: () => void; open: boolean; entry: boolean };
type Stack = { layers: Layer[]; /** Entries are being given back: the browser answers a moment later, and nothing may be laid down till then. */ leaving: boolean };
const stacks = new WeakMap<object, Stack>();
// history.state comes back as a copy, so an entry is known by its token, not by identity.
const tokenOf = (h: Hist): number | undefined => (h.state as { tiffinLayer?: number } | null)?.tiffinLayer;

/** Gives back the entries of the layers closed at the top. */
function sweep(s: Stack, h: Hist): void {
  if (s.leaving || !s.layers.length || tokenOf(h) !== s.layers.at(-1)!.token) return;
  let n = 0;
  while (s.layers.length && !s.layers.at(-1)!.open) { s.layers.pop(); n++; }
  if (n) { s.leaving = true; h.go(-n); }
}

/** The history went to another entry: ours, given back; or the person's back, which closes every layer above where it landed. */
function landed(s: Stack, h: Hist): void {
  if (s.leaving) {
    s.leaving = false;
    for (const l of s.layers) if (!l.entry) { l.entry = true; h.pushState({ tiffinLayer: l.token }, ''); }
  } else {
    const t = tokenOf(h), gone = s.layers.splice(s.layers.findIndex((l) => l.entry && l.token === t) + 1).reverse();
    for (const l of gone) if (l.open) { l.open = false; l.close(); }
  }
  sweep(s, h);
}

/**
 * A layer the system's back closes (a phone's back gesture or button): it takes one history entry while it is open,
 * and back closes it. Closed any other way, the returned function takes the entry back, so back is not spent twice; where
 * another layer opens in the same breath (a work played from the Profile), the entry is handed to that one, for a back
 * still on its way would close what just opened (review 12-23).
 */
export function backCloses(close: () => void, h: Hist = (globalThis as unknown as { history: Hist }).history, at: EventTarget = globalThis as unknown as EventTarget): () => void {
  let s = stacks.get(at);
  if (!s) { const made: Stack = { layers: [], leaving: false }; stacks.set(at, s = made); at.addEventListener('popstate', () => landed(made, h)); }
  const st = s, l: Layer = { token: Math.random(), close, open: true, entry: !st.leaving }, top = st.layers.at(-1);
  if (l.entry && top && !top.open && tokenOf(h) === top.token) { st.layers.pop(); h.replaceState({ tiffinLayer: l.token }, ''); }
  else if (l.entry) h.pushState({ tiffinLayer: l.token }, '');
  st.layers.push(l);
  return () => {
    if (!l.open) return;
    l.open = false;
    if (!l.entry) st.layers.splice(st.layers.indexOf(l), 1);
    else queueMicrotask(() => sweep(st, h));
  };
}
