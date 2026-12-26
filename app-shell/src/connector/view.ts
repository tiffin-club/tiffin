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
  /** A work in the Lounge, as anyone may have it, asked for from an address on tiffin. */
  function anyones(of, by) { return fetch(new URL('/mcp/play/' + of, by).href, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw r; return r.json(); }); }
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
    page = { id: of, title: p.title, url: p.url, version: p.version, said: p.said, line: p.line, data: p.data, mine: p.mine || {}, stamp: p.stamp || '' };
    f.title = p.title; f.setAttribute('sandbox', 'allow-scripts allow-pointer-lock'); f.setAttribute('allow', 'autoplay; fullscreen');
    f.addEventListener('load', function () { if (frame === f) begin(); });
    if (over) closeLine();
    f.srcdoc = p.html; frame = f; stage.append(f);
    shown(again);
  }
  /** The page is there: it plays, in the person's hands if they are watching, and the one before it goes. */
  function begin() {
    var f = frame, held = document.activeElement && document.activeElement !== f && document.activeElement.tagName === 'IFRAME';
    f.className = 'on'; tell({ tiffin: 'stage', on: true });
    if (inside && !over) { tell({ tiffin: 'inside', on: true }); if (held) f.focus(); }
    setTimeout(function () { Array.prototype.slice.call(stage.querySelectorAll('iframe')).forEach(function (o) { if (o !== frame && f === frame) o.remove(); }); }, 320);
  }
  /** While they watch a page of their own it is asked for again now and then, for as long as they may be at it. */
  function keep() {
    clearInterval(timer); until = Date.now() + 1200000;
    timer = setInterval(function () { if (Date.now() > until) clearInterval(timer); else if (!document.hidden && own()) look(); }, 6000);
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

/**
 * The line of the work on the stage, laid over it (docs/SPIN-OFF-LINE.md): every version of it, and every work made from it or
 * that it was made from. A press on a step shows it large; Play brings the work it is up on the stage; Spin off from here asks
 * for one in the chat. How it is laid out is the app's own (web/src/lineway.ts; tests/lineway.test.ts holds them to one picture).
 * A view that takes this has `over`, `step`, `steps`, and says how a work of the line comes up (`turnTo`).
 */
export const LINE = `  function lineLay(ns, W, H) {
    var cols = 1 + Math.max.apply(null, ns.map(function (n) { return n.col; })), rows = 1 + Math.max.apply(null, ns.map(function (n) { return n.row; }));
    var w = Math.max(32, Math.min((W - 16 - 16 * (cols - 1)) / cols, ((H - 16) / rows - 24) * 0.62, 160)), h = w / 0.62;
    var far = cols > 1 ? Math.max(w + 16, Math.min((W - 16 - w) / (cols - 1), w * 1.9)) : 0;
    return { w: w, h: h, x: function (c) { return 8 + c * far; }, y: function (r) { return 8 + r * (h + 24); }, wide: 16 + w + far * (cols - 1), deep: 16 + rows * (h + 24) };
  }
  function lineDeep(rows) { return Math.ceil(16 + rows * (32 / 0.62 + 24)); }
  function lineOver(l) { return Math.max(4, Math.min(10, (l.x(1) - l.x(0) - l.w) / 2 - 4)); }
  function lineStands(n) { return n.version === null || n.version === 1 ? (n.made_from ? 'Spin-off' : 'Original') : String(n.version); }
  function lineName(n) { return n.maker || n.words || n.changed || lineStands(n); }
  function lineIn(n, fits) { return fits(lineName(n)) ? lineName(n) : lineStands(n); }
  function lineBefore(ns, n) { return ns.find(function (o) { return o.row === n.row && o.col === n.col - 1; }) || ns.find(function (o) { return o.handle === n.made_from; }); }
  function lineWay(l, a, b) {
    var mid = l.y(b.row) + l.h / 2, X = l.x(a.col) + l.w * 0.82, r = Math.min(12, l.x(b.col) - X);
    if (a.row === b.row) return 'M' + (l.x(a.col) + l.w) + ' ' + mid + 'H' + l.x(b.col);
    return 'M' + X + ' ' + (l.y(a.row) + l.h) + 'V' + (mid - r) + 'Q' + X + ' ' + mid + ' ' + (X + r) + ' ' + mid + 'H' + l.x(b.col);
  }
  function lineGoes(ns, n, key) {
    if (key === 'ArrowLeft') return lineBefore(ns, n);
    if (key === 'ArrowRight') return ns.find(function (o) { return o.row === n.row && o.col === n.col + 1; }) || ns.find(function (o) { return o.made_from === n.handle; });
    var row = n.row + (key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : NaN);
    return ns.filter(function (o) { return o.row === row; }).sort(function (a, b) { return Math.abs(a.col - n.col) - Math.abs(b.col - n.col); })[0];
  }
  function lineButton() {
    if (!page || !page.line) return '';
    var b = press('', 'The line of this work', mark('M5 5h5v6H5zM14 13h5v6h-5zM7.5 11v2.5A2.5 2.5 0 0 0 10 16h4'), function () { if (over) closeLine(); else openLine(); });
    b.id = 'way'; b.setAttribute('aria-expanded', String(!!over)); return b;
  }
  function openLine() {
    over = el('div', 'line'); over.setAttribute('role', 'dialog'); over.setAttribute('aria-label', 'The line of this work');
    ['shot', 'told', 'map', 'do'].forEach(function (c) { over.append(el('div', c)); });
    over.children[2].setAttribute('role', 'radiogroup'); over.children[2].setAttribute('aria-label', 'Every version, and what was made from it');
    over.style.setProperty('--map', lineDeep(1 + Math.max.apply(null, page.line.nodes.map(function (n) { return n.row; }))) + 'px');
    tell({ tiffin: 'inside', on: false }); stage.append(over);
    document.getElementById('way').setAttribute('aria-expanded', 'true');
    step = page.line.nodes.find(function (n) { return n.handle === page.line.at; }) || page.line.nodes[0];
    lineMap(); lineAt(step, true);
  }
  function closeLine() {
    if (!over) return;
    var held = over.contains(document.activeElement);
    over.remove(); over = null; step = null; steps = [];
    var b = document.getElementById('way'); if (b) { b.setAttribute('aria-expanded', 'false'); if (held) b.focus({ preventScroll: true }); }
    if (inside) tell({ tiffin: 'inside', on: true });
    aware();
  }
  function lineMap() {
    var ns = page.line.nodes, map = over.children[2], l = lineLay(ns, map.clientWidth, map.clientHeight), all = el('div', 'all'), svg = mark(''), pen = document.createElement('canvas').getContext('2d');
    pen.font = '500 12px ' + getComputedStyle(map).fontFamily;
    var fits = function (words) { return pen.measureText(words).width < l.w + 2 * lineOver(l); };
    svg.removeAttribute('viewBox'); svg.replaceChildren(); all.append(svg);
    steps = ns.map(function (n) {
      var from = lineBefore(ns, n), way = from && mark(lineWay(l, from, n)).firstChild;
      var b = press('step', n.title + (n.version === null ? ', by ' + (n.maker || '') : ', version ' + n.version) + (n.words || n.changed ? ': ' + (n.words || n.changed) : ''), '', function () { if (n === step && n.current) bring(n); else lineAt(n); });
      b.setAttribute('role', 'radio'); if (n.gone) b.setAttribute('data-gone', ''); if (n.current) b.setAttribute('data-current', '');
      b.style.width = l.w + 'px'; b.style.height = l.h + 'px'; b.style.transform = 'translate(' + l.x(n.col) + 'px,' + l.y(n.row) + 'px)';
      if (n.picture) { var i = el('img'); i.alt = ''; i.draggable = false; i.src = n.picture; b.append(i); }
      b.append(el('b', '', lineIn(n, fits)));
      if (way) svg.append(way); all.append(b);
      return { of: n, way: way, at: b, mid: [l.x(n.col) + l.w / 2, l.y(n.row) + l.h / 2] };
    });
    all.style.setProperty('--over', lineOver(l) + 'px'); all.size = [l.wide, l.deep]; map.replaceChildren(all);
  }
  function bring(n) { closeLine(); if (n.page_id !== id) turnTo(n); }
  function lineAt(n, held) {
    var ns = page.line.nodes, k = over.children, on = [], from = ns.find(function (o) { return o.handle === n.made_from; }), who = n.maker ? '@' + n.maker : n.by === 'person' ? 'You' : (n.by || '').replace('app:', '');
    step = n;
    for (var b = n; b && on.indexOf(b) < 0; b = lineBefore(ns, b)) on.push(b);
    steps.forEach(function (s) {
      var is = s.of === n; s.at.setAttribute('aria-checked', String(is)); s.at.tabIndex = is ? 0 : -1;
      if (s.way) { if (on.indexOf(s.of) >= 0) { s.way.setAttribute('data-way', ''); s.way.parentNode.append(s.way); } else s.way.removeAttribute('data-way'); }
      if (!is) return;
      var all = s.at.parentNode, move = [0, 1].map(function (i) { var has = [k[2].clientWidth, k[2].clientHeight][i]; return all.size[i] <= has ? 0 : Math.max(has - all.size[i], Math.min(0, has / 2 - s.mid[i])); });
      all.style.transform = 'translate(' + move[0] + 'px,' + move[1] + 'px)';
      if (held) s.at.focus({ preventScroll: true });
    });
    if (n.picture) { var shot = el('img'); shot.alt = ''; shot.src = n.picture; while (k[0].children.length > 1) k[0].firstChild.remove(); k[0].append(shot); } else k[0].replaceChildren();
    k[1].replaceChildren(el('strong', '', n.title), el('small', '', who + (n.at ? ' \u00b7 ' + new Date(n.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '') + (page.line.more ? ' \u00b7 ' + page.line.more + ' more' : '')),
      el('span', '', (n.words ? n.words + '\\n' : '') + (n.changed || (from ? 'Made from ' + from.title + (from.version === null ? '' : ', version ' + from.version) : n.gone ? 'Kept no longer' : n.version === null || n.version === 1 ? 'The original' : 'Changed'))));
    k[3].replaceChildren();
    if (n.open) k[3].append(spinOff(n));
    if (n.current) { var go = el('button', 'go', 'Play'); go.type = 'button'; go.onclick = function () { bring(n); }; k[3].append(go); }
    aware();
  }
  /** Said in the chat as the person's own line. An app that will not pass it on leaves it there to take. */
  function spinOff(n) {
    var line = 'Make me a spin-off of tiffin ' + n.handle + ', as a new private page', b = el('button', 'off', 'Spin off from here'), mine = over; b.type = 'button';
    b.onclick = function () {
      if (b.hasAttribute('data-did')) return;
      b.setAttribute('data-did', '');
      say(line).then(function () { b.textContent = 'Asked your agent'; setTimeout(function () { if (over === mine) closeLine(); }, 1200); }, function () { b.setAttribute('data-did', 'take'); b.textContent = line; });
    };
    return b;
  }
  /** Whether the line took the key: arrows go along it, and Escape closes it alone. */
  function lineKey(e) {
    if (!over) return false;
    if (e.key === 'Escape') closeLine(); else if (/^Arrow/.test(e.key)) { var n = lineGoes(page.line.nodes, step, e.key); if (n) lineAt(n, true); } else return false;
    e.preventDefault(); return true;
  }
  function atLine() { return over ? ' They have its line open, at ' + step.handle + '.' : ''; }
`;
export const LINE_CSS = `#stage .line{z-index:2;display:grid;grid-template:minmax(0,1fr) auto clamp(clamp(132px,34%,248px),var(--map,0px),100% - 300px) auto/minmax(0,1fr);background:light-dark(#fafafa,#141415);color:var(--ink)}
.shot{position:relative;overflow:hidden;background:light-dark(#f4f4f5,#19191b)}
.shot img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 30%}
.shot img:nth-child(2){animation:come .2s var(--ease)}
@keyframes come{from{opacity:0}}
.told{padding:12px 16px 0;min-width:0}
.told>*{display:block;overflow:hidden;text-overflow:ellipsis}
.told strong{font-size:18px;line-height:24px;font-weight:500;white-space:nowrap}
.told small{font-size:12px;line-height:16px;color:var(--soft);font-variant-numeric:tabular-nums}
.told span{white-space:pre-line;height:40px;margin-top:4px;color:var(--soft);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow-wrap:anywhere}
.map{position:relative;margin:4px 8px 0;overflow:hidden}
.all{position:absolute;inset:0;transition:transform .32s var(--ease)}
.map svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.map path{stroke:var(--soft);stroke-width:1.5;opacity:.6}
.map path[data-way]{stroke:var(--ink);stroke-width:2.5;opacity:1}
.step{position:absolute;left:0;top:0;border-radius:8px;background:light-dark(#ececee,#232325)}
.step::after{content:"";position:absolute;inset:-6px -6px -20px}
.step img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 30%;border-radius:inherit;pointer-events:none}
.step b{position:absolute;left:calc(-1*var(--over));right:calc(-1*var(--over));top:calc(100% + 4px);background:light-dark(#fafafa,#141415);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;font-size:12px;line-height:16px;font-weight:400;color:var(--soft);font-variant-numeric:tabular-nums}
.step[data-current] b{color:var(--ink);font-weight:500}
.step[data-gone]{background:none;box-shadow:inset 0 0 0 1.5px var(--soft)}
.step[aria-checked=true]{box-shadow:0 0 0 2px light-dark(#fafafa,#141415),0 0 0 4px var(--ink)}
.step:focus-visible{outline-offset:6px}
.do{display:flex;gap:8px;min-height:64px;padding:8px 16px 12px}
.do button{min-height:44px;padding:0 20px;border-radius:10px;font-weight:500;background:light-dark(#ececee,#232325)}
.do .off{flex:1;background:var(--ink);color:light-dark(#fafafa,#141415)}
.do .off[data-did=take]{padding:8px 12px;font-weight:400;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all;cursor:text}
#bar #way[aria-expanded=true]{color:var(--ink)}
@media (min-width:900px){#stage .line{grid-template:auto minmax(0,1fr) auto/minmax(280px,38%) minmax(0,1fr)}.shot{grid-row:1/4}.told{padding:40px 32px 0}.map{margin:16px 24px 0}.do{padding:12px 32px 32px}.do .off{flex:0 1 240px}}
@media (prefers-reduced-motion:reduce){.all{transition:none}.shot img:nth-child(2){animation:none}}
`;
