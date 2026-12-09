import { playHeaders } from '../play/serve.js';

/*
 * A visual (owner 12-09): when a thing is clearer seen than said, the agent's reply carries a small working screen of
 * its own, drawn in the talk (a calendar whose days open, a comparison, a sum worked out). The model writes it as an
 * html fragment between ```visual and ```; the app draws it in one fixed frame (/play/visual) that plays sandboxed
 * like a page: no origin, no server to call, no picture from the web, framed by the app alone, links out through it.
 */

/** The most a visual may be, in characters: larger is slow to write and to draw, so it is left out. */
export const VISUAL_MAX = 24_000;
const OPEN = /(^|\n)[ \t]*```visual[^\n]*\n/;

/** The reply's words, and its visual when it has a whole one. A visual cut off, or too large, is left out. */
export function visualOf(reply: string): { text: string; visual?: string } {
  const at = reply.match(OPEN);
  if (!at || at.index === undefined) return { text: reply.trim() };
  const before = reply.slice(0, at.index), rest = reply.slice(at.index + at[0].length);
  const end = rest.search(/(^|\n)[ \t]*```[ \t]*(\n|$)/);
  const text = (before + (end < 0 ? '' : rest.slice(end).replace(/^\n?[ \t]*```[ \t]*/, ''))).replace(/\n{3,}/g, '\n\n').trim();
  const visual = end < 0 ? '' : rest.slice(0, end).trim();
  return visual && visual.length <= VISUAL_MAX ? { text, visual } : { text };
}

/** What every visual stands on: the app's type and colours, so a fragment needs none of its own to sit in the talk. */
const BASE = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
  + '<style>:root{color-scheme:dark}html,body{margin:0;background:transparent;color:#ededed;font:15px/1.45 ui-sans-serif,-apple-system,system-ui,sans-serif;-webkit-text-size-adjust:100%}'
  + 'body{padding:12px}a{color:#e8b16a}button{font:inherit;color:inherit}*{box-sizing:border-box}</style></head><body>';

/**
 * The frame: it waits for the app to hand it the visual, writes it in, then says how tall it is whenever that changes,
 * and sends an https link out through the app (a sandboxed frame cannot leave). Only the app's own messages are taken.
 */
export const VISUAL_FRAME = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><script>
(function () {
  var up = parent, h = 0, ro = null, BASE = ${JSON.stringify(BASE)};
  function size() { var b = document.body; if (!b) return; var n = Math.ceil(b.getBoundingClientRect().height); if (n > 0 && n !== h) { h = n; up.postMessage({ tiffin: 'visual-size', h: n }, '*'); } }
  function click(e) {
    if (e.defaultPrevented || e.button) return;
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || !/^https:/.test(a.href) || (a.getAttribute('href') || '').charAt(0) === '#') return;
    e.preventDefault();
    up.postMessage({ tiffin: 'open', url: a.href }, '*');
  }
  function on(e) {
    var m = e.data;
    if (e.source !== up || !m || m.tiffin !== 'visual' || typeof m.html !== 'string') return;
    document.open();
    addEventListener('message', on);
    addEventListener('click', click);
    document.write(BASE + m.html);
    document.close();
    if (ro) ro.disconnect();
    ro = new ResizeObserver(size);
    ro.observe(document.body);
    size();
  }
  addEventListener('message', on);
})();
</script></body></html>`;

/** The frame as the app asks for it; opened by itself it is sent to the app. */
export function visualFrame(request: Request, origin: string): Response {
  if (request.headers.get('sec-fetch-dest') === 'document') return new Response(null, { status: 302, headers: { location: origin + '/', vary: 'Sec-Fetch-Dest' } });
  // A visual a model wrote shows no picture from the web (playHeaders' model pages).
  const headers = playHeaders(origin, true);
  headers.set('vary', 'Sec-Fetch-Dest');
  headers.set('cache-control', 'public, max-age=3600');
  return new Response(VISUAL_FRAME, { headers });
}
