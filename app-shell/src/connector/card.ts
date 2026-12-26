import { away } from '../play/away.js';
import { SCRIPT_HOSTS, playHeaders } from '../play/serve.js';
import { keepMine, mineOf, ownRow, playable, rowOf } from '../page/bundle.js';
import { filesAt, type LinkEnv } from '../page/link.js';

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
 *
 * Two front doors, one card each, because the apps read different ones (owner 12-20: Claude Duet's custom connector
 * failed with "there was a problem displaying content from tiffin"):
 *   - ChatGPT's Apps SDK reads `_meta["openai/outputTemplate"]`: a `text/html+skybridge` resource, driven by
 *     `window.openai` (CARD, CARD_URI).
 *   - MCP Apps hosts such as Claude read `_meta.ui.resourceUri`: a `text/html;profile=mcp-app` resource that does the
 *     MCP Apps handshake (`ui/initialize`, `ui/notifications/tool-result`, `tools/call`) over postMessage (VIEW,
 *     APP_URI). A skybridge resource there is not an MCP App, so Claude refuses to show it.
 */

/** The card's address. A new look is a new address: apps keep a card they have read. */
export const CARD_URI = 'ui://tiffin/page-v1.html';
/** The MCP Apps view's address (Claude and other MCP Apps hosts), separate from ChatGPT's skybridge card. */
export const APP_URI = 'ui://tiffin/page-app-v1.html';
/** The MIME type an MCP Apps host requires for a UI resource (MCP Apps spec 2026-01-26). */
export const APP_MIME = 'text/html;profile=mcp-app';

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

/**
 * The MCP Apps view (Claude). The same card as CARD, over the MCP Apps JSON-RPC postMessage protocol instead of
 * `window.openai`: it sends `ui/initialize`, then listens for `ui/notifications/tool-result` (publish_page's
 * structuredContent {page, title}), fetches the page with `tools/call` open_page, and keeps what the person did with
 * page_action. It tells the host its height with `ui/notifications/size-changed` and follows fullscreen.
 */
const VIEW = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
html,body{margin:0;height:620px;background:#0c0c0d;color:#f2efe9;font:15px/1.4 -apple-system,system-ui,sans-serif;overflow:hidden}
html[data-mode=fullscreen],html[data-mode=fullscreen] body,html[data-fill],html[data-fill] body{height:100%}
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
  var host = window.parent, next = 1, waiting = {}, mode = "inline", tall = 620, sized = false, ready = false, want = null;
  function send(m) { host.postMessage(m, "*"); }
  function call(method, params) {
    var id = next++;
    return new Promise(function (resolve, reject) {
      waiting[id] = function (r) { if (r.error) reject(r.error); else resolve(r.result); };
      send({ jsonrpc: "2.0", id: id, method: method, params: params });
    });
  }
  function note(method, params) { send({ jsonrpc: "2.0", method: method, params: params }); }
  function answer(m, ok, body) { f.contentWindow.postMessage({ tiffin: "answer", n: m.n, ok: ok, body: body }, "*"); }
  function closed() { f.hidden = true; shut.hidden = false; }
  function setMode(m) { mode = m || "inline"; document.documentElement.setAttribute("data-mode", mode); fit(); }
  function fit() {
    if (sized && mode !== "fullscreen") note("ui/notifications/size-changed", { width: Math.max(1, Math.round(window.innerWidth || 390)), height: tall });
  }
  function open(id) {
    if (!id || id === asked) return;
    asked = id;
    if (!ready) { want = id; return; }
    call("tools/call", { name: "open_page", arguments: { page: id } }).then(function (r) {
      var p = r && r.structuredContent;
      if (!p || typeof p.html !== "string" || (r && r.isError)) return closed();
      page = { id: id, data: p.data, mine: p.mine || {} };
      f.srcdoc = p.html;
    }, closed);
  }
  window.addEventListener("message", function (e) {
    var m = e.data;
    if (!m || typeof m !== "object") return;
    if (e.source === f.contentWindow) {
      if (m.tiffin !== "ask" || typeof m.n !== "number" || !page) return;
      if (m.op === "load") return answer(m, true, { data: page.data, mine: page.mine });
      if (m.op === "action") return call("tools/call", { name: "page_action", arguments: { page: page.id, set: m.body && m.body.set } }).then(function (r) {
        var p = r && r.structuredContent;
        if (p && p.mine) { page.mine = p.mine; answer(m, true, p); } else answer(m, false, { error: "BAD_ACTION" });
      }, function () { answer(m, false, { error: "OFFLINE" }); });
      return answer(m, false, { error: "NOT_HERE" });
    }
    if (m.method === "ui/notifications/tool-result") {
      var o = m.params || {};
      if (!o.isError && o.structuredContent) open(o.structuredContent.page);
      return;
    }
    if (m.method === "ui/notifications/host-context-changed") { if (m.params && m.params.displayMode) setMode(m.params.displayMode); return; }
    if (m.method === "ui/resource-teardown" || m.method === "ping") { if (m.id !== undefined) send({ jsonrpc: "2.0", id: m.id, result: {} }); return; }
    if (m.id !== undefined && waiting[m.id]) { var w = waiting[m.id]; delete waiting[m.id]; w(m); }
  });
  f.addEventListener("load", function () {
    if (!f.srcdoc) return;
    f.className = "on";
    f.contentWindow.postMessage({ tiffin: "stage", on: true }, "*");
  });
  call("ui/initialize", { protocolVersion: "2026-01-26", appInfo: { name: "tiffin page", version: "1" }, appCapabilities: { availableDisplayModes: ["inline", "fullscreen"] } }).then(function (r) {
    var hc = (r && r.hostContext) || {}, dim = hc.containerDimensions || {};
    if (typeof dim.height === "number") document.documentElement.setAttribute("data-fill", "");
    else if (typeof dim.maxHeight === "number" && dim.maxHeight > 0) tall = Math.min(tall, Math.round(dim.maxHeight));
    note("ui/notifications/initialized", {});
    sized = true;
    ready = true;
    setMode(hc.displayMode || "inline");
    if (want) { var id = want; want = null; asked = null; open(id); }
  }, function () {});
})();
</script></body></html>`;

/** The MCP Apps view as an MCP Apps host reads it (resources/list, resources/read): `text/html;profile=mcp-app`. */
export function appCard(origin: string): { uri: string; mimeType: string; text: string; _meta: Record<string, unknown> } {
  const d = domains(origin);
  return {
    uri: APP_URI, mimeType: APP_MIME, text: VIEW,
    _meta: {
      // The page in its own frame fetches its files from its play path on tiffin's origin (bundles); the play floor
      // written into it narrows what it may reach. Everything else loads from the same places the app itself allows.
      ui: { csp: { connectDomains: [origin], resourceDomains: d }, prefersBorder: false },
    },
  };
}

/** The play floor (src/play/serve.ts), written into the page itself: a frame from the card has no headers of its own. */
function withFloorCsp(html: string, origin: string, id: string): string {
  // Its files by every path it may name them (/play/<id>/assets/x.js, loop.mp4, img/pic.jpg), as the app serves it.
  const csp = playHeaders(origin, { own: `${origin}/play/${id}/` }).get('content-security-policy')!
    .split('; ').filter((d) => !/^(sandbox|frame-ancestors)\b/.test(d)).join('; ');
  const put = `<meta http-equiv="Content-Security-Policy" content="${csp.replace(/"/g, '&quot;')}">`;
  const head = html.match(/<head\b[^>]*>/i);
  if (head && head.index !== undefined) { const i = head.index + head[0].length; return html.slice(0, i) + put + html.slice(i); }
  return '<head>' + put + '</head>' + html;
}

/** open_page: the page for the card, to its maker only. Anyone else, and a page that is not there, get the same nothing. */
export async function openPage(env: { DB: D1Database; R2: R2Bucket } & LinkEnv, person: string, id: unknown, origin: string, place: string): Promise<{ title: string; html: string; data: unknown; mine: Record<string, unknown> } | null> {
  const row = typeof id === 'string' ? await ownRow(env.DB, id, person, place) : null;
  if (!row) return null;
  // The card's frame sends no cookie, so a private page asks for its files under its files key (src/page/link.ts).
  const full = await rowOf(env.DB, row.id, place), at = origin + (full ? await filesAt(env, full) : `/play/${row.id}/`);
  const played = await playable(env, row.id, person, at);
  if (!played) return null;
  return { title: row.title, html: withFloorCsp(away(played.html, at), origin, row.id), data: played.data, mine: await mineOf(env.DB, row.id, person) };
}

/** page_action: what its maker did on the page in the card, kept for them as the app keeps it. */
export async function pageAction(db: D1Database, person: string, id: unknown, set: unknown, place: string): Promise<{ mine: Record<string, unknown> } | null> {
  const row = typeof id === 'string' ? await ownRow(db, id, person, place) : null;
  if (!row) return null;
  const out = await keepMine(db, row.id, person, set);
  return 'error' in out ? null : out;
}
