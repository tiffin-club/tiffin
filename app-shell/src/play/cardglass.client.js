// The bending glass on tiffin's card in a chat (src/connector/card.ts): the app's own shader (web/src/glass.ts) over the picture the card
// stands with, and over the work as it plays, whose frame hands out the pieces behind the buttons (glass.client.js). Where neither can be
// had (no WebGL, a picture that did not come, a work of words and boxes) the buttons keep the plain glass of the style sheet, and so they
// do over a work it slows: below 45 frames a second while it bends one, as in the app (web/src/leadglass.ts), for as long as the card stands.
// The work comes first: many lower their own resolution where their frames come late, and never raise it again.
import { Lens } from '../../web/src/glass.ts';
import { under } from '../../web/src/glassway.ts';

/** `buttons`: those that stand now. `light`: the look. `ink`: told of each whether its mark is to be dark. */
window.tiffinGlass = function (stage, buttons, light, ink) {
  var c = document.createElement('canvas'), live = document.createElement('canvas'), lens = null, still = null, url = '', work = null, wait = 0, n = 0, inked = -1e3, dark = new Map(), going = 0;
  var plain = false, slow = false, meter = 0, since = 0, count = 0, windows = 0, below = 0;
  c.className = 'glass'; c.setAttribute('aria-hidden', 'true');
  /** Plain again: what the glass drew last goes too, or it would stand behind buttons that have moved on. */
  function off() { plain = true; c.style.visibility = 'hidden'; stage.removeAttribute('data-lens'); buttons().forEach(function (b) { ink(b, false); }); dark.clear(); }
  function draw() {
    if (plain || !lens || !lens.img || !c.clientWidth) return;
    var o = c.getBoundingClientRect(), on = buttons();
    lens.lenses = on.map(function (b) { var r = b.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; });
    lens.light = light() ? 1 : 0; lens.v.U = 0; lens.draw(); c.style.visibility = ''; stage.setAttribute('data-lens', '');
    if (performance.now() - inked < 260) return;
    inked = performance.now();
    on.forEach(function (b, i) { var l = lens.lenses[i], k = under(lens.lightAt(l.x + l.w / 2, l.y + l.h / 2), Boolean(lens.light)), d = dark.get(b) ? k > .46 : k > .56; dark.set(b, d); ink(b, d); });
  }
  function made() {
    if (lens) return true;
    try { stage.append(c); lens = new Lens(c); if (lens.g) return true; } catch (e) { /* none here */ }
    lens = null; c.remove(); made = function () { return false; }; return false;
  }
  /** The picture the card stands with; none, and the glass is plain until a work hands something out. */
  function picture(at) {
    if (at === url) return draw();
    url = at; still = null;
    if (!at) { if (!work) off(); return; }
    var img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = function () { if (url !== at || !made()) return; still = img; if (!work && !slowed) { plain = false; lens.picture(img); inked = -1e3; draw(); } };
    img.onerror = function () { if (url === at && !work) off(); };
    img.src = at;
  }
  /** The frames the glass bends a work at: the first stretch is the work coming up, and two slow ones after it are enough. */
  function measure(t) {
    if (!work || !n) { meter = 0; return; }
    if (!since) { since = t; count = 0; } else count++;
    if (t - since >= 400) {
      if (windows++ > 0) { if (count * 1000 / (t - since) >= 45) below = 0; else if (++below >= 2) { slow = true; meter = 0; over(work); return; } }
      since = t; count = 0;
    }
    meter = requestAnimationFrame(measure);
  }
  /** Over the work as it plays, or, with none, back over the picture. */
  var slowed = false;
  function over(frame) {
    slowed = Boolean(frame && slow);
    if (slowed) { if (work && work.contentWindow) work.contentWindow.postMessage({ tiffin: 'glass', id: 'card', at: null }, '*'); clearTimeout(wait); work = null; off(); return; }
    if (work && work !== frame) work.contentWindow && work.contentWindow.postMessage({ tiffin: 'glass', id: 'card', at: null }, '*');
    if (work !== frame) { clearTimeout(wait); n = 0; if (frame) wait = setTimeout(off, 1200); }
    work = frame;
    if (!frame) { if (still && lens) { plain = false; lens.picture(still); inked = -1e3; draw(); } else off(); return; }
    var r = frame.getBoundingClientRect(), out = 24;
    frame.contentWindow.postMessage({ tiffin: 'glass', id: 'card', at: buttons().map(function (b) { var q = b.getBoundingClientRect(); return [q.left - r.left - out, q.top - r.top - out, q.width + out * 2, q.height + out * 2]; }) }, '*');
  }
  addEventListener('message', function (e) {
    var m = e.data;
    if (!work || e.source !== work.contentWindow || !m || m.id !== 'card') return;
    if (m.tiffin === 'glass-need') { clearTimeout(wait); off(); return; }
    if (m.tiffin !== 'glassed' || !(m.bitmap instanceof ImageBitmap)) return;
    var b = m.bitmap, at = m.at, w = Math.round(stage.clientWidth), h = Math.round(stage.clientHeight);
    if (made() && w && Array.isArray(at) && at.length === 4 && at.every(Number.isFinite) && b.width <= 4096 && b.height <= 4096) {
      var g = live.getContext('2d'), first = live.width !== w || live.height !== h || !n;
      if (live.width !== w || live.height !== h) { live.width = w; live.height = h; }
      g.clearRect(at[0], at[1], at[2], at[3]); g.drawImage(b, at[0], at[1], at[2], at[3]);
      // The soft copies cost more than the sharp one: they follow a few times a second.
      if (first || n % 8 === 0) { delete live.soft3; delete live.soft8; lens.picture(live); } else lens.load(0, live);
      n++; plain = false; clearTimeout(wait); draw();
      if (!meter) { since = windows = below = 0; meter = requestAnimationFrame(measure); }
    }
    b.close();
  });
  /** While a finger holds a button it gives a little, and the glass goes with it until it has settled. */
  function follow() { cancelAnimationFrame(going); var k = 0; (function step() { draw(); if (++k < 30) going = requestAnimationFrame(step); })(); }
  ['pointerdown', 'pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { stage.addEventListener(k, follow, true); });
  return { picture: picture, over: over, draw: function () { inked = -1e3; draw(); if (work) over(work); } };
};
