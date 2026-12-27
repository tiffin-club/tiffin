import { domains, tiffinDomains } from './view.js';

/*
 * The inline player in an AI app's message (MCP Apps, `io.modelcontextprotocol/ui`, 2026-01-26): one light view, no
 * external bundle, that plays the work it is handed as it is handed over.
 *
 * The card (card.ts) is the player of a page of the person's own: it asks tiffin for the page with open_page when
 * publish_page answers. This one is the simpler door for every other result: the host hands it the tool's arguments
 * (`ui/notifications/tool-input`) and its result (`ui/notifications/tool-result`), and it plays what is there at once:
 * an html (in a frame of its own with no origin, as the app plays one), a https address from tiffin (in a frame of its
 * own), a picture a tool kept (preview_page, get_page_version), or a page id, fetched through the host's own tools/call
 * (open_page) so a private page opens for its maker alone and never needs a cookie in the message.
 *
 * At its foot stands a small bar for what is said next: one line the person types, sent to the host's chat with
 * `ui/message` as their own words ("Change tiffin pg_...: ..." or "Make me a spin-off of tiffin pg_..., as a new private
 * page: ..."), beside one press that calls tiffin's tools directly (open_page to reload, or get_page_version for a
 * version's picture). The host's tools/call is the only way it reaches the server, as the spec has it. A host that
 * shows no view (Claude Code and other terminal agents) never sees any of this: every tool keeps its text, link and
 * structuredContent as before.
 */
export const PLAYER_URI = 'ui://tiffin/player';
export const PLAYER_MIME = 'text/html;profile=mcp-app';

const PLAYER = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
:root{color-scheme:light dark;--ink:light-dark(#171717,#ededed);--soft:light-dark(#525252,#a1a1a6);--line:light-dark(rgba(23,23,23,.14),rgba(237,237,237,.18));--ease:cubic-bezier(.22,1,.36,1)}
html[data-theme=light]{color-scheme:light}html[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box}
[hidden]{display:none!important}
html,body{margin:0;height:var(--tall,1px);background:transparent;color:var(--ink);font:14px/20px -apple-system,system-ui,sans-serif;overflow:hidden}
html[data-mode=fullscreen],html[data-mode=fullscreen] body,html[data-fill],html[data-fill] body{height:100%}
body{display:flex;flex-direction:column;gap:8px;padding:var(--top,0px) var(--right,0px) var(--bottom,0px) var(--left,0px)}
button{font:inherit;color:inherit;border:0;padding:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
button:focus-visible{outline:2px solid var(--ink);outline-offset:-2px}
svg{display:block;width:16px;height:16px}
#stage{position:relative;flex:1 1 auto;min-height:0;overflow:hidden;border-radius:14px;background:#0f0f10;color:#ededed}
html[data-mode=fullscreen] #stage{border-radius:0}
#stage>*{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}
#stage iframe{opacity:0;transition:opacity .3s var(--ease)}
#stage iframe.on{opacity:1}
#stage #shot{object-fit:cover;object-position:50% 20%}
#stage #enter{z-index:1;border-radius:14px}
#stage #shut{display:flex;align-items:center;justify-content:center;padding:24px;text-align:center}
#stage #shut span{max-width:34ch;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all;cursor:text}
#bar{display:flex;align-items:center;gap:2px;min-height:44px;padding:0 4px 0 12px}
#bar .what{flex:1;min-width:0;display:grid}
.name,.said{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.name{font-weight:500}
.said{font-size:12px;line-height:16px;color:var(--soft)}
#bar button{flex:none;width:44px;height:44px;display:grid;place-items:center;border-radius:10px;color:var(--soft);transition:color .16s var(--ease)}
#bar button:hover{color:var(--ink)}
#act{display:grid;gap:6px;padding:0 4px 4px}
.modes{display:flex;gap:4px}
.modes button{height:32px;padding:0 12px;border-radius:999px;font-size:13px;line-height:18px;color:var(--soft);box-shadow:inset 0 0 0 1px var(--line)}
.modes button[aria-pressed=true]{color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--ink);font-weight:500}
.type{display:flex;align-items:center;gap:4px}
.type label{flex:1;min-width:0;height:44px;display:flex;align-items:center;padding:0 4px 0 12px;border-radius:22px;box-shadow:inset 0 0 0 1px var(--line)}
.type input{flex:1;min-width:0;height:40px;padding:0;border:0;outline:0;background:none;color:inherit;font:400 16px/20px -apple-system,system-ui,sans-serif;text-overflow:ellipsis}
.type input::placeholder{color:var(--soft)}
.send{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--ink);color:light-dark(#fafafa,#141415);transition:opacity .16s var(--ease)}
.send:disabled{opacity:.4}
.reload{flex:none;width:44px;height:44px;display:grid;place-items:center;border-radius:12px;color:var(--soft)}
.reload:hover{color:var(--ink)}
@media (prefers-reduced-motion:reduce){#bar button,#stage iframe,.send{transition:none}}
</style></head><body><main id="stage" hidden><button id="enter" type="button"></button><img id="shot" alt="" hidden><div id="shut" hidden role="status"><span id="note"></span></div></main><div id="bar" hidden><div class="what"><span id="name" class="name"></span><span id="said" class="said"></span></div><button id="full" type="button" aria-label="Open large"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6"/></svg></button><button id="out" type="button" aria-label="Open on tiffin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 16L17 7M9.5 7H17v7.5"/></svg></button></div><form id="act" hidden><div class="modes" role="group" aria-label="What to ask"><button id="change" type="button" aria-pressed="true">Change</button><button id="spin" type="button" aria-pressed="false">Spin-off</button></div><div class="type"><label><input id="say" type="text" maxlength="500" autocomplete="off" enterkeyhint="send" placeholder="Ask your agent to change it" aria-label="Ask your agent"></label><button id="send" class="send" type="submit" aria-label="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button><button id="reload" class="reload" type="button" aria-label="Reload from tiffin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4h-4"/></svg></button></div></form>
<script>
(function () {
  var root = document.documentElement, host = window.parent, next = 1, waiting = {}, ready = false, queued = [];
  var mode = 'inline', offers = [], most = 0, fixed = false, inside = false, sending = false, askMode = 'change';
  var stage = document.getElementById('stage'), bar = document.getElementById('bar'), act = document.getElementById('act');
  var nameEl = document.getElementById('name'), saidEl = document.getElementById('said'), noteEl = document.getElementById('note');
  var shotEl = document.getElementById('shot'), enterEl = document.getElementById('enter'), shutEl = document.getElementById('shut');
  var fullEl = document.getElementById('full'), outEl = document.getElementById('out'), reloadEl = document.getElementById('reload');
  var sayEl = document.getElementById('say'), sendEl = document.getElementById('send'), changeEl = document.getElementById('change'), spinEl = document.getElementById('spin');
  var pageId = '', version = null, handle = '', title = '', html = '', url = '', link = '', shot = '', note = '', frame = null, source = '';
  var mounted = '';

  function ai() { return window.openai || null; }
  function send(m) { host.postMessage(m, '*'); }
  function post(method, params) { send({ jsonrpc: '2.0', method: method, params: params || {} }); }
  function call(method, params) {
    var id = next++;
    return new Promise(function (resolve, reject) {
      waiting[id] = function (r) { if (r.error || (r.result && r.result.isError)) reject(r.error || r.result); else resolve(r.result); };
      send({ jsonrpc: '2.0', id: id, method: method, params: params });
    });
  }
  function tool(name, args) { return ai() && ai().callTool ? Promise.resolve(ai().callTool(name, args)) : call('tools/call', { name: name, arguments: args }); }
  function unwrap(r) { return r && r.result ? r.result : r; }
  function got(r) { r = unwrap(r); return (r && !r.isError && r.structuredContent) || null; }
  function queue(fn) { if (ready) fn(); else queued.push(fn); }

  function height() { return (html || url || shot) ? Math.max(360, Math.min(640, most || 640)) : 1; }
  function fit() {
    root.style.setProperty('--tall', height() + 'px');
    if (mode === 'fullscreen' || fixed) return;
    if (ai() && ai().notifyIntrinsicHeight) ai().notifyIntrinsicHeight(height());
    if (ready) post('ui/notifications/size-changed', { width: Math.max(1, Math.round(innerWidth || 390)), height: height() });
  }
  function theme(t) { if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t); }
  function insets(i) { if (i) ['top', 'right', 'bottom', 'left'].forEach(function (k) { if (typeof i[k] === 'number') root.style.setProperty('--' + k, i[k] + 'px'); }); }
  function stand(m) { if ((m !== 'inline' && m !== 'fullscreen') || m === mode) return; mode = m; root.setAttribute('data-mode', m); if (m === 'inline') inside = false; draw(); fit(); }
  function around(c) {
    if (!c) return;
    theme(c.theme); insets(c.safeAreaInsets);
    if (Array.isArray(c.availableDisplayModes)) offers = c.availableDisplayModes;
    var d = c.containerDimensions || {};
    if (typeof d.maxHeight === 'number') most = Math.round(d.maxHeight);
    if (typeof d.height === 'number' && c.displayMode !== 'fullscreen') { fixed = true; root.setAttribute('data-fill', ''); }
    stand(c.displayMode);
  }
  function room(to) {
    if (mode === to) return;
    if (ai() && ai().requestDisplayMode) { Promise.resolve(ai().requestDisplayMode({ mode: to })).then(function (r) { stand(r && r.mode); }, function () {}); return; }
    if (offers.indexOf(to) >= 0) call('ui/request-display-mode', { mode: to }).then(function (r) { stand(r && r.mode); }, function () {});
  }

  var HERE = __ORIGIN_JSON__;
  function safeUrl(u) {
    if (typeof u !== 'string') return '';
    try { var x = new URL(u); return x.protocol === 'https:' && (x.origin === HERE || /(^|\.)tiffin\.club$/.test(x.hostname)) ? u : ''; } catch (e) { return ''; }
  }
  function outUrl() { return url || link || ''; }
  function reloadOf() {
    if (source === 'version' && handle) return { name: 'get_page_version', arguments: { id: handle } };
    return pageId ? { name: 'open_page', arguments: { page: pageId } } : null;
  }
  function take(pg) {
    if (!pg || typeof pg !== 'string') return;
    var m = /^(pg_[a-z0-9]+)(?:@(\\d{1,9}))?$/i.exec(pg.trim());
    if (!m) return;
    pageId = m[1]; version = m[2] ? Number(m[2]) : null;
    handle = version ? pageId + '@' + version : pageId;
  }
  function clearStage() {
    Array.prototype.slice.call(stage.querySelectorAll('iframe')).forEach(function (f) { f.remove(); });
    frame = null; mounted = '';
  }
  function mount() {
    var h = html ? 'html:' + html.length + ':' + html.slice(0, 64) + html.slice(-64) : url ? 'url:' + url : shot ? 'shot:' + shot.length : '';
    if (h === mounted) return;
    if (!html && !url) {
      if (mounted.indexOf('html:') === 0 || mounted.indexOf('url:') === 0) clearStage();
      if (shot) { shotEl.src = shot; shotEl.hidden = false; mounted = h; } else mounted = h;
      return;
    }
    clearStage();
    var f = document.createElement('iframe');
    f.title = title || 'tiffin player';
    f.setAttribute('allow', 'autoplay; fullscreen');
    if (html) { f.setAttribute('sandbox', 'allow-scripts allow-pointer-lock'); f.srcdoc = html; }
    else { f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-presentation allow-pointer-lock'); f.src = url; }
    f.addEventListener('load', function () { if (frame === f) f.className = 'on'; });
    frame = f; mounted = h; shotEl.hidden = true; stage.append(f);
  }
  function draw() {
    noteEl.textContent = note;
    nameEl.textContent = title || handle || 'tiffin';
    saidEl.textContent = note;
    var media = !!(html || url || shot);
    enterEl.hidden = !media || inside;
    enterEl.setAttribute('aria-label', 'Play ' + (title || 'this work'));
    outEl.hidden = !outUrl();
    reloadEl.hidden = !reloadOf();
    changeEl.setAttribute('aria-pressed', String(askMode === 'change'));
    spinEl.setAttribute('aria-pressed', String(askMode === 'spin'));
    sayEl.placeholder = askMode === 'spin' ? 'How should your spin-off differ?' : 'Ask your agent to change it';
    sendEl.disabled = !String(sayEl.value || '').trim() || sending;
  }
  function render() {
    var media = !!(html || url || shot);
    mount();
    var any = !!(media || note), named = !!(media || title || handle);
    stage.hidden = !any; bar.hidden = !named; act.hidden = !named;
    shutEl.hidden = !(note && !media);
    draw();
    fit();
  }

  function fromArgs(a) {
    if (!a || typeof a !== 'object') return;
    if (typeof a.title === 'string' && a.title.trim()) title = a.title.trim().slice(0, 120);
    var pg = typeof a.page === 'string' ? a.page : (typeof a.id === 'string' && /^pg_/i.test(a.id.trim()) ? a.id.trim() : '');
    if (pg) { take(pg); if (version && !a.html) source = 'version'; }
    if (typeof a.html === 'string' && a.html) { html = a.html; url = ''; shot = ''; note = ''; source = 'preview'; render(); }
    else if (safeUrl(a.url)) { url = safeUrl(a.url); html = ''; shot = ''; note = ''; render(); }
    else draw();
  }
  function fromResult(r) {
    r = unwrap(r);
    if (!r || typeof r !== 'object') return;
    var sc = r.structuredContent || {}, wasPreview = source === 'preview', texts = (Array.isArray(r.content) ? r.content : []).filter(function (c) { return c && c.type === 'text' && typeof c.text === 'string'; }).map(function (c) { return c.text; });
    if (r.isError) { note = (texts[0] || 'That did not go through.').split('\\n')[0].slice(0, 240); render(); return; }
    if (typeof sc.title === 'string' && sc.title.trim()) title = sc.title.trim().slice(0, 120);
    if (typeof sc.handle === 'string' && /^pg_/i.test(sc.handle)) { take(sc.handle); source = 'version'; }
    else if (typeof sc.page_id === 'string' && /^pg_/i.test(sc.page_id)) { take(sc.page_id); source = 'version'; }
    else if (typeof sc.page === 'string' && /^pg_/i.test(sc.page)) { take(sc.page); source = 'page'; }
    if (safeUrl(sc.link)) link = safeUrl(sc.link);
    if (safeUrl(sc.url)) { link = safeUrl(sc.url); if (!html) url = link; }
    if (typeof sc.html === 'string' && sc.html) { html = sc.html; url = ''; shot = ''; source = 'page'; }
    var img = (Array.isArray(r.content) ? r.content : []).filter(function (c) { return c && c.type === 'image' && typeof c.data === 'string'; })[0];
    if (img && !html && !url) shot = 'data:' + (img.mimeType || 'image/jpeg') + ';base64,' + img.data;
    if (typeof sc.first === 'string' && sc.first) note = 'Fix first: ' + sc.first;
    else if (sc.kept === false) note = (texts[0] || 'Not kept.').split('\\n')[0].slice(0, 240);
    else if (sc.kept === true && !html && !url && !shot) note = 'Ready to publish';
    else if (texts.length && !html && !url && !shot) note = texts[0].split('\\n')[0].slice(0, 240);
    if (!html && !url && pageId && source === 'page') { render(); loadPage(); return; }
    // A page that went up after its html was handed in: the page tiffin plays is asked for, with its data and its play floor.
    if (wasPreview && source === 'page' && pageId && !sc.html) { render(); loadPage(); return; }
    render();
  }
  function loadPage() {
    var args = version ? { page: pageId, was: String(version) } : { page: pageId };
    tool('open_page', args).then(function (r) {
      var p = got(r);
      if (p && typeof p.html === 'string') {
        html = p.html; url = ''; shot = ''; note = '';
        if (typeof p.title === 'string') title = p.title;
        if (safeUrl(p.url)) link = safeUrl(p.url);
        if (typeof p.version === 'number') { version = p.version; handle = pageId + '@' + version; }
        source = 'page'; render(); return;
      }
      if (link) url = link;
      render();
    }, function () { if (link) url = link; render(); });
  }
  function reload() {
    var r = reloadOf(); if (!r) return;
    tool(r.name, r.arguments).then(function (x) { fromResult(x); }, function () { note = 'Could not reload from tiffin.'; render(); });
  }
  function askLine(w) {
    var at = handle || pageId || 'this work';
    return askMode === 'spin' ? 'Make me a spin-off of tiffin ' + at + ', as a new private page: ' + w : 'Change tiffin ' + at + ': ' + w;
  }
  function sendToHost(text) {
    if (ai() && ai().sendFollowUpMessage) return Promise.resolve(ai().sendFollowUpMessage({ prompt: text }));
    return call('ui/message', { role: 'user', content: [{ type: 'text', text: text }] });
  }
  function submit() {
    var w = String(sayEl.value || '').replace(/\\s+/g, ' ').trim();
    if (!w || sending) return;
    var text = askLine(w);
    sending = true; draw();
    sendToHost(text).then(function () { sending = false; sayEl.value = ''; note = 'Sent to your agent'; render(); }, function () { sending = false; note = text; render(); });
  }
  function openOut() {
    var u = outUrl(); if (!u) return;
    if (ai() && ai().openExternal) { Promise.resolve(ai().openExternal({ href: u })).catch(function () {}); return; }
    call('ui/open-link', { url: u }).catch(function () {});
  }
  function readOpenai() {
    var o = ai(); if (!o) return;
    theme(o.theme); if (typeof o.maxHeight === 'number') most = o.maxHeight;
    if (o.toolInput) fromArgs(o.toolInput);
    if (o.toolOutput) fromResult(o.toolOutput);
  }

  enterEl.addEventListener('click', function () { inside = true; room('fullscreen'); draw(); });
  fullEl.addEventListener('click', function () { if (mode === 'fullscreen') { inside = false; room('inline'); draw(); } else { inside = true; room('fullscreen'); draw(); } });
  outEl.addEventListener('click', openOut);
  reloadEl.addEventListener('click', reload);
  changeEl.addEventListener('click', function () { askMode = 'change'; draw(); });
  spinEl.addEventListener('click', function () { askMode = 'spin'; draw(); });
  sayEl.addEventListener('input', draw);
  act.addEventListener('submit', function (e) { if (e && e.preventDefault) e.preventDefault(); submit(); });
  addEventListener('keydown', function (e) {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape' && inside) { if (e.preventDefault) e.preventDefault(); inside = false; room('inline'); draw(); }
    else if (e.key === 'Enter' && e.target === sayEl) { if (e.preventDefault) e.preventDefault(); submit(); }
  });
  addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object' || e.source !== host) return;
    if (m.method === 'ui/notifications/tool-input') { queue(function () { fromArgs(m.params && m.params.arguments); }); return; }
    if (m.method === 'ui/notifications/tool-result') { queue(function () { fromResult(m.params); }); return; }
    if (m.method === 'ui/notifications/host-context-changed') { around(m.params); return; }
    if (m.method === 'ui/resource-teardown' || m.method === 'ping') { if (m.id !== undefined) send({ jsonrpc: '2.0', id: m.id, result: {} }); return; }
    if (m.id !== undefined && waiting[m.id]) { var w = waiting[m.id]; delete waiting[m.id]; w(m); }
  });
  call('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'tiffin player', version: '1' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] } }).then(function (r) {
    ready = true;
    post('ui/notifications/initialized', {});
    around(r && r.hostContext);
    fit();
    while (queued.length) queued.shift()();
  }, function () {});
  if (ai()) { addEventListener('openai:set_globals', readOpenai); readOpenai(); }
})();
</script></body></html>`;

/** The player as each app reads it (resources/list, resources/read): the origins a work plays from, and tiffin's own files. */
export function players(origin: string): { uri: string; mimeType: string; text: string; _meta: Record<string, unknown> }[] {
  const tiffin = tiffinDomains(origin), resourceDomains = [...new Set([...domains(origin), ...tiffin])];
  const ui = { csp: { connectDomains: tiffin, resourceDomains, frameDomains: tiffin }, prefersBorder: false };
  return [{ uri: PLAYER_URI, mimeType: PLAYER_MIME, text: PLAYER.replace('__ORIGIN_JSON__', JSON.stringify(origin)), _meta: { ui } }];
}
