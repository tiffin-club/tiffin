/*
 * HTML-in-Canvas where the browser has none of it (src/play/canvas.ts). The readable source; built into canvas.gen.ts.
 *
 * Shape of it:
 *   - A drawable canvas (<canvas layoutsubtree> or content="drawable") keeps its element, so WebGL and the page's
 *     references stay. Its children move to a layer laid exactly over it: invisible (opacity 0) but laid out and hit,
 *     with the canvas's touch-action and cursor. Listeners the page puts on the canvas are put on the layer too, so a
 *     press on a child reaches them with the child as its target, as it does natively.
 *   - updateElementGeometry(el, {canvasTransform}) gives el a CSS matrix3d, so the pointer finds it where it is drawn.
 *   - A change inside a drawable (a mutation, an input, focus, hover, a font or image load, a resize, an animation)
 *     and requestPaint() bring a 'paint' event in the next frame, naming the drawables in changedElements. In that
 *     frame each changed drawable is measured with its transform cleared and kept as a display list in its own pixels.
 *   - texElementImage2D / texElementSubImage2D / drawElementImage / drawElement / copyElementImageToTexture replay that
 *     list into a 2D canvas at the size asked for, then hand it to the context the page drew with.
 * The painter reads computed styles and layout: backgrounds and gradients, radii, borders, box-shadows, outlines, text
 * by word (Range rects, text-transform, letter-spacing), inline SVG as Path2D in its own CTM, SVG text by its char
 * extents, input values and the caret, range sliders as the page styles them, images, and absolutely placed
 * ::before/::after boxes. No foreignObject: WebKit taints a canvas for it, and it is asynchronous.
 */
(function () {
  'use strict';
  var W = window, D = document, C = W.HTMLCanvasElement;
  if (!C || !W.CanvasRenderingContext2D) return;
  var CP = C.prototype, D2 = CanvasRenderingContext2D.prototype;
  var GL = [W.WebGLRenderingContext, W.WebGL2RenderingContext].filter(Boolean).map(function (k) { return k.prototype; });
  var GQ = W.GPUQueue && W.GPUQueue.prototype;
  var has = function (p, names) { return !!p && names.some(function (n) { return n in p; }); };
  if (has(CP, ['layoutSubtree', 'requestPaint', 'onpaint', 'updateElementGeometry', 'getElementImageDefaultSize'])
    || GL.some(function (p) { return has(p, ['texElementImage2D', 'texElementSubImage2D']); })
    || has(D2, ['drawElementImage', 'drawElement']) || has(GQ, ['copyElementImageToTexture', 'drawElementImageToTexture'])) return;

  var add = function (t, type, fn, o) { return EventTarget.prototype.addEventListener.call(t, type, fn, o); };
  var remove = function (t, type, fn, o) { return EventTarget.prototype.removeEventListener.call(t, type, fn, o); };
  var num = function (v) { var n = parseFloat(v); return isFinite(n) ? n : 0; };
  var def = function (o, k, v) { Object.defineProperty(o, k, { configurable: true, writable: true, value: v }); };
  var capOf = function (o) { return typeof o === 'boolean' ? o : !!(o && o.capture); };
  var CSSS = D.createElement('style');
  CSSS.textContent = ':where([data-tiffin-canvas])>*{pointer-events:auto}';

  // Safari rejects the device-pixel box and says no size for it: a page that asks for it is answered with the content
  // box, its size told in device pixels (Swarm stopped at reading it, 12-23).
  var RO = W.ResizeObserver;
  if (RO) {
    var observe = RO.prototype.observe;
    RO.prototype.observe = function (t, o) {
      try { return observe.call(this, t, o); } catch (e) {
        if (o && o.box === 'device-pixel-content-box') return observe.call(this, t, Object.assign({}, o, { box: 'content-box' }));
        throw e;
      }
    };
    var EP = W.ResizeObserverEntry && W.ResizeObserverEntry.prototype;
    if (EP && !('devicePixelContentBoxSize' in EP)) Object.defineProperty(EP, 'devicePixelContentBoxSize', {
      configurable: true,
      get: function () {
        var dpr = W.devicePixelRatio || 1;
        return [].concat(this.contentBoxSize).map(function (b) { return { inlineSize: Math.round(b.inlineSize * dpr), blockSize: Math.round(b.blockSize * dpr) }; });
      }
    });
  }

  // ------------------------------------------------------------------ the canvases and their layers
  var states = [], byCanvas = new WeakMap(), byLayer = new WeakMap(), own = new WeakMap(), gen = 0;
  var drawableCanvas = function (c) { return c.hasAttribute('layoutsubtree') || /^drawable$/i.test(c.getAttribute('content') || ''); };

  function adopt(c) {
    var s = byCanvas.get(c);
    if (s || !c.isConnected || !c.parentNode) return s || null;
    var layer = D.createElement('div');
    layer.setAttribute('data-tiffin-canvas', '');
    if (!CSSS.isConnected) (D.head || D.documentElement).appendChild(CSSS);
    c.parentNode.insertBefore(layer, c.nextSibling);
    s = { canvas: c, layer: layer, dirty: new Set(), want: false, anim: new Set(), lists: new WeakMap() };
    byCanvas.set(c, s); byLayer.set(layer, s); states.push(s);
    while (c.firstChild) layer.appendChild(c.firstChild);
    new MutationObserver(function () { while (c.firstChild) layer.appendChild(c.firstChild); place(s); dirtyAll(s); }).observe(c, { childList: true });
    new MutationObserver(function () { place(s); }).observe(c, { attributes: true, attributeFilter: ['style', 'class', 'width', 'height', 'hidden'] });
    new MutationObserver(function (rs) {
      for (var i = 0; i < rs.length; i++) {
        var r = rs[i];
        if (r.type === 'attributes' && r.attributeName === 'style' && own.get(r.target) === r.target.getAttribute('style')) continue;
        gen++; mark(s, r.target);
        if (r.type === 'childList') for (var j = 0; j < r.addedNodes.length; j++) if (r.addedNodes[j].nodeType === 1) watch(s, r.addedNodes[j]);
      }
    }).observe(layer, { subtree: true, childList: true, attributes: true, characterData: true });
    // Measuring clears a transform for a moment, and the browser says the still pointer is over the same element again:
    // that is no news, or every paint would bring the next (12-23, 60 a second under a resting pointer).
    var over = null;
    var hit = function (e) {
      if (e.type === 'pointerover') { if (e.target === over) return; over = e.target; } else if (e.type === 'pointerout') over = null;
      mark(s, e.target); if (e.relatedTarget) mark(s, e.relatedTarget); if (e.type !== 'pointerover' && e.type !== 'pointerout') blinkOn();
    };
    ['input', 'change', 'focusin', 'focusout', 'pointerover', 'pointerout', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'select', 'load', 'scroll'].forEach(function (t) { add(layer, t, hit, { capture: true, passive: true }); });
    if (W.ResizeObserver) s.ro = new RO(function (en) { gen++; en.forEach(function (e) { mark(s, e.target); }); place(s); });
    if (s.ro) observe.call(s.ro, c);
    forward(s);
    place(s); watch(s, layer); dirtyAll(s); blinkOn();
    return s;
  }
  function watch(s, el) {
    if (!s.ro) return;
    if (el !== s.layer && el.parentNode === s.layer || el.hasAttribute('drawable')) observe.call(s.ro, el);
    var d = el.querySelectorAll('[drawable]');
    for (var i = 0; i < d.length; i++) observe.call(s.ro, d[i]);
  }
  function canvasOf(el) {
    for (var n = el; n; n = n.parentNode) { var s = byLayer.get(n); if (s) return s; if (n.localName === 'canvas' && drawableCanvas(n)) return adopt(n); }
    return null;
  }
  /** The drawable an element belongs to: its nearest [drawable], or the layer's child it is in. */
  function rootOf(s, node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || el === s.layer || !s.layer.contains(el)) return null;
    var d = el.closest('[drawable]');
    if (d && s.layer.contains(d)) return d;
    while (el.parentElement !== s.layer) el = el.parentElement;
    return el;
  }
  function mark(s, node) { var r = rootOf(s, node); if (r) { s.dirty.add(r); s.anim.add(r); schedule(); } }
  function roots(s) {
    var out = Array.prototype.slice.call(s.layer.children), d = s.layer.querySelectorAll('[drawable]');
    for (var i = 0; i < d.length; i++) if (out.indexOf(d[i]) < 0) out.push(d[i]);
    return out;
  }
  // The caret of a focused field blinks, and natively every blink is a paint of its drawable: a page that waits for paints
  // goes on by them. Here a blink marks that one element, every 530 ms, only while a field inside a layer holds the focus
  // of a focused document with a collapsed selection; typing or moving shows it solid again. No field, no timer.
  var blinkT = 0, blinkOff = false;
  function caretAt() {
    var a = D.activeElement;
    if (!a || !(a.localName === 'textarea' || a.localName === 'input' && /^(text|search|url|tel|email|password|number|)$/.test(a.type || '')) || !D.hasFocus()) return null;
    try { if (a.selectionStart !== a.selectionEnd) return null; } catch (e) { /* a field without a selection */ }
    for (var i = 0; i < states.length; i++) if (states[i].layer.contains(a)) return states[i];
    return null;
  }
  function blink() {
    var s = caretAt();
    if (!s) { clearInterval(blinkT); blinkT = 0; blinkOff = false; return; }
    if (D.hidden) return;
    blinkOff = !blinkOff; mark(s, D.activeElement);
  }
  function blinkOn() { blinkOff = false; if (!blinkT && caretAt()) blinkT = setInterval(blink, 530); }
  function dirtyAll(s) { roots(s).forEach(function (r) { s.dirty.add(r); }); gen++; schedule(); }

  /** The layer over the canvas: its content box, in the same place, above it. */
  function place(s) {
    var c = s.canvas, L = s.layer.style, cs = getComputedStyle(c);
    if (!c.isConnected) return;
    var fixed = cs.position === 'fixed', pl = num(cs.paddingLeft), pt = num(cs.paddingTop);
    var w = Math.max(0, c.clientWidth - pl - num(cs.paddingRight)), h = Math.max(0, c.clientHeight - pt - num(cs.paddingBottom));
    var x, y;
    if (fixed) { var r = c.getBoundingClientRect(); x = r.left + c.clientLeft + pl; y = r.top + c.clientTop + pt; }
    else { x = c.offsetLeft + c.clientLeft + pl; y = c.offsetTop + c.clientTop + pt; }
    var css = 'position:' + (fixed ? 'fixed' : 'absolute') + ';left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;margin:0;padding:0;border:0;'
      + 'opacity:0;overflow:hidden;pointer-events:none;box-sizing:content-box;transform:none;display:' + (cs.display === 'none' ? 'none' : 'block') + ';'
      + 'z-index:' + cs.zIndex + ';touch-action:' + cs.touchAction + ';cursor:' + cs.cursor + ';' + (cs.visibility === 'hidden' ? 'visibility:hidden;' : '');
    if (s.css !== css) { s.css = css; s.layer.setAttribute('style', css); own.set(s.layer, css); }
  }

  // Listeners on the canvas also hear what happens on its children, which now live in the layer.
  var HANDLERS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerover', 'pointerout', 'mousedown', 'mousemove', 'mouseup', 'mouseover', 'mouseout',
    'click', 'dblclick', 'contextmenu', 'wheel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'keydown', 'keyup', 'input', 'change', 'dragstart', 'drop'];
  // Kept for every canvas from its first listener, so a canvas adopted later still forwards them.
  var kept = new WeakMap(), edge = function (type) { return /^(pointer|mouse)(enter|leave)$/.test(type); };
  var through = function (c, type, fn) {
    return function (e) {
      var s = byCanvas.get(c);
      // Leaving the canvas for one of its own children is not leaving it.
      if (s && edge(type) && e.relatedTarget && s.layer.contains(e.relatedTarget)) return;
      return typeof fn === 'function' ? fn.call(c, e) : fn && fn.handleEvent && fn.handleEvent(e);
    };
  };
  var find = function (list, type, fn, cap) { for (var i = 0; i < list.length; i++) if (list[i].type === type && list[i].fn === fn && list[i].cap === cap) return i; return -1; };
  def(CP, 'addEventListener', function (type, fn, o) {
    if (!fn || type === 'paint') return add(this, type, fn, o);
    var list = kept.get(this), cap = capOf(o);
    if (!list) kept.set(this, list = []);
    if (find(list, type, fn, cap) >= 0) return;
    var k = { type: type, fn: fn, cap: cap, o: o, w: through(this, type, fn) };
    list.push(k);
    // Enter and leave do not bubble: the canvas hears its own, but not for a move onto one of its children.
    if (edge(type)) return add(this, type, k.w, o);
    add(this, type, fn, o);
    var s = byCanvas.get(this);
    if (s) add(s.layer, type, k.w, o);
  });
  def(CP, 'removeEventListener', function (type, fn, o) {
    var list = kept.get(this) || [], i = find(list, type, fn, capOf(o)), s = byCanvas.get(this);
    if (i >= 0) { var k = list[i]; list.splice(i, 1); if (edge(type)) remove(this, type, k.w, o); else if (s) remove(s.layer, type, k.w, o); }
    remove(this, type, fn, o);
  });
  function forward(s) {
    var c = s.canvas;
    (kept.get(c) || []).forEach(function (k) { if (!edge(k.type)) add(s.layer, k.type, k.w, k.o); });
    HANDLERS.forEach(function (t) { add(s.layer, t, function (e) { var h = c['on' + t]; if (typeof h === 'function') return h.call(c, e); }); });
  }

  // ------------------------------------------------------------------ the frame: measure what changed, then say so
  var scheduled = false;
  function schedule() { if (!scheduled) { scheduled = true; requestAnimationFrame(tick); } }
  function tick() {
    scheduled = false;
    states.forEach(function (s) {
      if (!s.canvas.isConnected) return;
      place(s);
      // Something still moving inside (a transition, an animation) is drawn again next frame.
      s.anim.forEach(function (r) {
        var on = false;
        try { on = r.getAnimations({ subtree: true }).some(function (a) { return a.playState === 'running'; }); } catch (e) { /* none */ }
        if (on) s.dirty.add(r); else if (!s.dirty.has(r)) s.anim.delete(r);
      });
      if (!s.dirty.size && !s.want) return;
      var changed = []; s.dirty.forEach(function (r) { if (r.isConnected && s.layer.contains(r)) changed.push(r); });
      s.dirty.clear(); s.want = false;
      recordAll(s, changed);
      var ev = new Event('paint');
      Object.defineProperty(ev, 'changedElements', { value: changed });
      s.canvas.dispatchEvent(ev);
      if (s.anim.size) schedule();
    });
  }
  if (D.fonts && D.fonts.addEventListener) D.fonts.addEventListener('loadingdone', function () { states.forEach(dirtyAll); });

  // ------------------------------------------------------------------ the API
  Object.defineProperty(CP, 'layoutSubtree', { configurable: true, get: function () { return this.hasAttribute('layoutsubtree'); }, set: function (v) { this.toggleAttribute('layoutsubtree', !!v); } });
  Object.defineProperty(CP, 'content', { configurable: true, get: function () { return this.getAttribute('content') || ''; }, set: function (v) { this.setAttribute('content', String(v)); } });
  var onpaint = new WeakMap();
  Object.defineProperty(CP, 'onpaint', {
    configurable: true,
    get: function () { var h = onpaint.get(this); return h ? h.fn : null; },
    set: function (f) {
      var h = onpaint.get(this), me = this;
      if (h) remove(this, 'paint', h.w);
      if (typeof f !== 'function') { onpaint.delete(this); return; }
      h = { fn: f, w: function (e) { return f.call(me, e); } };
      onpaint.set(this, h); add(this, 'paint', h.w);
    }
  });
  def(CP, 'requestPaint', function () { var s = adopt(this); if (s) { s.want = true; schedule(); } });
  def(CP, 'getElementImageDefaultSize', function (el) {
    canvasOf(el);
    var dpr = W.devicePixelRatio || 1;
    return { width: Math.max(1, Math.round(el.offsetWidth * dpr)), height: Math.max(1, Math.round(el.offsetHeight * dpr)) };
  });
  // The element is drawn at `canvasTransform`: element pixels to canvas pixels. As CSS, from its own place in the layer.
  var offsets = new WeakMap();
  function offsetIn(el, layer) {
    var k = offsets.get(el);
    if (k && k.gen === gen) return k;
    var x = 0, y = 0, n = el;
    while (n && n !== layer) { x += n.offsetLeft; y += n.offsetTop; var p = n.offsetParent; if (p && p !== layer) { x += p.clientLeft; y += p.clientTop; } n = p; }
    k = { x: x, y: y, gen: gen }; offsets.set(el, k);
    return k;
  }
  var matrix = function (m) { return m instanceof DOMMatrixReadOnly ? m : Array.isArray(m) || (m && m.length) ? new DOMMatrix(Array.prototype.slice.call(m)) : new DOMMatrix(m || undefined); };
  def(CP, 'updateElementGeometry', function (el, opts) {
    var s = adopt(this) || canvasOf(el);
    if (!s || !el || !opts || !opts.canvasTransform) return;
    var m = matrix(opts.canvasTransform), o = offsetIn(el, s.layer), a = m.toFloat64Array();
    for (var c = 0; c < 4; c++) { a[c * 4] -= o.x * a[c * 4 + 3]; a[c * 4 + 1] -= o.y * a[c * 4 + 3]; }
    el.style.transformOrigin = '0 0';
    el.style.transform = 'matrix3d(' + Array.prototype.map.call(a, function (v) { return +v.toFixed(6); }).join(',') + ')';
    own.set(el, el.getAttribute('style'));
  });

  // ------------------------------------------------------------------ uploads: a list, replayed at the size asked for
  var scratch = D.createElement('canvas'), sctx = scratch.getContext('2d');
  function sizeOf(el) { var dpr = W.devicePixelRatio || 1; return [Math.max(1, Math.round(el.offsetWidth * dpr)), Math.max(1, Math.round(el.offsetHeight * dpr))]; }
  function render(el, w, h) {
    var s = canvasOf(el);
    var lists = s ? s.lists : loose, rec = lists.get(el);
    if (!rec || rec.gen !== gen || (s && s.dirty.has(el))) { recordAll(s, [el]); rec = lists.get(el); }
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    if (scratch.width !== w || scratch.height !== h) { scratch.width = w; scratch.height = h; } else sctx.clearRect(0, 0, w, h);
    if (!rec || !rec.w || !rec.h) return scratch;
    var kx = w / rec.w, ky = h / rec.h;
    sctx.save();
    for (var i = 0; i < rec.ops.length; i++) rec.ops[i](sctx, kx, ky);
    sctx.restore();
    return scratch;
  }
  var loose = new WeakMap();
  function elementIn(args) { for (var i = 0; i < args.length; i++) if (args[i] instanceof Element) return i; return -1; }
  GL.forEach(function (P) {
    def(P, 'texElementImage2D', function () {
      var i = elementIn(arguments), el = arguments[i], z = sizeOf(el), cv = render(el, z[0], z[1]);
      if (i >= 5) return this.texImage2D(arguments[0], arguments[1], arguments[2], arguments[3], arguments[4], cv);
      return this.texImage2D(arguments[0], 0, i === 2 ? arguments[1] : this.RGBA, this.RGBA, this.UNSIGNED_BYTE, cv);
    });
    def(P, 'texElementSubImage2D', function () {
      var i = elementIn(arguments), el = arguments[i], o = arguments[i + 1] || {}, z = sizeOf(el);
      var cv = render(el, o.width || z[0], o.height || z[1]), a = arguments;
      return this.texSubImage2D(a[0], a[1] || 0, a[2] || 0, a[3] || 0, i >= 6 ? a[4] : this.RGBA, i >= 6 ? a[5] : this.UNSIGNED_BYTE, cv);
    });
  });
  // As natively: without a size the element is drawn at its CSS size in the canvas's own pixels (canvas.width over its CSS
  // width), through the context's transform; the picture is made at the pixels it will cover.
  function draw2d(el, a) {
    var cv0 = this.canvas, gx = cv0 && cv0.clientWidth ? cv0.width / cv0.clientWidth : 1, gy = cv0 && cv0.clientHeight ? cv0.height / cv0.clientHeight : gx;
    var t = this.getTransform ? this.getTransform() : { a: 1, b: 0, c: 0, d: 1 }, k = Math.max(Math.hypot(t.a, t.b), Math.hypot(t.c, t.d)) || 1;
    var cw = el.offsetWidth * gx, ch = el.offsetHeight * gy, cv;
    if (a.length >= 9) { cv = render(el, cw * k, ch * k); this.drawImage(cv, a[1] * k, a[2] * k, a[3] * k, a[4] * k, a[5], a[6], a[7], a[8]); return; }
    var dw = a.length >= 5 ? a[3] : cw, dh = a.length >= 5 ? a[4] : ch;
    cv = render(el, dw * k, dh * k);
    this.drawImage(cv, a[1] || 0, a[2] || 0, dw, dh);
  }
  def(D2, 'drawElementImage', function () { return draw2d.call(this, arguments[0], arguments); });
  def(D2, 'drawElement', function () { return draw2d.call(this, arguments[0], arguments); });
  if (GQ && GQ.copyExternalImageToTexture) {
    var gpu = function () {
      var a = arguments, el = null, dest = null, size = null;
      for (var i = 0; i < a.length; i++) {
        if (a[i] instanceof Element) el = a[i]; else if (a[i] && a[i].source instanceof Element) el = a[i].source;
        else if (a[i] && a[i].texture) dest = a[i]; else if (a[i] && (Array.isArray(a[i]) || a[i].width)) size = a[i];
      }
      if (!el || !dest) throw new TypeError('copyElementImageToTexture: an element and a destination');
      var w = size ? size.width || size[0] : dest.texture.width, h = size ? size.height || size[1] : dest.texture.height;
      this.copyExternalImageToTexture({ source: render(el, w, h) }, dest, [w, h]);
    };
    def(GQ, 'copyElementImageToTexture', gpu); def(GQ, 'drawElementImageToTexture', gpu);
  }

  // ------------------------------------------------------------------ recording
  /** Measures each drawable with its transform cleared (and transitions held, so nothing animates back), all at once. */
  function recordAll(s, els) {
    var held = hold(els.filter(function (el) { return getComputedStyle(el).transform !== 'none'; })), lists = s ? s.lists : loose;
    try {
      els.forEach(function (el) { try { lists.set(el, record(el)); } catch (e) { lists.set(el, { ops: [], w: 0, h: 0, gen: gen }); } });
    } finally { release(held); }
  }
  // An element measured as laid out: its transform cleared, and its transitions held so that putting it back is not animated.
  function hold(els) {
    return els.map(function (el) {
      var h = [el, el.getAttribute('style')];
      el.style.setProperty('transition', 'none', 'important'); el.style.setProperty('transform', 'none', 'important');
      return h;
    });
  }
  function release(held) {
    if (!held.length) return;
    held.forEach(function (h) { h[0].setAttribute('style', (h[1] || '') + ';transition:none !important'); });
    void held[0][0].offsetWidth;   // the transform is back while transitions are still held
    held.forEach(function (h) { if (h[1] === null) h[0].removeAttribute('style'); else h[0].setAttribute('style', h[1]); own.set(h[0], h[1]); });
  }

  var FAR = 20000, BIG = 1e5;
  function record(root) {
    var rr = root.getBoundingClientRect(), ops = [];
    var R = { ox: rr.left, oy: rr.top, ops: ops, m: [1, 0, 0, 1, 0, 0], root: root };
    paintElement(R, root, getComputedStyle(root), 1);
    return { ops: ops, w: rr.width, h: rr.height, gen: gen };
  }
  // An op sets its own transform: scale to the output, then the matrix it was recorded under.
  function at(ctx, kx, ky, m) { ctx.setTransform(kx * m[0], ky * m[1], kx * m[2], ky * m[3], kx * m[4], ky * m[5]); }
  function op(R, fn) { var m = R.m.slice(); R.ops.push(function (ctx, kx, ky) { at(ctx, kx, ky, m); fn(ctx, (kx + ky) / 2 * Math.hypot(m[0], m[1])); }); }
  var mul = function (a, b) { return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]; };

  // Rounded rectangles with CSS's elliptical radii, scaled down where they would overlap.
  function radii(get, w, h) {
    var r = ['top-left', 'top-right', 'bottom-right', 'bottom-left'].map(function (k) {
      var v = (get('border-' + k + '-radius') || '0').split(/\s+/), f = function (t, l) { return /%$/.test(t) ? num(t) / 100 * l : num(t); };
      return [f(v[0], w), f(v[1] === undefined ? v[0] : v[1], h)];
    });
    var k = Math.min(1, w / (r[0][0] + r[1][0] || 1), w / (r[3][0] + r[2][0] || 1), h / (r[0][1] + r[3][1] || 1), h / (r[1][1] + r[2][1] || 1));
    return r.map(function (p) { return [p[0] * k, p[1] * k]; });
  }
  var shrink = function (r, t, ri, b, l) { return [[r[0][0] - l, r[0][1] - t], [r[1][0] - ri, r[1][1] - t], [r[2][0] - ri, r[2][1] - b], [r[3][0] - l, r[3][1] - b]].map(function (p) { return [Math.max(0, p[0]), Math.max(0, p[1])]; }); };
  var grow = function (r, d) { return r.map(function (p) { return p[0] || p[1] ? [Math.max(0, p[0] + d), Math.max(0, p[1] + d)] : [0, 0]; }); };
  function rrect(p, x, y, w, h, r) {
    var K = 0.4477;
    if (w <= 0 || h <= 0) return;
    if (!r || r.every(function (q) { return !q[0] && !q[1]; })) { p.rect(x, y, w, h); return; }
    p.moveTo(x + r[0][0], y);
    p.lineTo(x + w - r[1][0], y); p.bezierCurveTo(x + w - r[1][0] * K, y, x + w, y + r[1][1] * K, x + w, y + r[1][1]);
    p.lineTo(x + w, y + h - r[2][1]); p.bezierCurveTo(x + w, y + h - r[2][1] * K, x + w - r[2][0] * K, y + h, x + w - r[2][0], y + h);
    p.lineTo(x + r[3][0], y + h); p.bezierCurveTo(x + r[3][0] * K, y + h, x, y + h - r[3][1] * K, x, y + h - r[3][1]);
    p.lineTo(x, y + r[0][1]); p.bezierCurveTo(x, y + r[0][1] * K, x + r[0][0] * K, y, x + r[0][0], y);
    p.closePath();
  }
  var rrPath = function (x, y, w, h, r) { var p = new Path2D(); rrect(p, x, y, w, h, r); return p; };

  // Comma lists and space lists that keep what is inside parentheses together.
  function split(v, sep) {
    var out = [], depth = 0, cur = '';
    for (var i = 0; i < v.length; i++) {
      var ch = v[i];
      if (ch === '(') depth++; else if (ch === ')') depth--;
      if (depth === 0 && (sep === ' ' ? /\s/.test(ch) : ch === sep)) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  var isLen = function (t) { return /^-?[\d.]+(px|em|rem|%)?$/.test(t) || t === '0'; };
  function shadows(v, fs) {
    if (!v || v === 'none') return [];
    return split(v, ',').map(function (one) {
      var t = split(one, ' '), s = { inset: false, l: [], color: 'rgba(0,0,0,.3)' };
      t.forEach(function (x) { if (x === 'inset') s.inset = true; else if (isLen(x)) s.l.push(/em$/.test(x) ? num(x) * fs : num(x)); else s.color = x; });
      return { inset: s.inset, x: s.l[0] || 0, y: s.l[1] || 0, blur: s.l[2] || 0, spread: s.l[3] || 0, color: s.color };
    });
  }
  function shadowFill(ctx, path, rule, color, blur, dx, dy, k) {
    if (!blur) { ctx.translate(dx, dy); ctx.fillStyle = color; ctx.fill(path, rule); return; }
    var t = ctx.getTransform();
    ctx.shadowColor = color; ctx.shadowBlur = blur * k;
    ctx.shadowOffsetX = t.a * dx + t.c * dy - FAR; ctx.shadowOffsetY = t.b * dx + t.d * dy;
    ctx.setTransform(t.a, t.b, t.c, t.d, t.e + FAR, t.f);
    ctx.fillStyle = '#000'; ctx.fill(path, rule);
  }

  // Backgrounds: colours, linear and radial gradients, and images by url.
  function gradient(ctx, g, x, y, w, h) {
    var m = /^(repeating-)?(linear|radial)-gradient\((.*)\)$/i.exec(g.trim());
    if (!m) return null;
    var parts = split(m[3], ','), first = parts[0], gr;
    if (m[2] === 'linear') {
      var ang = 180;
      if (/^to /.test(first)) {
        var d = first.slice(3);
        ang = /top/.test(d) ? (/left/.test(d) ? 315 : /right/.test(d) ? 45 : 0) : /bottom/.test(d) ? (/left/.test(d) ? 225 : /right/.test(d) ? 135 : 180) : /left/.test(d) ? 270 : 90;
        parts.shift();
      } else if (/^-?[\d.]+(deg|turn|rad|grad)$/.test(first)) {
        ang = /turn$/.test(first) ? num(first) * 360 : /rad$/.test(first) ? num(first) * 180 / Math.PI : /grad$/.test(first) ? num(first) * 0.9 : num(first); parts.shift();
      }
      var a = ang * Math.PI / 180, sx = Math.sin(a), sy = -Math.cos(a), L = Math.abs(w * sx) + Math.abs(h * sy), cx = x + w / 2, cy = y + h / 2;
      gr = ctx.createLinearGradient(cx - sx * L / 2, cy - sy * L / 2, cx + sx * L / 2, cy + sy * L / 2);
      stops(gr, parts, L);
      return gr;
    }
    var px = 0.5, py = 0.5, circle = /circle/.test(first), shaped = /circle|ellipse|closest|farthest|\bat\b|px|%/.test(first) && !/^(rgb|hsl|#|[a-z]+\s+[\d.]+%$)/.test(first);
    if (shaped) {
      var atm = /at\s+(\S+)(?:\s+(\S+))?/.exec(first), pos = function (t, l) { return t === 'left' || t === 'top' ? 0 : t === 'right' || t === 'bottom' ? 1 : t === 'center' || !t ? 0.5 : /%$/.test(t) ? num(t) / 100 : num(t) / l; };
      if (atm) { px = pos(atm[1], w); py = pos(atm[2] || 'center', h); }
      parts.shift();
    }
    var X = x + px * w, Y = y + py * h, dx = Math.max(px, 1 - px) * w, dy = Math.max(py, 1 - py) * h;
    var rx = circle ? Math.hypot(dx, dy) : dx * Math.SQRT2, ry = circle ? rx : dy * Math.SQRT2;
    if (shaped && /closest-side/.test(first)) { rx = Math.min(px, 1 - px) * w; ry = circle ? Math.min(rx, Math.min(py, 1 - py) * h) : Math.min(py, 1 - py) * h; if (circle) rx = ry; }
    gr = ctx.createRadialGradient(0, 0, 0, 0, 0, rx || 1);
    stops(gr, parts, rx);
    return { g: gr, X: X, Y: Y, sy: (ry || 1) / (rx || 1) };
  }
  function stops(gr, parts, L) {
    var list = parts.map(function (p) { var t = split(p, ' '), c = t[0], at = t.slice(1).map(function (q) { return /%$/.test(q) ? num(q) / 100 : num(q) / (L || 1); }); return { c: c, at: at }; });
    var flat = []; list.forEach(function (s) { if (!s.at.length) flat.push({ c: s.c, at: null }); s.at.forEach(function (a) { flat.push({ c: s.c, at: a }); }); });
    if (!flat.length) return;
    if (flat[0].at === null) flat[0].at = 0;
    if (flat[flat.length - 1].at === null) flat[flat.length - 1].at = 1;
    for (var i = 0, last = 0; i < flat.length; i++) {
      if (flat[i].at === null) { var j = i; while (flat[j].at === null) j++; for (var q = i; q < j; q++) flat[q].at = flat[i - 1].at + (flat[j].at - flat[i - 1].at) * (q - i + 1) / (j - i + 1); }
      last = flat[i].at = Math.max(last, flat[i].at);
      try { gr.addColorStop(Math.min(1, Math.max(0, flat[i].at)), flat[i].c); } catch (e) { /* a colour the canvas does not read */ }
    }
  }
  var images = new Map();
  function imageOf(url, R) {
    var e = images.get(url);
    if (!e) {
      e = { img: new Image(), ok: false, waiting: new Set() };
      images.set(url, e);
      e.img.onload = function () { e.ok = clean(e.img); e.waiting.forEach(function (r) { states.forEach(function (s) { if (s.layer.contains(r)) { s.dirty.add(r); schedule(); } }); }); };
      e.img.src = url;
    }
    if (!e.ok) e.waiting.add(R.root);
    return e.ok ? e.img : null;
  }
  // An image from another origin would taint the canvas, and the page's upload would throw: it is left out instead.
  var cleanOf = new WeakMap(), probe = D.createElement('canvas');
  probe.width = probe.height = 1;
  function clean(img) {
    if (cleanOf.has(img) && img.src === cleanOf.get(img).src) return cleanOf.get(img).ok;
    var ok = false;
    try { var p = probe.getContext('2d'); p.clearRect(0, 0, 1, 1); p.drawImage(img, 0, 0, 1, 1); p.getImageData(0, 0, 1, 1); ok = true; } catch (e) { ok = false; probe = D.createElement('canvas'); probe.width = probe.height = 1; }
    cleanOf.set(img, { src: img.src, ok: ok });
    return ok;
  }

  // Safari counts a pattern made of an SVG picture as another site's, and the page's upload would throw from then on
  // (Droste, 12-23: a grain behind its tiles). Drawn into a canvas first, at the picture's own size, the same picture is clean.
  var tiles = new WeakMap();
  function tileOf(img) {
    if (tiles.has(img)) return tiles.get(img);
    var c = D.createElement('canvas'), x = c.getContext('2d'), t = img;
    c.width = c.height = 1; x.fillStyle = x.createPattern(img, 'repeat'); x.fillRect(0, 0, 1, 1);
    try { x.getImageData(0, 0, 1, 1); } catch (e) { t = D.createElement('canvas'); t.width = img.naturalWidth; t.height = img.naturalHeight; t.getContext('2d').drawImage(img, 0, 0); }
    tiles.set(img, t);
    return t;
  }

  /** Background, inset shadows, border and outer shadows of one box. `get` reads its style, computed or declared. */
  function paintBox(R, get, x, y, w, h, fs) {
    var r = radii(get, w, h);
    var bt = get('border-top-style') === 'none' ? 0 : num(get('border-top-width')), br = get('border-right-style') === 'none' ? 0 : num(get('border-right-width'));
    var bb = get('border-bottom-style') === 'none' ? 0 : num(get('border-bottom-width')), bl = get('border-left-style') === 'none' ? 0 : num(get('border-left-width'));
    var sh = shadows(get('box-shadow'), fs), bg = get('background-color'), imgs = split(get('background-image') || 'none', ',').filter(function (v) { return v !== 'none'; });
    var outer = rrPath(x, y, w, h, r);
    sh.filter(function (s) { return !s.inset; }).reverse().forEach(function (s) {
      op(R, function (ctx, k) {
        ctx.save();
        var clip = new Path2D(); clip.rect(-BIG, -BIG, 2 * BIG, 2 * BIG); rrect(clip, x, y, w, h, r); ctx.clip(clip, 'evenodd');
        shadowFill(ctx, rrPath(x - s.spread, y - s.spread, w + 2 * s.spread, h + 2 * s.spread, grow(r, s.spread)), 'nonzero', s.color, s.blur, s.x, s.y, k);
        ctx.restore();
      });
    });
    if (bg && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(bg)) op(R, function (ctx) { ctx.fillStyle = bg; ctx.fill(outer); });
    var pad = { x: x + bl, y: y + bt, w: w - bl - br, h: h - bt - bb }, inner = shrink(r, bt, br, bb, bl);
    imgs.reverse().forEach(function (g) {
      if (/gradient\(/.test(g)) {
        op(R, function (ctx) {
          var gr = gradient(ctx, g, pad.x, pad.y, pad.w, pad.h);
          if (!gr) return;
          ctx.save(); ctx.clip(outer);
          if (gr.g) { ctx.translate(gr.X, gr.Y); ctx.scale(1, gr.sy); ctx.fillStyle = gr.g; ctx.fillRect(-BIG, -BIG, 2 * BIG, 2 * BIG); } else { ctx.fillStyle = gr; ctx.fill(outer); }
          ctx.restore();
        });
        return;
      }
      var u = /^url\(["']?(.*?)["']?\)$/.exec(g), img = u && imageOf(u[1], R);
      if (!img) return;
      var size = (get('background-size') || 'auto').split(','), pos = (get('background-position') || '0% 0%').split(','), rep = (get('background-repeat') || 'repeat').split(',');
      var iw = img.naturalWidth, ih = img.naturalHeight, sz = size[0].trim(), dw = iw, dh = ih;
      if (sz === 'cover' || sz === 'contain') { var f = (sz === 'cover' ? Math.max : Math.min)(pad.w / iw, pad.h / ih); dw = iw * f; dh = ih * f; }
      else if (sz !== 'auto') { var zz = sz.split(/\s+/); dw = /%$/.test(zz[0]) ? num(zz[0]) / 100 * pad.w : zz[0] === 'auto' ? NaN : num(zz[0]); dh = zz[1] && zz[1] !== 'auto' ? (/%$/.test(zz[1]) ? num(zz[1]) / 100 * pad.h : num(zz[1])) : NaN; if (isNaN(dw)) dw = dh * iw / ih; if (isNaN(dh)) dh = dw * ih / iw; }
      var pp = pos[0].trim().split(/\s+/), place1 = function (t, free) { return /%$/.test(t) ? num(t) / 100 * free : num(t); };
      var dx = pad.x + place1(pp[0] || '0%', pad.w - dw), dy = pad.y + place1(pp[1] || '0%', pad.h - dh), repeat = rep[0].trim() !== 'no-repeat';
      op(R, function (ctx) {
        ctx.save(); ctx.clip(outer);
        if (repeat) { var pat = ctx.createPattern(tileOf(img), 'repeat'); if (pat) { pat.setTransform && pat.setTransform(new DOMMatrix([dw / iw, 0, 0, dh / ih, dx, dy])); ctx.fillStyle = pat; ctx.fill(outer); } }
        else ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();
      });
    });
    sh.filter(function (s) { return s.inset; }).reverse().forEach(function (s) {
      op(R, function (ctx, k) {
        ctx.save(); ctx.clip(rrPath(pad.x, pad.y, pad.w, pad.h, inner));
        var p = new Path2D(); p.rect(-BIG, -BIG, 2 * BIG, 2 * BIG);
        rrect(p, pad.x + s.spread, pad.y + s.spread, pad.w - 2 * s.spread, pad.h - 2 * s.spread, grow(inner, -s.spread));
        shadowFill(ctx, p, 'evenodd', s.color, s.blur, s.x, s.y, k);
        ctx.restore();
      });
    });
    if (bt || br || bb || bl) {
      var cs = [get('border-top-color'), get('border-right-color'), get('border-bottom-color'), get('border-left-color')];
      if (cs.every(function (c) { return c === cs[0]; })) {
        op(R, function (ctx) { var p = new Path2D(); rrect(p, x, y, w, h, r); rrect(p, pad.x, pad.y, pad.w, pad.h, inner); ctx.fillStyle = cs[0]; ctx.fill(p, 'evenodd'); });
      } else {
        op(R, function (ctx) {
          var quads = [[[x, y], [x + w, y], [x + w - br, y + bt], [x + bl, y + bt]], [[x + w, y], [x + w, y + h], [x + w - br, y + h - bb], [x + w - br, y + bt]],
            [[x + w, y + h], [x, y + h], [x + bl, y + h - bb], [x + w - br, y + h - bb]], [[x, y + h], [x, y], [x + bl, y + bt], [x + bl, y + h - bb]]];
          ctx.save(); ctx.clip(outer);
          quads.forEach(function (q, i) { ctx.beginPath(); q.forEach(function (pt, j) { if (j) ctx.lineTo(pt[0], pt[1]); else ctx.moveTo(pt[0], pt[1]); }); ctx.closePath(); ctx.fillStyle = cs[i]; ctx.fill(); });
          ctx.restore();
        });
      }
    }
    return { r: r, pad: pad, inner: inner };
  }
  function paintOutline(R, cs, x, y, w, h) {
    var ow = cs.outlineStyle === 'none' ? 0 : num(cs.outlineWidth);
    if (!ow) return;
    var off = num(cs.outlineOffset) + ow / 2, col = /auto|invert/.test(cs.outlineColor) ? cs.color : cs.outlineColor, r = grow(radii(styleGet(cs), w, h), off);
    op(R, function (ctx) { ctx.strokeStyle = col; ctx.lineWidth = ow; ctx.stroke(rrPath(x - off, y - off, w + 2 * off, h + 2 * off, r)); });
  }
  var styleGet = function (cs) { return function (p) { return cs.getPropertyValue(p); }; };

  // ------------------------------------------------------------------ elements
  var SKIP = /^(script|style|template|noscript|head|title|meta|link|iframe|object|embed|audio|datalist|option)$/;
  function paintElement(R, el, cs, alpha) {
    if (cs.display === 'none' || SKIP.test(el.localName)) return;
    var opa = num(cs.opacity === '' ? '1' : cs.opacity);
    if (opa <= 0.001) return;
    var saved = R.m, held = [];
    var vis = cs.visibility === 'visible';
    // A transform inside the drawable: measured untransformed, then drawn through its matrix.
    if (el !== R.root && cs.transform !== 'none' && el.namespaceURI !== 'http://www.w3.org/2000/svg') {
      var t;
      try { t = new DOMMatrix(cs.transform); } catch (e) { t = null; }
      if (t && t.is2D) {
        held = hold([el]);
        var ub = el.getBoundingClientRect(), o = cs.transformOrigin.split(' ').map(num), ox = ub.left - R.ox + o[0], oy = ub.top - R.oy + o[1];
        R.m = mul(saved, mul([1, 0, 0, 1, ox, oy], mul([t.a, t.b, t.c, t.d, t.e, t.f], [1, 0, 0, 1, -ox, -oy])));
      }
    }
    // CSS zoom: boxes are measured zoomed and lengths are not, so it is laid out at its own size, then drawn that much smaller.
    var zoom = num(cs.zoom || '1');
    if (el !== R.root && zoom && zoom !== 1 && el.offsetWidth) {
      var was = el.getBoundingClientRect(), ow = el.offsetWidth, oh = el.offsetHeight, h = hold([el]);
      if (!held.length) held = h;
      [['zoom', '1'], ['box-sizing', 'border-box'], ['width', ow + 'px'], ['height', oh + 'px'], ['min-width', '0'], ['max-width', 'none'], ['min-height', '0'], ['max-height', 'none']].forEach(function (p) { el.style.setProperty(p[0], p[1], 'important'); });
      var now = el.getBoundingClientRect();
      R.m = mul(R.m, [zoom, 0, 0, zoom, was.left - R.ox - zoom * (now.left - R.ox), was.top - R.oy - zoom * (now.top - R.oy)]);
    }
    if (opa < 1) R.ops.push(function (ctx) { ctx.save(); ctx.globalAlpha *= opa; }); else R.ops.push(function (ctx) { ctx.save(); });
    try { paintInside(R, el, cs, vis); } finally {
      R.ops.push(function (ctx) { ctx.restore(); });
      release(held);
      R.m = saved;
    }
  }
  function paintInside(R, el, cs, vis) {
    var name = el.localName, fs = num(cs.fontSize);
    var rects = cs.display === 'inline' ? el.getClientRects() : [el.getBoundingClientRect()];
    if (cs.display === 'contents') rects = [];
    var box = null, get = styleGet(cs), first = R.ops.length;
    for (var i = 0; i < rects.length; i++) {
      var q = rects[i], x = q.left - R.ox, y = q.top - R.oy;
      if (vis && (q.width || q.height)) { var b = paintBox(R, get, x, y, q.width, q.height, fs); if (!box) box = { x: x, y: y, w: q.width, h: q.height, r: b.r, pad: b.pad, inner: b.inner }; }
      else if (!box) box = { x: x, y: y, w: q.width, h: q.height, r: null, pad: { x: x, y: y, w: q.width, h: q.height }, inner: null };
    }
    if (R.ink) R.ops.length = first;   // only the letters are wanted (inked)
    else if (vis && /text/.test(cs.webkitBackgroundClip || cs.backgroundClip)) inked(R, el, cs, R.ops.splice(first));
    if (el.namespaceURI === 'http://www.w3.org/2000/svg') { if (name === 'svg' && !R.ink) paintSvg(R, el, box); return; }
    if (box && vis && !R.ink) paintReplaced(R, el, cs, box);
    var clips = box && cs.display !== 'inline' && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible');
    if (clips) { var cp = rrPath(box.pad.x, box.pad.y, box.pad.w, box.pad.h, box.inner); op(R, function (ctx) { ctx.save(); ctx.clip(cp); }); }
    if (box) pseudo(R, el, cs, box, '::before');
    if (!/^(input|textarea|select|img|video|canvas|svg|picture)$/.test(name)) children(R, el, cs);
    if (box) pseudo(R, el, cs, box, '::after');
    if (clips) R.ops.push(function (ctx) { ctx.restore(); });
    if (box && vis && !R.ink) paintOutline(R, cs, box.x, box.y, box.w, box.h);
  }
  /** background-clip: text: the background (`fill`, already recorded) kept only where the element's letters are. */
  function inked(R, el, cs, fill) {
    var from = R.ops.length;
    R.ink = true;
    try { children(R, el, cs); } finally { R.ink = false; }
    var letters = R.ops.splice(from);
    R.ops.push(function (ctx, kx, ky) {
      var on = function (ops) { var c = D.createElement('canvas'), x; c.width = ctx.canvas.width; c.height = ctx.canvas.height; x = c.getContext('2d'); ops.forEach(function (o) { o(x, kx, ky); }); x.setTransform(1, 0, 0, 1, 0, 0); return x; };
      var x = on(fill);
      x.globalCompositeOperation = 'destination-in'; x.drawImage(on(letters).canvas, 0, 0);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(x.canvas, 0, 0); ctx.restore();
    });
  }
  /** Children in an order close to CSS's: negative z, the flow, positioned, then positive z. */
  function children(R, el, cs) {
    var neg = [], flow = [], pos = [], top = [];
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) { flow.push([n, null]); continue; }
      if (n.nodeType !== 1) continue;
      var c = getComputedStyle(n), z = c.zIndex === 'auto' ? null : parseInt(c.zIndex, 10);
      if (c.position === 'static') flow.push([n, c]);
      else if (z !== null && z < 0) neg.push([n, c, z]);
      else if (z) top.push([n, c, z]);
      else pos.push([n, c]);
    }
    var byZ = function (a, b) { return a[2] - b[2]; };
    neg.sort(byZ).concat(flow, pos, top.sort(byZ)).forEach(function (p) {
      if (p[1]) paintElement(R, p[0], p[1]); else if (cs.visibility === 'visible') paintText(R, p[0], cs);
    });
  }
  /** An absolutely placed ::before / ::after box (an arrow, a dot, a rule). */
  function pseudo(R, el, cs, box, which) {
    if (R.ink) return;
    var ps; try { ps = getComputedStyle(el, which); } catch (e) { return; }
    if (!ps || ps.content === 'none' || ps.content === 'normal' || ps.display === 'none' || ps.visibility !== 'visible' || !/absolute|fixed/.test(ps.position) || cs.position === 'static') return;
    var bx = ps.boxSizing === 'border-box', w = num(ps.width) + (bx ? 0 : num(ps.paddingLeft) + num(ps.paddingRight) + num(ps.borderLeftWidth) + num(ps.borderRightWidth));
    var h = num(ps.height) + (bx ? 0 : num(ps.paddingTop) + num(ps.paddingBottom) + num(ps.borderTopWidth) + num(ps.borderBottomWidth));
    var cbx = box.x + el.clientLeft, cby = box.y + el.clientTop, cw = el.clientWidth, ch = el.clientHeight;
    var x = ps.left !== 'auto' ? cbx + num(ps.left) + num(ps.marginLeft) : ps.right !== 'auto' ? cbx + cw - num(ps.right) - w - num(ps.marginRight) : cbx;
    var y = ps.top !== 'auto' ? cby + num(ps.top) + num(ps.marginTop) : ps.bottom !== 'auto' ? cby + ch - num(ps.bottom) - h - num(ps.marginBottom) : cby;
    if (!w || !h) return;
    var saved = R.m, opa = num(ps.opacity === '' ? '1' : ps.opacity);
    if (ps.transform && ps.transform !== 'none') {
      try { var t = new DOMMatrix(ps.transform), o = ps.transformOrigin.split(' ').map(num); R.m = mul(saved, mul([1, 0, 0, 1, x + o[0], y + o[1]], mul([t.a, t.b, t.c, t.d, t.e, t.f], [1, 0, 0, 1, -x - o[0], -y - o[1]]))); } catch (e) { /* drawn upright */ }
    }
    R.ops.push(function (ctx) { ctx.save(); ctx.globalAlpha *= opa; });
    paintBox(R, styleGet(ps), x, y, w, h, num(ps.fontSize));
    R.ops.push(function (ctx) { ctx.restore(); });
    R.m = saved;
  }

  // ------------------------------------------------------------------ text
  var fontOf = function (cs) { return [cs.fontStyle, cs.fontVariantCaps === 'small-caps' ? 'small-caps' : '', cs.fontWeight, cs.fontSize, cs.fontFamily].join(' ').replace(/\s+/g, ' ').trim(); };
  var metrics = new Map();
  function metricsOf(font) {
    var m = metrics.get(font);
    if (m) return m;
    sctx.font = font;
    var t = sctx.measureText('Hg'), size = num(/(\d*\.?\d+)px/.exec(font) ? /(\d*\.?\d+)px/.exec(font)[1] : 16);
    m = { asc: t.fontBoundingBoxAscent !== undefined ? t.fontBoundingBoxAscent : size * 0.8, desc: t.fontBoundingBoxDescent !== undefined ? t.fontBoundingBoxDescent : size * 0.2 };
    metrics.set(font, m);
    return m;
  }
  var cased = function (s, tt) { return tt === 'uppercase' ? s.toUpperCase() : tt === 'lowercase' ? s.toLowerCase() : tt === 'capitalize' ? s.replace(/(^|\s)(\S)/g, function (a, b, c) { return b + c.toUpperCase(); }) : s; };
  var baseline = function (top, height, m) { return top + (height - (m.asc + m.desc)) / 2 + m.asc; };
  var range = D.createRange();
  // Safari also says the end of the line before, a rect of no width, for the first word of a wrapped line: a letter drawn
  // there left its line ("real W / eb page", 12-23). It counts only where there is no other.
  function wide(r) { var all = Array.prototype.slice.call(r.getClientRects()), some = all.filter(function (q) { return q.width > 0; }); return some.length ? some : all; }
  function paintText(R, node, cs) {
    var text = node.data;
    if (!/\S/.test(text)) return;
    var font = fontOf(cs), color = cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color && !/currentcolor/i.test(cs.webkitTextFillColor) ? cs.webkitTextFillColor : cs.color;
    var tt = cs.textTransform, ls = cs.letterSpacing === 'normal' ? 0 : num(cs.letterSpacing), m = metricsOf(font), deco = cs.textDecorationLine || cs.textDecoration || '';
    var ts = shadows(cs.textShadow, num(cs.fontSize))[0], runs = [], re = /\S+/g, w;
    if (R.ink) { color = '#000'; ts = null; deco = ''; }
    while ((w = re.exec(text))) {
      range.setStart(node, w.index); range.setEnd(node, w.index + w[0].length);
      var rs = wide(range);
      if (!rs.length) continue;
      if (rs.length === 1 && !ls) { var q = rs[0]; runs.push([cased(w[0], tt), q.left - R.ox, baseline(q.top - R.oy, q.height, m), q.width, q.top - R.oy, q.height]); continue; }
      // Laid out narrower than the canvas's font draws it (a variable font's own width, which that font cannot say): each letter
      // is drawn as much narrower.
      sctx.font = font;
      var f = (rs.reduce(function (a, b) { return a + b.width; }, 0) - ls * w[0].length) / sctx.measureText(cased(w[0], tt)).width;
      for (var i = 0; i < w[0].length; i++) {
        var code = w[0].charCodeAt(i), n = code >= 0xd800 && code < 0xdc00 ? 2 : 1;
        range.setStart(node, w.index + i); range.setEnd(node, w.index + i + n);
        var cr = wide(range)[0];
        var ch = cased(w[0].substr(i, n), tt);
        if (cr) runs.push([ch, cr.left - R.ox, baseline(cr.top - R.oy, cr.height, m), f < 0.96 ? sctx.measureText(ch).width * f : 0, cr.top - R.oy, cr.height]);
        i += n - 1;
      }
    }
    if (!runs.length) return;
    op(R, function (ctx, k) {
      ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      if (ts) { ctx.shadowColor = ts.color; ctx.shadowBlur = ts.blur * k; var t = ctx.getTransform(); ctx.shadowOffsetX = t.a * ts.x + t.c * ts.y; ctx.shadowOffsetY = t.b * ts.x + t.d * ts.y; }
      runs.forEach(function (r) { if (r[3]) ctx.fillText(r[0], r[1], r[2], r[3]); else ctx.fillText(r[0], r[1], r[2]); });
      if (/underline|line-through/.test(deco)) {
        ctx.shadowColor = 'transparent'; ctx.strokeStyle = cs.textDecorationColor || color; ctx.lineWidth = Math.max(1, num(cs.fontSize) / 14);
        runs.forEach(function (r) { var wd = r[3] || ctx.measureText(r[0]).width, yy = /underline/.test(deco) ? r[2] + m.desc * 0.4 : r[2] - m.asc * 0.3; ctx.beginPath(); ctx.moveTo(r[1], yy); ctx.lineTo(r[1] + wd, yy); ctx.stroke(); });
      }
    });
  }

  // ------------------------------------------------------------------ form controls, images, canvases
  var TEXTY = /^(text|search|email|url|tel|number|password|date|time|datetime-local|month|week)$/;
  function paintReplaced(R, el, cs, box) {
    var name = el.localName, pl = num(cs.paddingLeft), pt = num(cs.paddingTop), pr = num(cs.paddingRight), pb = num(cs.paddingBottom);
    var cx = box.pad.x + pl, cy = box.pad.y + pt, cw = box.pad.w - pl - pr, ch = box.pad.h - pt - pb;
    if (name === 'input' && (TEXTY.test(el.type) || !el.type) || name === 'textarea' || name === 'select') return fieldText(R, el, cs, box, cx, cy, cw, ch);
    if (name === 'input' && el.type === 'range') return slider(R, el, cs, cx, cy, cw, ch);
    if (name === 'input' && (el.type === 'checkbox' || el.type === 'radio') && cs.appearance !== 'none' && cs.webkitAppearance !== 'none') {
      var s = Math.min(cw, ch, 16), X = cx + (cw - s) / 2, Y = cy + (ch - s) / 2, on = el.checked, acc = cs.accentColor && cs.accentColor !== 'auto' ? cs.accentColor : '#0a84ff', radio = el.type === 'radio';
      op(R, function (ctx) {
        var p = rrPath(X, Y, s, s, radio ? [[s / 2, s / 2], [s / 2, s / 2], [s / 2, s / 2], [s / 2, s / 2]] : [[3, 3], [3, 3], [3, 3], [3, 3]]);
        ctx.fillStyle = on ? acc : '#fff'; ctx.fill(p); ctx.strokeStyle = on ? acc : '#8e8e93'; ctx.lineWidth = 1; ctx.stroke(p);
        if (!on) return;
        ctx.fillStyle = ctx.strokeStyle = '#fff';
        if (radio) { ctx.beginPath(); ctx.arc(X + s / 2, Y + s / 2, s * 0.22, 0, 7); ctx.fill(); }
        else { ctx.lineWidth = s / 8; ctx.beginPath(); ctx.moveTo(X + s * 0.25, Y + s * 0.52); ctx.lineTo(X + s * 0.43, Y + s * 0.7); ctx.lineTo(X + s * 0.76, Y + s * 0.32); ctx.stroke(); }
      });
      return;
    }
    if (name === 'img' || name === 'video' || name === 'canvas') {
      var ready = name === 'img' ? el.complete && el.naturalWidth : name === 'video' ? el.readyState >= 2 : el.width && el.height;
      if (!ready || (name !== 'canvas' && !clean(el))) return;   // a picture that loads later is drawn then (the layer hears its load)
      var iw = name === 'img' ? el.naturalWidth : name === 'video' ? el.videoWidth : el.width, ih = name === 'img' ? el.naturalHeight : name === 'video' ? el.videoHeight : el.height;
      var fit = cs.objectFit || 'fill', dw = cw, dh = ch;
      if (fit === 'contain' || fit === 'cover' || fit === 'scale-down') { var f = (fit === 'cover' ? Math.max : Math.min)(cw / iw, ch / ih); if (fit === 'scale-down') f = Math.min(f, 1); dw = iw * f; dh = ih * f; }
      else if (fit === 'none') { dw = iw; dh = ih; }
      var op2 = (cs.objectPosition || '50% 50%').split(' '), pos = function (t, free) { return /%$/.test(t) ? num(t) / 100 * free : num(t); };
      var dx = cx + pos(op2[0], cw - dw), dy = cy + pos(op2[1] || '50%', ch - dh), clip = rrPath(box.pad.x, box.pad.y, box.pad.w, box.pad.h, box.inner);
      op(R, function (ctx) { ctx.save(); ctx.clip(clip); try { ctx.drawImage(el, dx, dy, dw, dh); } catch (e) { /* not drawable yet */ } ctx.restore(); });
    }
  }
  function drawSpaced(ctx, s, x, y, ls) { if (!ls) { ctx.fillText(s, x, y); return; } for (var i = 0; i < s.length; i++) { ctx.fillText(s[i], x, y); x += ctx.measureText(s[i]).width + ls; } }
  function widthSpaced(s, ls) { return sctx.measureText(s).width + ls * s.length; }
  function fieldText(R, el, cs, box, cx, cy, cw, ch) {
    var sel = el.localName === 'select', val = sel ? (el.options[el.selectedIndex] || { text: '' }).text : el.value, ph = !val && el.placeholder;
    if (el.type === 'password') val = val.replace(/./g, '\u2022');
    var shown = ph ? el.placeholder : val, font = fontOf(cs), m = metricsOf(font), ls = cs.letterSpacing === 'normal' ? 0 : num(cs.letterSpacing);
    var color = ph ? (function () { try { return getComputedStyle(el, '::placeholder').color; } catch (e) { return cs.color; } })() : cs.color;
    if (ph && color === cs.color) color = 'rgba(128,128,128,.8)';
    var focused = D.activeElement === el && !sel, lh = cs.lineHeight === 'normal' ? m.asc + m.desc : num(cs.lineHeight), area = el.localName === 'textarea';
    sctx.font = font;
    var lines = area ? shown.split('\n') : [shown], tw = widthSpaced(lines[0], ls), align = cs.textAlign;
    var x0 = cx - (el.scrollLeft || 0) + (align === 'center' ? (cw - tw) / 2 : align === 'right' || align === 'end' ? cw - tw : 0), y0 = area ? cy - (el.scrollTop || 0) : cy + (ch - lh) / 2;
    var caret = null;
    var ss = null, se = null;
    try { ss = el.selectionStart; se = el.selectionEnd; } catch (e) { /* a field without a selection */ }
    if (focused && !ph && ss === se && ss !== null && !blinkOff) {
      var before = val.slice(0, ss).split('\n'), row = before.length - 1;
      caret = { x: x0 + widthSpaced(before[row], ls), y: y0 + row * lh, c: cs.caretColor && cs.caretColor !== 'auto' ? cs.caretColor : cs.color };
    } else if (focused && !ph && ss !== null && ss !== se && !area) {
      caret = { from: x0 + widthSpaced(val.slice(0, ss), ls), to: x0 + widthSpaced(val.slice(0, se), ls), y: y0 };
    }
    var clip = rrPath(box.pad.x, box.pad.y, box.pad.w, box.pad.h, box.inner);
    op(R, function (ctx) {
      ctx.save(); ctx.clip(clip);
      if (caret && caret.to !== undefined) { ctx.fillStyle = 'rgba(0,122,255,.25)'; ctx.fillRect(caret.from, caret.y, caret.to - caret.from, lh); }
      ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'alphabetic';
      lines.forEach(function (l, i) { drawSpaced(ctx, l, x0, baseline(y0 + i * lh, lh, m), ls); });
      if (caret && caret.to === undefined) { ctx.fillStyle = caret.c; ctx.fillRect(caret.x, baseline(caret.y, lh, m) - m.asc, Math.max(1.5, num(cs.fontSize) / 16), m.asc + m.desc); }
      if (sel) { ctx.strokeStyle = cs.color; ctx.lineWidth = 1.5; var ax = cx + cw - 10, ay = cy + ch / 2; ctx.beginPath(); ctx.moveTo(ax - 4, ay - 2); ctx.lineTo(ax, ay + 2); ctx.lineTo(ax + 4, ay - 2); ctx.stroke(); }
      ctx.restore();
    });
  }
  // A slider as the page styles it: its ::-webkit-slider-runnable-track / -thumb (or ::-moz-range-*) rules, else plain.
  function declared(el, names) {
    var out = {}, cs = getComputedStyle(el);
    var walk = function (rules) {
      for (var i = 0; i < rules.length; i++) {
        var r = rules[i];
        if (r.cssRules && !r.selectorText) { if (!r.media || W.matchMedia(r.media.mediaText).matches) walk(r.cssRules); continue; }
        if (!r.selectorText || !names.some(function (n) { return r.selectorText.indexOf(n) >= 0; })) continue;
        var hit = r.selectorText.split(',').some(function (sel) {
          var n = names.filter(function (x) { return sel.indexOf(x) >= 0; })[0];
          if (!n) return false;
          var base = sel.replace(n, '').trim() || '*';
          try { return el.matches(base); } catch (e) { return false; }
        });
        if (!hit) continue;
        for (var j = 0; j < r.style.length; j++) out[r.style[j]] = r.style.getPropertyValue(r.style[j]);
        ['background', 'border-radius', 'box-shadow', 'border'].forEach(function (p) { var v = r.style.getPropertyValue(p); if (v) out[p] = v; });
      }
    };
    for (var i = 0; i < D.styleSheets.length; i++) { try { walk(D.styleSheets[i].cssRules); } catch (e) { /* another origin's sheet */ } }
    var vars = function (v, d) {
      if (d > 8) return v;
      return v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/g, function (a, name, fb) { var x = cs.getPropertyValue(name).trim(); return vars(x || (fb || '').trim(), d + 1); });
    };
    var got = {};
    Object.keys(out).forEach(function (k) { got[k] = vars(out[k], 0); });
    return Object.keys(got).length ? function (p) {
      if (got[p] !== undefined && got[p] !== '') return got[p];
      var bg = got.background;
      if (p === 'background-color' && bg && !/gradient\(|url\(/.test(bg)) return bg;
      if (p === 'background-image' && bg && /gradient\(|url\(/.test(bg)) return bg;
      if (/^border-.*-radius$/.test(p) && got['border-radius']) return got['border-radius'].split('/')[0].trim().split(/\s+/)[0];
      if (/^border-.*-style$/.test(p)) return got['border-style'] || (got.border ? 'solid' : 'none');
      if (/^border-.*-width$/.test(p)) return got['border-width'] || (got.border ? (/([\d.]+px)/.exec(got.border) || [0, '0'])[1] : '0');
      if (/^border-.*-color$/.test(p)) return got['border-color'] || (got.border ? split(got.border, ' ').filter(function (t) { return !isLen(t) && !/solid|dashed|dotted/.test(t); })[0] : '');
      return '';
    } : null;
  }
  function slider(R, el, cs, cx, cy, cw, ch) {
    var min = num(el.min || 0), max = el.max === '' ? 100 : num(el.max), f = max > min ? (num(el.value) - min) / (max - min) : 0, fs = num(cs.fontSize);
    var track = declared(el, ['::-webkit-slider-runnable-track', '::-moz-range-track']), thumb = declared(el, ['::-webkit-slider-thumb', '::-moz-range-thumb']);
    var plainT = function (p) { return { 'background-color': '#d1d1d6', 'border-top-left-radius': '2px', 'border-top-right-radius': '2px', 'border-bottom-left-radius': '2px', 'border-bottom-right-radius': '2px' }[p] || ''; };
    var plainK = function (p) { return { 'background-color': '#fff', 'box-shadow': 'rgba(0,0,0,.3) 0px 1px 3px 0px, rgba(0,0,0,.08) 0px 0px 0px 1px' }[p] || (/radius$/.test(p) ? '50%' : ''); };
    var th = track && track('height') ? num(track('height')) : 4, tw = thumb && thumb('width') ? num(thumb('width')) : 20, tkh = thumb && thumb('height') ? num(thumb('height')) : 20;
    var ty = cy + (ch - th) / 2, mt = thumb && thumb('margin-top');
    var ky = mt ? ty + num(mt) : ty + (th - tkh) / 2, kx = cx + f * (cw - tw);
    paintBox(R, track || plainT, cx, ty, cw, th, fs);
    paintBox(R, thumb || plainK, kx, ky, tw, tkh, fs);
  }

  // ------------------------------------------------------------------ inline SVG, drawn as paths in the browser's own CTMs
  var SVG_SKIP = /^(defs|clipPath|mask|marker|pattern|symbol|linearGradient|radialGradient|filter|style|title|desc|metadata|script|foreignObject|use|switch)$/;
  var paths = new WeakMap();
  function paintSvg(R, svg, box) {
    var cs = getComputedStyle(svg);
    var clip = box && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') ? rrPath(box.pad.x, box.pad.y, box.pad.w, box.pad.h, box.inner) : null;
    if (clip) op(R, function (ctx) { ctx.save(); ctx.clip(clip); });
    svgKids(R, svg, 1);
    if (clip) R.ops.push(function (ctx) { ctx.restore(); });
  }
  function svgKids(R, el, alpha) {
    for (var n = el.firstElementChild; n; n = n.nextElementSibling) {
      var name = n.localName;
      if (SVG_SKIP.test(name)) continue;
      var cs = getComputedStyle(n);
      if (cs.display === 'none') continue;
      var a = alpha * num(cs.opacity === '' ? '1' : cs.opacity);
      if (a <= 0.001) continue;
      if (name === 'g' || name === 'a' || name === 'svg') { svgKids(R, n, a); continue; }
      if (cs.visibility !== 'visible') continue;
      var ctm = n.getScreenCTM && n.getScreenCTM();
      if (!ctm) continue;
      var m = [ctm.a, ctm.b, ctm.c, ctm.d, ctm.e - R.ox, ctm.f - R.oy];
      if (name === 'text') { svgText(R, n, cs, m, a); continue; }
      if (name === 'image') { svgImage(R, n, m, a); continue; }
      var p = shape(n);
      if (p) svgPaint(R, n, cs, m, a, p);
    }
  }
  function shape(n) {
    var name = n.localName, key, p, v = function (k) { try { return n[k].baseVal.value; } catch (e) { return num(n.getAttribute(k)); } };
    if (name === 'path') key = n.getAttribute('d') || '';
    else if (name === 'rect') key = [v('x'), v('y'), v('width'), v('height'), n.getAttribute('rx'), n.getAttribute('ry')].join();
    else if (name === 'circle') key = [v('cx'), v('cy'), v('r')].join();
    else if (name === 'ellipse') key = [v('cx'), v('cy'), v('rx'), v('ry')].join();
    else if (name === 'line') key = [v('x1'), v('y1'), v('x2'), v('y2')].join();
    else if (name === 'polyline' || name === 'polygon') key = n.getAttribute('points') || '';
    else return null;
    var k = paths.get(n);
    if (k && k.key === key) return k.p;
    try {
      if (name === 'path') p = new Path2D(key);
      else {
        p = new Path2D();
        if (name === 'rect') {
          var w = v('width'), h = v('height'), rx = n.getAttribute('rx'), ry = n.getAttribute('ry');
          var X = rx === null ? (ry === null ? 0 : v('ry')) : v('rx'), Y = ry === null ? X : v('ry');
          X = Math.min(X, w / 2); Y = Math.min(Y, h / 2);
          rrect(p, v('x'), v('y'), w, h, [[X, Y], [X, Y], [X, Y], [X, Y]]);
        } else if (name === 'circle') p.arc(v('cx'), v('cy'), v('r'), 0, Math.PI * 2);
        else if (name === 'ellipse') p.ellipse(v('cx'), v('cy'), v('rx'), v('ry'), 0, 0, Math.PI * 2);
        else if (name === 'line') { p.moveTo(v('x1'), v('y1')); p.lineTo(v('x2'), v('y2')); }
        else { var pts = key.trim().split(/[\s,]+/).map(Number); for (var i = 0; i + 1 < pts.length; i += 2) if (i) p.lineTo(pts[i], pts[i + 1]); else p.moveTo(pts[i], pts[i + 1]); if (name === 'polygon') p.closePath(); }
      }
    } catch (e) { return null; }
    paths.set(n, { key: key, p: p });
    return p;
  }
  /** A paint: a colour, or a gradient the SVG defines (url(#id)), in user space or the shape's box. */
  function svgFill(n, v, ctx) {
    if (!v || v === 'none') return null;
    var u = /url\(["']?#([^"')]+)["']?\)\s*(.*)/.exec(v);
    if (!u) return v;
    var g = D.getElementById(u[1]);
    if (!g || !/^(linear|radial)Gradient$/.test(g.localName)) return u[2] && u[2] !== 'none' ? u[2] : null;
    var bb = g.getAttribute('gradientUnits') !== 'userSpaceOnUse' ? n.getBBox() : null;
    var at = function (k, d) { var a = g.getAttribute(k); if (a === null) return d; var f = /%$/.test(a) ? num(a) / 100 : num(a); return f; };
    var X = function (f) { return bb ? bb.x + f * bb.width : f; }, Y = function (f) { return bb ? bb.y + f * bb.height : f; };
    var gr = g.localName === 'linearGradient' ? ctx.createLinearGradient(X(at('x1', 0)), Y(at('y1', 0)), X(at('x2', 1)), Y(at('y2', 0)))
      : ctx.createRadialGradient(X(at('fx', at('cx', 0.5))), Y(at('fy', at('cy', 0.5))), 0, X(at('cx', 0.5)), Y(at('cy', 0.5)), at('r', 0.5) * (bb ? Math.max(bb.width, bb.height) : 1));
    var st = g.querySelectorAll('stop');
    for (var i = 0; i < st.length; i++) {
      var sc = getComputedStyle(st[i]), o = st[i].getAttribute('offset') || '0', col = sc.stopColor, so = num(sc.stopOpacity === '' ? '1' : sc.stopOpacity);
      if (so < 1) col = col.replace(/^rgba?\(([^,]+),([^,]+),([^,)]+)(?:,[^)]+)?\)/, 'rgba($1,$2,$3,' + so + ')');
      try { gr.addColorStop(Math.min(1, Math.max(0, /%$/.test(o) ? num(o) / 100 : num(o))), col); } catch (e) { /* skipped */ }
    }
    return gr;
  }
  function strokeOf(cs) {
    var d = cs.strokeDasharray && cs.strokeDasharray !== 'none' ? cs.strokeDasharray.split(/[\s,]+/).map(num) : null;
    return { w: num(cs.strokeWidth || '1'), cap: cs.strokeLinecap || 'butt', join: cs.strokeLinejoin || 'miter', miter: num(cs.strokeMiterlimit || '4') || 4, dash: d, off: num(cs.strokeDashoffset), op: num(cs.strokeOpacity === '' ? '1' : cs.strokeOpacity), fop: num(cs.fillOpacity === '' ? '1' : cs.fillOpacity) };
  }
  function svgPaint(R, n, cs, m, a, p) {
    var fill = cs.fill, stroke = cs.stroke, rule = cs.fillRule === 'evenodd' ? 'evenodd' : 'nonzero', s = strokeOf(cs), strokeFirst = /^stroke/.test(cs.paintOrder || '');
    if ((!fill || fill === 'none') && (!stroke || stroke === 'none')) return;
    var mm = mul(R.m, m);
    R.ops.push(function (ctx, kx, ky) {
      at(ctx, kx, ky, mm); ctx.save(); ctx.globalAlpha *= a;
      var f = svgFill(n, fill, ctx), st = svgFill(n, stroke, ctx);
      var doFill = function () { if (f) { ctx.globalAlpha = a * s.fop; ctx.fillStyle = f; ctx.fill(p, rule); } };
      var doStroke = function () { if (st && s.w > 0) { ctx.globalAlpha = a * s.op; ctx.strokeStyle = st; ctx.lineWidth = s.w; ctx.lineCap = s.cap; ctx.lineJoin = s.join === 'arcs' || s.join === 'miter-clip' ? 'miter' : s.join; ctx.miterLimit = s.miter; ctx.setLineDash(s.dash || []); ctx.lineDashOffset = s.off; ctx.stroke(p); } };
      if (strokeFirst) { doStroke(); doFill(); } else { doFill(); doStroke(); }
      ctx.restore();
    });
  }
  function svgText(R, n, cs, m, a) {
    var count = 0;
    try { count = n.getNumberOfChars(); } catch (e) { return; }
    if (!count) return;
    var font = fontOf(cs), mt = metricsOf(font), s = strokeOf(cs), fill = cs.fill, stroke = cs.stroke, strokeFirst = /^stroke/.test(cs.paintOrder || '');
    var raw = n.textContent.replace(/[\n\r]/g, '').replace(/\t/g, ' ');
    if (cs.whiteSpace !== 'pre' && n.getAttribute('xml:space') !== 'preserve') raw = raw.replace(/ +/g, ' ').trim();
    var simple = !n.querySelector('tspan,textPath') && !n.hasAttribute('rotate') && !/[\s,]/.test((n.getAttribute('x') || '').trim()) && !/[\s,]/.test((n.getAttribute('dx') || '').trim()) && raw.length === count && cs.letterSpacing === 'normal';
    var runs = [];
    try {
      if (simple) { var e0 = n.getExtentOfChar(0); runs.push([raw, e0.x, baseline(e0.y, e0.height, mt), 0]); }
      else for (var i = 0; i < count && i < raw.length; i++) { var e = n.getExtentOfChar(i), r = n.getRotationOfChar(i); if (raw[i] === ' ') continue; if (r) { var sp = n.getStartPositionOfChar(i); runs.push([raw[i], sp.x, sp.y, r]); } else runs.push([raw[i], e.x, baseline(e.y, e.height, mt), 0]); }
    } catch (e) { return; }
    var mm = mul(R.m, m);
    R.ops.push(function (ctx, kx, ky) {
      at(ctx, kx, ky, mm); ctx.save(); ctx.globalAlpha *= a; ctx.font = font; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      var f = svgFill(n, fill, ctx), st = svgFill(n, stroke, ctx);
      var each = function (fn) { runs.forEach(function (r) { if (r[3]) { ctx.save(); ctx.translate(r[1], r[2]); ctx.rotate(r[3] * Math.PI / 180); fn(r[0], 0, 0); ctx.restore(); } else fn(r[0], r[1], r[2]); }); };
      var doFill = function () { if (f) { ctx.globalAlpha = a * s.fop; ctx.fillStyle = f; each(function (t, x, y) { ctx.fillText(t, x, y); }); } };
      var doStroke = function () { if (st && s.w > 0) { ctx.globalAlpha = a * s.op; ctx.strokeStyle = st; ctx.lineWidth = s.w; ctx.lineJoin = 'round'; each(function (t, x, y) { ctx.strokeText(t, x, y); }); } };
      if (strokeFirst) { doStroke(); doFill(); } else { doFill(); doStroke(); }
      ctx.restore();
    });
  }
  function svgImage(R, n, m, a) {
    var href = n.getAttribute('href') || n.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
    if (!href) return;
    var img = imageOf(new URL(href, D.baseURI).href, R);
    if (!img) return;
    var v = function (k) { try { return n[k].baseVal.value; } catch (e) { return 0; } }, x = v('x'), y = v('y'), w = v('width') || img.naturalWidth, h = v('height') || img.naturalHeight, mm = mul(R.m, m);
    R.ops.push(function (ctx, kx, ky) { at(ctx, kx, ky, mm); ctx.save(); ctx.globalAlpha *= a; ctx.drawImage(img, x, y, w, h); ctx.restore(); });
  }

  // ------------------------------------------------------------------ finding the canvases
  var scan = function (root) {
    if (root.nodeType !== 1) return;
    if (root.localName === 'canvas' && drawableCanvas(root)) adopt(root);
    var l = root.querySelectorAll ? root.querySelectorAll('canvas[layoutsubtree],canvas[content]') : [];
    for (var i = 0; i < l.length; i++) if (drawableCanvas(l[i])) adopt(l[i]);
  };
  new MutationObserver(function (rs) {
    rs.forEach(function (r) {
      if (r.type === 'attributes') { if (r.target.localName === 'canvas' && drawableCanvas(r.target)) adopt(r.target); return; }
      for (var i = 0; i < r.addedNodes.length; i++) scan(r.addedNodes[i]);
    });
  }).observe(D.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['layoutsubtree', 'content'] });
  if (D.readyState === 'loading') add(D, 'DOMContentLoaded', function () { scan(D.documentElement); }); else scan(D.documentElement);
  W.addEventListener('focus', blinkOn);
  W.addEventListener('resize', function () { gen++; states.forEach(function (s) { place(s); dirtyAll(s); }); });
  def(CP.requestPaint, 'tiffin', true);
})();
