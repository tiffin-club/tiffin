/* tiffin-kit.js, v1: helpers a page may use and never has to. Everything is on window.tk (not window.tiffinKit: the app
   reads that name as "this page is 3D"), and nothing else is made global. They take their numbers as arguments, so one
   helper serves any subject, and none draws or lays anything out: the page keeps its own SVG, canvas, Three.js and layout.
   v1 only gains names and never changes what one does; a change that breaks goes to a new file name. A page that wants
   a later name can ask tk.has("name") first. */
(function () {
  "use strict";
  var raf = window.requestAnimationFrame.bind(window), now = function () { return performance.now() / 1000; };

  /* A spring, from rest. The value at time t of a mass on a spring let go at `from`, settling on `to`: a function of time
     alone, so a page drawn from t can be held, scrubbed and played backwards. k: stiffness (170), c: damping (18). */
  function at(t, o) {
    var k = o.k || 170, c = o.c == null ? 18 : o.c, m = o.m || 1, a = o.from || 0, b = o.to == null ? 1 : o.to;
    if (t <= 0) return a;
    var w = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m)), d = a - b, e;
    if (z < 1) { var wd = w * Math.sqrt(1 - z * z); e = Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t)); }
    else if (z === 1) e = (1 + w * t) * Math.exp(-w * t);
    else { var s = Math.sqrt(z * z - 1), r1 = -w * (z - s), r2 = -w * (z + s); e = (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1); }
    return b + d * e;
  }

  /* A live spring: tk.spring({from: 0, k: 170, c: 18}, function (v) { ... }).to(1). Moves toward `to` until it rests. */
  function spring(o, on) {
    o = o || {};
    var k = o.k || 170, c = o.c == null ? 18 : o.c, m = o.m || 1, x = o.from || 0, v = 0, goal = x, last = 0, id = 0;
    function tick() {
      var t = now(), dt = Math.min(t - last, 1 / 30), n = Math.ceil(dt * 240), h = dt / n;
      last = t;
      for (var i = 0; i < n; i++) { v += (-k * (x - goal) - c * v) / m * h; x += v * h; }
      if (Math.abs(x - goal) < 1e-3 && Math.abs(v) < 1e-3) { x = goal; v = 0; id = 0; } else id = raf(tick);
      if (on) on(x, v);
    }
    var s = {
      to: function (g) { goal = g; if (!id) { last = now(); id = raf(tick); } return s; },
      jump: function (g) { goal = x = g; v = 0; if (on) on(x, 0); return s; },
      get value() { return x; }
    };
    return s;
  }
  spring.at = at;

  /* A flipping element: <div class="tk-flip"><div class="tk-front">..</div><div class="tk-back">..</div></div>.
     tk.flip(el, to, {k, c}) turns it over (to: true or false, or leave out to switch) on a spring with that stiffness (120)
     and damping (14); the axis is --tk-flip-axis in the CSS. An element with data-tk-flip turns on a tap. It returns
     whether the back faces now. */
  function flip(el, to, o) {
    o = o || {};
    var s = el._tk || (el._tk = { on: false, sp: spring({ k: o.k || 120, c: o.c == null ? 14 : o.c }, function (a) { el.style.setProperty("--tk-a", a + "deg"); el.dataset.tkSide = a > 90 ? "back" : "front"; }) });
    s.on = to == null ? !s.on : !!to;
    s.sp.to(s.on ? 180 : 0);
    return s.on;
  }
  document.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest("[data-tk-flip]");
    if (el) flip(el);
  });

  /* The page's clock: tk.scrub(12, function (t) { draw(t) }) draws at t seconds, 0 to dur, and keeps the app's time
     (window.tiffinTime) and its hold, resume and seek events, so the front can be held, scrubbed and turned. At the end
     the body takes the class "turned". o.rate speeds the clock up or slows it (1), o.paused starts it held. It returns
     { seek(t), hold(), play(), t }. */
  function scrub(dur, draw, o) {
    o = o || {};
    var t = 0, held = !!o.paused, last = now(), id = 0, api;
    function put(x) {
      t = Math.max(0, Math.min(x, dur));
      document.body.classList.toggle("turned", x >= dur);
      draw(t);
      if (window.tiffinTime) window.tiffinTime(t, dur);
    }
    function frame() {
      id = 0;
      var n = now(), dt = (n - last) * (o.rate || 1); last = n;
      if (!held && t < dur) put(t + dt);
      if (!held && t < dur) id = raf(frame);
    }
    function go() { last = now(); if (!id) id = raf(frame); }
    api = {
      seek: function (x) { put(x); if (!held) go(); },
      hold: function () { held = true; },
      play: function () { held = false; if (t >= dur) t = 0; go(); },
      get t() { return t; }
    };
    window.addEventListener("tiffinhold", function () { held = true; });
    window.addEventListener("tiffinresume", function (e) { held = false; put(e.detail && e.detail.t != null ? e.detail.t : t); go(); });
    window.addEventListener("tiffinseek", function (e) { api.seek(e.detail.t); });
    put(0);
    if (!held) go();
    return api;
  }

  var names = { spring: 1, flip: 1, scrub: 1, has: 1, version: 1 };
  window.tk = { version: 1, has: function (n) { return n in names; }, spring: spring, flip: flip, scrub: scrub };
})();
