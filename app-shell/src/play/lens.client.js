// The lens: a person's own eye on a work (owner 12-23: "줌 인, 줌 아웃 ... 카메라 무빙 ... 자유도"). Added to every page tiffin plays, after
// the bridge (src/play/bridge.ts). The work is not asked for anything and is not changed: what it draws on is what is moved.
// Two ways to look, by what the work is:
//   orbit  a three.js work, seen through its own camera: turned round what it looks at, nearer, further, aside ({tiffin:'look'}, Camera.tsx);
//   flat   anything else drawn on a canvas: the canvas itself, larger and moved, never past its own edge.
// In Focus the wheel and two fingers zoom any canvas (flat) where the work has no zoom of its own, and what is pressed is still
// what is under the finger.
// Plain ES2020 in one function, no imports: it runs inside other people's pages.
(function() {
  var MOST = 4, focused = false, looking = null, owns = false;
  function say(m) { try { parent.postMessage(m, "*"); } catch (_) {} }

  // ---- three.js, met through the event it tells its own devtools: every renderer made says so, bundled or not.
  var shot = null, busy = false, drew = false;
  var tools = window.__THREE_DEVTOOLS__ || (window.__THREE_DEVTOOLS__ = new EventTarget());
  tools.addEventListener("observe", function(e) {
    var r = e.detail;
    if (!r || !r.isWebGLRenderer && !(r.domElement && r.render && r.capabilities)) return;
    var render = r.render;
    r.render = function(scene, cam) {
      if (busy || !sees(r, cam)) return render.apply(this, arguments);
      shot = { r: r, scene: scene, cam: cam, on: r.getRenderTarget() };
      drew = true;
      if (!looking) return render.apply(this, arguments);
      busy = true;
      var back = aim(cam);
      try { return render.apply(this, arguments); } finally { back(); busy = false; }
    };
  });
  // The work's own view: a perspective camera shaped as its canvas. A cube's six faces, a mirror and a shadow are not.
  function sees(r, cam) {
    if (!cam || !cam.isPerspectiveCamera || !r.domElement.height) return false;
    var a = r.domElement.width / r.domElement.height;
    return Math.abs(cam.aspect - a) < a * 0.03;
  }
  // What the camera looks at: the nearest thing by the middle of the picture that takes up a part of it, not all of it and not a
  // speck. Where there is none, or the glass is as wide as an eye, the camera stands inside a world and turns its own head.
  function reach(scene, cam) {
    var m = cam.matrixWorld.elements, at = [m[12], m[13], m[14]], fwd = [-m[8], -m[9], -m[10]], half = Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1), best = null;
    if (half >= 1) return { d: 0 };
    scene.traverseVisible(function(o) {
      var g = o.geometry;
      if (!g || !o.isMesh || o.isInstancedMesh || !g.attributes || !g.attributes.position) return;
      if (!g.boundingSphere) try { g.computeBoundingSphere(); } catch (_) { return; }
      var s = g.boundingSphere;
      if (!s || !(s.radius > 0) || !isFinite(s.radius)) return;
      var w = o.matrixWorld.elements, c = s.center, k = Math.max(Math.hypot(w[0], w[1], w[2]), Math.hypot(w[4], w[5], w[6]), Math.hypot(w[8], w[9], w[10])), R = s.radius * k;
      var v = [w[0] * c.x + w[4] * c.y + w[8] * c.z + w[12] - at[0], w[1] * c.x + w[5] * c.y + w[9] * c.z + w[13] - at[1], w[2] * c.x + w[6] * c.y + w[10] * c.z + w[14] - at[2]];
      var d = v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2], far = Math.hypot(v[0], v[1], v[2]), part = R / d / half;
      var miss = Math.max(0, Math.sqrt(Math.max(0, far * far - d * d)) - R) / d / half, cost = d * (1 + 8 * miss);
      if (d <= 0 || part < 0.03 || part > 1.6 || R > d * 0.7 || miss > 0.5 || best && best.cost <= cost) return;
      // Where it stands from the lens: how deep, how far to the right and up.
      best = { d: d, R: R, cost: cost, x: v[0] * m[0] + v[1] * m[1] + v[2] * m[2], y: v[0] * m[4] + v[1] * m[5] + v[2] * m[6] };
    });
    return best || { d: 0 };
  }
  function turn(v, k, a) {
    var c = Math.cos(a), s = Math.sin(a), d = (v[0] * k[0] + v[1] * k[1] + v[2] * k[2]) * (1 - c);
    return [v[0] * c + (k[1] * v[2] - k[2] * v[1]) * s + k[0] * d, v[1] * c + (k[2] * v[0] - k[0] * v[2]) * s + k[1] * d, v[2] * c + (k[0] * v[1] - k[1] * v[0]) * s + k[2] * d];
  }
  // The camera is set for this one drawing and put back: the work's own hold on it is never lost.
  function aim(cam) {
    cam.updateWorldMatrix(true, false);
    var W = cam.matrixWorld, V = cam.matrixWorldInverse, P = cam.projectionMatrix, I = cam.projectionMatrixInverse, all = [W, V, P, I].map(function(M) { return [M, M.clone()]; });
    var m = W.elements, k = looking, f = k.from || (k.from = reach(shot.scene, cam)), d = f.d;
    var right = [m[0], m[1], m[2]], up = [m[4], m[5], m[6]], back = [m[8], m[9], m[10]], y = [cam.up.x, cam.up.y, cam.up.z];
    var on = [12, 13, 14].map(function(n, i) { return m[n] + (d ? right[i] * f.x + up[i] * f.y - back[i] * d : 0); }), half = Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1), yaw = k.yaw, pitch = k.pitch;
    // Round a thing: from a little below level to nearly straight down, or as far as the work itself looks. The head: up and down as a neck goes.
    var tilt = Math.asin(Math.max(-1, Math.min(1, back[0] * y[0] + back[1] * y[1] + back[2] * y[2])));
    var to = Math.max(Math.min(tilt, d ? -0.05 : -1.4), Math.min(Math.max(tilt, 1.4), tilt + pitch));
    [right, up, back] = [right, up, back].map(function(v) { return turn(v, y, yaw); });
    up = turn(up, right, tilt - to);
    back = turn(back, right, tilt - to);
    // A long lens stands far off, behind walls and hills once it goes round: as it leaves its place it comes near and opens, the thing as large as before.
    var w = Math.min(1, Math.max(Math.abs(yaw), Math.abs(to - tilt), 1 - k.near) / 0.4), wide = half + (Math.max(half, 0.3) - half) * (d ? w * w * (3 - 2 * w) : 0);
    // Nearer until the thing would be walked into, and the rest of the way by the glass; it grows where it stands on the screen.
    var far = d * half / wide, stand = d ? Math.max(far / k.near, Math.min(far, f.R * 1.25)) : 0, glass = half / wide * (d ? k.near * stand / far : Math.max(0.6, k.near));
    var px = 2 * d * half / innerHeight / k.near;
    for (var i = 0; i < 3; i++) {
      m[i] = right[i]; m[4 + i] = up[i]; m[8 + i] = back[i];
      m[12 + i] = on[i] + (d ? back[i] * stand - right[i] * (f.x / k.near + k.x * px) - up[i] * (f.y / k.near - k.y * px) : 0);
    }
    V.copy(W).invert();
    P.elements[0] *= glass;
    P.elements[5] *= glass;
    // Come much nearer than the work stood, what it would not draw so near is drawn.
    if (d && stand < d * 0.5 && P.elements[11] === -1 && !cam.reversedDepth) {
      var near = Math.min(cam.near, stand * 0.05);
      P.elements[10] = -(cam.far + near) / (cam.far - near);
      P.elements[14] = -2 * cam.far * near / (cam.far - near);
    }
    I.copy(P).invert();
    var own = Object.prototype.hasOwnProperty.call(cam, "updateMatrixWorld") ? cam.updateMatrixWorld : null;
    cam.updateMatrixWorld = function() {};
    return function() {
      if (own) cam.updateMatrixWorld = own; else delete cam.updateMatrixWorld;
      all.forEach(function(x) { x[0].copy(x[1]); });
    };
  }

  // ---- The canvas the work is drawn on: the largest one seen, and those laid whole over it.
  var RECT = Element.prototype.getBoundingClientRect, films = [], goal = 1, flat = { z: 1, x: 0, y: 0 };
  function find() {
    if (flat.z !== 1) return films;
    var best = null, all = [].slice.call(document.querySelectorAll("canvas")).map(function(c) { return { c: c, b: RECT.call(c) }; });
    all.forEach(function(f) { if (f.b.width * f.b.height > innerWidth * innerHeight * 0.2 && (!best || f.b.width * f.b.height > best.b.width * best.b.height)) best = f; });
    films = best ? all.filter(function(f) { return Math.abs(f.b.width - best.b.width) < 2 && Math.abs(f.b.height - best.b.height) < 2 && Math.abs(f.b.left - best.b.left) < 2 && Math.abs(f.b.top - best.b.top) < 2; }) : [];
    return films;
  }
  function kindOf() {
    if (shot && shot.r.domElement.isConnected) return "orbit";
    // A page that is read (it scrolls, or hears the wheel) has its canvas behind the words: there is no picture to come near.
    return !owns && find().length && !scrolls(films[0].c) ? "flat" : null;
  }
  // The canvas from its middle, `z` times as large, never past its own edge.
  function lay(z, x, y) {
    var b = films[0].b, mx = (z - 1) * b.width / 2, my = (z - 1) * b.height / 2;
    flat = { z: z, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
    // In Focus a canvas that is not the whole screen keeps to its own window, clear of what the work wrote beside it.
    var cut = !looking && z > 1 ? "inset(" + [my - flat.y, mx + flat.x, my + flat.y, mx - flat.x].map(function(v) { return (v / z).toFixed(2) + "px"; }).join(" ") + ")" : "";
    films.forEach(function(f) {
      var s = f.c.style, own = f.own || (f.own = [s.scale, s.translate, s.transformOrigin, s.clipPath, Object.prototype.hasOwnProperty.call(f.c, "getBoundingClientRect")]);
      if (z === 1) { s.scale = own[0]; s.translate = own[1]; s.transformOrigin = own[2]; s.clipPath = own[3]; if (!own[4]) delete f.c.getBoundingClientRect; return; }
      s.scale = String(z); s.translate = flat.x + "px " + flat.y + "px"; s.transformOrigin = "50% 50%"; s.clipPath = cut || own[3];
      // The work goes on measuring the canvas it laid out.
      if (!own[4]) f.c.getBoundingClientRect = function() { return DOMRect.fromRect(f.b); };
    });
  }
  function rest() { goal = 1; if (films.length && flat.z !== 1) lay(1, 0, 0); }
  // Another shape of screen: the canvas is laid out anew.
  addEventListener("resize", function() { if (!looking) rest(); }, true);

  // What is pressed is what is under the finger: over the canvas, a press says where it is on the canvas as the work laid it out.
  var grounds = new WeakMap();
  function ground(t) {
    if (!t || t.nodeType !== 1) return !!t;
    if (films.some(function(f) { return f.c === t || t.contains(f.c); })) return true;
    if (!grounds.has(t)) { var b = RECT.call(t); grounds.set(t, b.width * b.height > innerWidth * innerHeight * 0.6); }
    return grounds.get(t);
  }
  var raw = {}, top = false;
  // A press that begins at the very top is the pull that leads out of Focus (the bridge's): it says where it really is.
  function starts(e, v) { if (/^(pointerdown|mousedown)$/.test(e.type)) top = v < 48; }
  addEventListener("pointerdown", function(e) { starts(e, raw.mclientY.call(e)); }, true);
  [[MouseEvent, ["clientX", "clientY", "x", "y", "pageX", "pageY"]], [window.Touch, ["clientX", "clientY", "pageX", "pageY"]]].forEach(function(k) {
    if (!k[0]) return;
    k[1].forEach(function(n) {
      var p = Object.getOwnPropertyDescriptor(k[0].prototype, n);
      if (!p || !p.get || !p.configurable) return;
      var wide = /x$/i.test(n);
      if (n === "clientX" || n === "clientY") raw[(k[0] === MouseEvent ? "m" : "t") + n] = p.get;
      Object.defineProperty(k[0].prototype, n, { configurable: true, enumerable: true, get: function() {
        var v = p.get.call(this);
        if (flat.z === 1) return v;
        if (!wide && k[0] === MouseEvent) starts(this, raw.mclientY.call(this));
        if (top || !ground(this.target)) return v;
        var b = films[0].b, c = wide ? b.left + b.width / 2 : b.top + b.height / 2, by = /^page/.test(n) ? (wide ? scrollX : scrollY) : 0;
        return c + (v - by - c - (wide ? flat.x : flat.y)) / flat.z + by;
      } });
    });
  });

  // ---- In Focus: the wheel, a trackpad's pinch and two fingers. A work that hears the wheel has a zoom of its own and keeps them;
  // a game keeps its fingers, for two on it are two thumbs.
  var ADD = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function(t) {
    if (t === "wheel" || t === "mousewheel" || t === "gesturestart" || t === "gesturechange") owns = true;
    return ADD.apply(this, arguments);
  };
  function free() { return focused && !looking && !owns && !window.onwheel && !document.onwheel && !document.pointerLockElement; }
  function scrolls(t) {
    for (var e = t; e && e.nodeType === 1; e = e.parentElement) {
      if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return true;
    }
    var d = document.scrollingElement;
    return !!d && d.scrollHeight > innerHeight + 1 && getComputedStyle(document.body).overflowY !== "hidden" && getComputedStyle(document.documentElement).overflowY !== "hidden";
  }
  function zoom(z, x, y, px, py) {
    z = Math.max(1, Math.min(MOST, z));
    var b = films[0].b, fx = x - b.left - b.width / 2, fy = y - b.top - b.height / 2, k = z / flat.z;
    lay(z < 1.001 ? 1 : z, fx - k * (fx - flat.x) + px, fy - k * (fy - flat.y) + py);
  }
  var eye = [0, 0], going = false;
  function glide() {
    var z = flat.z + (goal - flat.z) * 0.28, near = Math.abs(goal - z) < 0.004;
    if (!films.length) { going = false; return; }
    zoom(near ? goal : z, eye[0], eye[1], 0, 0);
    if (near) going = false; else requestAnimationFrame(glide);
  }
  ADD.call(window, "wheel", function(e) {
    if (e.defaultPrevented || !free() || scrolls(e.target) || !find().length || !ground(e.target)) return;
    e.preventDefault();
    if (!going) goal = flat.z;
    goal = Math.max(1, Math.min(MOST, goal * Math.exp(-e.deltaY * (e.deltaMode === 1 ? 16 : 1) * (e.ctrlKey ? 0.01 : 0.0016))));
    eye = [raw.mclientX.call(e), raw.mclientY.call(e)];
    if (!going) { going = true; requestAnimationFrame(glide); }
  }, { passive: false });
  var two = null;
  function pair(e) {
    var a = e.touches[0], b = e.touches[1], ax = raw.tclientX.call(a), ay = raw.tclientY.call(a), bx = raw.tclientX.call(b), by = raw.tclientY.call(b);
    return { x: (ax + bx) / 2, y: (ay + by) / 2, d: Math.max(1, Math.hypot(ax - bx, ay - by)) };
  }
  function played() { var m = document.querySelector('meta[name="tiffin-mode"]'); return !!m && m.getAttribute("content") === "play"; }
  ADD.call(window, "touchstart", function(e) {
    two = e.touches.length === 2 && free() && !played() && !scrolls(e.target) && find().length && ground(e.touches[0].target) && ground(e.touches[1].target) ? pair(e) : null;
    if (two) two.from = two.d;
  }, { passive: true, capture: true });
  ADD.call(window, "touchmove", function(e) {
    if (!two || e.touches.length !== 2) return;
    var n = pair(e);
    // The browser's own zoom would take the fingers from everyone; until they have parted or met a little they are the work's.
    if (e.cancelable) e.preventDefault();
    if (!two.on && Math.abs(n.d / two.from - 1) < 0.06) return;
    if (!two.on) { n.from = two.from; n.on = true; two = n; }
    e.stopImmediatePropagation();
    zoom(flat.z * n.d / two.d, n.x, n.y, n.x - two.x, n.y - two.y);
    goal = flat.z;
    n.from = two.from; n.on = true; two = n;
  }, { passive: false, capture: true });
  ["touchend", "touchcancel"].forEach(function(k) { ADD.call(window, k, function(e) { if (e.touches.length < 2) two = null; }, { passive: true, capture: true }); });
  // While they zoom, the work hears neither finger move.
  ADD.call(window, "pointermove", function(e) { if (two && two.on) e.stopImmediatePropagation(); }, true);

  // ---- The camera (Camera.tsx): told whole each time it moves. What the work wrote over its picture goes, as in a game's photo mode.
  ADD.call(window, "message", function(e) {
    var m = e.data;
    if (e.source !== parent || !m) return;
    if (m.tiffin === "inside") { focused = m.on === true; if (!focused) { eased(); rest(); } }
    else if (m.tiffin === "look") {
      if (m.on !== true) { eased(); rest(); draw(); return; }
      var kind = kindOf();
      if (!kind) return;
      if (!looking) { rest(); find(); looking = { from: from }; sheet(); (kind === "orbit" ? [shot.r.domElement] : films.map(function(f) { return f.c; })).forEach(function(c) { c.setAttribute("data-tf-film", ""); }); document.documentElement.setAttribute("data-tf-look", ""); }
      ["yaw", "pitch", "near", "x", "y"].forEach(function(k) { looking[k] = typeof m[k] === "number" && isFinite(m[k]) ? m[k] : k === "near" ? 1 : 0; });
      if (kind === "orbit") draw(); else lay(Math.max(1, looking.near), looking.x, looking.y);
    }
    if (m.tiffin === "inside" && focused || m.tiffin === "still" && m.on === true && !looking) tell();
  });
  function eased() {
    if (!looking) return;
    looking = null;
    document.documentElement.removeAttribute("data-tf-look");
    document.querySelectorAll("[data-tf-film]").forEach(function(c) { c.removeAttribute("data-tf-film"); });
  }
  // Held, a work draws only when asked (the bridge's `drawOnce`); one that draws only when something of its own moved is drawn for it.
  function draw() { drew = false; dispatchEvent(new CustomEvent("tiffindraw")); }
  ADD.call(window, "tiffindrew", function() { if (!drew && shot && !shot.on) shot.r.render(shot.scene, shot.cam); });
  function sheet() {
    if (document.getElementById("tf-look")) return;
    var s = document.createElement("style");
    s.id = "tf-look";
    s.textContent = "html[data-tf-look] body *{visibility:hidden!important;transition:none!important}html[data-tf-look] [data-tf-film]{visibility:visible!important}";
    (document.head || document.documentElement).appendChild(s);
  }
  // Which way this work can be looked at and how far, or none: the menu offers no camera where it would do nothing.
  var from = null;
  function tell() {
    var kind = kindOf(), m = { tiffin: "lens", kind: kind };
    if (kind === "flat") { m.w = films[0].b.width; m.h = films[0].b.height; m.least = 1; m.most = MOST; }
    if (kind === "orbit") {
      var cam = shot.cam, e = cam.matrixWorld.elements, tilt = Math.asin(Math.max(-1, Math.min(1, e[8] * cam.up.x + e[9] * cam.up.y + e[10] * cam.up.z)));
      from = reach(shot.scene, cam);
      m.kind = from.d ? "orbit" : "head";
      m.w = innerWidth; m.h = innerHeight; m.least = from.d ? 0.35 : 0.6; m.most = MOST;
      m.lo = Math.min(0, (from.d ? -0.05 : -1.4) - tilt); m.hi = Math.max(0, 1.4 - tilt);
    }
    say(m);
  }
  ADD.call(window, "load", function() { [600, 2500, 6000].forEach(function(ms) { setTimeout(function() { if (focused) tell(); }, ms); }); });
})();
