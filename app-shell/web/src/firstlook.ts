/*
 * One picture of the work that plays, as it is on the screen now: a version that is nobody's yet has no cover on the server (src/page/covers.ts).
 * The work's own frame hands its pixels over (src/play/glass.client.js); asked once, and let go.
 */
export interface Look { /** 4:5, from its top. */ url: string; /** How light the lower left of it is, 0 to 1. */ low: number }
const ID = 'look', WAITS_MS = 6000;
/** The last one taken, by its page: the sign-in over that page has it too. */
const had: { page: string; url: string } = { page: '', url: '' };
export const lookHad = (page: string): string | undefined => (had.page === page ? had.url : undefined);
export function lookOf(frame: HTMLIFrameElement, page: string): Promise<Look | null> {
  return new Promise((done) => {
    const to = frame.contentWindow, w = frame.clientWidth, h = frame.clientHeight, end = (l: Look | null): void => { clearTimeout(t); removeEventListener('message', heard); to?.postMessage({ tiffin: 'glass', id: ID, at: null }, '*'); done(l); };
    const heard = (e: MessageEvent): void => {
      const m = e.data as { tiffin?: string; id?: string; bitmap?: unknown } | null; if (e.source !== to || !m) return;
      if (m.tiffin === 'glass-need' && m.id === ID) { void import('../../src/play/painter.gen.js').then((p) => to?.postMessage({ tiffin: 'glass-paint', code: p.PAINTER_CLIENT }, '*')); return; }
      if (m.tiffin !== 'glassed' || m.id !== ID || !(m.bitmap instanceof ImageBitmap)) return;
      const b = m.bitmap, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); if (!x) { b.close(); end(null); return; }
      // What stands on the picture stands on its lower left: 460 by 260 px of it.
      const k = b.width / w; c.width = c.height = 16; x.drawImage(b, 0, Math.max(0, b.height - 260 * k), Math.min(b.width, 460 * k), Math.min(b.height, 260 * k), 0, 0, 16, 16); const a = x.getImageData(0, 0, 16, 16).data; let low = 0;
      for (let i = 0; i < a.length; i += 4) low += (.2126 * (a[i]! / 255) ** 2.2 + .7152 * (a[i + 1]! / 255) ** 2.2 + .0722 * (a[i + 2]! / 255) ** 2.2) / 256;
      const cw = Math.min(b.width, b.height * .8), ch = cw * 1.25; c.width = 264; c.height = 330; x.drawImage(b, (b.width - cw) / 2, (b.height - ch) / 2, cw, ch, 0, 0, 264, 330); b.close(); had.page = page; had.url = c.toDataURL('image/jpeg', .85); end({ url: had.url, low });
    };
    const t = window.setTimeout(() => end(null), WAITS_MS); addEventListener('message', heard); if (!to || !w || !h) { end(null); return; } to.postMessage({ tiffin: 'glass', id: ID, at: [[0, 0, w, h]] }, '*');
  });
}
