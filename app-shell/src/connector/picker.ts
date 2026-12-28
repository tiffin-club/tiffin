import { ASK, DRAW, FOOT, FOOT_CSS, FOOT_OVER, HOST, LINE, LINE_CSS, STAGE, domains, typed } from './view.js';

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
 *
 * A work with others in its line stands on them, as in the Lounge (docs/SPIN-OFF-LINE.md): a press there plays it with its line open.
 *
 * The word a person goes on with stands in the bar, off the work: Change on a page of theirs, Spin-off on someone else's that may be made
 * into theirs; pressed, the line comes up over the work's foot, and one played with the hands waits meanwhile. On a page of theirs that
 * is not played with the hands, their AIs, what waits for their word and the page as it was stand at its foot too (view.ts FOOT_OVER).
 *
 * A page of the person's own that comes while they watch joins the row (card.ts says that it has come). One made from the work
 * on the stage takes its place there, and so does each change to it; any other waits in the row for a tap.
 */
export const PICK_CARD_URI = 'ui://tiffin/pick-v15.html';
export const PICK_APP_URI = 'ui://tiffin/pick-app-v16.html';
/** The addresses before them, still read: an app keeps the tool list that names one until it asks again. */
const WAS = { card: ['ui://tiffin/pick-v14.html', 'ui://tiffin/pick-v13.html', 'ui://tiffin/pick-v12.html', 'ui://tiffin/pick-v11.html', 'ui://tiffin/pick-v10.html', 'ui://tiffin/pick-v9.html', 'ui://tiffin/pick-v8.html', 'ui://tiffin/pick-v7.html', 'ui://tiffin/pick-v6.html', 'ui://tiffin/pick-v5.html', 'ui://tiffin/pick-v4.html', 'ui://tiffin/pick-v3.html', 'ui://tiffin/pick-v2.html', 'ui://tiffin/pick-v1.html'], app: ['ui://tiffin/pick-app-v15.html', 'ui://tiffin/pick-app-v14.html', 'ui://tiffin/pick-app-v13.html', 'ui://tiffin/pick-app-v12.html', 'ui://tiffin/pick-app-v11.html', 'ui://tiffin/pick-app-v10.html', 'ui://tiffin/pick-app-v9.html', 'ui://tiffin/pick-app-v8.html', 'ui://tiffin/pick-app-v7.html', 'ui://tiffin/pick-app-v6.html', 'ui://tiffin/pick-app-v5.html', 'ui://tiffin/pick-app-v4.html', 'ui://tiffin/pick-app-v3.html', 'ui://tiffin/pick-app-v2.html', 'ui://tiffin/pick-app-v1.html'] };

const PICKER = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
:root{color-scheme:light dark;--ink:light-dark(#161614,#f2f2ef);--soft:light-dark(#565651,#b0b0ab);--line:light-dark(rgba(22,22,20,.12),rgba(255,255,255,.14));--ease:cubic-bezier(.22,1,.36,1)}
html[data-theme=light]{color-scheme:light}html[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box}
html,body{margin:0;background:transparent;color:var(--ink);font:14px/20px Pretendard,-apple-system,system-ui,sans-serif;overflow:hidden}
#row{display:flex;gap:12px;margin:0;padding:4px;list-style:none;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;scrollbar-width:none;touch-action:pan-x pan-y}
#row::-webkit-scrollbar{display:none}
li{position:relative;flex:0 0 156px;min-width:0;scroll-snap-align:start;scroll-margin:4px;transition:opacity .16s var(--ease)}
button{font:inherit;color:inherit;border:0;padding:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
button:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
[hidden]{display:none!important}
.play{display:block;width:100%;text-align:left;border-radius:12px}
.cover{display:block;width:156px;height:208px;border-radius:12px;object-fit:cover;object-position:top;border:1px solid var(--line);background-clip:padding-box}
.new{display:grid;place-items:center;background:var(--ink);color:light-dark(#f6f6f4,#111112);font-size:28px;font-weight:500}
.name,.maker{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.name{margin-top:8px;font-weight:500}
.maker{font-size:12px;line-height:16px;color:var(--soft);min-height:16px}
.pick{position:absolute;top:160px;right:4px;width:44px;height:44px;display:grid;place-items:center}
.pick span{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:#111112;color:#f2f2ef;border:1px solid rgba(237,237,237,.16);transition:background-color .16s var(--ease),color .16s var(--ease)}
.pick:hover span,.pick[aria-pressed=true] span{background:#f2f2ef;color:#111112}
svg{display:block;width:16px;height:16px}
#row[data-picked] li:not([data-on]){opacity:.4}
/* What a work stands on: the cover gives the room it comes out in, so the names stay on one line. */
li[data-pile]{--pile:24px;z-index:0}
li[data-pile='1']{--pile:12px}
li[data-pile] .cover{height:calc(208px - var(--pile))}
li[data-pile] .play .name{margin-top:calc(var(--pile) + 8px)}
li[data-pile] .pick{top:calc(160px - var(--pile))}
.under{position:absolute;top:calc(208px - var(--pile));left:0;right:0;height:44px}
.deck{position:absolute;z-index:-1;top:0;left:0;right:0;height:calc(208px - var(--pile));pointer-events:none}
.deck i{position:absolute;left:calc(var(--k)*8px);right:calc(var(--k)*8px);bottom:calc(var(--k)*-12px);height:48px;border-radius:0 0 12px 12px;background:center/cover;box-shadow:0 0 0 1px light-dark(#f6f6f4,#111112);filter:brightness(calc(1 - var(--k)*.16));transition:transform .16s var(--ease)}
.under:active+.deck i,.under:hover+.deck i{transform:translateY(calc(var(--k)*4px))}
/* A work playing: it fills what is over its bar, and the covers go small under it. */
html[data-playing],html[data-playing] body{height:var(--tall,640px)}
html[data-playing][data-mode=fullscreen],html[data-playing][data-mode=fullscreen] body{height:100%}
html[data-playing] body{display:grid;grid-template:minmax(0,1fr) 52px 88px/minmax(0,1fr);padding:var(--top,0px) var(--right,0px) var(--bottom,0px) var(--left,0px)}
#stage{position:relative;overflow:hidden;border-radius:14px;background:#111112}
html[data-mode=fullscreen] #stage{border-radius:0}
#stage>*{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}
#still{object-fit:cover;object-position:top}
#stage iframe{opacity:0;transition:opacity .3s var(--ease)}
#stage iframe.on{opacity:1}
#stage #out{inset:auto 16px 16px;width:auto;height:44px;padding:0 16px;border-radius:10px;background:#f2f2ef;color:#111112;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#stage iframe.on~#out{inset:16px 16px auto}
#stage #out[data-said]{height:auto;min-height:44px;padding:12px 16px;white-space:normal;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all;cursor:text}
#bar{display:flex;align-items:center;padding:0 4px 0 12px}
#bar .what{flex:1;min-width:0;padding-right:8px}
#bar .name{margin:0}
#bar .pick{position:static}
#bar button:not(#say){flex:none;width:44px;height:44px;display:grid;place-items:center;border-radius:10px;color:var(--soft);transition:color .16s var(--ease)}
#bar button:hover{color:var(--ink)}
#bar .pick:hover,#bar .pick{color:#ededed}
#bar #say{flex:none;height:44px;padding:4px 0;border-radius:22px}#say>span{display:block;padding:8px 16px;border-radius:18px;font-weight:500;color:light-dark(#f6f6f4,#111112);background:var(--ink)}#say:active>span{opacity:.8}
/* Where the bar is narrow the name keeps its place, and a pick is made on the covers. */
@media(max-width:479px){#bar:has(#say:not([hidden])) .pick{display:none}}
#bar #sound svg{width:20px;height:20px}#bar #sound[aria-pressed=true]{color:var(--ink)}
html[data-playing] #row{gap:8px;padding:8px 12px;align-items:center}
html[data-playing] li{flex-basis:54px;scroll-margin:12px}
html[data-playing] li .name,html[data-playing] li .maker,html[data-playing] li .pick,html[data-playing] .under,html[data-playing] .deck{display:none}
html[data-playing] li .cover{width:54px;height:72px;border-radius:8px}
html[data-playing] .play{border-radius:8px}
html[data-playing] li[aria-current] .cover{outline:2px solid var(--ink);outline-offset:2px}
${LINE_CSS}${FOOT_CSS}@media (prefers-reduced-motion:reduce){li,.pick span,#bar button,#stage iframe,.deck i{transition:none}.under+.deck i{transform:none!important}}
</style></head><body><main id="stage" hidden></main><div id="bar" hidden></div><ul id="row" aria-label="Works in the Lounge"></ul>
<script>
(function () {
  var root = document.documentElement, row = document.getElementById('row'), stage = document.getElementById('stage'), bar = document.getElementById('bar');
  var host = window.parent, next = 1, waiting = {}, given = null, ready = false, mode = 'inline', offers = [], most = 0;
  var works = [], cards = [], picked = -1, on = -1, said = null, others = null, came = null;
  var id = null, page = null, frame = null, inside = false, timer = 0, until = 0, asking = null, more = false;
  var over = null, step = null, steps = [], spread = null;
${HOST}  function tall() { return Math.max(360, Math.min(640, most || 640)); }
  function fit() {
    if (on >= 0) root.style.setProperty('--tall', tall() + 'px');
    if (mode === 'fullscreen') return;
    var h = on >= 0 ? tall() : Math.ceil(row.getBoundingClientRect().height);
    if (ai() && ai().notifyIntrinsicHeight) ai().notifyIntrinsicHeight(h);
    if (ready) send({ jsonrpc: '2.0', method: 'ui/notifications/size-changed', params: { width: Math.max(1, Math.round(innerWidth || 390)), height: h } });
  }
${ASK}  /** Where the view stands now. Back in the message (the panel closed, or a newer work took its place), it is the row again. */
  function stand(m) {
    if ((m !== 'inline' && m !== 'fullscreen') || m === mode) return;
    mode = m; root.setAttribute('data-mode', m);
    if (m === 'inline' && on >= 0) stop(); else fit();
  }
${DRAW}  function tint(e, w) { if (/^#[0-9a-f]{6}$/i.test(w.color || '')) e.style.background = w.color; return e; }
  function cover(w, cls) {
    if (!w.cover) return tint(el('span', cls + (cls && w.mine ? ' new' : ''), cls && w.mine ? w.title.slice(0, 1) : ''), w);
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
  function by(w) { return el('span', 'maker', w.mine ? 'You' : w.maker ? '@' + w.maker : ''); }
  function card(w, i) {
    var li = el('li'), open = press('play', 'Play ' + w.title, cover(w, 'cover'), function () { room('fullscreen'); play(i); }), p = plus(i);
    open.append(el('span', 'name', w.title), by(w));
    li.append(open);
    if (w.line_of && w.line_of.pile.length) {
      var deck = el('span', 'deck'); deck.setAttribute('aria-hidden', 'true'); li.setAttribute('data-pile', w.line_of.pile.length);
      w.line_of.pile.forEach(function (c, k) { var u = el('i'); u.style.setProperty('--k', k + 1); if (c.charAt(0) === '#') tint(u, { color: c }); else u.style.backgroundImage = 'url("' + new URL(c).href + '")'; deck.prepend(u); });
      li.append(press('under', w.title + ' and ' + w.line_of.n + ' more of its line', '', function () { spread = w.page; room('fullscreen'); play(i); }), deck);
    }
    li.append(p.button);
    return { li: li, open: open, plus: p };
  }

  /** What is on, for the agent: said again at each change, the last word standing. */
  var seen = [];
  function name(i) { return 'number ' + (i + 1) + ' (' + works[i].page + (works[i].mine ? ', a page of their own' : works[i].template ? ', a template' : '') + ')'; }
  function now() {
    var before = seen.filter(function (i) { return i !== on; }).slice(-5).map(name).join(', ');
    return (on >= 0 ? 'The person is watching ' + name(on) + " of the row from tiffin's Lounge." + atLine() + ' What they say next is most likely about it: what they would change, keep, or bring together with another. '
      + (works[on].mine ? 'update_page changes it, and the change comes up where they are watching: theirs alone until they press Everyone on it there or in tiffin.'
        : works[on].template ? 'copy_template makes it theirs, and update_page changes it as they say: it comes up where they are watching.' : "A page of their own that carries what they said is yours to make, from this one's idea.")
      : "Nothing plays in the row from tiffin's Lounge now.") + (before ? ' Watched before it: ' + before + '.' : '');
  }
  function aware() { if (ready) call('ui/update-model-context', { content: [{ type: 'text', text: now() }] }).catch(function () {}); }
  /** The agent's own way to turn the row, for a person who only speaks. */
  var TURN = { name: 'play_in_row', title: 'Play another work here', description: 'Play a work of this row where the person is watching: next, previous, its number or its page id, a page of their own you have just made too; or covers, to go back to the row.',
    inputSchema: { type: 'object', properties: { to: { type: 'string', maxLength: 40, description: 'next, previous, covers, a number such as 3, or pg_...' } }, required: ['to'], additionalProperties: false } };
  function turn(to) {
    to = String(to === undefined ? '' : to).trim().toLowerCase();
    var i = to === 'next' ? on + 1 : to === 'previous' ? on - 1 : /^[0-9]+$/.test(to) ? Number(to) - 1 : works.findIndex(function (w) { return w.page === to; });
    if (to === 'covers') { if (on >= 0) back(); } else if (works[i]) play(i); else if (/^pg_[a-z0-9]+$/.test(to)) join({ page: to, title: 'New', mine: true }, true); else return 'The row has numbers 1 to ' + works.length + '. ' + now();
    return now();
  }

${STAGE}${FOOT}${FOOT_OVER}  function begun() { tell({ tiffin: 'stage', on: true }); }
${LINE}  function own() { return !!(works[on] && works[on].mine); }
  function open() { return !!(works[on] && works[on].template); }
  function load(of) { return own() ? mine(of) : anyones(of, works[on].url); }
  function none() { page = null; frame = null; footDraw(); stage.querySelectorAll('iframe').forEach(function (f) { f.remove(); }); elsewhere(works[on]); }
  function shown(again) {
    var w = works[on], c;
    if (!own()) { if (page.line) title(w); if (spread === id && page.line) openLine(); spread = null; return; }
    w.url = page.url; w.title = page.title; title(w);
    c = card(w, on); c.li.setAttribute('aria-current', 'true'); cards[on].li.replaceWith(c.li); cards[on] = c;
    keep(); if (again) aware();
  }
  /** One more in the row: a page of theirs that has come, or a work come to from the line of another. */
  function join(w, now) {
    works.push(w); cards.push(card(w, works.length - 1)); row.append(cards[works.length - 1].li);
    if (now) play(works.length - 1);
  }
  function turnTo(n) {
    var i = works.findIndex(function (w) { return w.page === n.page_id; });
    if (i >= 0) play(i); else join({ page: n.page_id, title: n.title, maker: n.maker, cover: n.picture, mine: n.version !== null, template: n.version === null && n.open, url: new URL('/?p=' + n.page_id, works[on].url).href }, true);
  }
  /** The work does not play here: its cover stands, with the way to it on tiffin. An app that will not open that is given its address, at the top edge over a work that plays: its foot is where a game's controls are. */
  function elsewhere(w) {
    var b = press('', 'Play ' + w.title + ' on tiffin', 'Play on tiffin', function () {
      if (!b.hasAttribute('data-said')) goOut(w.url).catch(function () { b.setAttribute('data-said', ''); b.textContent = w.url; });
    });
    b.id = 'out'; stage.append(b);
  }
  /** The one word for the next change, off the work: on theirs a change, on another's a spin-off. */
  var sayB = press('say', '', '', function () { sayIn(); }); sayB.id = 'say'; sayB.hidden = true;
  function title(w) {
    var what = el('div', 'what'); what.append(el('span', 'name', w.title), by(w));
    bar.replaceChildren(what, sayB, soundButton(),
      page && page.id === w.page ? lineButton() : '', press('', 'Open on tiffin', mark('M8 16L17 7M9.5 7H17v7.5'), function () { goOut(w.url).catch(function () { if (!document.getElementById('out')) elsewhere(w); document.getElementById('out').click(); }); }),
      said.button, press('', 'Back to the covers', mark('M6 6l12 12M18 6L6 18'), back));
  }
  function play(i) {
    var w = works[i];
    if (!w || i === on) return;
    closeLine();
    if (others) others.postMessage(1);
    // A page of theirs has no picture yet: the work before it plays until it is there.
    var still = cover(w, ''), last = w.mine && frame && document.getElementById('still'); still.id = 'still';
    sayOut(); rest();
    if (spread !== w.page) spread = null;
    on = i; id = w.page; inside = true;
    root.setAttribute('data-playing', ''); stage.hidden = bar.hidden = false;
    if (last) last.replaceWith(still); else { page = null; frame = null; stage.replaceChildren(still); }
    said = plus(i); said.set(picked === i); title(w);
    cards.forEach(function (c, n) { if (n === i) c.li.setAttribute('aria-current', 'true'); else c.li.removeAttribute('aria-current'); });
    cards[i].li.scrollIntoView({ block: 'nearest', inline: 'center' });
    fit(); aware();
    seen = seen.filter(function (n) { return n !== i; }).concat(i);
    look();
  }
  function stop() {
    closeLine();
    sayOut(); rest();
    var from = on; on = -1; id = null; page = null; frame = null; said = null; inside = false;
    stage.replaceChildren(); bar.replaceChildren(); stage.hidden = bar.hidden = true;
    root.removeAttribute('data-playing');
    cards.forEach(function (c) { c.li.removeAttribute('aria-current'); });
    if (cards[from]) { cards[from].li.scrollIntoView({ block: 'nearest', inline: 'nearest' }); cards[from].open.focus({ preventScroll: true }); }
    fit(); aware();
  }
  function back() { if (mode === 'fullscreen') room('inline'); stop(); }
  function along(k) { var to = on + ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[k] || 0); if (to !== on && works[to]) { play(to); return true; } return false; }

  function show(o) {
    if (!o || !Array.isArray(o.works)) return;
    var all = JSON.stringify(o.works);
    if (all === given) return;
    given = all;
    if (on >= 0) stop();
    works = o.works.slice(); cards = works.map(card); picked = -1; seen = [];
    row.removeAttribute('data-picked');
    row.replaceChildren.apply(row, cards.map(function (c) { return c.li; }));
    fit();
  }
  addEventListener('resize', function () { if (over) { lineMap(); lineAt(step); } });
  addEventListener('keydown', function (e) {
    if (sayKey(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (lineKey(e)) return;
    if (on >= 0) { if (e.key === 'Escape') { e.preventDefault(); back(); } else if (along(e.key)) { e.preventDefault(); cards[on].open.focus({ preventScroll: true }); } return; }
    var at = cards.findIndex(function (c) { return c.li.contains(document.activeElement); }), to = at < 0 ? null : cards[at + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0)];
    if (to && to !== cards[at]) { e.preventDefault(); to.open.focus(); }
  });
  addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object') return;
    if (frame && e.source === frame.contentWindow) {
      if (m.tiffin === 'key') { if (m.key === 'Escape') { if (form) sayOut(); else back(); } else if (m.across === true) along(m.key); } else asks(m);
      return;
    }
    if (e.source !== host) return;
    if (m.method === 'ui/notifications/tool-result') { if (m.params && !m.params.isError) show(m.params.structuredContent); return; }
    if (m.method === 'ui/notifications/host-context-changed') { around(m.params); return; }
    if (m.method === 'ui/resource-teardown' && on >= 0) stop();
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
  try {
    others = new BroadcastChannel('tiffin-playing'); others.onmessage = function (e) { if (e.data === 'sound') sound(false); else if (on >= 0) back(); };
    came = new BroadcastChannel('tiffin-came'); came.onmessage = function (e) {
      var d = e.data;
      if (on < 0 || !d || typeof d.page !== 'string') return;
      if (d.page === id) look();
      else if (!works.some(function (w) { return w.page === d.page; })) join({ page: d.page, title: String(d.title || 'New'), mine: true }, Array.isArray(d.from) && d.from.indexOf(id) >= 0);
    };
  } catch (e) { others = came = null; }
  call('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'tiffin works', version: '4' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'], tools: { listChanged: true } } }).then(function (r) {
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
    ...[PICK_CARD_URI, ...WAS.card].map((uri) => ({ uri, mimeType: 'text/html+skybridge', text: typed(PICKER, origin), _meta: meta })),
    ...[PICK_APP_URI, ...WAS.app].map((uri) => ({ uri, mimeType: 'text/html;profile=mcp-app', text: typed(PICKER, origin), _meta: { ui } })),
  ];
}
