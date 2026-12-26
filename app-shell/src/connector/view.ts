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
/** The page in its own frame. */
export const TELL = `  function tell(m) { if (frame && frame.contentWindow) frame.contentWindow.postMessage(m, '*'); }
  function answer(m, ok, body) { tell({ tiffin: 'answer', n: m.n, ok: ok, body: body }); }
`;
