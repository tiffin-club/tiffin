import { SCRIPT_HOSTS, playHeaders } from '../play/serve.js';
import { keepMine, mineOf, ownRow, playable } from '../page/bundle.js';

/*
 * A private page opened in the chat that made it (owner 12-18: "the agent's private tiffin opens and runs from the
 * ChatGPT message I got, with no separate tiffin sign-in; whoever it is forwarded to cannot open it").
 *
 * The AI app shows this card in the message publish_page answered (its output template). The card holds no page: it
 * asks tiffin for it with open_page each time it is shown, and the app makes that call with the connection of the
 * person who is looking. tiffin hands the page over only when that connection is the page's maker's. So the message
 * carries an id and a title and nothing that opens anything: no address, no key, no ticket. A page's html is never in a
 * result the model reads or the chat keeps (open_page is the card's alone), and the page runs in a frame of its own
 * with no origin, as in the app, so what a model wrote cannot reach the card's way to the person's tools.
 */

/** The card's address. A new look is a new address: apps keep a card they have read. */
export const CARD_URI = 'ui://tiffin/page-v1.html';

/** What the card may load: the page's libraries and typefaces, and tiffin's own files. It calls no server itself. */
const domains = (origin: string): string[] => [origin, ...SCRIPT_HOSTS.map((h) => 'https://' + h), 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

/**
 * The card. It answers the bridge as the app does (Pages.tsx answer): load from what open_page gave, action through
 * page_action; feedback is the app's alone. Shut, it says only that the page is its maker's.
 */
const CARD = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
html,body{margin:0;height:620px;background:#0c0c0d;color:#f2efe9;font:15px/1.4 -apple-system,system-ui,sans-serif;overflow:hidden}
html[data-mode=fullscreen],html[data-mode=fullscreen] body{height:100%}
#f{display:block;border:0;width:100%;height:100%;opacity:0;transition:opacity .4s cubic-bezier(.22,1,.36,1)}
#f.on{opacity:1}
#s{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px}
#s[hidden]{display:none}
#s svg{width:28px;height:28px;opacity:.7}
@media (prefers-reduced-motion:reduce){#f{transition:none}}
</style></head><body>
<iframe id="f" title="tiffin page" sandbox="allow-scripts allow-pointer-lock" allow="autoplay; fullscreen"></iframe>
<div id="s" hidden role="status"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>Only its maker can open this page.</span></div>
<script>
(function () {
  var f = document.getElementById("f"), shut = document.getElementById("s"), asked = null, page = null;
  function ai() { return window.openai || {}; }
  function mode() { document.documentElement.setAttribute("data-mode", ai().displayMode || "inline"); }
  function got(r) { return r && (r.structuredContent || (r.result && r.result.structuredContent)) || null; }
  function closed() { f.hidden = true; shut.hidden = false; }
  function open() {
    mode();
    var o = ai().toolOutput, id = o && o.page;
    if (!id || id === asked || !ai().callTool) return;
    asked = id;
    ai().callTool('open_page', { page: id }).then(function (r) {
      var p = got(r);
      if (!p || typeof p.html !== "string" || (r && r.isError)) return closed();
      page = { id: id, data: p.data, mine: p.mine || {} };
      f.srcdoc = p.html;
    }, closed);
  }
  function answer(m, ok, body) { f.contentWindow.postMessage({ tiffin: "answer", n: m.n, ok: ok, body: body }, "*"); }
  addEventListener("message", function (e) {
    var m = e.data;
    if (e.source !== f.contentWindow || !m || m.tiffin !== "ask" || typeof m.n !== "number" || !page) return;
    if (m.op === "load") return answer(m, true, { data: page.data, mine: page.mine });
    if (m.op === "action") return ai().callTool("page_action", { page: page.id, set: m.body && m.body.set }).then(function (r) {
      var p = got(r);
      if (p && p.mine) { page.mine = p.mine; answer(m, true, p); } else answer(m, false, { error: "BAD_ACTION" });
    }, function () { answer(m, false, { error: "OFFLINE" }); });
    answer(m, false, { error: "NOT_HERE" });
  });
  f.addEventListener("load", function () {
    if (!f.srcdoc) return;
    f.className = "on";
    f.contentWindow.postMessage({ tiffin: "stage", on: true }, "*");
  });
  addEventListener("openai:set_globals", open);
  open();
})();
</script></body></html>`;

/** The card as the app reads it (resources/list, resources/read). */
export function card(origin: string): { uri: string; mimeType: string; text: string; _meta: Record<string, unknown> } {
  const d = domains(origin);
  return {
    uri: CARD_URI, mimeType: 'text/html+skybridge', text: CARD,
    _meta: {
      'openai/widgetDescription': 'The page itself, playing in the message for the person who made it.',
      'openai/widgetPrefersBorder': false,
      'openai/widgetCSP': { connect_domains: [], resource_domains: d },
      ui: { csp: { connectDomains: [], resourceDomains: d }, prefersBorder: false },
    },
  };
}

/** The play floor (src/play/serve.ts), written into the page itself: a frame from the card has no headers of its own. */
function withFloorCsp(html: string, origin: string, id: string): string {
  const csp = playHeaders(origin, { own: `${origin}/play/${id}/assets/` }).get('content-security-policy')!
    .split('; ').filter((d) => !/^(sandbox|frame-ancestors)\b/.test(d)).join('; ');
  const put = `<meta http-equiv="Content-Security-Policy" content="${csp.replace(/"/g, '&quot;')}">`;
  const head = html.match(/<head\b[^>]*>/i);
  if (head && head.index !== undefined) { const i = head.index + head[0].length; return html.slice(0, i) + put + html.slice(i); }
  return '<head>' + put + '</head>' + html;
}

/** open_page: the page for the card, to its maker only. Anyone else, and a page that is not there, get the same nothing. */
export async function openPage(env: { DB: D1Database; R2: R2Bucket }, person: string, id: unknown, origin: string): Promise<{ title: string; html: string; data: unknown; mine: Record<string, unknown> } | null> {
  const row = typeof id === 'string' ? await ownRow(env.DB, id, person) : null;
  if (!row) return null;
  const played = await playable(env, row.id, person, `${origin}/play/${row.id}/`);
  if (!played) return null;
  return { title: row.title, html: withFloorCsp(played.html, origin, row.id), data: played.data, mine: await mineOf(env.DB, row.id, person) };
}

/** page_action: what its maker did on the page in the card, kept for them as the app keeps it. */
export async function pageAction(db: D1Database, person: string, id: unknown, set: unknown): Promise<{ mine: Record<string, unknown> } | null> {
  const row = typeof id === 'string' ? await ownRow(db, id, person) : null;
  if (!row) return null;
  const out = await keepMine(db, row.id, person, set);
  return 'error' in out ? null : out;
}
