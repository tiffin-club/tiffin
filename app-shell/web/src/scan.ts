/*
 * Reading a Hermes terminal's QR in the app (owner 12-09, ported from Campsite's next/web/src/ScanCurtain.tsx). The
 * phone's own camera opens Safari, not the home-screen app the person is signed in to, so the app reads it itself.
 * Only a QR for this host's own link (`<origin>/?link=lk_…`) is taken; anything else is passed over.
 */
const LINK_RE = /^lk_[A-Za-z0-9_-]{16,40}$/;

export function linkFromQr(text: string, origin = (globalThis as { location?: { origin: string } }).location?.origin ?? ''): string | null {
  try {
    const u = new URL(text.trim());
    const lk = u.searchParams.get('link') ?? '';
    return u.origin === origin && LINK_RE.test(lk) ? lk : null;
  } catch {
    return null;
  }
}
