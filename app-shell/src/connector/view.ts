import { SCRIPT_HOSTS } from '../play/serve.js';

/*
 * What tiffin's two views in an AI app's message share (card.ts, picker.ts): how they speak to the app they stand in, by
 * window.openai where there is one and by the MCP Apps handshake where there is not, and how they hand things to the page
 * playing in them. Each is a piece of the view's own script, written into it whole. A view that takes them has `host`, `next`,
 * `waiting`, `root`, `ready`, `mode`, `offers` and `frame`, and a `stand` that is told where it stands now.
 */

/** What the card may load: the page's libraries and typefaces, and tiffin's own files. It calls no server itself. */
export const domains = (origin: string): string[] => [origin, ...SCRIPT_HOSTS.map((h) => 'https://' + h), 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

/** The app the view stands in: what it says of itself, and what it is asked. */
export const HOST = `  function ai() { return window.openai || null; }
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
`;
/** What is asked of the app for the person: a link opened, a line said, more room. */
export const ASK = `  function goOut(url) { return ai() && ai().openExternal ? Promise.resolve(ai().openExternal({ href: url })) : call('ui/open-link', { url: url }); }
  function say(line) { return ai() && ai().sendFollowUpMessage ? Promise.resolve(ai().sendFollowUpMessage({ prompt: line })) : call('ui/message', { role: 'user', content: [{ type: 'text', text: line }] }); }
  /** Asked in the press itself: an app gives the room beside the chat only to a press. */
  function room(to) {
    if (mode === to) return;
    if (ai() && ai().requestDisplayMode) { Promise.resolve(ai().requestDisplayMode({ mode: to })).then(function (r) { stand(r && r.mode); }, function () {}); return; }
    if (offers.indexOf(to) >= 0) call('ui/request-display-mode', { mode: to }).then(function (r) { stand(r && r.mode); }, function () {});
  }
`;
/** Drawn by hand, every word of it as text. */
export const DRAW = `  function mark(d) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', d); s.appendChild(p); return s;
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function press(cls, label, inner, does) { var b = el('button', cls); b.type = 'button'; b.setAttribute('aria-label', label); b.append(inner); b.onclick = does; return b; }
`;
/**
 * The page on the stage, in a frame of its own with no origin. A view that takes this has `stage`, `id` (the page it shows),
 * `page` (what it holds of it), `frame`, `inside` (in the person's hands), `asking`, `more`, `timer` and `until`, and says how a page is
 * loaded (`load`), whether it is the person's (`own`), what stands where it did not come (`none`), and what is drawn when it has (`shown`).
 */
export const STAGE = `  function tell(m) { if (frame && frame.contentWindow) frame.contentWindow.postMessage(m, '*'); }
  function answer(m, ok, body) { tell({ tiffin: 'answer', n: m.n, ok: ok, body: body }); }
  function tool(name, args) { return ai() && ai().callTool ? Promise.resolve(ai().callTool(name, args)) : call('tools/call', { name: name, arguments: args }); }
  function got(r) { return (r && !r.isError && (r.structuredContent || (r.result && r.result.structuredContent))) || null; }
  /** A page of the person's own, asked for by what is shown of it already: nothing comes back where nothing changed. */
  function mine(of) { return tool('open_page', page && page.id === of && page.stamp ? { page: of, have: page.stamp } : { page: of }).then(got); }
  function look() {
    var of = id;
    // Told of a change while it is being asked for: asked once more when the answer is here.
    if (asking === of) { more = true; return; }
    asking = of; more = false;
    load(of).then(function (p) {
      if (of !== id) return;
      if (p && p.same) { page.stamp = p.same; return; }
      if (!p || typeof p.html !== 'string') throw p;
      put(of, p);
    }).catch(function () { if (of === id && !(page && page.id === of)) none(); }).then(function () { if (asking === of) asking = null; if (more && of === id) look(); });
  }
  function put(of, p) {
    var f = document.createElement('iframe'), again = page !== null;
    page = { id: of, title: p.title, url: p.url, version: p.version, said: p.said, data: p.data, mine: p.mine || {}, stamp: p.stamp || '' };
    f.title = p.title; f.setAttribute('sandbox', 'allow-scripts allow-pointer-lock'); f.setAttribute('allow', 'autoplay; fullscreen');
    f.addEventListener('load', function () { if (frame === f) begin(); });
    f.srcdoc = p.html; frame = f; stage.append(f);
    shown(again);
  }
  /** The page is there: it plays, in the person's hands if they are watching, and the one before it goes. */
  function begin() {
    var f = frame, held = document.activeElement && document.activeElement !== f && document.activeElement.tagName === 'IFRAME';
    f.className = 'on'; tell({ tiffin: 'stage', on: true });
    if (inside) { tell({ tiffin: 'inside', on: true }); if (held) f.focus(); }
    setTimeout(function () { Array.prototype.slice.call(stage.querySelectorAll('iframe')).forEach(function (o) { if (o !== frame && f === frame) o.remove(); }); }, 320);
  }
  /** While they watch a page of their own it is asked for again now and then, for as long as they may be at it. */
  function keep() {
    clearInterval(timer); until = Date.now() + 1200000;
    timer = setInterval(function () { if (Date.now() > until) clearInterval(timer); else if (!document.hidden) look(); }, 6000);
  }
  /** What the page in the frame asks of the view, but for a key. */
  function asks(m) {
    if (m.tiffin === 'ready') begin();
    else if (m.tiffin === 'open' && typeof m.url === 'string' && /^https:/.test(m.url)) goOut(m.url).catch(function () {});
    else if (m.tiffin === 'ask' && typeof m.n === 'number' && page) {
      if (m.op === 'load') answer(m, true, { data: page.data, mine: page.mine });
      else if (m.op === 'action' && m.body && m.body.set && typeof m.body.set === 'object') {
        // Kept for good on a page of theirs, where they let this app change pages; anywhere else, while it plays.
        var to = page, did = function (p) { to.mine = (p && p.mine) || Object.assign({}, to.mine, m.body.set); answer(m, true, { mine: to.mine }); };
        if (own()) tool('page_action', { page: to.id, set: m.body.set }).then(function (r) { did(got(r)); }, function () { did(null); }); else did(null);
      }
      else answer(m, false, { error: 'NOT_HERE' });
    }
  }
`;
