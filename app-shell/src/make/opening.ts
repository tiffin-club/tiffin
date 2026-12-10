import type { Fault } from '../track/character.js';
import { MOTION_JS } from './motion.js';

/*
 * The opening of a brief (owner 12-09: "모션그래픽은 주제와 에디토리얼 톤에 맞는 다양성과 창의성이 생명"). It is not one
 * preset: the model that writes the brief's data may also write its opening as a choreography, layers of text (split
 * into letters, words or lines, each arriving after the one before), shapes, drawn paths, light sweeps and pictures,
 * each on its own keyframes with any bezier ease. tiffin keeps only the shell's rules (below), and a default made of
 * the same layers for a page that wrote none. A score is data: nothing in it runs. For a choreography a score cannot
 * say, the writer may give `code` instead: the body of a canvas function of time, run (OPENING_WORKER_JS) in a worker
 * that has an offscreen canvas and easing helpers and nothing else: no page, no app, no network. If it fails, the page
 * plays the score, or the default.
 *
 * The shell's rules: it lasts 2.5 to 3.5 seconds, a tap skips it, reduced motion shows the end, and it is a pure
 * function of time t, so a held or sought page shows the same frame. Nothing here judges whether a score is good.
 */
export const OPENING_KINDS = ['text', 'shape', 'path', 'image', 'sweep'] as const;
export const OPENING_LAYERS = 12;
export const OPENING_CODE_MAX = 6000;
const PATH = /^[MLCQZ0-9eE.,\s+-]*$/;

const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** What the server refuses of an opening in a brief's data: only what cannot be drawn at all. The rest is clamped. */
export function openingFaults(raw: unknown): Fault[] {
  if (raw === undefined) return [];
  const f = (at: string, says: string): Fault => ({ code: 'SHALLOW', at, says });
  if (obj(raw) && raw.code !== undefined) return typeof raw.code === 'string' && raw.code.length > 0 && raw.code.length <= OPENING_CODE_MAX ? [] : [f('opening.code', `code is a string of at most ${OPENING_CODE_MAX} characters`)];
  if (!obj(raw) || !Array.isArray(raw.layers)) return [f('opening', `opening is {dur, layers}: layers of ${OPENING_KINDS.join(', ')}`)];
  if (raw.layers.length < 1 || raw.layers.length > OPENING_LAYERS) return [f('opening.layers', `an opening has one to ${OPENING_LAYERS} layers`)];
  const out: Fault[] = [];
  raw.layers.forEach((l, i) => {
    if (!obj(l) || !OPENING_KINDS.includes(l.kind as never)) out.push(f(`opening.layers.${i}.kind`, `a layer is one of ${OPENING_KINDS.join(', ')}`));
    else if (l.kind === 'path' && (typeof l.d !== 'string' || l.d.length > 1500 || !PATH.test(l.d))) out.push(f(`opening.layers.${i}.d`, 'a path is absolute M, L, C, Q, Z commands and numbers only'));
  });
  return out;
}

/** The runtime, drawn on a canvas by time: window.tiffinOpening = {clean, fallback, paint}. Needs tiffinMotion. */
export const OPENING_JS = String.raw`
window.tiffinOpening = (function () {
  var M = window.tiffinMotion, MIN = 2.5, MAX = 3.5, MAXL = 12, PROPS = ['x', 'y', 's', 'r', 'o'];
  var LIMIT = { x: [-1, 2], y: [-1, 2], s: [0, 6], r: [-720, 720], o: [0, 1] }, REST = { x: .5, y: .5, s: 1, r: 0, o: 1 };
  var HEX = /^#[0-9a-f]{6}$/i, NAMED = { ink: 1, accent: 1, soft: 1, ground: 1 }, PATH = /^[MLCQZ0-9eE.,\s+-]*$/;
  function num(v, a, b, d) { v = Number(v); return isFinite(v) ? Math.min(b, Math.max(a, v)) : d; }
  function pick(v, list, d) { return list.indexOf(v) >= 0 ? v : d; }
  function color(c, d) { return typeof c === 'string' && (NAMED[c] === 1 || HEX.test(c)) ? c : d; }
  function ease(e) { return Array.isArray(e) && e.length === 4 ? [num(e[0], 0, 1, .22), num(e[1], -1, 2, 1), num(e[2], 0, 1, .36), num(e[3], -1, 2, 1)] : (typeof e === 'string' && M.ease[e] ? e : 'out'); }
  function keys(raw, dur) {
    var out = (Array.isArray(raw) ? raw : []).slice(0, 8).map(function (k) {
      if (!Array.isArray(k) || !k[1] || typeof k[1] !== 'object') return null;
      var p = {}; PROPS.forEach(function (n) { if (k[1][n] !== undefined && isFinite(Number(k[1][n]))) p[n] = num(k[1][n], LIMIT[n][0], LIMIT[n][1], REST[n]); });
      return [num(k[0], 0, dur, 0), p, ease(k[2])];
    }).filter(Boolean);
    return out.sort(function (a, b) { return a[0] - b[0]; });
  }
  function words(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); }
  function clean(raw, assets, texts) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.layers)) return null;
    var dur = num(raw.dur, MIN, MAX, 3.2), layers = [];
    raw.layers.slice(0, MAXL).forEach(function (l) {
      if (!l || typeof l !== 'object') return;
      var o = { kind: l.kind, keys: keys(l.keys, dur) };
      if (l.kind === 'text') {
        o.text = l.text === 'subject' || l.text === 'lede' ? String((texts || {})[l.text] || '').slice(0, 40) : words(l.text); if (!o.text) return;
        o.split = pick(l.split, ['char', 'word', 'line', 'none'], 'none'); o.stagger = num(l.stagger, 0, .15, 0); o.size = num(l.size, .02, .5, .1);
        o.weight = num(l.weight, 400, 900, 700); o.font = pick(l.font, ['display', 'sans', 'serif'], 'display'); o.color = color(l.color, 'ink');
      } else if (l.kind === 'shape') {
        o.shape = pick(l.shape, ['rect', 'circle', 'line'], 'rect'); o.w = num(l.w, .005, 2, .2); o.h = num(l.h, .002, 2, .2); o.fill = l.fill !== false; o.width = num(l.width, .5, 24, 2); o.color = color(l.color, 'accent');
      } else if (l.kind === 'path') {
        if (typeof l.d !== 'string' || l.d.length > 1500 || !PATH.test(l.d)) return;
        o.d = l.d; o.w = num(l.w, .05, 1.5, .5); o.width = num(l.width, .5, 24, 4); o.stroke = color(l.stroke, 'ink'); o.fill = l.fill ? color(l.fill, null) : null;
        var dr = Array.isArray(l.draw) ? l.draw : [0, dur]; o.draw = [num(dr[0], 0, dur, 0), num(dr[1], 0, dur, dur)]; o.drawEase = ease(l.ease);
      } else if (l.kind === 'image') {
        if (typeof l.asset !== 'string' || (assets || []).indexOf(l.asset) < 0) return;
        o.asset = l.asset; o.w = num(l.w, .05, 2, .6); o.mask = pick(l.mask, ['none', 'circle'], 'none');
      } else if (l.kind === 'sweep') {
        o.angle = num(l.angle, -80, 80, 18); o.width = num(l.width, .05, 1, .3); o.color = color(l.color, 'accent');
      } else return;
      layers.push(o);
    });
    return layers.length ? { dur: dur, layers: layers } : null;
  }
  // What a page that wrote no opening gets: a badge struck in, the subject arriving letter by letter, a line, a sweep of light.
  function fallback(th, subject, badge) {
    return clean({ dur: 3.2, layers: [
      { kind: 'shape', shape: 'circle', w: .2, h: .2, color: 'accent', keys: [[.15, { x: .5, y: .4, s: 0 }, 'out'], [.75, { s: 1 }, 'back']] },
      { kind: 'text', text: badge || subject, split: 'none', size: .075, color: 'ground', font: 'sans', keys: [[.45, { x: .5, y: .4, o: 0 }, 'out'], [.85, { o: 1 }, 'out']] },
      { kind: 'text', text: 'subject', split: 'char', stagger: .045, size: .11, color: 'ink', font: 'display', keys: [[.5, { x: .5, y: .62, o: 0 }, 'out'], [1.4, { y: .56, o: 1 }, [.22, 1, .36, 1]]] },
      { kind: 'shape', shape: 'line', w: .5, color: 'accent', width: 3, keys: [[1, { x: .5, y: .66, s: 0 }, 'out'], [1.9, { s: 1 }, [.22, 1, .36, 1]]] },
      { kind: 'sweep', angle: 18, width: .35, color: 'accent', keys: [[.3, { x: -.3, o: 0 }, 'out'], [.5, { x: -.2, o: .8 }, 'out'], [1.9, { x: 1.3, o: 0 }, [.22, 1, .36, 1]]] }
    ] }, [], { subject: subject });
  }
  function tracks(L) {
    if (L._tr) return L._tr; var tr = {};
    PROPS.forEach(function (n) {
      var ks = L.keys.filter(function (k) { return k[1][n] !== undefined; }).map(function (k) { return [k[0], k[1][n], k[2]]; });
      tr[n] = ks.length ? M.track(ks) : function () { return REST[n]; };
    });
    return (L._tr = tr);
  }
  function pathLen(d) {
    var n = 0, cx = 0, cy = 0, sx = 0, sy = 0, re = /([MLCQZ])([^MLCQZ]*)/g, m;
    function seg(f, pts) { var px = cx, py = cy; for (var i = 1; i <= 12; i++) { var p = f(i / 12); n += Math.hypot(p[0] - px, p[1] - py); px = p[0]; py = p[1]; } cx = pts[pts.length - 2]; cy = pts[pts.length - 1]; }
    while ((m = re.exec(d))) {
      var v = (m[2].match(/-?[0-9.]+(?:e[+-]?[0-9]+)?/gi) || []).map(Number), x0 = cx, y0 = cy;
      if (m[1] === 'M' && v.length > 1) { cx = sx = v[0]; cy = sy = v[1]; }
      else if (m[1] === 'L' && v.length > 1) { n += Math.hypot(v[0] - cx, v[1] - cy); cx = v[0]; cy = v[1]; }
      else if (m[1] === 'Q' && v.length > 3) seg(function (u) { return [(1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * v[0] + u * u * v[2], (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * v[1] + u * u * v[3]]; }, v);
      else if (m[1] === 'C' && v.length > 5) seg(function (u) { var a = (1 - u) * (1 - u) * (1 - u), b = 3 * (1 - u) * (1 - u) * u, c = 3 * (1 - u) * u * u, e = u * u * u; return [a * x0 + b * v[0] + c * v[2] + e * v[4], a * y0 + b * v[1] + c * v[3] + e * v[5]]; }, v);
      else if (m[1] === 'Z') { n += Math.hypot(sx - cx, sy - cy); cx = sx; cy = sy; }
    }
    return n || 1;
  }
  function paint(g, spec, t, W, H, th) {
    if (t >= spec.dur) return false;
    var A = Math.min(Math.max(t, 0), spec.dur);
    g.save(); g.fillStyle = th.ground; g.fillRect(0, 0, W, H);
    function col(c) { return c === 'soft' ? th.ink : th[c] || c; }
    spec.layers.forEach(function (L) {
      var tr = tracks(L), a = tr.o(A); if (a <= 0 && L.kind !== 'text') return;
      g.save(); g.globalAlpha = Math.min(1, Math.max(0, a)) * (L.color === 'soft' ? .6 : 1);
      if (L.kind === 'text') {
        var size = L.size * W, fam = L.font === 'serif' ? 'Georgia, serif' : L.font === 'sans' ? (th.sans || 'sans-serif') : (th.display || th.sans || 'sans-serif');
        g.font = L.weight + ' ' + size + 'px ' + fam; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = col(L.color);
        var units = L.split === 'char' ? L.text.split('') : L.split === 'word' ? L.text.split(/(?<= )/) : [L.text];
        var ws = units.map(function (u) { return g.measureText(u).width; }), total = ws.reduce(function (p, c) { return p + c; }, 0);
        // A line never leaves the screen: wider than 90% of it, it is set smaller.
        if (total > W * .9) { size = size * W * .9 / total; g.font = L.weight + ' ' + size + 'px ' + fam; ws = units.map(function (u) { return g.measureText(u).width; }); total = ws.reduce(function (p, c) { return p + c; }, 0); }
        var cum = -total / 2;
        units.forEach(function (u, i) {
          var lt = A - i * L.stagger, ua = Math.min(1, Math.max(0, tr.o(lt)));
          if (ua > 0) { g.save(); g.globalAlpha = ua * (L.color === 'soft' ? .6 : 1); g.translate(tr.x(lt) * W, tr.y(lt) * H); g.rotate(tr.r(lt) * Math.PI / 180); g.scale(tr.s(lt), tr.s(lt)); g.fillText(u, cum + ws[i] / 2, 0); g.restore(); }
          cum += ws[i];
        });
      } else if (L.kind === 'shape') {
        g.translate(tr.x(A) * W, tr.y(A) * H); g.rotate(tr.r(A) * Math.PI / 180); g.scale(tr.s(A), tr.s(A));
        var w = L.w * W, h = L.h * W; g.fillStyle = col(L.color); g.strokeStyle = col(L.color); g.lineWidth = L.width;
        if (L.shape === 'circle') { g.beginPath(); g.arc(0, 0, w / 2, 0, Math.PI * 2); L.fill ? g.fill() : g.stroke(); }
        else if (L.shape === 'line') { g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(w / 2, 0); g.stroke(); }
        else L.fill ? g.fillRect(-w / 2, -h / 2, w, h) : g.strokeRect(-w / 2, -h / 2, w, h);
      } else if (L.kind === 'path') {
        var k = L.w * W / 1000, p = M.span(A, L.draw[0], Math.max(.01, L.draw[1] - L.draw[0])), e = (Array.isArray(L.drawEase) ? M.bez.apply(null, L.drawEase) : M.ease[L.drawEase] || M.ease.out)(p);
        L._len = L._len || pathLen(L.d);
        g.translate(tr.x(A) * W, tr.y(A) * H); g.rotate(tr.r(A) * Math.PI / 180); g.scale(tr.s(A), tr.s(A)); g.translate(-L.w * W / 2, -L.w * W / 2); g.scale(k, k);
        var path = new window.Path2D(L.d); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = L.width / k; g.strokeStyle = col(L.stroke);
        g.setLineDash([L._len, L._len + 10]); g.lineDashOffset = L._len * (1 - e); g.stroke(path);
        if (L.fill) { g.setLineDash([]); g.globalAlpha *= e * e; g.fillStyle = col(L.fill); g.fill(path); }
      } else if (L.kind === 'image') {
        var im = L._img || (L._img = new window.Image()); if (!im.src && !L._set) { L._set = 1; im.src = 'assets/' + L.asset; }
        if (im.complete && im.naturalWidth) {
          var iw = L.w * W, ih = iw * im.naturalHeight / im.naturalWidth;
          g.translate(tr.x(A) * W, tr.y(A) * H); g.rotate(tr.r(A) * Math.PI / 180); g.scale(tr.s(A), tr.s(A));
          if (L.mask === 'circle') { g.beginPath(); g.arc(0, 0, Math.min(iw, ih) / 2, 0, Math.PI * 2); g.clip(); }
          g.drawImage(im, -iw / 2, -ih / 2, iw, ih);
        }
      } else {
        var bw = L.width * W, gr = g.createLinearGradient(-bw / 2, 0, bw / 2, 0), c = col(L.color);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.translate(tr.x(A) * W, H / 2); g.rotate(L.angle * Math.PI / 180); g.fillStyle = gr; g.fillRect(-bw / 2, -H, bw, H * 2);
      }
      g.restore();
    });
    g.restore(); return true;
  }
  return { clean: clean, fallback: fallback, paint: paint };
})();
`;

/**
 * What runs in the worker. The page sends {init, canvas, code} once and {t, W, H, th} per frame; the worker answers
 * {ready}, {done: t} or {error}. The code is the body of function (ctx, t, W, H, th, M): ctx a 2D context on an
 * offscreen canvas already filled with th.ground, M the easing helpers of tiffinMotion. The worker has no window,
 * document, parent or app, and the page's policy leaves it no network.
 */
export const OPENING_WORKER_JS = 'self.matchMedia = function () { return { matches: false }; }; var window = self;\n' + MOTION_JS + String.raw`
var fn = null, ctx = null, cv = null, M = self.tiffinMotion;
self.onmessage = function (e) {
  var m = e.data;
  if (m.init) {
    try { cv = m.canvas; ctx = cv.getContext('2d'); fn = new Function('ctx', 't', 'W', 'H', 'th', 'M', String(m.code)); postMessage({ ready: 1 }); }
    catch (err) { postMessage({ error: String(err && err.message || err) }); }
    return;
  }
  if (!fn || typeof m.t !== 'number') return;
  try {
    if (cv.width !== m.W) cv.width = m.W; if (cv.height !== m.H) cv.height = m.H;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, m.W, m.H); ctx.fillStyle = m.th.ground; ctx.fillRect(0, 0, m.W, m.H);
    fn(ctx, m.t, m.W, m.H, m.th, M); postMessage({ done: m.t });
  } catch (err) { postMessage({ error: String(err && err.message || err) }); }
};
`;
