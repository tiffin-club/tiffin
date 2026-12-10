/*
 * The motion every page tiffin draws itself gets, without a model call (owner 12-09: a page the model writes had only
 * fake, obvious motion). It is plain code in the page: CSS tokens for what CSS animates, and `window.tiffinMotion`
 * for what the page drives from its own time t (src/play/bridge.ts: tiffinTime). Everything in it is a pure function
 * of t, so a page that holds, resumes or is scrubbed shows the same frame every time.
 *
 * Where the numbers come from. The structure is from the motion notes kept for this work: a hit is four phases
 * (anticipation, accelerating fall, impact, follow-through), anticipation holds 2 to 3 frames, the impact holds 1 to 2,
 * elements start 1 to 2 frames apart, amplitude dies out, and speed has contrast (fast start, slow stop). At 30
 * frames a second that is the .083 s, .05 s and .05 s below. The curves themselves (quartic ease-out, cubic ease-in,
 * back overshoot, a damped cosine for the spring) are the standard ones; the notes name no coefficients.
 */
export const MOTION_CSS = `
  :root { --ease-out: cubic-bezier(.16, 1, .3, 1); --ease-in: cubic-bezier(.5, 0, .9, .4); --ease-spring: cubic-bezier(.34, 1.56, .64, 1);
    --t-fast: 120ms; --t-base: 240ms; --t-slow: 450ms; --stagger: 50ms; }
  @keyframes rise { from { opacity: 0; transform: translateY(8px); } }
`;

export const MOTION_JS = `
window.tiffinMotion = (function () {
  var FRAME = 1 / 30;
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function span(t, start, dur) { return clamp((t - start) / dur, 0, 1); }
  var ease = {
    linear: function (p) { return p; },
    out: function (p) { return 1 - Math.pow(1 - p, 4); },
    inn: function (p) { return p * p * p; },
    both: function (p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; },
    back: function (p) { var c = 1.70158, q = p - 1; return 1 + (c + 1) * q * q * q + c * q * q; },
    spring: function (p) { return p >= 1 ? 1 : 1 - Math.exp(-6 * p) * Math.cos(11 * p); }
  };
  // A cubic-bezier curve as CSS writes it: bez(x1, y1, x2, y2) is a function of progress 0..1.
  function bez(x1, y1, x2, y2) {
    return function (p) {
      if (p <= 0) return 0; if (p >= 1) return 1;
      var lo = 0, hi = 1, u = p;
      for (var i = 0; i < 24; i++) { u = (lo + hi) / 2; var x = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u; if (x < p) lo = u; else hi = u; }
      return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
    };
  }
  // Keyframes in time: [[t, value, ease], ...], an ease being a name or four numbers for a bezier. Before the first and after the last it holds.
  function track(keys) {
    var fs = keys.map(function (k) { return Array.isArray(k[2]) ? bez(k[2][0], k[2][1], k[2][2], k[2][3]) : ease[k[2]] || ease.both; });
    return function (t) {
      if (t <= keys[0][0]) return keys[0][1];
      for (var i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
        var a = keys[i - 1], b = keys[i], f = fs[i];
        return a[1] + (b[1] - a[1]) * f(span(t, a[0], b[0] - a[0]));
      }
      return keys[keys.length - 1][1];
    };
  }
  // A hit at time 0: v is how far to the target (0 at rest, 1 on impact), squash is 1 on impact and dies out.
  function strike(t, o) {
    o = o || {};
    var pre = o.pre || 2.5 * FRAME, fall = o.fall || .2, hold = o.hold || 1.5 * FRAME, settle = o.settle || .6, lift = o.lift == null ? .08 : o.lift, over = o.over == null ? .12 : o.over;
    if (t < 0) return { v: 0, squash: 0, phase: 'rest' };
    if (t < pre) return { v: -lift * ease.out(t / pre), squash: 0, phase: 'anticipate' };
    if (t < pre + fall) return { v: -lift + (1 + lift) * ease.inn((t - pre) / fall), squash: 0, phase: 'fall' };
    if (t < pre + fall + hold) return { v: 1, squash: 1, phase: 'impact' };
    var p = span(t, pre + fall + hold, settle);
    return { v: 1 + over * Math.exp(-5 * p) * Math.sin(p * Math.PI * 4), squash: Math.exp(-8 * p), phase: 'settle' };
  }
  // Fades and lifts a list in, each one a step after the one before. By time, so it scrubs.
  function reveal(els, t, o) {
    o = o || {};
    var s = o.start || 0, step = o.step == null ? .05 : o.step, dur = o.dur || .6, rise = o.rise == null ? 10 : o.rise;
    for (var i = 0; i < els.length; i++) {
      var p = calm ? 1 : span(t, s + i * step, dur), e = ease.out(p);
      els[i].style.opacity = String(e);
      els[i].style.transform = p >= 1 ? '' : 'translateY(' + ((1 - e) * rise).toFixed(2) + 'px)';
    }
  }
  // A tap answers at once: it gives a little, and springs back past where it was.
  function press(el) {
    if (calm || !el.animate) return;
    el.addEventListener('pointerdown', function () { el.style.transition = 'transform 80ms cubic-bezier(.16, 1, .3, 1)'; el.style.transform = 'scale(.97)'; });
    function up() { el.style.transition = ''; el.style.transform = ''; el.animate([{ transform: 'scale(.97)' }, { transform: 'scale(1)' }], { duration: 280, easing: 'cubic-bezier(.34, 1.56, .64, 1)' }); }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  return { FRAME: FRAME, clamp: clamp, span: span, ease: ease, bez: bez, track: track, strike: strike, reveal: reveal, press: press };
})();
`;
