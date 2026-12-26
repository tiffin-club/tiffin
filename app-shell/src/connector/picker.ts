import { domains } from './card.js';

/*
 * The works find_in_lounge found, in the message that found them (2026-12-23): a row of covers. A tap on a cover plays the
 * work there, beside the chat where the app has room for it and in the message where it has not, while the agent goes on
 * with what it was asked. The covers stay under it, so the next is one tap or one arrow away. The + picks a work, which
 * tells the agent which one the person means. What happens next (a template copied, a page of their own made) is the
 * agent's next call, asked for as any other is.
 *
 * One view for both front doors (card.ts says why there are two): ChatGPT's window.openai, and the MCP Apps handshake.
 * The handshake is made always: ChatGPT shows the MCP Apps view (ui.resourceUri) with window.openai there too, and a
 * view that never says ui/initialize is left to time out ("tiffin took too long to respond", 2026-12-24). Titles are other people's words: they are written as text, and a pick names its page by number and id only,
 * since what it sends reads as the person's own message.
 *
 * A work comes whole from /mcp/play/<id> (play.ts), which asks for no sign-in, and plays in a frame of its own with no
 * origin, as in the app: it cannot reach the row, the chat or the person's tools. The keys are the app's: arrows go along
 * the row, Ctrl (Cmd) with them while the work has the keys, Escape comes back to the row.
 *
 * What the person says while they watch is said of what they watch. So the agent is told which work is playing
 * (ui/update-model-context), by its number and id and never by its title, and is given one tool of the view's own to turn
 * to another where they are looking. An app that has neither plays the row all the same.
 */
export const PICK_CARD_URI = 'ui://tiffin/pick-v2.html';
export const PICK_APP_URI = 'ui://tiffin/pick-app-v3.html';
/** The addresses before them, still read: an app keeps the tool list that names one until it asks again. */
const WAS = { card: ['ui://tiffin/pick-v1.html'], app: ['ui://tiffin/pick-app-v2.html', 'ui://tiffin/pick-app-v1.html'] };

const PICKER = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
:root{color-scheme:light dark;--ink:light-dark(#171717,#ededed);--soft:light-dark(#525252,#a1a1a6);--line:light-dark(rgba(23,23,23,.1),rgba(237,237,237,.1));--ease:cubic-bezier(.22,1,.36,1)}
html[data-theme=light]{color-scheme:light}html[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box}
html,body{margin:0;background:transparent;color:var(--ink);font:14px/20px -apple-system,system-ui,sans-serif;overflow:hidden}
#row{display:flex;gap:12px;margin:0;padding:4px;list-style:none;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;scrollbar-width:none;touch-action:pan-x pan-y}
#row::-webkit-scrollbar{display:none}
li{position:relative;flex:0 0 156px;min-width:0;scroll-snap-align:start;scroll-margin:4px;transition:opacity .16s var(--ease)}
button{font:inherit;color:inherit;border:0;padding:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
button:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
[hidden]{display:none!important}
.play{display:block;width:100%;text-align:left;border-radius:12px}
.cover{display:block;width:156px;height:208px;border-radius:12px;object-fit:cover;object-position:top;border:1px solid var(--line);background-clip:padding-box}
.name,.maker{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.name{margin-top:8px;font-weight:500}
.maker{font-size:12px;line-height:16px;color:var(--soft);min-height:16px}
.pick{position:absolute;top:160px;right:4px;width:44px;height:44px;display:grid;place-items:center}
.pick span{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:#0f0f10;color:#ededed;border:1px solid rgba(237,237,237,.16);transition:background-color .16s var(--ease),color .16s var(--ease)}
.pick:hover span,.pick[aria-pressed=true] span{background:#ededed;color:#0f0f10}
svg{display:block;width:16px;height:16px}
#row[data-picked] li:not([data-on]){opacity:.4}
/* A work playing: it fills what is over its bar, and the covers go small under it. */
html[data-playing],html[data-playing] body{height:var(--tall,640px)}
html[data-playing][data-mode=fullscreen],html[data-playing][data-mode=fullscreen] body{height:100%}
html[data-playing] body{display:grid;grid-template:minmax(0,1fr) 52px 88px/minmax(0,1fr);padding:var(--top,0px) var(--right,0px) var(--bottom,0px) var(--left,0px)}
#stage{position:relative;overflow:hidden;border-radius:14px;background:#0f0f10}
html[data-mode=fullscreen] #stage{border-radius:0}
#stage>*{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}
#still{object-fit:cover;object-position:top}
#stage iframe{opacity:0;transition:opacity .3s var(--ease)}
#stage iframe.on{opacity:1}
#stage #out{inset:auto 16px 16px;width:auto;height:44px;padding:0 16px;border-radius:10px;background:#ededed;color:#0f0f10;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#stage #out[data-said]{height:auto;min-height:44px;padding:12px 16px;white-space:normal;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all;cursor:text}
#bar{display:flex;align-items:center;padding:0 4px 0 12px}
#bar .what{flex:1;min-width:0;padding-right:8px}
#bar .name{margin:0}
#bar .pick{position:static}
#bar button{flex:none;width:44px;height:44px;display:grid;place-items:center;border-radius:10px;color:var(--soft);transition:color .16s var(--ease)}
#bar button:hover{color:var(--ink)}
#bar .pick:hover,#bar .pick{color:#ededed}
html[data-playing] #row{gap:8px;padding:8px 12px;align-items:center}
html[data-playing] li{flex-basis:54px;scroll-margin:12px}
html[data-playing] li .name,html[data-playing] li .maker,html[data-playing] li .pick{display:none}
html[data-playing] .cover{width:54px;height:72px;border-radius:8px}
html[data-playing] .play{border-radius:8px}
html[data-playing] li[aria-current] .cover{outline:2px solid var(--ink);outline-offset:2px}
@media (prefers-reduced-motion:reduce){li,.pick span,#bar button,#stage iframe{transition:none}}
</style></head><body><main id="stage" hidden></main><div id="bar" hidden></div><ul id="row" aria-label="Works in the Lounge"></ul>
<script>
(function () {
  var root = document.documentElement, row = document.getElementById('row'), stage = document.getElementById('stage'), bar = document.getElementById('bar');
  var host = window.parent, next = 1, waiting = {}, shown = null, ready = false, mode = 'inline', offers = [], most = 0;
  var works = [], cards = [], picked = -1, on = -1, frame = null, page = null, said = null, others = null;
  function ai() { return window.openai || null; }
  function send(m) { host.postMessage(m, '*'); }
  function call(method, params) {
    var id = next++;
    return new Promise(function (resolve, reject) {
      waiting[id] = function (r) { if (r.error || (r.result && r.result.isError)) reject(r.error || r.result); else resolve(r.result); };
      send({ jsonrpc: '2.0', id: id, method: method, params: params });
    });
  }
  function theme(t) { if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t); }
  function insets(i) { if (i) ['top', 'right', 'bottom', 'left'].forEach(function (k) { if (typeof i[k] === 'number') root.style.setProperty('--' + k, i[k] + 'px'); }); }
  function tall() { return Math.max(360, Math.min(640, most || 640)); }
  function fit() {
    if (on >= 0) root.style.setProperty('--tall', tall() + 'px');
    if (mode === 'fullscreen') return;
    var h = on >= 0 ? tall() : Math.ceil(row.getBoundingClientRect().height);
    if (ai() && ai().notifyIntrinsicHeight) ai().notifyIntrinsicHeight(h);
    if (ready) send({ jsonrpc: '2.0', method: 'ui/notifications/size-changed', params: { width: Math.max(1, Math.round(innerWidth || 390)), height: h } });
  }
  function goOut(url) { return ai() && ai().openExternal ? Promise.resolve(ai().openExternal({ href: url })) : call('ui/open-link', { url: url }); }
  function say(line) { return ai() && ai().sendFollowUpMessage ? Promise.resolve(ai().sendFollowUpMessage({ prompt: line })) : call('ui/message', { role: 'user', content: [{ type: 'text', text: line }] }); }
  /** Asked in the press itself: an app gives the room beside the chat only to a press. */
  function room(to) {
    if (mode === to) return;
    if (ai() && ai().requestDisplayMode) { Promise.resolve(ai().requestDisplayMode({ mode: to })).then(function (r) { stand(r && r.mode); }, function () {}); return; }
    if (offers.indexOf(to) >= 0) call('ui/request-display-mode', { mode: to }).then(function (r) { stand(r && r.mode); }, function () {});
  }
  /** Where the view stands now. Back in the message (the panel closed, or a newer work took its place), it is the row again. */
  function stand(m) {
    if ((m !== 'inline' && m !== 'fullscreen') || m === mode) return;
    mode = m; root.setAttribute('data-mode', m);
    if (m === 'inline' && on >= 0) stop(); else fit();
  }
  function mark(d) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', d); s.appendChild(p); return s;
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function press(cls, label, inner, does) { var b = el('button', cls); b.type = 'button'; b.setAttribute('aria-label', label); b.append(inner); b.onclick = does; return b; }
  function tint(e, w) { if (/^#[0-9a-f]{6}$/i.test(w.color || '')) e.style.background = w.color; return e; }
  function cover(w, cls) {
    if (!w.cover) return tint(el('span', cls), w);
    var c = tint(el('img', cls), w); c.alt = ''; c.onerror = function () { c.replaceWith(tint(el('span', cls), w)); }; c.src = w.cover; return c;
  }
  function plus(i) {
    var dot = el('span'), b = press('pick', 'Pick ' + works[i].title, dot, function () { pick(i); });
    dot.append(mark('M12 5v14M5 12h14')); b.setAttribute('aria-pressed', 'false');
    return { button: b, set: function (yes) { b.setAttribute('aria-pressed', String(yes)); dot.replaceChildren(mark(yes ? 'M5 12.5l4.5 4.5L19 7.5' : 'M12 5v14M5 12h14')); } };
  }
  function choose(i) {
    picked = i;
    if (i >= 0) row.setAttribute('data-picked', ''); else row.removeAttribute('data-picked');
    cards.forEach(function (c, n) { if (n === i) c.li.setAttribute('data-on', ''); else c.li.removeAttribute('data-on'); c.plus.set(n === i); });
    if (said) said.set(on === i);
  }
  function pick(i) {
    if (picked >= 0) return;
    choose(i);
    say('I pick number ' + (i + 1) + ' (' + works[i].page + ')').then(function () { setTimeout(function () { choose(-1); }, 4000); }, function () { choose(-1); });
  }
  function card(w, i) {
    var li = el('li'), open = press('play', 'Play ' + w.title, cover(w, 'cover'), function () { room('fullscreen'); play(i); }), p = plus(i);
    open.append(el('span', 'name', w.title), el('span', 'maker', w.maker ? '@' + w.maker : ''));
    li.append(open, p.button);
    return { li: li, open: open, plus: p };
  }

  /** What is on, for the agent: said again at each change, the last word standing. */
  var seen = [];
  function name(i) { return 'number ' + (i + 1) + ' (' + works[i].page + (works[i].template ? ', a template' : '') + ')'; }
  function now() {
    var before = seen.filter(function (i) { return i !== on; }).slice(-5).map(name).join(', ');
    return (on >= 0 ? 'The person is watching ' + name(on) + " of the row from tiffin's Lounge. " + 'What they say next is most likely about it: what they would change, keep, or bring together with another. '
      + (works[on].template ? 'copy_template makes it theirs, and update_page changes it as they say.' : "A page of their own that carries what they said is yours to make, from this one's idea.")
      : "Nothing plays in the row from tiffin's Lounge now.") + (before ? ' Watched before it: ' + before + '.' : '');
  }
  function aware() { if (ready) call('ui/update-model-context', { content: [{ type: 'text', text: now() }] }).catch(function () {}); }
  /** The agent's own way to turn the row, for a person who only speaks. */
  var TURN = { name: 'play_in_row', title: 'Play another work here', description: 'Play a work of this row where the person is watching: next, previous, its number or its page id; or covers, to go back to the row.',
    inputSchema: { type: 'object', properties: { to: { type: 'string', maxLength: 40, description: 'next, previous, covers, a number such as 3, or pg_...' } }, required: ['to'], additionalProperties: false } };
  function turn(to) {
    to = String(to === undefined ? '' : to).trim().toLowerCase();
    var i = to === 'next' ? on + 1 : to === 'previous' ? on - 1 : /^[0-9]+$/.test(to) ? Number(to) - 1 : works.findIndex(function (w) { return w.page === to; });
    if (to === 'covers') { if (on >= 0) back(); } else if (works[i]) play(i); else return 'The row has numbers 1 to ' + works.length + '. ' + now();
    return now();
  }

  function tell(m) { if (frame && frame.contentWindow) frame.contentWindow.postMessage(m, '*'); }
  function answer(m, ok, body) { tell({ tiffin: 'answer', n: m.n, ok: ok, body: body }); }
  /** The work does not play here: its cover stands, with the way to it on tiffin. An app that will not open that is given its address. */
  function elsewhere(w) {
    var b = press('', 'Play ' + w.title + ' on tiffin', 'Play on tiffin', function () {
      if (!b.hasAttribute('data-said')) goOut(w.url).catch(function () { b.setAttribute('data-said', ''); b.textContent = w.url; });
    });
    b.id = 'out'; stage.append(b);
  }
  function play(i) {
    var w = works[i];
    if (!w || i === on) return;
    if (others) others.postMessage(1);
    on = i; page = null; frame = null;
    root.setAttribute('data-playing', ''); stage.hidden = bar.hidden = false;
    var still = cover(w, ''); still.id = 'still'; stage.replaceChildren(still);
    said = plus(i); said.set(picked === i);
    var what = el('div', 'what'); what.append(el('span', 'name', w.title), el('span', 'maker', w.maker ? '@' + w.maker : ''));
    bar.replaceChildren(what,
      press('', 'Open on tiffin', mark('M8 16L17 7M9.5 7H17v7.5'), function () { goOut(w.url).catch(function () { if (!document.getElementById('out')) elsewhere(w); document.getElementById('out').click(); }); }),
      said.button, press('', 'Back to the covers', mark('M6 6l12 12M18 6L6 18'), back));
    cards.forEach(function (c, n) { if (n === i) c.li.setAttribute('aria-current', 'true'); else c.li.removeAttribute('aria-current'); });
    cards[i].li.scrollIntoView({ block: 'nearest', inline: 'center' });
    fit(); aware();
    seen = seen.filter(function (n) { return n !== i; }).concat(i);
    fetch(new URL('/mcp/play/' + w.page, w.url).href, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw r; return r.json(); }).then(function (o) {
      if (works[on] !== w) return;
      page = { data: o.data, mine: {} };
      var f = document.createElement('iframe');
      f.title = w.title; f.setAttribute('sandbox', 'allow-scripts allow-pointer-lock'); f.setAttribute('allow', 'autoplay; fullscreen');
      f.addEventListener('load', function () { if (frame === f) begin(); });
      f.srcdoc = o.html; frame = f; stage.append(f);
    }).catch(function () { if (works[on] === w) elsewhere(w); });
  }
  /** On the stage and in the person's hands, as the app's Focus gives it. */
  function begin() { frame.className = 'on'; tell({ tiffin: 'stage', on: true }); tell({ tiffin: 'inside', on: true }); }
  function stop() {
    var was = on; on = -1; page = null; frame = null; said = null;
    stage.replaceChildren(); bar.replaceChildren(); stage.hidden = bar.hidden = true;
    root.removeAttribute('data-playing');
    cards.forEach(function (c) { c.li.removeAttribute('aria-current'); });
    if (cards[was]) { cards[was].li.scrollIntoView({ block: 'nearest', inline: 'nearest' }); cards[was].open.focus({ preventScroll: true }); }
    fit(); aware();
  }
  function back() { if (mode === 'fullscreen') room('inline'); stop(); }
  function along(k) { var to = on + ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[k] || 0); if (to !== on && works[to]) { play(to); return true; } return false; }

  function show(o) {
    if (!o || !Array.isArray(o.works)) return;
    var all = JSON.stringify(o.works);
    if (all === shown) return;
    shown = all;
    if (on >= 0) stop();
    works = o.works; cards = works.map(card); picked = -1; seen = [];
    row.removeAttribute('data-picked');
    row.replaceChildren.apply(row, cards.map(function (c) { return c.li; }));
    fit();
  }
  addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (on >= 0) { if (e.key === 'Escape') { e.preventDefault(); back(); } else if (along(e.key)) { e.preventDefault(); cards[on].open.focus({ preventScroll: true }); } return; }
    var at = cards.findIndex(function (c) { return c.li.contains(document.activeElement); }), to = at < 0 ? null : cards[at + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0)];
    if (to && to !== cards[at]) { e.preventDefault(); to.open.focus(); }
  });
  addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object') return;
    if (frame && e.source === frame.contentWindow) {
      if (m.tiffin === 'ready') begin();
      else if (m.tiffin === 'open' && typeof m.url === 'string' && /^https:/.test(m.url)) goOut(m.url).catch(function () {});
      else if (m.tiffin === 'key') { if (m.key === 'Escape') back(); else if (m.across === true) along(m.key); }
      else if (m.tiffin === 'ask' && typeof m.n === 'number' && page) {
        if (m.op === 'load') answer(m, true, { data: page.data, mine: page.mine });
        // Kept while it plays, for no one is signed in to this row.
        else if (m.op === 'action' && m.body && m.body.set && typeof m.body.set === 'object') { page.mine = Object.assign({}, page.mine, m.body.set); answer(m, true, { mine: page.mine }); }
        else answer(m, false, { error: 'NOT_HERE' });
      }
      return;
    }
    if (e.source !== host) return;
    if (m.method === 'ui/notifications/tool-result') { if (m.params && !m.params.isError) show(m.params.structuredContent); return; }
    if (m.method === 'ui/notifications/host-context-changed') { around(m.params); return; }
    if (m.method === 'ui/resource-teardown' || m.method === 'ping') { if (m.id !== undefined) send({ jsonrpc: '2.0', id: m.id, result: {} }); return; }
    if (m.method === 'tools/list') { send({ jsonrpc: '2.0', id: m.id, result: { tools: [TURN] } }); return; }
    if (m.method === 'tools/call') {
      if (!m.params || m.params.name !== TURN.name) send({ jsonrpc: '2.0', id: m.id, error: { code: -32602, message: 'No such tool' } });
      else send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: turn(m.params.arguments && m.params.arguments.to) }] } });
      return;
    }
    if (m.id !== undefined && waiting[m.id]) { var w = waiting[m.id]; delete waiting[m.id]; w(m); }
  });
  function around(c) {
    if (!c) return;
    theme(c.theme); insets(c.safeAreaInsets);
    if (Array.isArray(c.availableDisplayModes)) offers = c.availableDisplayModes;
    if (c.containerDimensions && typeof c.containerDimensions.maxHeight === 'number') most = Math.round(c.containerDimensions.maxHeight);
    stand(c.displayMode);
  }
  // One work plays at a time in a chat: a row that starts one asks the others to stop theirs.
  try { others = new BroadcastChannel('tiffin-playing'); others.onmessage = function () { if (on >= 0) back(); }; } catch (e) { others = null; }
  call('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'tiffin works', version: '2' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'], tools: { listChanged: true } } }).then(function (r) {
    ready = true;
    send({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} });
    around(r && r.hostContext);
    fit();
  }, function () {});
  if (ai()) {
    var read = function () { theme(ai().theme); if (typeof ai().maxHeight === 'number') most = ai().maxHeight; insets(ai().safeArea && ai().safeArea.insets); stand(ai().displayMode); show(ai().toolOutput); };
    addEventListener('openai:set_globals', read); read();
  }
})();
</script></body></html>`;

/** The picker as each app reads it (resources/list, resources/read): covers from tiffin, and what a work playing in it may load. */
export function pickers(origin: string): { uri: string; mimeType: string; text: string; _meta: Record<string, unknown> }[] {
  const d = domains(origin), ui = { csp: { connectDomains: [origin], resourceDomains: d }, prefersBorder: false };
  const meta = { 'openai/widgetDescription': 'Works from the Lounge, for the person to play or pick.', 'openai/widgetPrefersBorder': false, 'openai/widgetCSP': { connect_domains: [origin], resource_domains: d, redirect_domains: [origin] }, ui };
  return [
    ...[PICK_CARD_URI, ...WAS.card].map((uri) => ({ uri, mimeType: 'text/html+skybridge', text: PICKER, _meta: meta })),
    ...[PICK_APP_URI, ...WAS.app].map((uri) => ({ uri, mimeType: 'text/html;profile=mcp-app', text: PICKER, _meta: { ui } })),
  ];
}
