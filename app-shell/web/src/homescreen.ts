/*
 * What a Home Screen is given of the work on stage (src/page/homescreen.ts). The page of a link says it as it arrives; here it
 * follows the address as the person goes on, so that Add to Home Screen never keeps the work before under its name: tiffin's
 * own at once, then the work's, once they have stayed with it. An app already on a Home Screen has nothing to add (main.tsx).
 */

/** How long a work stands before its manifest is asked for: a turn past it asks for nothing. */
export const STAYED_MS = 1200;
const WORK = /^pg_[a-z0-9]{12,32}$/;
const TIFFIN = { name: 'tiffin', icon: '/apple-touch-icon.png', manifest: '/manifest.webmanifest' };

/** The address of the manifest of the work an address of the app names; null where it names none. */
export function manifestFor(search: string): string | null {
  const q = new URLSearchParams(search), p = q.get('p'), k = q.get('k');
  return p && WORK.test(p) ? `${TIFFIN.manifest}?p=${p}${k ? `&k=${encodeURIComponent(k)}` : ''}` : null;
}

export function followsTheWork(): void {
  const at = (q: string): Element | null => document.head.querySelector(q);
  const put = (x: typeof TIFFIN): void => {
    at('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', x.name);
    at('link[rel="apple-touch-icon"]')?.setAttribute('href', x.icon);
    at('link[rel="manifest"]')?.setAttribute('href', x.manifest);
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
