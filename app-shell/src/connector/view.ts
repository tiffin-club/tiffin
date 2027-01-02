import { SCREEN_PATHS } from '../../web/src/ais.js';
import { SCRIPT_HOSTS } from '../play/serve.js';

/*
 * What tiffin's two views in an AI app's message share (card.ts, picker.ts): how they speak to the app they stand in, by
 * window.openai where there is one and by the MCP Apps handshake where there is not, and how they hand things to the page
 * playing in them. Each is a piece of the view's own script, written into it whole. A view that takes them has `host`, `next`,
 * `waiting`, `root`, `ready`, `mode`, `offers` and `frame`, and a `stand` that is told where it stands now.
 */

/** What the card may load: the page's libraries and typefaces, and tiffin's own files. It calls no server itself. */
export const domains = (origin: string): string[] => [origin, ...SCRIPT_HOSTS.map((h) => 'https://' + h), 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

/** The view with the app's typeface linked from its origin, one of the domains above. */
export const typed = (html: string, origin: string): string => html.replace('<style>', `<link rel="stylesheet" href="${origin}/assets/fonts/pretendard-1.3.9.css"><style>`);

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
 * loaded (`load`), what it is told once it is there (`begun`), whether it is the person's (`own`), what stands where it did not come (`none`), and what is drawn when it has (`shown`).
 * It stands with FOOT, whose the rest of what it names is.
 *
 * In a chat a work starts silent (owner 12-28), and one button in the bar gives it its sound: there once the work has something to
 * be heard (src/play/sound.ts says how the page is kept silent, and when it has). Out of sight, with the tab away, or as another work
 * is played, it is silent again, and waits for that button. A view that takes this has `bar`, whose first is `.what`, draws `soundButton` after it, and has `others`, the chat's other works.
 */
export const STAGE = `  var loud = false, sounds = false, rang = null, counted = 0, codes = {};
  function soundMark() { return mark('M4.5 9.5v5H8l4.5 3.8V5.7L8 9.5z' + (loud ? 'M15.6 9.2a4 4 0 0 1 0 5.6M18.3 6.6a7.6 7.6 0 0 1 0 10.8' : 'M16 9.6l4.8 4.8M20.8 9.6L16 14.4')); }
  function soundButton() {
    if (!sounds || rang !== id) return '';
    var b = press('', 'Sound', soundMark(), function () { sound(!loud); }); b.id = 'sound'; b.setAttribute('aria-pressed', String(loud)); return b;
  }
  function sound(on) {
    if (on === loud) return;
    loud = on; if (on && others) others.postMessage('sound');
    tell({ tiffin: 'sound', on: on });
    var b = document.getElementById('sound'); if (b) { b.setAttribute('aria-pressed', String(on)); b.replaceChildren(soundMark()); }
  }
  if (window.IntersectionObserver) new IntersectionObserver(function (l) { if (l[l.length - 1].intersectionRatio < .2) sound(false); }, { threshold: [0, .2] }).observe(stage);
  document.addEventListener('visibilitychange', function () { if (document.hidden) sound(false); });
  addEventListener('pagehide', function () { sound(false); });
  function tell(m) { if (frame && frame.contentWindow) frame.contentWindow.postMessage(m, '*'); }
  function answer(m, ok, body) { tell({ tiffin: 'answer', n: m.n, ok: ok, body: body }); }
  function tool(name, args) { return ai() && ai().callTool ? Promise.resolve(ai().callTool(name, args)) : call('tools/call', { name: name, arguments: args }); }
  function got(r) { return (r && !r.isError && (r.structuredContent || (r.result && r.result.structuredContent))) || null; }
  /** A page of the person's own, asked for by what is shown of it already: nothing comes back where nothing changed. */
  function mine(of) {
    var args = page && page.id === of && page.stamp ? { page: of, have: page.stamp } : { page: of };
    if (codes[of]) args.ask = codes[of];
    // Its counts are asked for once a minute, and never bring the page again.
    if (args.have && Date.now() - counted > 60000) args.n = true;
    if (!args.have || args.n) counted = Date.now();
    return tool('open_page', args).then(function (r) {
      var beside = (r && (r._meta || r.meta || (r.result && r.result._meta))) || {};
      if (beside['tiffin/press']) presses[of] = beside['tiffin/press'];
      return got(r);
    });
  }
  /** A work in the Lounge, as anyone may have it, asked for from an address on tiffin. */
  function anyones(of, by) { return fetch(new URL('/mcp/play/' + of, by).href, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw r; return r.json(); }); }
  function look() {
    var of = id;
    // Turned to as it was, it stands until they turn it back.
    if (was && page && page.id === of) return;
    // Told of a change while it is being asked for: asked once more when the answer is here.
    if (asking === of) { more = true; return; }
    asking = of; more = false;
    load(of).then(function (p) {
      if (of !== id) return;
      if (p && p.same) { page.stamp = p.same; if (p.counts) page.counts = p.counts; footNow(p.foot); return; }
      if (!p || typeof p.html !== 'string') throw p;
      put(of, p);
    }).catch(function () { if (of === id && !(page && page.id === of)) none(); }).then(function () { if (asking === of) asking = null; if (more && of === id) look(); });
  }
  function put(of, p) {
    var again = page !== null;
    fresh = again && page.id === of && !quiet; quiet = was = false;
    if (over) closeLine();
    if (again && page.id !== of) sayOut();
    if (rang !== of) { sound(false); sounds = false; rang = of; }
    page = { id: of, title: p.title, url: p.url, version: p.version, said: p.said, line: p.line, data: p.data, mine: p.mine || {}, stamp: p.stamp || '', html: p.html, foot: p.foot, picture: p.picture, counts: p.counts, took: p.took, keep: p.keep, draft: p.draft };
    mount(p.html); shown(again); footNow(p.foot);
  }
  function mount(html) {
    var f = document.createElement('iframe');
    game = false;
    f.name = loud ? 'tiffin-loud' : 'tiffin-quiet'; f.title = page.title; f.setAttribute('sandbox', 'allow-scripts allow-pointer-lock'); f.setAttribute('allow', 'autoplay; fullscreen');
    f.addEventListener('load', function () { if (frame === f) begin(); });
    f.srcdoc = html; frame = f; stage.append(f);
  }
  /** The page is there: it plays, in the person's hands if they are watching, and the one before it goes. */
  function begin() {
    var f = frame, held = document.activeElement && document.activeElement !== f && document.activeElement.tagName === 'IFRAME';
    f.className = 'on'; begun();
    if (inside && !over) { tell({ tiffin: 'inside', on: true }); if (held) f.focus(); }
    setTimeout(function () { Array.prototype.slice.call(stage.querySelectorAll('iframe')).forEach(function (o) { if (o !== frame && f === frame) o.remove(); }); }, 320);
  }
  /** While they watch a page of their own, or one of their AIs has an ask of it, it is asked for again now and then, for as long as they may be at it. */
  function keep() {
    clearInterval(timer); until = Date.now() + 1200000;
    timer = setInterval(function () { if (Date.now() > until) rest(); else if (!document.hidden && own()) look(); }, 6000);
  }
  function rest() { clearInterval(timer); timer = 0; }
  /** What the page in the frame asks of the view, but for a key. */
  function asks(m) {
    if (m.tiffin === 'ready') { frame.drew = true; begin(); }
    else if (m.tiffin === 'sounds') { if (!sounds) { sounds = true; var b = bar.querySelector('.what'); if (b) b.after(soundButton()); } }
    else if (m.tiffin === 'play') { game = true; footDraw(); }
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
 * What stands at the foot of the page, over it, as at the foot of the stage in the app (web/src/AskLine.tsx): the AIs its maker has
 * connected, what is said of the last ask or of a change that waits for their word, the page as it was, and the line they say the
 * next one on. What it draws of their own page is the server's word (foot.ts). The AI this chat is with is spoken to in the chat; any
 * other is asked, and their yes is given, with what the card had beside the page (link.ts pressKey). Of someone else's work there is
 * the chat alone. A view that takes this has `load` hand it what came, and says whether someone else's work may be made into theirs (`open`).
 */
export const FOOT = `  var SCREENS = ${JSON.stringify(SCREEN_PATHS)};
  var to = null, was = false, fresh = false, quiet = false, game = false, sending = false, kept = 0, glance = 0, flips = 0, looks = '', drawn = '', presses = {}, drafts = {};
  function footOf() { return page && (own() ? page.foot : open() ? { ais: [], fixes: [], is: 'idle' } : null); }
  function face(a) {
    var i = el('i', 'face'); i.setAttribute('aria-hidden', 'true');
    if (a.face) { var s = mark(a.face); s.setAttribute('fill', 'currentColor'); s.setAttribute('stroke', 'none'); s.setAttribute('fill-rule', 'evenodd'); i.append(s); } else { i.setAttribute('data-letter', ''); i.textContent = a.say.trim().charAt(0).toUpperCase(); }
    return i;
  }
  function footNow(f) {
    // Their page has just been looked at: how it stands is seen a moment, then gone.
    if (f && f.look && f.look.is === 'passed' && looks === page.id) { clearTimeout(glance); glance = setTimeout(function () { glance = 0; footDraw(); }, 3200); }
    looks = f && f.look && f.look.is === 'waiting' ? page.id : '';
    page.foot = f;
    // What waits for an AI, or is with one, is looked in on in the message too.
    var busy = f && (f.is === 'waiting' || f.is === 'taken' || (f.look && f.look.is === 'waiting'));
    if (busy && !timer) keep(); else if (!busy && !inside && timer) rest();
    footDraw();
  }
  /** Seen for as long as it is on, or as the page did not pass. */
  function owed(l) { return l.is === 'waiting' || l.is === 'failed'; }
  /** tiffin's look at their page, on each kind of screen: a broken outline until it has been played there, full once it plays, with a mark where something was found. */
  function looked(l) {
    var i = el('i', 'looked'); i.setAttribute('role', 'img'); i.setAttribute('aria-label', l.says);
    Object.keys(SCREENS).forEach(function (k) { var o = el('i'); o.setAttribute('data-has', l.on[k]); o.append(mark(SCREENS[k])); i.append(o); });
    return i;
  }
  /** Whom the next words go to: the one they chose, else the one the page is in the hands of. */
  function who(f) { var by = function (n) { return f.ais.find(function (a) { return a.name === n; }); }; return by(to) || by(f.to) || f.ais[0] || null; }

  /** To the page as it was, at \`to\` where that is said, and back to it as it is. */
  function flip(to) {
    var of = page.id, at = to || (page.foot && page.foot.before && page.foot.before.at), turn = ++flips;
    if (was && !to) { was = false; mount(page.html); footDraw(); aware(); look(); return; }
    if (!at) return;
    tool('open_page', { page: of, was: String(at) }).then(got).then(function (p) {
      if (!p || typeof p.html !== 'string' || !page || page.id !== of || turn !== flips) return;
      was = at; mount(p.html); footDraw(); aware();
    }).catch(function () {});
  }
  /** What they press, with what the card was given for it: given anew once, where that has run out. */
  function act(of, args, again) {
    return tool('page_action', Object.assign({ page: of, press: presses[of] || '' }, args)).then(got, function () { return null; }).then(function (o) {
      return o && o.error === 'PRESS' && !again ? mine(of).then(function () { return presses[of] ? act(of, args, true) : o; }, function () { return o; }) : o;
    });
  }
  /** Their word on the change that waits: Everyone, or back to what it was. Where it cannot be given here, tiffin itself is opened for it. */
  function word(is, b) {
    var of = page.id, args = {}; args[is] = page.foot.change; b.disabled = true;
    act(of, args).then(function (o) {
      if (!page || page.id !== of) return;
      if (o && o.foot !== undefined) {
        fresh = false; if (is === 'undo') { quiet = true; was = false; page.stamp = ''; look(); } else { kept = setTimeout(function () { kept = 0; footDraw(); draw(); }, 1600); }
        footNow(o.foot); draw(); return;
      }
      b.disabled = false; if (o && o.error === 'MOVED') { was = false; page.stamp = ''; look(); } else goOut(page.url).catch(function () {});
    });
  }

  /** Said once: in the chat, where it goes to the AI this chat is with; to any other of theirs, as an ask. */
  function speak(w) {
    var f = footOf(), a = who(f), of = page.id, at = of + (page.version ? '@' + page.version : ''); w = w.replace(/\\s+/g, ' ').trim();
    if (!w || sending) return;
    if (!a || a.here) { said_((own() ? 'Change tiffin ' + at + ': ' : 'Make me a spin-off of tiffin ' + at + ', as a new private page: ') + w); return; }
    sending = true;
    act(of, { ask: w, to: a.name }).then(function (o) {
      sending = false;
      if (o && o.foot !== undefined) { delete drafts[of]; if (page && page.id === of) { sayOut(); fresh = false; footNow(o.foot); draw(); } return; }
      tellOf(o && o.error === 'ASK_LIMIT' ? 'Too many wait already' : o && o.error === 'NOT_CONNECTED' ? a.say + ' is not connected now' : 'That did not go through');
    });
  }
  /** Said in the chat as the person's own line. An app that will not pass it on leaves it there to take. */
  function said_(line) {
    if (sending) return; sending = true;
    say(line).then(function () { sending = false; if (page) delete drafts[page.id]; sayOut(); }, function () { sending = false; if (!form) sayIn(); tellOf(line); });
  }
  /** Whether the line took the key: all of them are its own while it is there. Escape puts it away alone, and Enter in the field sends, by hand: an app may not let a view's form submit. */
  function sayKey(e) {
    if (!form) return false;
    if (e.isComposing || e.keyCode === 229) return true;
    if (e.key === 'Escape') { e.preventDefault(); sayOut(); } else if (e.key === 'Enter' && e.target === field) { e.preventDefault(); speak(field.value); }
    return true;
  }
`;
/** How it is drawn over the page, in the row of works: what is said of the last ask, the AIs, and the line. The card itself has its own way (card.ts). */
export const FOOT_OVER = `  var base = el('div'), pill = el('div', 'pill'), faces = el('div', 'faces'), form = null, field = null, strip = null, whom = null, veil = null;
  base.id = 'foot'; base.tabIndex = -1; base.hidden = true; pill.hidden = true; faces.setAttribute('role', 'group'); faces.setAttribute('aria-label', 'Change it'); base.append(pill, faces);
  function footDraw() {
    var f = footOf(), on = Boolean(f) && !over && (Boolean(form) || (own() && !(inside && game)));
    sayB.hidden = !f || Boolean(over); if (f) { sayB.replaceChildren(el('span', '', own() ? 'Change' : 'Spin-off')); sayB.setAttribute('aria-label', own() ? 'Change something' : 'Spin it off'); }
    if (!on && form) sayOut();
    base.hidden = !on;
    if (!on) return;
    if (base.parentNode !== stage) stage.append(base);
    if (form) sayDraw(f);
    var is = JSON.stringify([page.id, f, was, fresh, kept, Boolean(glance), page.said]);
    if (is === drawn) return;
    drawn = is;
    var held = base.contains(document.activeElement) && !form && document.activeElement.getAttribute('aria-label');
    pillDraw(f); facesDraw(f);
    if (held) base.querySelectorAll('button').forEach(function (b) { if (b.getAttribute('aria-label') === held) b.focus({ preventScroll: true }); });
  }
  /** The one thing said over the row, with what can be done about it in one press. */
  function pillDraw(f) {
    var text = kept ? 'Shown to everyone' : was ? 'Before' : f.text || (fresh ? page.said || 'Changed' : ''), ways = el('div', 'ways'), turns = f.before && (f.change || f.is === 'done' || fresh) && !kept, words = el('div', 'words'), said = el('span', '', text), l = f.look && !was && !kept && (f.change || f.is === 'done' || fresh || (!text && (owed(f.look) || glance))) ? f.look : null, lines = el('div', 'lines');
    pill.hidden = !text && !l; pill.replaceChildren(); if (pill.hidden) return;
    said.setAttribute('role', 'status'); said.dir = 'auto';
    var way = function (label, does) { var b = press('', label, label, does); ways.append(b); return b; }, turnTo = was ? 'After' : 'Before';
    if (turns && f.before.picture) {
      var i = el('span', 'pic'), img = el('img'), b = press('was', turnTo, i, function () { flip(); }); img.alt = ''; b.setAttribute('aria-pressed', String(Boolean(was)));
      img.onerror = function () { b.remove(); ways.prepend(press('', turnTo, turnTo, function () { flip(); })); };
      img.src = f.before.picture; i.append(img); if (f.before.by) b.append(face(f.before.by)); pill.append(b);
    } else if (turns) way(turnTo, function () { flip(); });
    if (kept) { var y = el('i', 'yes'); y.append(mark('M5 12.5l4.5 4.5L19 7.5')); words.append(y); }
    else if (f.by && !was) { var m = face(f.by); if (f.has) m.setAttribute('data-has', f.has); words.append(m); }
    if (text) lines.append(said); if (l) lines.append(looked(l)); words.append(lines); pill.append(words);
    if (!was && !kept) {
      if (f.here) way('Make it here', function () { said_(f.here); });
      else if (f.open) way('Open ' + f.by.say, function () { goOut(f.open).catch(function () {}); });
      else if (f.copy) way('Copy for ' + f.by.say, function (e) { var b = e.currentTarget; new Promise(function (ok) { ok(navigator.clipboard.writeText(f.copy)); }).then(function () { b.textContent = 'Copied'; }, function () { goOut(page.url).catch(function () {}); }); });
    }
    if (f.change && !kept) way(was ? 'Undo' : 'Everyone', function (e) { word(was ? 'undo' : 'keep', e.currentTarget); }).className = was ? '' : 'yours';
    if (ways.children.length) pill.append(ways);
  }
  function facesDraw(f) {
    faces.replaceChildren.apply(faces, f.ais.map(function (a) { return one(a, Boolean(f.has && f.by && f.by.name === a.name)); }));
  }
  /** One of them: whole where what is said reaches it by itself, and with what it has of this page. \`out\`: its mark is in the line, or in what is said over the row. */
  function one(a, out) {
    var ring = el('i', 'ring'), b = press('ai', a.say + ', ' + (a.has === 'on' ? 'on it' : a.has ? 'asked' : a.hears ? 'hears you' : 'waits to be opened') + (a.noticed ? ', noticed: ' + a.noticed : ''), ring, function () { to = a.name; sayIn(); });
    if (!out) ring.append(face(a)); b.title = a.say; b.toggleAttribute('data-hears', Boolean(a.hears)); b.toggleAttribute('data-out', out); b.toggleAttribute('data-noticed', Boolean(a.noticed)); if (a.has) b.setAttribute('data-has', a.has);
    return b;
  }
  /** The line, over the page that plays on: whom it goes to, the words, and over it the others and what can be said in one press. */
  function sayIn() {
    if (!page) return;
    if (was) flip();
    if (!form) {
      form = el('div', 'saying'); field = el('input'); strip = el('div', 'strip'); whom = el('label'); veil = press('veil', '', '', sayOut); veil.tabIndex = -1; veil.setAttribute('aria-hidden', 'true');
      var row = el('div', 'type'), send = press('send', 'Send', mark('M12 19V5M6 11l6-6 6 6'), function () { speak(field.value); }); send.hidden = true;
      field.type = 'text'; field.dir = 'auto'; field.maxLength = 500; field.autocomplete = 'off'; field.enterKeyHint = 'send'; field.value = drafts[page.id] || '';
      field.oninput = function () { if (page) drafts[page.id] = field.value; send.hidden = !field.value.trim(); }; field.oninput();
      whom.append(field, send); row.append(press('close', 'Back to the work', mark('M6 6l12 12M18 6L6 18'), sayOut), whom); form.append(strip, row); base.append(veil, form); base.setAttribute('data-saying', '');
      // One played with the hands waits for them.
      if (game) tell({ tiffin: 'still', on: true });
    }
    drawn = ''; footDraw(); field.focus({ preventScroll: true });
  }
  function sayOut() {
    if (!form) return;
    var held = form.contains(document.activeElement);
    if (game) tell({ tiffin: 'still', on: false });
    form.remove(); veil.remove(); form = field = strip = whom = veil = null; base.removeAttribute('data-saying'); drawn = ''; footDraw();
    // The keys go on from the foot itself: on one of the faces they would read as that one chosen.
    if (held && !base.hidden) base.focus({ preventScroll: true });
  }
  /** Drawn around the field, never in its place: what is being typed stays, whatever comes in meanwhile. */
  function sayDraw(f) {
    var a = who(f), hold = function (b) { b.onmousedown = function (e) { e.preventDefault(); }; return b; }, chip = function (w, does) { var b = hold(press('chip', w, el('span', '', w), does)); return b; };
    var is = JSON.stringify([a, f.ais, f.fixes]); if (strip.drawn === is) return; strip.drawn = is;
    // What this one noticed itself, then what the look found, three in all.
    var of = page.id, saw = a && a.noticed, offers = (saw ? [saw] : []).concat((f.fixes || []).filter(function (w) { return w !== saw; })).slice(0, 3), away = saw && chip('Hide', function () { act(of, { hide: a.name }).then(function (o) { if (o && o.foot !== undefined && page && page.id === of) footNow(o.foot); }); });
    if (away) away.setAttribute('aria-label', 'Hide what ' + a.say + ' noticed');
    strip.replaceChildren.apply(strip, (f.ais.length > 1 ? f.ais.map(function (x) { var b = hold(one(x, x === a)); b.setAttribute('aria-pressed', String(x === a)); return b; }) : []).concat(offers.map(function (w) { var b = chip(w, function () { speak(w); }); b.toggleAttribute('data-noticed', w === saw); return b; }), saw ? [away] : []));
    var old = whom.querySelector('.face'); if (old) old.remove(); if (a) whom.prepend(face(a));
    field.placeholder = (own() ? 'Change something' : 'Spin it off') + (a && !a.here ? ' with ' + a.say : ''); field.setAttribute('aria-label', 'Say what to change in ' + page.title + (own() ? '' : ', as your own spin-off') + (a ? ', to ' + a.say : ''));
  }
  function tellOf(text) { if (!form) return; var n = el('output', 'tells', text); strip.replaceChildren(n); strip.drawn = ''; }
`;
/* One material of the card's own, deep enough for white words on whatever plays: a work is asked for no colour of its own (tests/status.test.ts). It casts no shadow: what slides would cut it off. */
const GLASS = 'background:rgba(22,22,24,.68);box-shadow:inset 0 1px 0 rgba(255,255,255,.32),inset 0 0 0 .5px rgba(255,255,255,.16);-webkit-backdrop-filter:blur(14px) saturate(1.6);backdrop-filter:blur(14px) saturate(1.6)';
export const FOOT_CSS = `#stage #foot{inset:auto 0 0;height:auto;z-index:2;display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:8px;pointer-events:none;color:#fff;font-size:13px;line-height:18px;font-weight:500}
#stage #foot:focus{outline:0}
#foot>*{pointer-events:auto;max-width:100%}
#foot button{position:relative;isolation:isolate;flex:none;min-width:44px;height:44px;display:flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap}
#foot button:focus-visible{outline-color:currentColor;outline-offset:-2px;border-radius:12px}
#foot button:disabled{opacity:.5}
#foot button>svg{width:16px;height:16px}
#foot i{font-style:normal}
.pill{display:flex;flex-wrap:wrap;align-items:center;min-height:48px;border-radius:24px;color:#fff;${GLASS};animation:up .24s var(--ease) backwards}
@keyframes up{from{opacity:0;transform:translateY(12px)}}
.words{flex:1 1 88px;min-width:88px;display:flex;align-items:center;gap:8px;padding:4px 12px}
.words span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;word-break:keep-all;overflow-wrap:anywhere}
.lines{min-width:0;display:grid;gap:4px}
.looked{display:flex;gap:8px}
.looked>i{position:relative;display:grid}
.looked svg{width:16px;height:16px;stroke-width:1.75;fill:currentColor;fill-opacity:.92}
.looked [data-has=unchecked] svg{fill-opacity:0;stroke-dasharray:2.4 2.8;opacity:.6}
.looked [data-has=fix] svg{fill-opacity:0}
.looked [data-has=fix]::after{content:"";position:absolute;top:-3px;right:-3px;width:8px;height:8px;border-radius:50%;background:#f0a63c}
.ways{flex:none;margin-left:auto;display:flex}
#foot .ways button{padding:0 12px}
#foot .ways .yours{padding:0 20px;color:#1c1c1e}
.ways .yours::before{content:"";position:absolute;z-index:-1;inset:4px;border-radius:999px;background:#f4f4f5}
#foot .was{padding:0 4px 0 8px}
.pic{width:36px;height:36px;border-radius:50%;overflow:hidden;outline:1px solid rgba(255,255,255,.4);outline-offset:-1px}
.was[aria-pressed=true] .pic{outline:2px solid #fff;outline-offset:1px}
.pic img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 30%}
.was .face{position:absolute;right:0;bottom:4px;background:#1c1c1e;color:#fff}
.yes{width:24px;height:24px;display:grid;place-items:center;border-radius:50%;background:#6fd48b;color:#10301b}
.face{position:relative;flex:none;width:20px;height:20px;display:grid;place-items:center;border-radius:50%;font-size:12px;line-height:1}
.face svg{width:16px;height:16px}
.was .face svg{width:12px;height:12px}
.face[data-letter]{background:rgba(255,255,255,.92);color:#1c1c1e}
.face[data-has]::after,.ring::after{content:"";position:absolute;top:-3px;right:-3px;width:8px;height:8px;border-radius:50%;border:1.5px solid currentColor}
.face[data-has=unsent]::after{content:none}
.face[data-has=asked]::after,.ai[data-has=asked] .ring::after{border-color:#f0a63c}
.face[data-has=on]::after,.ai[data-has=on] .ring::after{border-color:#f0a63c;background:#f0a63c}
.faces,.strip{display:flex;overflow-x:auto;overscroll-behavior-x:contain;touch-action:pan-x pan-y;scrollbar-width:none}
.faces::-webkit-scrollbar,.strip::-webkit-scrollbar{display:none}
.strip{margin:0 -8px;padding:0 8px}
.ring{position:relative;width:32px;height:32px;display:grid;place-items:center;border-radius:50%}
.ring .face svg{width:18px;height:18px}
.ai[data-hears] .ring{${GLASS}}
.ai:not([data-has]) .ring::after{top:auto;right:calc(50% - 2px);bottom:-5px;width:4px;height:4px;border:0;background:currentColor;opacity:.62}
.ai:not([data-hears],[data-has]) .ring::after{background:none;box-shadow:0 0 0 1px currentColor}
.ai[data-has]:not([data-hears]) .ring::after{top:3px;right:3px}
.ai:not([data-hears]) .face{transform:rotate(-12deg) scale(.88)}
.ai:not([data-hears]):not([data-out]) .ring::before{content:"";position:absolute;z-index:-1;inset:2px;border-radius:50%;background:rgba(22,22,24,.48)}
.ai[data-out] .ring{background:none;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;border:1.5px dashed currentColor;opacity:.72;filter:drop-shadow(0 0 2px rgba(0,0,0,.8))}
.ai[data-out] .ring::after{display:none}
.ai[data-noticed]:not([data-out])::after,.chip[data-noticed] span::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor}
.ai[data-noticed]:not([data-out])::after{position:absolute;top:3px;left:3px}
.ai[data-noticed]:not([data-hears],[data-out])::after{top:9px;left:9px}
.chip[data-noticed] span::before{display:inline-block;margin-right:8px;vertical-align:1px}
#stage #foot[data-saying]{inset:0;height:100%;justify-content:flex-end}
#foot[data-saying]>:is(.pill,.faces){display:none}
#foot .veil{position:absolute;inset:0;width:100%;height:100%;cursor:default}
#foot .saying{position:relative;width:100%;max-width:480px;display:flex;flex-direction:column;gap:4px;margin:0;animation:up .24s var(--ease) backwards}
.type{display:flex;align-items:center;gap:4px}
.close::before{content:"";position:absolute;z-index:-1;inset:4px;border-radius:50%;${GLASS}}
.type label{flex:1;min-width:0;height:48px;display:flex;align-items:center;gap:8px;padding:0 4px 0 12px;border-radius:24px;color:#fff;${GLASS}}
.type .face{width:28px;height:28px;background:rgba(255,255,255,.14);color:#fff}
.type input{flex:1;min-width:0;height:44px;padding:0;border:0;outline:0;background:none;color:inherit;font:400 16px/20px Pretendard,-apple-system,system-ui,sans-serif;text-overflow:ellipsis}
.type input::placeholder{color:rgba(255,255,255,.64)}
#foot .send{color:#1c1c1e}
.send::before{content:"";position:absolute;z-index:-1;inset:4px;border-radius:50%;background:#f4f4f5}
#foot .chip{padding:0 16px;margin-left:4px}
.chip::before{content:"";position:absolute;z-index:-1;inset:4px 0;border-radius:999px;${GLASS}}
.chip span{max-width:240px;overflow:hidden;text-overflow:ellipsis}
.tells{padding:12px 16px;border-radius:16px;color:#fff;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all;cursor:text;${GLASS}}
@media (prefers-reduced-motion:reduce){.pill,#foot .saying{animation:none}}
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
    tell({ tiffin: 'inside', on: false }); stage.append(over); footDraw();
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
    footDraw(); aware();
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
    var ns = page.line.nodes, k = over.children, on = [], from = ns.find(function (o) { return o.handle === n.made_from; }), org = !from && n.made_from && page.line.from ? 'Made from ' + page.line.from.title : '', who = n.maker ? '@' + n.maker : n.by === 'person' ? 'You' : (n.by || '').replace('app:', '');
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
      el('span', '', org ? org + (n.changed || n.words ? '\\n' + (n.changed || n.words) : '') : (n.words ? n.words + '\\n' : '') + (n.changed || (from ? 'Made from ' + from.title + (from.version === null ? '' : ', version ' + from.version) : n.gone ? 'Kept no longer' : n.version === null || n.version === 1 ? 'The original' : 'Changed'))));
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
  function atLine() { return over ? ' They have its line open, at ' + step.handle + '.' : was ? ' They have turned back to it as it was before the last change.' : ''; }
`;
export const LINE_CSS = `#stage .line{z-index:2;display:grid;grid-template:minmax(0,1fr) auto clamp(clamp(132px,34%,248px),var(--map,0px),100% - 300px) auto/minmax(0,1fr);background:light-dark(#f6f6f4,#111112);color:var(--ink)}
.shot{position:relative;overflow:hidden;background:light-dark(#ececea,#1c1c1e)}
.shot img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 30%}
.shot img:nth-child(2){animation:come .2s var(--ease)}
@keyframes come{from{opacity:0}}
.told{padding:12px 16px 0;min-width:0}
.told>*{display:block;overflow:hidden;text-overflow:ellipsis}
.told strong{font-size:18px;line-height:24px;font-weight:500;white-space:nowrap}
.told small{font-size:12px;line-height:16px;color:var(--soft);font-variant-numeric:tabular-nums}
.told span{white-space:pre-line;height:40px;line-height:20px;margin-top:4px;color:var(--soft);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow-wrap:anywhere}
.map{position:relative;margin:4px 8px 0;overflow:hidden}
.all{position:absolute;inset:0;transition:transform .32s var(--ease)}
.map svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.map path{stroke:var(--soft);stroke-width:1.5;opacity:.6}
.map path[data-way]{stroke:var(--ink);stroke-width:2.5;opacity:1}
.step{position:absolute;left:0;top:0;border-radius:8px;background:light-dark(#ececee,#232325)}
.step::after{content:"";position:absolute;inset:-6px -6px -20px}
.step img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 30%;border-radius:inherit;pointer-events:none}
.step b{position:absolute;left:calc(-1*var(--over));right:calc(-1*var(--over));top:calc(100% + 4px);background:light-dark(#f6f6f4,#111112);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;font-size:12px;line-height:16px;font-weight:400;color:var(--soft);font-variant-numeric:tabular-nums}
.step[data-current] b{color:var(--ink);font-weight:500}
.step[data-gone]{background:none;box-shadow:inset 0 0 0 1.5px var(--soft)}
.step[aria-checked=true]{box-shadow:0 0 0 2px light-dark(#f6f6f4,#111112),0 0 0 4px var(--ink)}
.step:focus-visible{outline-offset:6px}
.do{display:flex;gap:8px;min-height:64px;padding:8px 16px 12px}
.do button{min-height:44px;padding:0 20px;border-radius:10px;font-weight:500;background:light-dark(#ececee,#232325)}
.do .off{flex:1;background:var(--ink);color:light-dark(#f6f6f4,#111112)}
.do .off[data-did=take]{padding:8px 12px;font-weight:400;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all;cursor:text}
#bar #way[aria-expanded=true]{color:var(--ink)}
@media (min-width:900px){#stage .line{grid-template:auto minmax(0,1fr) auto/minmax(280px,38%) minmax(0,1fr)}.shot{grid-row:1/4}.told{padding:40px 32px 0}.map{margin:16px 24px 0}.do{padding:12px 32px 32px}.do .off{flex:0 1 240px}}
@media (prefers-reduced-motion:reduce){.all{transition:none}.shot img:nth-child(2){animation:none}}
`;
