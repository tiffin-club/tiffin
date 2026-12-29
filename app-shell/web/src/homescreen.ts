/*
 * What a Home Screen is given of the work on stage (src/page/homescreen.ts). The page of a link says it as it arrives; here it
 * follows the address as the person goes on, so that Add to Home Screen never keeps the work before under its name: tiffin's
 * own at once, then the work's, once they have stayed with it. An app already on a Home Screen has nothing to add (main.tsx).
 */
import { standalone } from './viewport.js';

/** How long a work stands before its manifest is asked for: a turn past it asks for nothing. */
export const STAYED_MS = 1200;
const WORK = /^pg_[a-z0-9]{12,32}$/;
const TIFFIN = { name: 'tiffin', icon: '/apple-touch-icon.png', manifest: '/manifest.webmanifest' };

/** The address of the manifest of the work an address of the app names; null where it names none. */
export function manifestFor(search: string): string | null {
  const q = new URLSearchParams(search), p = q.get('p'), k = q.get('k');
  return p && WORK.test(p) ? `${TIFFIN.manifest}?p=${p}${k ? `&k=${encodeURIComponent(k)}` : ''}` : null;
}

/** A browser's own offer to put on the Home Screen what the page says it is (Chromium), kept for the press that takes it. */
interface Offer extends Event { prompt(): Promise<unknown> }
let offer: Offer | null = null;
/** The manifest this document came with. Safari reads no other after it: a work come to from elsewhere in the app would be put there to open tiffin. */
const came = typeof location === 'undefined' ? null : manifestFor(location.search), ASKED = 'tiffin.pin';
const idIn = (manifest: string | null): string | null => manifest && new URLSearchParams(manifest.split('?')[1]).get('p');

export const mayPin = (nav: { userAgent: string; standalone?: boolean }, there: boolean, offered: boolean): boolean =>
  !there && (offered || ('standalone' in nav && /Safari\//.test(nav.userAgent)));
export const pins = (): boolean => mayPin(navigator, standalone(), offer !== null);

/** Puts a work there, as far as a browser lets a page go: its own offer, `asked`; else its menu adds the work from the work's own document, which is `here` or is `opened`. */
export function pin(id: string, at: string): 'asked' | 'here' | 'opened' {
  if (offer) { const o = offer; offer = null; void o.prompt().catch(() => undefined); return 'asked'; }
  if (idIn(came) === id) return 'here';
  try { sessionStorage.setItem(ASKED, id); } catch { /* it opens, and says nothing */ }
  location.replace(at);
  return 'opened';
}
/** This document was opened to put that work there: said once. */
export function pinAsked(id: string): boolean {
  try { const is = sessionStorage.getItem(ASKED) === id; if (is) sessionStorage.removeItem(ASKED); return is; } catch { return false; }
}

export function followsTheWork(): void {
  addEventListener('beforeinstallprompt', (e) => { if (!manifestFor(location.search)) return; e.preventDefault(); offer = e as Offer; });
  const at = (q: string): Element | null => document.head.querySelector(q);
  const put = (x: typeof TIFFIN): void => {
    at('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', x.name);
    at('link[rel="apple-touch-icon"]')?.setAttribute('href', x.icon);
    at('link[rel="manifest"]')?.setAttribute('href', x.manifest); offer = null;
  };
  let on = manifestFor(location.search), t = 0;
  const turned = (): void => {
    const now = manifestFor(location.search);
    if (now === on) return;
    on = now; clearTimeout(t); put(TIFFIN);
    if (!now) return;
    t = window.setTimeout(() => {
      void fetch(now).then(async (r) => {
        const m = await r.json() as { id?: string; name: string; icons: { src: string }[] }, src = m.icons[0]?.src;
        // One that is not theirs to name answers with tiffin's own, which has no id.
        if (on === now && m.id) put({ name: m.name, icon: src?.startsWith('/play/') ? src : TIFFIN.icon, manifest: r.headers.get('content-location') ?? now });
      }).catch(() => undefined);
    }, STAYED_MS);
  };
  const replace = history.replaceState.bind(history);
  history.replaceState = (...a) => { replace(...a); turned(); };
  addEventListener('popstate', turned);
}
