import { away } from '../play/away.js';
import { withFloorCsp } from './play.js';
import { ASK, DRAW, HOST, TELL, domains } from './view.js';
import { keepMine, mineOf, ownRow, playable, rowOf } from '../page/bundle.js';
import { filesAt, type LinkEnv } from '../page/link.js';
import { changeOf, nextOf } from '../page/next.js';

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
 * Two front doors, one card, because the apps read different ones (owner 12-20: Claude Duet's custom connector failed with
 * "there was a problem displaying content from tiffin"):
 *   - ChatGPT's Apps SDK reads `_meta["openai/outputTemplate"]`: a `text/html+skybridge` resource, with `window.openai`
 *     in it (CARD_URI).
 *   - MCP Apps hosts such as Claude read `_meta.ui.resourceUri`: a `text/html;profile=mcp-app` resource that does the
 *     MCP Apps handshake (`ui/initialize`, `ui/notifications/tool-result`, `tools/call`) over postMessage (APP_URI). A
 *     skybridge resource there is not an MCP App, so Claude refuses to show it.
 */

/** The card's address in each. A new look is a new address: apps keep a card they have read. */
export const CARD_URI = 'ui://tiffin/page-v2.html';
export const APP_URI = 'ui://tiffin/page-app-v2.html';
/** The addresses before them, still read: an app keeps the tool list that names one until it asks again. */
const WAS = { card: ['ui://tiffin/page-v1.html'], app: ['ui://tiffin/page-app-v1.html'] };
/** The MIME type an MCP Apps host requires for a UI resource (MCP Apps spec 2026-01-26). */
export const APP_MIME = 'text/html;profile=mcp-app';

/**
 * The card, one for both apps (picker.ts says why the handshake is made always). In the message the page plays and the chat
 * keeps its drags; a press opens it beside the chat, where the app has room for that, and in the person's hands. While they
 * watch, the agent is told which page and version it is, and a change to it comes up in the same place: the new page loads
 * over the old one, which goes once it is there. It answers the bridge as the app does (Pages.tsx answer): load from what
 * open_page gave, action through page_action. Shut, it says only that the page is its maker's.
 */
const CARD = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
:root{color-scheme:light dark;--ink:light-dark(#171717,#ededed);--soft:light-dark(#525252,#a1a1a6);--ease:cubic-bezier(.22,1,.36,1)}
html[data-theme=light]{color-scheme:light}html[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box}
[hidden]{display:none!important}
html,body{margin:0;height:var(--tall,1px);background:transparent;color:var(--ink);font:14px/20px -apple-system,system-ui,sans-serif;overflow:hidden}
html[data-mode=fullscreen],html[data-mode=fullscreen] body,html[data-fill],html[data-fill] body{height:100%}
body{display:grid;grid-template:minmax(0,1fr) 52px/minmax(0,1fr);padding:var(--top,0px) var(--right,0px) var(--bottom,0px) var(--left,0px)}
button{font:inherit;color:inherit;border:0;padding:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
button:focus-visible{outline:2px solid var(--ink);outline-offset:-2px}
#stage{position:relative;overflow:hidden;border-radius:14px;background:#0f0f10;color:#ededed}
html[data-mode=fullscreen] #stage{border-radius:0}
#stage>*{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}
#stage iframe{opacity:0;transition:opacity .3s var(--ease)}
#stage iframe.on{opacity:1}
#stage #enter{z-index:1;border-radius:14px}
#stage #shut{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}
#shut svg{width:28px;height:28px;opacity:.7}
#bar{display:flex;align-items:center;padding:0 4px 0 12px}
#bar .what{flex:1;min-width:0;padding-right:8px}
.name,.said{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.name{font-weight:500}
.said{font-size:12px;line-height:16px;color:var(--soft)}
#bar button{flex:none;width:44px;height:44px;display:grid;place-items:center;border-radius:10px;color:var(--soft);transition:color .16s var(--ease)}
#bar button:hover{color:var(--ink)}
#bar svg{display:block;width:16px;height:16px}
@media (prefers-reduced-motion:reduce){#bar button,#stage iframe{transition:none}}
</style></head><body><main id="stage" hidden><button id="enter" type="button"></button><div id="shut" hidden role="status"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>Only its maker can open this page.</span></div></main><div id="bar" hidden></div>
<script>
(function () {
  var root = document.documentElement, stage = document.getElementById('stage'), bar = document.getElementById('bar'), way = document.getElementById('enter'), shut = document.getElementById('shut');
  var host = window.parent, next = 1, waiting = {}, ready = false, mode = 'inline', offers = [], most = 0, fixed = false;
  var id = null, page = null, stamp = '', frame = null, inside = false, timer = 0, until = 0, asking = false, others = null, came = null;
${HOST}  function fit() {
    var h = id ? Math.max(360, Math.min(640, most || 640)) : 1;
    root.style.setProperty('--tall', h + 'px');
    if (mode === 'fullscreen' || fixed) return;
    if (ai() && ai().notifyIntrinsicHeight) ai().notifyIntrinsicHeight(h);
    if (ready) send({ jsonrpc: '2.0', method: 'ui/notifications/size-changed', params: { width: Math.max(1, Math.round(innerWidth || 390)), height: h } });
  }
${ASK}  /** Where the card stands now. Beside the chat it is in the person's hands; back in the message, the chat's drags are its own again. */
  function stand(m) {
    if ((m !== 'inline' && m !== 'fullscreen') || m === mode) return;
    mode = m; root.setAttribute('data-mode', m);
    if (m === 'inline') leave(); else enter();
    fit();
  }
${DRAW}${TELL}  function tool(name, args) { return ai() && ai().callTool ? Promise.resolve(ai().callTool(name, args)) : call('tools/call', { name: name, arguments: args }); }
  function got(r) { return (r && !r.isError && (r.structuredContent || (r.result && r.result.structuredContent))) || null; }

  function draw() {
    if (!page) return;
    var what = el('div', 'what'); what.append(el('span', 'name', page.title), el('span', 'said', page.said || ''));
    way.hidden = inside; way.setAttribute('aria-label', 'Play ' + page.title);
    bar.hidden = false;
    bar.replaceChildren(what,
      press('', 'Open on tiffin', mark('M8 16L17 7M9.5 7H17v7.5'), function () { goOut(page.url).catch(function () {}); }),
      inside ? press('', 'Back to the chat', mark('M6 6l12 12M18 6L6 18'), back) : press('', 'Open large', mark('M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6'), into));
  }
  /** What is watched, for the agent: said again at each change, the last word standing. */
  function now() {
    var at = id + (page && page.version ? '@' + page.version : '');
    return inside ? 'The person is watching ' + at + ', a page of their own. What they say next is most likely about it: what they would change, keep, or bring together with another. '
      + 'update_page changes it under the same link, and the change comes up where they are watching. publish_page with made_from ' + at + ' makes another from it and leaves this one as it is.'
      : 'The person has stopped watching ' + at + '.';
  }
  function aware() { if (ready) call('ui/update-model-context', { content: [{ type: 'text', text: now() }] }).catch(function () {}); }
  function enter() {
    if (inside || !page) return;
    if (others) others.postMessage(1);
    inside = true; until = Date.now() + 1200000;
    tell({ tiffin: 'inside', on: true });
    timer = setInterval(function () { if (Date.now() > until) clearInterval(timer); else if (!document.hidden) look(); }, 6000);
    draw(); aware();
  }
  function leave() {
    if (!inside) return;
    inside = false; clearInterval(timer);
    tell({ tiffin: 'inside', on: false });
    draw(); aware();
  }
  function into() { room('fullscreen'); enter(); if (frame) frame.focus(); }
  function back() { if (mode === 'fullscreen') room('inline'); leave(); way.focus({ preventScroll: true }); }
  way.onclick = into;

  /** The page as it is now, asked for by what is shown already: nothing comes back where nothing changed. */
  function look() {
    var of = id;
    if (asking) return;
    asking = true;
    tool('open_page', stamp ? { page: of, have: stamp } : { page: of }).then(function (r) {
      var p = got(r);
      if (of !== id) return;
      if (p && p.same) { stamp = p.same; return; }
      if (!p || typeof p.html !== 'string') throw r;
      stamp = p.stamp || ''; put(p);
    }).catch(function () { if (of === id && !page) { shut.hidden = false; way.hidden = true; } }).then(function () { asking = false; });
  }
  function put(p) {
    var f = document.createElement('iframe'), again = page !== null;
    page = { title: p.title, url: p.url, version: p.version, said: p.said, data: p.data, mine: p.mine || {} };
    f.title = p.title; f.setAttribute('sandbox', 'allow-scripts allow-pointer-lock'); f.setAttribute('allow', 'autoplay; fullscreen');
    f.addEventListener('load', function () { if (frame === f) begin(); });
    f.srcdoc = p.html; frame = f; stage.append(f);
    draw();
    if (again && inside) { until = Date.now() + 1200000; aware(); }
    if (!again && mode === 'fullscreen') enter();
  }
  /** The page is there: it plays, in the person's hands if they are watching, and the one before it goes. */
  function begin() {
    var f = frame, held = document.activeElement && document.activeElement !== f && document.activeElement.tagName === 'IFRAME';
    f.className = 'on'; tell({ tiffin: 'stage', on: true });
    if (inside) { tell({ tiffin: 'inside', on: true }); if (held) f.focus(); }
    setTimeout(function () { Array.prototype.slice.call(stage.querySelectorAll('iframe')).forEach(function (o) { if (o !== frame && f === frame) o.remove(); }); }, 320);
  }
  function show(o) {
    if (!o || typeof o.page !== 'string' || o.page === id) return;
    id = o.page; stage.hidden = false; fit();
    if (came) came.postMessage({ page: id });
    if (ready || (ai() && ai().callTool)) look();
  }
  addEventListener('keydown', function (e) { if (inside && e.key === 'Escape') { e.preventDefault(); back(); } });
  addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object') return;
    if (frame && e.source === frame.contentWindow) {
      if (m.tiffin === 'ready') begin();
      else if (m.tiffin === 'open' && typeof m.url === 'string' && /^https:/.test(m.url)) goOut(m.url).catch(function () {});
      else if (m.tiffin === 'key') { if (m.key === 'Escape' && inside) back(); }
      else if (m.tiffin === 'ask' && typeof m.n === 'number' && page) {
        if (m.op === 'load') answer(m, true, { data: page.data, mine: page.mine });
        else if (m.op === 'action' && m.body && m.body.set && typeof m.body.set === 'object') {
          // Kept for good where the person let this app change pages, and while it plays where they did not.
          var to = page, mine = function (p) { to.mine = (p && p.mine) || Object.assign({}, to.mine, m.body.set); answer(m, true, { mine: to.mine }); };
          tool('page_action', { page: id, set: m.body.set }).then(function (r) { mine(got(r)); }, function () { mine(null); });
        }
        else answer(m, false, { error: 'NOT_HERE' });
      }
      return;
    }
    if (e.source !== host) return;
    if (m.method === 'ui/notifications/tool-result') { if (m.params && !m.params.isError) show(m.params.structuredContent); return; }
    if (m.method === 'ui/notifications/host-context-changed') { around(m.params); return; }
    if (m.method === 'ui/resource-teardown' || m.method === 'ping') { if (m.id !== undefined) send({ jsonrpc: '2.0', id: m.id, result: {} }); return; }
    if (m.id !== undefined && waiting[m.id]) { var w = waiting[m.id]; delete waiting[m.id]; w(m); }
  });
  function around(c) {
    if (!c) return;
    theme(c.theme); insets(c.safeAreaInsets);
    if (Array.isArray(c.availableDisplayModes)) offers = c.availableDisplayModes;
    var d = c.containerDimensions || {};
    if (typeof d.height === 'number' && c.displayMode !== 'fullscreen') { fixed = true; root.setAttribute('data-fill', ''); }
    if (typeof d.maxHeight === 'number') most = Math.round(d.maxHeight);
    stand(c.displayMode);
  }
  // One work is in the person's hands at a time in a chat, and a card that has just come says which page it is of.
  try {
    others = new BroadcastChannel('tiffin-playing'); others.onmessage = function () { if (inside) { if (mode === 'fullscreen') room('inline'); leave(); } };
    came = new BroadcastChannel('tiffin-came'); came.onmessage = function (e) { if (inside && e.data && e.data.page === id) look(); };
  } catch (e) { others = came = null; }
  call('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'tiffin page', version: '2' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] } }).then(function (r) {
    ready = true;
    send({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} });
    around(r && r.hostContext);
    fit();
    if (id && !page) look();
  }, function () {});
  if (ai()) {
    var read = function () { theme(ai().theme); if (typeof ai().maxHeight === 'number') most = ai().maxHeight; insets(ai().safeArea && ai().safeArea.insets); stand(ai().displayMode); show(ai().toolOutput); };
    addEventListener('openai:set_globals', read); read();
  }
})();
</script></body></html>`;

/** The card as each app reads it (resources/list, resources/read): the page fetches its files from tiffin, and the play floor written into it narrows what it may reach. */
export function cards(origin: string): { uri: string; mimeType: string; text: string; _meta: Record<string, unknown> }[] {
  const d = domains(origin), ui = { csp: { connectDomains: [origin], resourceDomains: d }, prefersBorder: false };
  const meta = { 'openai/widgetDescription': 'The page itself, playing in the message for the person who made it.', 'openai/widgetPrefersBorder': false, 'openai/widgetCSP': { connect_domains: [origin], resource_domains: d, redirect_domains: [origin] }, ui };
  return [
    ...[CARD_URI, ...WAS.card].map((uri) => ({ uri, mimeType: 'text/html+skybridge', text: CARD, _meta: meta })),
    ...[APP_URI, ...WAS.app].map((uri) => ({ uri, mimeType: APP_MIME, text: CARD, _meta: { ui } })),
  ];
}

export interface Opened { title: string; url: string; html: string; data: unknown; mine: Record<string, unknown>; /** What this is, to be given back as `have`. */ stamp: string; version?: number; /** What was changed last, in the words it came with. */ said?: string }
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * open_page: the page for the card, to its maker only. Anyone else, and a page that is not there, get the same nothing. As in
 * the app, its maker sees a change that waits for its look. `have` is the stamp of what the card shows: where that is still
 * the page, only the stamp comes back, and so it does when the change it showed has taken the page's place.
 */
export async function openPage(env: { DB: D1Database; R2: R2Bucket } & LinkEnv, person: string, id: unknown, origin: string, place: string, have?: unknown): Promise<Opened | { same: string } | null> {
  const row = typeof id === 'string' && await ownRow(env.DB, id, person, place) ? await rowOf(env.DB, id, place) : null;
  if (!row) return null;
  const apart = await nextOf(env.DB, row.id), next = apart && apart.state !== 'failed' ? apart.name : null;
  const [had, of] = typeof have === 'string' ? have.split('.') : [], is = next ?? String(row.updated_at);
  if (of === is) return { same: have as string };
  // The card's frame sends no cookie, so a private page asks for its files under its files key (src/page/link.ts).
  const at = origin + await filesAt(env, row) + (next ? `~n${next}/` : '');
  const played = await playable(env, row.id, person, at, next);
  if (!played) return null;
  const stamp = `${await sha(played.html.replaceAll(at, ''))}.${is}`;
  if (had && !next && of && !/^\d+$/.test(of) && stamp.startsWith(had + '.')) return { same: stamp };
  const [mine, last] = await Promise.all([mineOf(env.DB, row.id, person), next
    ? changeOf<{ title: string; message: string | null }>(env.R2, row.id, next).then((c) => c && { ...c, version: null })
    : env.DB.prepare('SELECT version, title, message FROM page_versions WHERE page_id = ? ORDER BY version DESC LIMIT 1').bind(row.id).first<{ version: number; title: string; message: string | null }>()]);
  return { title: last?.title ?? row.title, url: `${origin}/?p=${row.id}`, html: withFloorCsp(away(played.html, at), origin, row.id), data: played.data, mine, stamp, ...(last?.version ? { version: last.version } : {}), ...(last?.message ? { said: last.message } : {}) };
}

/** page_action: what its maker did on the page in the card, kept for them as the app keeps it. */
export async function pageAction(db: D1Database, person: string, id: unknown, set: unknown, place: string): Promise<{ mine: Record<string, unknown> } | null> {
  const row = typeof id === 'string' ? await ownRow(db, id, person, place) : null;
  if (!row) return null;
  const out = await keepMine(db, row.id, person, set);
  return 'error' in out ? null : out;
}
