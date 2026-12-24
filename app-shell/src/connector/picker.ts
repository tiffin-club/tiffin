/*
 * The works find_in_lounge found, in the message that found them (2026-12-23): a row of covers. A tap on a cover plays
 * the work in tiffin; its + picks it, which tells the agent in the chat which one the person means. What happens next
 * (a template copied, a page of their own made) is the agent's next call, asked for as any other is.
 *
 * One view for both front doors (card.ts says why there are two): ChatGPT's window.openai, and the MCP Apps handshake.
 * The handshake is made always: ChatGPT shows the MCP Apps view (ui.resourceUri) with window.openai there too, and a
 * view that never says ui/initialize is left to time out ("tiffin took too long to respond", 2026-12-24). Titles are other people's words: they are written as text, and a pick names its page by number and id only,
 * since what it sends reads as the person's own message.
 */
export const PICK_CARD_URI = 'ui://tiffin/pick-v1.html';
export const PICK_APP_URI = 'ui://tiffin/pick-app-v2.html';
/** The address before it, still read: an app keeps the tool list that names it until it asks again. */
const PICK_APP_WAS = 'ui://tiffin/pick-app-v1.html';

const PICKER = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{color-scheme:light dark;--ink:light-dark(#171717,#ededed);--soft:light-dark(#525252,#a1a1a6);--line:light-dark(rgba(23,23,23,.1),rgba(237,237,237,.1))}
html[data-theme=light]{color-scheme:light}html[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box}
html,body{margin:0;background:transparent;color:var(--ink);font:14px/20px -apple-system,system-ui,sans-serif;overflow:hidden}
#row{display:flex;gap:12px;margin:0;padding:4px;list-style:none;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;scrollbar-width:none;touch-action:pan-x pan-y}
#row::-webkit-scrollbar{display:none}
li{position:relative;flex:0 0 156px;min-width:0;scroll-snap-align:start;scroll-margin:4px;transition:opacity .16s cubic-bezier(.22,1,.36,1)}
button{font:inherit;color:inherit;border:0;padding:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
button:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
.play{display:block;width:100%;text-align:left;border-radius:12px}
.cover{display:block;width:156px;height:208px;border-radius:12px;object-fit:cover;object-position:top;border:1px solid var(--line);background-clip:padding-box}
.name,.maker{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.name{margin-top:8px;font-weight:500}
.maker{font-size:12px;line-height:16px;color:var(--soft);min-height:16px}
.pick{position:absolute;top:160px;right:4px;width:44px;height:44px;display:grid;place-items:center}
.pick span{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:#0f0f10;color:#ededed;border:1px solid rgba(237,237,237,.16);transition:background-color .16s cubic-bezier(.22,1,.36,1),color .16s cubic-bezier(.22,1,.36,1)}
.pick:hover span,.pick[aria-pressed=true] span{background:#ededed;color:#0f0f10}
.pick svg{width:16px;height:16px}
#row[data-picked] li:not([data-on]){opacity:.4}
@media (prefers-reduced-motion:reduce){li,.pick span{transition:none}}
</style></head><body><ul id="row" aria-label="Works in the Lounge"></ul>
<script>
(function () {
  var row = document.getElementById('row'), host = window.parent, next = 1, waiting = {}, shown = null, ready = false;
  function ai() { return window.openai || null; }
  function send(m) { host.postMessage(m, '*'); }
  function call(method, params) {
    var id = next++;
    return new Promise(function (resolve, reject) {
      waiting[id] = function (r) { if (r.error || (r.result && r.result.isError)) reject(r.error || r.result); else resolve(r.result); };
      send({ jsonrpc: '2.0', id: id, method: method, params: params });
    });
  }
  function theme(t) { if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t); }
  function fit() {
    var h = Math.ceil(row.getBoundingClientRect().height);
    if (ai() && ai().notifyIntrinsicHeight) ai().notifyIntrinsicHeight(h);
    if (ready) send({ jsonrpc: '2.0', method: 'ui/notifications/size-changed', params: { width: Math.max(1, Math.round(innerWidth || 390)), height: h } });
  }
  function play(url) { if (ai()) ai().openExternal({ href: url }); else call('ui/open-link', { url: url }).catch(function () {}); }
  function say(line) { return ai() ? Promise.resolve(ai().sendFollowUpMessage({ prompt: line })) : call('ui/message', { role: 'user', content: [{ type: 'text', text: line }] }); }
  function mark(d) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', d); s.appendChild(p); return s;
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function blank(w) { var c = el('span', 'cover'); if (/^#[0-9a-f]{6}$/i.test(w.color || '')) c.style.background = w.color; return c; }
  function card(w, i) {
    var li = el('li'), open = el('button', 'play'), pick = el('button', 'pick'), dot = el('span'), c;
    if (w.cover) { c = el('img', 'cover'); c.alt = ''; c.width = 156; c.height = 208; c.onerror = function () { c.replaceWith(blank(w)); }; if (/^#[0-9a-f]{6}$/i.test(w.color || '')) c.style.background = w.color; c.src = w.cover; }
    else c = blank(w);
    open.type = pick.type = 'button';
    open.setAttribute('aria-label', 'Play ' + w.title);
    open.append(c, el('span', 'name', w.title), el('span', 'maker', w.maker ? '@' + w.maker : ''));
    open.onclick = function () { play(w.url); };
    pick.setAttribute('aria-label', 'Pick ' + w.title); pick.setAttribute('aria-pressed', 'false');
    dot.appendChild(mark('M12 5v14M5 12h14')); pick.appendChild(dot);
    function set(on) {
      if (on) { li.setAttribute('data-on', ''); row.setAttribute('data-picked', ''); } else { li.removeAttribute('data-on'); row.removeAttribute('data-picked'); }
      pick.setAttribute('aria-pressed', String(on)); dot.replaceChildren(mark(on ? 'M5 12.5l4.5 4.5L19 7.5' : 'M12 5v14M5 12h14'));
    }
    pick.onclick = function () {
      if (row.hasAttribute('data-picked')) return;
      set(true);
      say('I pick number ' + (i + 1) + ' (' + w.page + ')').then(function () { setTimeout(function () { set(false); }, 4000); }, function () { set(false); });
    };
    li.append(open, pick); return li;
  }
  function show(o) {
    if (!o || !Array.isArray(o.works)) return;
    var all = JSON.stringify(o.works);
    if (all === shown) return;
    shown = all;
    row.removeAttribute('data-picked');
    row.replaceChildren.apply(row, o.works.map(card));
    fit();
  }
  addEventListener('message', function (e) {
    var m = e.data;
    if (e.source !== host || !m || typeof m !== 'object') return;
    if (m.method === 'ui/notifications/tool-result') { if (m.params && !m.params.isError) show(m.params.structuredContent); return; }
    if (m.method === 'ui/notifications/host-context-changed') { theme(m.params && m.params.theme); return; }
    if (m.method === 'ui/resource-teardown' || m.method === 'ping') { if (m.id !== undefined) send({ jsonrpc: '2.0', id: m.id, result: {} }); return; }
    if (m.id !== undefined && waiting[m.id]) { var w = waiting[m.id]; delete waiting[m.id]; w(m); }
  });
  call('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'tiffin works', version: '1' }, appCapabilities: { availableDisplayModes: ['inline'] } }).then(function (r) {
    theme(r && r.hostContext && r.hostContext.theme);
    ready = true;
    send({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} });
    fit();
  }, function () {});
  if (ai()) {
    var read = function () { theme(ai().theme); show(ai().toolOutput); };
    addEventListener('openai:set_globals', read); read();
  }
})();
</script></body></html>`;

/** The picker as each app reads it (resources/list, resources/read): it loads covers from tiffin, and nothing else. */
export function pickers(origin: string): { uri: string; mimeType: string; text: string; _meta: Record<string, unknown> }[] {
  const ui = { csp: { connectDomains: [], resourceDomains: [origin] }, prefersBorder: false };
  return [
    { uri: PICK_CARD_URI, mimeType: 'text/html+skybridge', text: PICKER, _meta: { 'openai/widgetDescription': 'Works from the Lounge, for the person to play or pick.', 'openai/widgetPrefersBorder': false, 'openai/widgetCSP': { connect_domains: [], resource_domains: [origin], redirect_domains: [origin] }, ui } },
    { uri: PICK_APP_URI, mimeType: 'text/html;profile=mcp-app', text: PICKER, _meta: { ui } },
    { uri: PICK_APP_WAS, mimeType: 'text/html;profile=mcp-app', text: PICKER, _meta: { ui } },
  ];
}
