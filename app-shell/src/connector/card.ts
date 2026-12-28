import { away } from '../play/away.js';
import { chatLine, withFloorCsp } from './play.js';
import { ASK, DRAW, FOOT, FOOT_CSS, HOST, LINE, LINE_CSS, STAGE, domains, typed } from './view.js';
import { footOf, onFoot, type Chat, type Foot } from './foot.js';
import { asItWas, keepMine, loungeWord, mineOf, ownRow, playable, rowOf } from '../page/bundle.js';
import { filesAt, type LinkEnv } from '../page/link.js';
import type { Line } from '../page/line.js';
import { spinsAt } from '../page/door.js';
import { standsOf, type Stands } from '../page/byitself.js';
import { SEEN } from '../../web/src/seen-in.js';
import { changeOf, nextOf, shownOf } from '../page/next.js';
import { allowRemix } from '../page/remix.js';
import { idsOf, madeFrom } from '../page/copy.js';
import { shownTerms, type OpenSource } from '../page/terms.js';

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
export const CARD_URI = 'ui://tiffin/page-v12.html';
export const APP_URI = 'ui://tiffin/page-app-v12.html';
/** The addresses before them, still read: an app keeps the tool list that names one until it asks again. */
const WAS = { card: ['ui://tiffin/page-v11.html', 'ui://tiffin/page-v10.html', 'ui://tiffin/page-v9.html', 'ui://tiffin/page-v8.html', 'ui://tiffin/page-v7.html', 'ui://tiffin/page-v6.html', 'ui://tiffin/page-v5.html', 'ui://tiffin/page-v4.html', 'ui://tiffin/page-v3.html', 'ui://tiffin/page-v2.html', 'ui://tiffin/page-v1.html'], app: ['ui://tiffin/page-app-v11.html', 'ui://tiffin/page-app-v10.html', 'ui://tiffin/page-app-v9.html', 'ui://tiffin/page-app-v8.html', 'ui://tiffin/page-app-v7.html', 'ui://tiffin/page-app-v6.html', 'ui://tiffin/page-app-v5.html', 'ui://tiffin/page-app-v4.html', 'ui://tiffin/page-app-v3.html', 'ui://tiffin/page-app-v2.html', 'ui://tiffin/page-app-v1.html'] };
/** The MIME type an MCP Apps host requires for a UI resource (MCP Apps spec 2026-01-26). */
export const APP_MIME = 'text/html;profile=mcp-app';

/**
 * The card, one for both apps (picker.ts says why the handshake is made always). In the message the page plays and the chat
 * keeps its drags; a press opens it beside the chat, where the app has room for that, and in the person's hands. While they
 * watch, the agent is told which page and version it is, and a change to it comes up in the same place: the new page loads
 * over the old one, which goes once it is there. A page made from it comes up there too, and the card goes back to its own when
 * they leave. It answers the bridge as the app does (Pages.tsx answer): load from what
 * open_page gave, action through page_action. At its foot stand the maker's AIs, what waits for their word and the page as it was
 * (view.ts FOOT, foot.ts), in the message as beside the chat. It starts silent, with one button for its sound (view.ts STAGE). Shut, it says only that the page is its maker's.
 */
const CARD = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
:root{color-scheme:light dark;--ink:light-dark(#161614,#f2f2ef);--soft:light-dark(#565651,#b0b0ab);--ease:cubic-bezier(.22,1,.36,1)}
html[data-theme=light]{color-scheme:light}html[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box}
[hidden]{display:none!important}
html,body{margin:0;height:var(--tall,1px);background:transparent;color:var(--ink);font:14px/20px Pretendard,-apple-system,system-ui,sans-serif;overflow:hidden}
html[data-mode=fullscreen],html[data-mode=fullscreen] body,html[data-fill],html[data-fill] body{height:100%}
body{display:grid;grid-template:minmax(0,1fr) 52px/minmax(0,1fr);padding:var(--top,0px) var(--right,0px) var(--bottom,0px) var(--left,0px)}
button{font:inherit;color:inherit;border:0;padding:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
button:focus-visible{outline:2px solid var(--ink);outline-offset:-2px}
#stage{position:relative;overflow:hidden;border-radius:14px;background:#111112;color:#f2f2ef}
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
#bar :is(#spins,#lounge,#onlyme,#sound) svg{width:20px;height:20px}#bar :is(#lounge,#onlyme){color:var(--ink)}#bar button:disabled{opacity:.5}#lounge .on{transform:rotate(-90deg);transform-origin:12px 12px;stroke-dasharray:1;stroke-dashoffset:1;animation:goes 600s linear forwards}@keyframes goes{to{stroke-dashoffset:0}}#bar :is(#spins,#sound)[aria-pressed=true]{color:var(--ink)}
${LINE_CSS}${FOOT_CSS}@media (prefers-reduced-motion:reduce){#bar button,#stage iframe{transition:none}}
</style></head><body><main id="stage" hidden><button id="enter" type="button"></button><div id="shut" hidden role="status"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>Only its maker can open this page.</span></div></main><div id="bar" hidden></div>
<script>
(function () {
  var root = document.documentElement, stage = document.getElementById('stage'), bar = document.getElementById('bar'), way = document.getElementById('enter'), shut = document.getElementById('shut');
  var host = window.parent, next = 1, waiting = {}, ready = false, mode = 'inline', offers = [], most = 0, fixed = false;
  var home = null, id = null, page = null, frame = null, inside = false, timer = 0, until = 0, asking = null, more = false, others = null, came = null;
  var over = null, step = null, steps = [], theirs = {}, spins = {}, stands = {}, goes = 0;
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
${DRAW}${STAGE}${FOOT}${LINE}  /** Someone else's work, come to from the line, plays as the Lounge gives it to anyone. */
  function load(of) { var n = theirs[of]; if (!n) return mine(of).then(function (p) { if (p && (p.same || typeof p.html === 'string')) { var was = spins[of], at = stands[of] && stands[of].lounge; spins[of] = p.spins; standAt(of, p); if (page && page.id === of && (was !== p.spins || at !== p.lounge)) draw(); } return p; }); return anyones(of, page.url).then(function (p) { return Object.assign(p, { title: n.title, said: '@' + n.maker, url: new URL('/?p=' + of, page.url).href }); }); }
  /** Whether others may make spin-offs of a page of theirs in the Lounge: on, the mark; off, the mark struck through. One press turns it. */
  function spinButton() {
    var of = page.id, on = spins[of];
    if (typeof on !== 'boolean' || theirs[of]) return '';
    var b = press('', 'Allow spin-offs', mark('M15 4H7a2 2 0 0 0-2 2v10M11 8h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM14 11.5v5M11.5 14h5' + (on ? '' : 'M3 3l18 18')), function () {
      var set = function (to) { spins[of] = to; draw(); var n = document.getElementById('spins'); if (n) n.focus({ preventScroll: true }); };
      set(!on);
      tool('page_action', { page: of, spins: !on }).then(function (r) { var o = got(r); if (!o || o.spins !== !on) set(on); }, function () { set(on); });
    });
    b.id = 'spins'; b.setAttribute('aria-pressed', String(on)); return b;
  }
  /** Where a work of theirs that goes to the Lounge by itself stands, and until when. */
  function standAt(of, o) { stands[of] = o.lounge ? { lounge: o.lounge, at: Date.now() + (o.left || 0), kinds: o.kinds || [] } : null; clearTimeout(goes); if (o.lounge === 'goes') goes = setTimeout(function () { if (page && page.id === of) look(); }, (o.left || 0) + 5000); }
  function sends(id, label, svg, to) {
    var of = page.id, b = press('', label, svg, function () {
      b.disabled = true;
      tool('page_action', { page: of, lounge: to }).then(function (r) { var o = got(r); if (o && o.lounge) { standAt(of, o); spins[of] = o.spins; } draw(); var n = document.getElementById('lounge'); if (n) n.focus({ preventScroll: true }); }, draw);
    });
    b.id = id; return b;
  }
  /** Its place in the Lounge, where it was to go by itself: a ring that fills until it goes, which one press stops; kept in Mine, the two answers to that. */
  function loungeButtons() {
    var s = !theirs[page.id] && stands[page.id];
    if (!s) return [];
    if (s.lounge === 'goes') { var g = sends('lounge', 'Going to the Lounge. Press to stop', mark('M9.5 9.5h5v5h-5z'), false), ring = g.querySelector('svg'); ring.insertAdjacentHTML('afterbegin', '<circle cx="12" cy="12" r="10" opacity=".28"/><circle class="on" cx="12" cy="12" r="10" pathLength="1" style="animation-delay:' + Math.min(0, s.at - Date.now() - 600000) + 'ms"/>'); return [g]; }
    var up = 'M12 15V4m0 0-4 4m4-4 4 4M5 13v6h14v-6';
    if (s.lounge === 'asks') return [sends('onlyme', 'Only me', mark('M9 11V8a3 3 0 0 1 6 0v3M8 11h8a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z'), false), sends('lounge', 'Show everyone', mark(up), true)];
    return [s.lounge === 'in' ? sends('lounge', 'In the Lounge. Press to take it out', mark('M8 9.5l3 3 5.5-6M5 13v6h14v-6'), false) : s.lounge === 'waits' ? sends('lounge', 'Going to the Lounge once its check passes. Press to stop', mark('M8 9h.01M12 9h.01M16 9h.01M5 13v6h14v-6'), false) : sends('lounge', 'Show everyone', mark(up), true)];
  }
  var SEEN = ${JSON.stringify(SEEN)};
  function saidOf() { var s = !theirs[page.id] && stands[page.id]; return s && s.lounge === 'goes' ? 'Going to the Lounge' : own() && page.foot && page.foot.change ? 'Yours alone until you show everyone' : s && s.lounge === 'asks' ? 'Show everyone? ' + s.kinds.slice(0, 3).map(function (k, i) { return i ? SEEN[k][0].toLowerCase() + SEEN[k].slice(1) : SEEN[k]; }).join(', ') : page.said || ''; }
  function own() { return !theirs[page.id]; }
  function open() { return !!(theirs[page.id] && theirs[page.id].open); }
  function turnTo(n) { if (n.version === null) theirs[n.page_id] = n; id = n.page_id; look(); }
  /** A page made from this one that did not come leaves this one playing. */
  function none() { if (page) { id = page.id; return; } shut.hidden = false; way.hidden = true; }

  function draw() {
    if (!page) return;
    var what = el('div', 'what'); what.append(el('span', 'name', page.title), el('span', 'said', saidOf()));
    way.hidden = inside; way.setAttribute('aria-label', 'Play ' + page.title);
    bar.hidden = false;
    bar.replaceChildren.apply(bar, [what, soundButton()].concat(loungeButtons(), [spinButton(), lineButton(),
      press('', 'Open on tiffin', mark('M8 16L17 7M9.5 7H17v7.5'), function () { goOut(page.url).catch(function () {}); }),
      inside ? press('', 'Back to the chat', mark('M6 6l12 12M18 6L6 18'), back) : press('', 'Open large', mark('M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6'), into)]));
  }
  /** What is watched, for the agent: said again at each change, the last word standing. */
  function now() {
    var at = page.id + (page.version ? '@' + page.version : '');
    if (!inside) return over ? 'The person is looking at the line of ' + at + ', at ' + step.handle + '.' : 'The person has stopped watching ' + at + '.';
    return 'The person is watching ' + at + (own() ? ', a page of their own.' : ', a work in the Lounge.') + atLine() + ' What they say next is most likely about it: what they would change, keep, or bring together with another. '
      + (own() ? 'update_page changes it, and the change comes up where they are watching: theirs alone until they press Show everyone on it there or in tiffin. ' : '')
      + (own() || open() ? 'publish_page with made_from ' + (over && step.open ? step.handle : at) + ' makes another from it, which comes up there too, and leaves this one as it is.' : "A page of their own that carries what they said is yours to make, from this one's idea.");
  }
  function aware() { if (ready) call('ui/update-model-context', { content: [{ type: 'text', text: now() }] }).catch(function () {}); }
  function enter() {
    if (inside || !page) return;
    if (others) others.postMessage(1);
    inside = true;
    tell({ tiffin: 'inside', on: true });
    keep(); draw(); footDraw(); aware();
  }
  function leave() {
    if (!inside) return;
    closeLine(); inside = false; rest();
    tell({ tiffin: 'inside', on: false });
    draw(); footNow(page.foot); aware();
    if (id !== home) { id = home; look(); }
  }
  function into() { room('fullscreen'); enter(); if (frame) frame.focus(); }
  function back() { if (mode === 'fullscreen') room('inline'); leave(); way.focus({ preventScroll: true }); }
  way.onclick = into;

  function shown(again) {
    draw();
    if (again && inside) { keep(); aware(); }
    if (!again && mode === 'fullscreen') enter();
  }
  function show(o) {
    if (!o || typeof o.page !== 'string' || o.page === home) return;
    home = id = o.page; stage.hidden = false; fit();
    if (came) came.postMessage({ page: id, title: o.title, from: o.made_from });
    if (ready || (ai() && ai().callTool)) look();
  }
  addEventListener('resize', function () { if (over) { lineMap(); lineAt(step); } });
  addEventListener('keydown', function (e) { if (!sayKey(e) && !lineKey(e) && inside && e.key === 'Escape') { e.preventDefault(); back(); } });
  addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object') return;
    if (frame && e.source === frame.contentWindow) {
      if (m.tiffin === 'key') { if (m.key === 'Escape') { if (form) sayOut(); else if (inside) back(); } } else asks(m);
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
  // One work is in the person's hands at a time in a chat, and a card that has just come says which page it is of, and what that was made from.
  try {
    others = new BroadcastChannel('tiffin-playing'); others.onmessage = function (e) { sound(false); if (e.data !== 'sound' && inside) { if (mode === 'fullscreen') room('inline'); leave(); } };
    came = new BroadcastChannel('tiffin-came'); came.onmessage = function (e) {
      var d = e.data;
      // A change to this page comes up in every card of it; what was made from it, in the one they watch.
      if (d && page && d.page === id) look();
      else if (inside && d && Array.isArray(d.from) && d.from.indexOf(id) >= 0) { id = d.page; look(); }
    };
  } catch (e) { others = came = null; }
  call('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'tiffin page', version: '4' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] } }).then(function (r) {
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
    ...[CARD_URI, ...WAS.card].map((uri) => ({ uri, mimeType: 'text/html+skybridge', text: typed(CARD, origin), _meta: meta })),
    ...[APP_URI, ...WAS.app].map((uri) => ({ uri, mimeType: APP_MIME, text: typed(CARD, origin), _meta: { ui } })),
  ];
}

/** How a page of theirs stands towards the Lounge, said again each time it is asked for: `spins`, whether others may make spin-offs of it, where it is there or on its way. */
export interface Door extends Stands { spins?: boolean; /** What stands at its foot, in a chat (foot.ts). */ foot?: Foot }
/** What the Lounge counts of a page: hearts, views (its maker's own), and every spin-off of it that is in the Lounge. */
export interface Counts { likes: number; views: number; spin_offs: number }
/** What the person can press on the card here, by the words they read: Show everyone (applies the change that waits), Change (say what to change), Spin-off (whether others may make one), and where it stands to the Lounge. */
export interface Controls { /** The name of the change that waits for their word: Show everyone applies it publicly. */ show_everyone?: string; /** The foot's Change it is here: say what to change to an AI. */ change?: true; /** Whether others may make spin-offs of it; absent where it neither is in the Lounge nor on its way. */ spin_off?: boolean; /** Where it stands to the Lounge: in it, waiting for its check, going by itself, or not going. */ to_the_lounge?: 'in' | 'waits' | 'goes' | 'asks' | 'out' }
export interface Opened extends Door { title: string; url: string; html: string; data: unknown; mine: Record<string, unknown>; /** What this is, to be given back as `have`. */ stamp: string; version?: number; /** What was changed last, in the words it came with. */ said?: string; /** The line it stands in, where there is more to it than this. */ line?: Line; /** Its counts, as the Lounge shows them; all the spin-offs, past the ones its line lists (`line.more`). */ counts?: Counts; /** The open source it stands on (opensource.ts), where it has any. */ open_source?: OpenSource[]; /** What the person can press here. */ controls?: Controls }
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
/** A page's hearts, views and spin-offs, in three reads beside the card's own; never one of the page's own views, as in the app (views.ts). */
const countsOf = async (db: D1Database, id: string): Promise<Counts> => {
  const ids = await idsOf(db, id);
  const [likes, views, made] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS n FROM marks WHERE page_id IN (?, ?) AND kind = 'like'").bind(...ids).first<{ n: number }>(),
    db.prepare('SELECT COUNT(*) AS n FROM (SELECT viewer, MIN(via) AS via FROM page_views WHERE page_id IN (?, ?) GROUP BY viewer, day)').bind(...ids).first<{ n: number }>(),
    madeFrom(db, [id]),
  ]);
  return { likes: likes?.n ?? 0, views: views?.n ?? 0, spin_offs: made.get(id) ?? 0 };
};
/** The controls the card offers for a page, as the words a person reads on it: Show everyone, Change, Spin-off, To the Lounge. */
const controlsOf = (foot: Foot | null, spins: boolean | null, stands: Stands): Controls => ({
  ...(foot?.change ? { show_everyone: foot.change } : {}), ...(foot ? { change: true as const } : {}), ...(spins === null ? {} : { spin_off: spins }), ...(stands.lounge ? { to_the_lounge: stands.lounge } : {}),
});

/**
 * open_page: the page for the card, to its maker only. Anyone else, and a page that is not there, get the same nothing. As in
 * the app, its maker sees a change that waits for its look. `have` is the stamp of what the card shows: where that is still
 * the page, only the stamp comes back, and so it does when the change it showed has taken the page's place.
 */
export async function openPage(env: { DB: D1Database; R2: R2Bucket } & LinkEnv, person: string, id: unknown, origin: string, place: string, have?: unknown, o: { chat?: Chat; /** As it was: at a version, or at a change by its name (foot.ts `before`). */ was?: unknown } = {}): Promise<Opened | ({ same: string } & Door) | null> {
  const row = typeof id === 'string' && await ownRow(env.DB, id, person, place) ? await rowOf(env.DB, id, place) : null;
  if (!row) return null;
  if (o.was !== undefined) {
    const was = await asItWas(env, row, String(o.was)), at = origin + await filesAt(env, row) + (was?.path ?? ''), [played, mine] = was ? await Promise.all([playable(env, row.id, person, at, was.next, null, was.html), mineOf(env.DB, row.id, person)]) : [null, {}];
    return played && { title: row.title, url: `${origin}/?p=${row.id}`, html: withFloorCsp(away(played.html, at), origin, row.id), data: played.data, mine, stamp: '' };
  }
  const next = await shownOf(env.R2, row.id, await nextOf(env.DB, row.id), row.lounge_at !== null);
  const [had, of] = typeof have === 'string' ? have.split('.') : [], is = next ?? String(row.updated_at);
  const [spins, stands, foot] = await Promise.all([spinsAt(env.DB, row.id), standsOf(env.DB, row.id), o.chat ? footOf(env, person, row, place, o.chat) : null]), door: Door = { ...(spins === null ? {} : { spins }), ...stands, ...(foot ? { foot } : {}) };
  if (of === is) return { same: have as string, ...door };
  // The card's frame sends no cookie, so a private page asks for its files under its files key (src/page/link.ts).
  const at = origin + await filesAt(env, row) + (next ? `~n${next}/` : '');
  const played = await playable(env, row.id, person, at, next);
  if (!played) return null;
  const stamp = `${await sha(played.html.replaceAll(at, ''))}.${is}`;
  if (had && !next && of && !/^\d+$/.test(of) && stamp.startsWith(had + '.')) return { same: stamp, ...door };
  const [line, mine, last, counts, sources] = await Promise.all([chatLine(env, row.id, person, origin, place), mineOf(env.DB, row.id, person), next
    ? changeOf<{ title: string; message: string | null }>(env.R2, row.id, next).then((c) => c && { ...c, version: null })
    : env.DB.prepare('SELECT version, title, message FROM page_versions WHERE page_id = ? ORDER BY version DESC LIMIT 1').bind(row.id).first<{ version: number; title: string; message: string | null }>(), countsOf(env.DB, row.id), shownTerms(env.DB, row.id).then((t) => t.openSource ?? [])]);
  return { title: last?.title ?? row.title, url: `${origin}/?p=${row.id}`, html: withFloorCsp(away(played.html, at), origin, row.id), data: played.data, mine, stamp, ...(last?.version ? { version: last.version } : {}), ...(last?.message ? { said: last.message } : {}), ...(line ? { line } : {}), counts, ...(sources.length ? { open_source: sources } : {}), controls: controlsOf(foot, spins, stands), ...door };
}

/** page_action: what its maker did on the page in the card, kept for them as the app keeps it. */
export async function pageAction(env: { DB: D1Database; R2: R2Bucket } & LinkEnv, person: string, id: unknown, args: { set?: unknown; spins?: unknown; lounge?: unknown } & Parameters<typeof onFoot>[3], place: string, chat?: Chat): Promise<{ mine: Record<string, unknown> } | { spins: boolean } | Door | Awaited<ReturnType<typeof onFoot>> | null> {
  const db = env.DB, row = typeof id === 'string' ? await ownRow(db, id, person, place) : null;
  if (!row) return null;
  if (chat && (args.keep !== undefined || args.undo !== undefined || args.ask !== undefined || args.hide !== undefined)) return onFoot(env, person, (await rowOf(db, row.id, place))!, args, place, chat);
  if (typeof args.spins === 'boolean') return (await allowRemix(db, person, row.id, args.spins)) ? { spins: args.spins } : null;
  // Only a work that was to go by itself, or was kept back, has its place in the Lounge on the card (byitself.ts).
  if (typeof args.lounge === 'boolean') {
    const was = await standsOf(db, row.id), went = was.lounge ? await loungeWord(env, person, row.id, args.lounge, 'press') : null;
    if (!went || 'error' in went) return null;
    const [spins, stands] = await Promise.all([spinsAt(db, row.id), standsOf(db, row.id)]);
    return { ...(spins === null ? {} : { spins }), ...stands };
  }
  const out = await keepMine(db, row.id, person, args.set);
  return 'error' in out ? null : out;
}
