// The bridge: added to every page tiffin plays (src/play/bridge.ts says what it reports and why).
// Plain ES2020 in one function, no imports: it runs inside other people's pages.
// Ported from Campsite's bridge, keeping what playback, the page turn, the one way out (links) and offers need.
// Left out until a feature here needs them: soundtrack, data and store, touch keys, pointing, blocks.
(function() {
  // Credentials: a field for a password, a one-time code or a card takes nothing a person types while the page plays, whatever
  // the page's text said when it was uploaded (src/make/purpose.ts reads the text; a page writes 'pass' + 'word' past it).
  // It is one by its type, by what it asks the browser to fill, or by hiding what is typed; once one, always one. It runs
  // first, on the window, so the page hears none of the keys. The app is told once that someone typed, never what.
  // A frame the page writes plays without the bridge, so this one function is written into it too.
  function guard() {
    var FILLS = /(?:^|\s)(?:current-password|new-password|one-time-code|cc-number|cc-csc)(?:\s|$)/i, was = new WeakSet(), roots = new WeakMap(), told = false;
    function masked(el) {
      try {
        var s = getComputedStyle(el), v = s.webkitTextSecurity || s.getPropertyValue("-webkit-text-security");
        return !!v && v !== "none";
      } catch (_) {
        return false;
      }
    }
    function credential(el) {
      if (!el || el.nodeType !== 1) return false;
      if (was.has(el)) return true;
      var field = el.tagName === "INPUT" || el.tagName === "TEXTAREA";
      if (!field && !el.isContentEditable) return false;
      var is = (el.tagName === "INPUT" && /^password$/i.test(el.getAttribute("type") || el.type || "")) || (field && FILLS.test(el.getAttribute("autocomplete") || "")) || masked(el);
      if (is) was.add(el);
      return is;
    }
    function hold(el) {
      if (credential(el) && (el.tagName === "INPUT" || el.tagName === "TEXTAREA") && !el.readOnly) el.readOnly = true;
    }
    // The field the person is in, through the shadow roots the page made, open or closed.
    function active() {
      for (var a = document.activeElement, r; a && (r = a.shadowRoot || roots.get(a)) && r.activeElement; ) a = r.activeElement;
      return a;
    }
    function fieldOf(e) {
      var t = e.composedPath ? e.composedPath()[0] : e.target, a;
      return credential(t) ? t : credential(a = active()) ? a : null;
    }
    function stop(e) {
      var f = fieldOf(e);
      if (!f || ((e.type === "keydown" || e.type === "keyup") && (e.key === "Tab" || e.key === "Escape"))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      hold(f);
      if (!told) {
        told = true;
        try {
          parent.postMessage({ tiffin: "credential" }, "*");
        } catch (_) {
        }
      }
    }
    ["keydown", "keypress", "keyup", "beforeinput", "paste", "drop", "compositionstart"].forEach(function(k) { addEventListener(k, stop, true); });
    // What reached it another way (the browser filling it, an input method): gone before the page reads it.
    ["input", "change"].forEach(function(k) {
      addEventListener(k, function(e) {
        var f = fieldOf(e);
        if (!f) return;
        e.stopImmediatePropagation();
        if (f.tagName === "INPUT" || f.tagName === "TEXTAREA") f.value = "";
        else f.textContent = "";
        hold(f);
      }, true);
    });
    var CLOSE = "<\/script>", WRITTEN = "<script>(" + guard + ")()" + CLOSE;
    function frame(el) {
      var d = el.getAttribute("srcdoc");
      if (d != null && d.indexOf(WRITTEN) !== 0) el.srcdoc = WRITTEN + d;
    }
    function seen(el) {
      if (!el || el.nodeType !== 1) return;
      if (el.tagName === "IFRAME") frame(el);
      else hold(el);
    }
    function sweep(root) {
      try {
        Array.prototype.forEach.call(root.querySelectorAll("input,textarea,iframe"), seen);
      } catch (_) {
      }
    }
    function watch(root) {
      try {
        new MutationObserver(function(ms) {
          for (var i = 0; i < ms.length; i++) {
            if (ms[i].type === "attributes") seen(ms[i].target);
            else Array.prototype.forEach.call(ms[i].addedNodes, function(n) { seen(n); if (n.nodeType === 1) sweep(n); });
          }
        }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["type", "autocomplete", "readonly", "srcdoc"] });
      } catch (_) {
      }
    }
    watch(document);
    var attach = Element.prototype.attachShadow;
    if (attach) Element.prototype.attachShadow = function(o) {
      var r = attach.call(this, o);
      roots.set(this, r);
      watch(r);
      return r;
    };
  }
  guard();

  // Where the app's own marks lie over the page, in pixels (?tfsafe=top,right,bottom,left from the app, and later
  // {tiffin:'safe', top, right, bottom, left}): the safe box a page keeps its controls in, as var(--tf-safe-top|right|bottom|left).
  // --tf-top stays, equal to the top: pages made before the box read it. A page reads them with its own fallbacks; with none given, nothing is set.
  function safe(m) {
    var k = ["top", "right", "bottom", "left"], r = document.documentElement.style;
    for (var i = 0; i < 4; i++) {
      var v = m[k[i]];
      if (typeof v !== "number" || !isFinite(v) || v < 0 || v > 400) return;
    }
    for (i = 0; i < 4; i++) r.setProperty("--tf-safe-" + k[i], Math.round(m[k[i]]) + "px");
    r.setProperty("--tf-top", Math.round(m.top) + "px");
  }
  try {
    var q = new URLSearchParams(location.search), ts = (q.get("tfsafe") || "").split(",").map(Number), tt = Number(q.get("tftop"));
    if (ts.length === 4) safe({ top: ts[0], right: ts[1], bottom: ts[2], left: ts[3] });
    else if (tt > 0 && tt < 400) document.documentElement.style.setProperty("--tf-top", Math.round(tt) + "px");
  } catch (_) {
  }
  addEventListener("message", function(e) {
    if (e.source === parent && e.data && e.data.tiffin === "safe") safe(e.data);
  });
  // Where the page's words and controls stand ({tiffin:'words', at: [[x, y, w, h]], named}), so that what the app draws over it
  // stands clear of them (web/src/safe.ts): Focus's foot and rail, and the name on its card in the Lounge. `named`: the page
  // says its own name in large type, told it by the app ({tiffin:'named', title}), whatever
  // tongue it is put into (tongue.client.js). Their places only, never what they say.
  var WORDS_MOST = 240, WORDS_TALL = 300, HEADING = 18, wordsAt = 0, called = null;
  function plain(t) { return String(t).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""); }
  // What stands under a sheet of the page's own is not seen: what is on top there, or what holds it, is a solid ground, and no
  // smaller than what it hides (the knob of a stick lies on its ring).
  function under(el, b) {
    var top = document.elementFromPoint(b[0] + b[2] / 2, b[1] + b[3] / 2);
    for (; top && top !== document.body && !top.contains(el) && !el.contains(top); top = top.parentElement) {
      var c = getComputedStyle(top).backgroundColor, a = /rgba\(.*,\s*([\d.]+)\)/.exec(c);
      if (c !== "transparent" && (!a || +a[1] > 0.9) && covers(top, b)) return true;
    }
    return false;
  }
  function covers(el, b) { var r = el.getBoundingClientRect(); return r.width * r.height >= b[2] * b[3]; }
  function words() {
    if ((!focused && called === null) || !document.body) return;
    wordsAt = Date.now();
    var at = [], h = innerHeight, range = document.createRange(), walk = document.createTreeWalker(document.body, 4), n, left = 3000, large = "";
    function add(el, boxes) {
      var near = [], b;
      for (var i = 0; i < boxes.length; i++) {
        b = boxes[i];
        if (b.width > 0 && b.height > 0 && b.height < WORDS_TALL && b.bottom > 0 && b.top < h && b.right > 0 && b.left < innerWidth) near.push([Math.round(b.left), Math.round(b.top), Math.ceil(b.width), Math.ceil(b.height)]);
      }
      if (!near.length || (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true }))) return false;
      near = near.filter(function(b) { return !under(el, b); });
      if (!near.length) return false;
      at = at.concat(near);
      return true;
    }
    while (left-- > 0 && at.length < WORDS_MOST && (n = walk.nextNode())) {
      if (!/\S/.test(n.nodeValue) || !n.parentElement || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(n.parentElement.tagName)) continue;
      range.selectNodeContents(n);
      if (add(n.parentElement, range.getClientRects()) && called && parseFloat(getComputedStyle(n.parentElement).fontSize) >= HEADING) large += plain(typeof __tiffinWritten === "function" ? __tiffinWritten(n) : n.nodeValue);
    }
    document.querySelectorAll("button,a[href],input,select,summary,[role=button]").forEach(function(el) { if (at.length < WORDS_MOST + 40) add(el, [el.getBoundingClientRect()]); });
    // And what the page listens to a finger on, words or none (a stick, a pad, a dial): all but what is as large as the page itself.
    pads = pads.filter(function(p) { return p.deref(); });
    pads.forEach(function(p) {
      var el = p.deref(), r = el.isConnected && el.getBoundingClientRect();
      if (r && r.width * r.height <= innerWidth * h * 0.4 && at.length < WORDS_MOST + 80) add(el, [r]);
    });
    say({ tiffin: "words", at: at, named: !!called && large.indexOf(called) >= 0 });
  }
  // Once the page stands in Focus, often while the app's marks are up as it opens (a page puts another screen in the first
  // one's place, and they stood where that one had room), and before a touch brings them back.
  function wordsSoon() {
    [60, 500, 900, 1500, 2100, 2700, 3300, 3900, 4500, 6000, 8000, 12000].forEach(function(ms) { setTimeout(function() { if (Date.now() - wordsAt > 250) words(); }, ms); });
  }
  addEventListener("message", function(e) {
    if (e.source !== parent || !e.data) return;
    if (e.data.tiffin === "named" && typeof e.data.title === "string") { called = plain(e.data.title); wordsAt = 0; wordsSoon(); }
    else if (/^(safe|shown|inside)$/.test(e.data.tiffin)) wordsSoon();
  });
  ["pointerdown", "pointermove"].forEach(function(k) {
    addEventListener(k, function() { if (Date.now() - wordsAt > 700) words(); }, { passive: true, capture: true });
  });
  addEventListener("resize", wordsSoon);

  // The app's hold stops the page's own loop too (#570 ③): while held (off the stage, or covered) and once its first frame is
  // drawn, the frames a page asks for wait, and run when it goes on. Not in focus. A page keeping time with tiffinTime keeps its hold and resume.
  // The pause menu ({tiffin:'still', on}, App.tsx; owner 12-23: Escape opens a menu, as in a game) holds the work in Focus too, whole:
  // its frames, its clock (performance.now and the time a frame is given; Date stays the day's), its timers, what sounds and what
  // moves by CSS. It goes on from the very moment it stood at.
  var RAF = window.requestAnimationFrame.bind(window), CAF = window.cancelAnimationFrame.bind(window), drewOnce = false, gated = [], gid = 0;
  var NOW = performance.now.bind(performance), still = false, stillAt = 0, lost = 0, drawnFrom = 0;
  // Within the one frame drawn while it stands the clock goes on: a page that works for some milliseconds a frame would never be done.
  performance.now = function() { return (!still ? NOW() : drawnFrom ? stillAt + NOW() - drawnFrom : stillAt) - lost; };
  function gate() {
    return still || (drewOnce && typeof L === "object" && L.paused && !inside()) || yields();
  }
  // While the app moves, one not looked at draws nothing, nor does one that takes the thread whole for each frame: the hand's frames come first.
  function yields() { return easing && (unseen || (cost > LONG && !inside())); }
  function frame(f) {
    var id;
    if (gate()) gated.push([id = -(++gid), f]);
    // Its last frames were long: a breath before the next, or on a phone's one thread nothing of the app's is heard between them (its Back, 12-28).
    else if (cost > LONG) { id = -(++gid); breaths.set(id, 0); LATER(function() { if (breaths.has(id)) breaths.set(id, RAF(function(t) { breaths.delete(id); run(id, f, t); })); }, unseen || offStage ? Math.min(cost * 2, 600) : BREATH); }
    // One not looked at takes a longer one: a press may come at any moment, and waits out the frame it falls in.
    // The app moves under a finger (web/src/moving.ts): a work that takes much of a frame draws every second one, and the app has the other.
    else if (easing && cost > HALF) { id = -(++gid); breaths.set(id, RAF(function() { if (breaths.has(id)) breaths.set(id, RAF(function(t) { breaths.delete(id); run(id, f, t); })); })); }
    // One already on its way as the work was held waits with the others.
    else id = RAF(function(t) { run(id, f, t); });
    return id;
  }
  var cost = 0, easing = false, HALF = 5, LONG = 40, BREATH = 16, LATER = window.setTimeout.bind(window), breaths = new Map();
  window.tiffinLater = LATER;
  function run(id, f, t) {
    if (still || (yields() && !resized)) return gated.push([id, f]);
    resized = false;
    draws(f, t);
  }
  // How many of the frames drawn next are looked at for the work's own picture (looks).
  var eyes = 0;
  function draws(f, t) {
    var at = NOW();
    f(t - lost);
    cost = Math.max(cost * .9, NOW() - at);
    // What a canvas drew by the graphics chip is there to be read only until this frame is over.
    if (eyes) eyes = looks() ? 0 : eyes - 1;
  }
  // Laid out anew as it waits for the app to be still: its canvas may be empty now, so it draws the one frame.
  var resized = false;
  function drawsLaid() {
    var q = gated;
    if (!q.length) { resized = true; return; }
    gated = [];
    RAF(function(t) { q.forEach(function(g) { draws(g[1], t); }); });
  }
  window.requestAnimationFrame = frame;
  window.cancelAnimationFrame = function(id) {
    gated = gated.filter(function(g) { return g[0] !== id; });
    if (id > 0) CAF(id);
    else if (breaths.has(id)) { CAF(breaths.get(id)); breaths.delete(id); }
  };
  function ungate() {
    var q = gated;
    gated = [];
    for (var i = 0; i < q.length; i++) frame(q[i][1]);
  }
  // A timer that runs out while held is run as the work goes on; a beat (setInterval) is skipped.
  // One leaving the screen for its card (sings) stands in what it draws alone: its timers are often what keeps its music going.
  var due = [], sings = false;
  [["setTimeout", true], ["setInterval", false]].forEach(function(k) {
    var set = window[k[0]].bind(window);
    window[k[0]] = function(f, ms) {
      if (typeof f !== "function") return set(f, ms);
      var a = Array.prototype.slice.call(arguments, 2), id = set(function() {
        if (!still || sings) f.apply(window, a);
        else if (k[1]) due.push([id, f, a]);
      }, ms);
      return id;
    };
  });
  ["clearTimeout", "clearInterval"].forEach(function(k) {
    var clear = window[k].bind(window);
    window[k] = function(id) {
      due = due.filter(function(d) { return d[0] !== id; });
      clear(id);
    };
  });
  // What sounds: the page's audio contexts, and its films and songs, those it never put in the document too.
  // Not the work looked at ({tiffin:'away', on}: InPlace.tsx), it makes no sound, whatever it asks for meanwhile: that is played as it is come back to.
  var contexts = [], players = new Set(), stood = [], silent = false, hushed = new Set();
  function hushCtx(c) { hushed.add(c); c.suspend().catch(function() {}); }
  ["AudioContext", "webkitAudioContext"].forEach(function(k) {
    if (window[k]) window[k] = new Proxy(window[k], { construct: function(A, a, as) {
      var c = Reflect.construct(A, a, as);
      if (!c.suspend) return c;
      var go = c.tiffinGo = c.resume;
      c.resume = function() { if (!silent) return go.call(c); hushed.add(c); return Promise.resolve(); };
      contexts.push(c);
      c.addEventListener("statechange", function() { if (silent && c.state === "running") hushCtx(c); });
      // One made now would have begun by itself.
      if (silent) hushCtx(c);
      return c;
    } });
  });
  var PLAY = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function() {
    players.add(this);
    if (silent) { hushed.add(this); return Promise.resolve(); }
    return PLAY.call(this);
  };
  document.addEventListener("play", function(e) { if (silent && e.target.pause) { hushed.add(e.target); e.target.pause(); } }, true);
  function silence(on) {
    if (on === silent) return;
    silent = on;
    // Its sound goes first (sound.ts), and only then does what makes it stop.
    var fade = window.tiffinFade ? window.tiffinFade(on) : 0;
    if (on) {
      if (fade) LATER(function() { if (silent) stopSound(); }, fade);
      else stopSound();
      return;
    }
    var go = hushed;
    hushed = new Set();
    go.forEach(function(s) { (s.suspend ? s.resume() : s.play()).catch(function() {}); });
  }
  function stopSound() {
    document.querySelectorAll("video,audio").forEach(function(m) { players.add(m); });
    players.forEach(function(m) { if (!m.paused) { hushed.add(m); m.pause(); } });
    contexts.forEach(function(c) { if (c.state === "running") hushCtx(c); });
  }
  // Why it is held: under the app's menu, or off the stage (the app's 'pause'), and there only once it stands: its loader is let finish.
  var inMenu = false, offStage = false, unseen = false;
  function tellHeld() { silence(inMenu || (offStage && !sings) || unseen); stand(inMenu || (offStage && stoodUp)); }
  // The keys down as it stopped: their lift is the menu's to hear, so the page is told it now, or it would run on by itself after.
  var down = new Map();
  addEventListener("keydown", function(e) { down.set(e.code, e); }, true);
  addEventListener("keyup", function(e) { down.delete(e.code); }, true);
  function stand(on) {
    if (on === still) return;
    if (on) {
      down.forEach(function(e) { (document.activeElement || document).dispatchEvent(new KeyboardEvent("keyup", { key: e.key, code: e.code, keyCode: e.keyCode, bubbles: true })); });
      down.clear();
      stillAt = NOW();
      still = true;
      document.documentElement.setAttribute("data-tf-still", "");
      // What the page animates from its script; its CSS animations stand by data-tf-still.
      (document.getAnimations ? document.getAnimations() : []).forEach(function(a) {
        if (a.playState === "running" && !(window.CSSAnimation && a instanceof CSSAnimation)) { a.pause(); stood.push(function() { a.play(); }); }
      });
      return;
    }
    still = false;
    lost += NOW() - stillAt;
    document.documentElement.removeAttribute("data-tf-still");
    var go = stood, q = due;
    stood = [];
    due = [];
    go.forEach(function(f) { f(); });
    if (!gate()) ungate();
    q.forEach(function(d) { d[1].apply(window, d[2]); });
  }
  addEventListener("message", function(e) {
    if (e.source !== parent || !e.data) return;
    if (e.data.tiffin === "still") { inMenu = e.data.on === true; tellHeld(); }
    else if (e.data.tiffin === "ease") { easing = e.data.on === true; if (!gate()) ungate(); }
    else if (e.data.tiffin === "away") { unseen = e.data.on === true; tellHeld(); if (!gate()) ungate(); }
    // Out of Focus it is a card's page again, held or not as the card is.
    else if (e.data.tiffin === "inside" && e.data.on !== true) { inMenu = false; tellHeld(); }
    // From its start again, in the frame it has.
    else if (e.data.tiffin === "again") location.reload();
    // The person's finger or key in the app (sound.ts): a context that waits here, silent, may run from now on.
    else if (e.data.tiffin === "touch" && silent) hushed.forEach(function(s) { if (s.tiffinGo && s.state === "suspended") s.tiffinGo.call(s).catch(function() {}); });
  });
  // The screen turned while it stands: a canvas made anew is empty, so one frame is drawn, a moment on.
  // The camera (src/play/lens.client.js) asks the same as it moves: 'tiffindraw'.
  var drawing = false;
  function drawOnce() {
    if (drawing) return;
    drawing = true;
    RAF(function() {
      drawing = false;
      var q = still ? gated : [];
      // A tenth of a millisecond on: next to nothing moves, and nothing divides by none.
      if (still) { gated = []; stillAt += 0.1; }
      drawnFrom = NOW();
      try { q.forEach(function(g) { g[1](stillAt - lost); }); } finally { if (still) stillAt += NOW() - drawnFrom; drawnFrom = 0; }
      dispatchEvent(new CustomEvent("tiffindrew"));
    });
  }
  addEventListener("resize", function() { if (still) drawOnce(); else if (yields()) drawsLaid(); });
  addEventListener("tiffindraw", drawOnce);
  // Held, the page's CSS animations stand too, and it hears 'tiffincalm' {on}.
  function calm(on) {
    if (on && !inside()) document.documentElement.setAttribute("data-tf-calm", "");
    else document.documentElement.removeAttribute("data-tf-calm");
    dispatchEvent(new CustomEvent("tiffincalm", { detail: { on: on } }));
  }

  // What a page keeps (Web Storage, cookies, IndexedDB) where its sandbox denies it: src/play/store.client.js, added before this.

  // Drag: a clearly sideways drag (the page turn) or vertical drag (the next tiffin) that scrolled nothing, on an element
  // the work does not claim, is the app's. Sideways drags carry dx, vertical ones dy.
  var sy, sx, sc, claimed, axis, dy, dx, pts;
  // Which way the app turns this page's tab ({tiffin:'stage', turns}): up and down unless it says sideways.
  var turns = "y";
  addEventListener("message", function(e) {
    if (e.source === parent && e.data && e.data.tiffin === "stage" && (e.data.turns === "x" || e.data.turns === "y")) turns = e.data.turns;
  });
  function scrolls(t) {
    var s = [];
    for (var e = t; e && e.nodeType === 1; e = e.parentElement) {
      if (e.scrollHeight > e.clientHeight + 1) s.push([e, e.scrollTop]);
    }
    var d = document.scrollingElement;
    if (d) s.push([d, d.scrollTop]);
    return s;
  }
  function owns(t) {
    for (var e = t; e && e.nodeType === 1; e = e.parentElement) {
      var a = getComputedStyle(e).touchAction;
      if (a === "none" || a.indexOf("pan-x") === 0 || a === "pinch-zoom") return true;
      // What the page moves with the finger (a chart, a map, a sketch, a dial) listens for the moving finger on itself, or is a
      // canvas or svg it listens to: the drag is the page's, without Focus. A listener on the window, document, html or body
      // claims nothing, or the person could never sweep on to the next page.
      if (e === document.documentElement || e === document.body) continue;
      if (moving.has(e) || e.onpointermove || e.ontouchmove || e.onmousemove || ((heard.has(e) || moving.has(e)) && /^(CANVAS|svg)$/.test(e.tagName))) return true;
    }
    return false;
  }
  // A scroller that moved a moment ago (the hand just ran it to its end, or it is still gliding) keeps the next touch: a flick
  // that reaches the end must not turn the page on the same breath. Only a scroller under the finger counts.
  var scrolled = /* @__PURE__ */ new WeakMap(), settling = false, asOpened = true, footAt = 0;
  addEventListener("scroll", function(e) {
    var t = e.target;
    if (asOpened) { asOpened = false; say({ tiffin: "scrolled" }); }
    scrolled.set(t === document ? document.documentElement : t, e.timeStamp);
    clearTimeout(footAt);
    footAt = setTimeout(function() { sayFoot(); }, 160);
  }, { passive: true, capture: true });
  function glides(t, now) {
    for (var e = t; e && e.nodeType === 1; e = e.parentElement) {
      var at = scrolled.get(e);
      if (at != null && now - at < 300) return true;
    }
    return false;
  }
  function moved() {
    for (var i = 0; i < sc.length; i++) if (sc[i][0].scrollTop !== sc[i][1]) return true;
    return false;
  }
  function say(m) {
    try {
      parent.postMessage(m, "*");
    } catch (_) {
    }
  }
  // Focus (the app's {tiffin:'inside', on}): the person plays the page with their hands and the app lets it keep every
  // drag, key, wheel and tap, as for a work that has entered itself (window.tiffinInside, which the page sets and the app never overwrites).
  // `game`: the app knows it for a game (its category says so), whether or not the page does.
  var focused = false, game = false;
  // How far down a game its top edge reaches (`atTop`), and how long after Focus begins a tap is still the way in (a double tap).
  var TOP = 48, SECOND = 450;
  function inside() {
    return focused || !!window.tiffinInside;
  }
  addEventListener("message", function(e) {
    if (e.source !== parent || !e.data || e.data.tiffin !== "inside") return;
    var was = focused;
    focused = e.data.on === true;
    game = e.data.game === true;
    // A page grown from its card said it is a game before Focus was there to hear it.
    if (focused && !was && document.readyState !== "loading") declare();
  });
  // A page played with the hands (a game, a simulator) says so with <meta name="tiffin-mode" content="play">, or posts {tiffin:'play'}
  // itself: the app then offers it full screen. It only changes how that offer looks; the app never enters for the person.
  function declare() {
    var m = document.querySelector('meta[name="tiffin-mode"]');
    if (m && m.getAttribute("content") === "play") say({ tiffin: "play" });
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", declare);
  else declare();
  // Its first frame drawn ({tiffin:'ready'}, two animation frames after the document is read), and again when the app says
  // the page is on stage ('shown'): the app keeps the page's colour over a frame that has not drawn (#513).
  // WebKit holds back animation frames in a frame from another origin, so a short timer says it too, whichever comes first.
  function ready() {
    var said = false;
    function once() { if (!said) { said = true; drewOnce = true; say({ tiffin: "ready" }); } }
    RAF(function() { RAF(once); });
    setTimeout(once, 150);
  }
  // It hears from now on: the app tells it at once whether it is looked at, and it may draw long before its document is read.
  say({ tiffin: "here" });
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", ready);
  else ready();
  addEventListener("message", function(e) {
    if (e.source === parent && e.data && e.data.tiffin === "shown") {
      ready();
      if (stoodUp) say({ tiffin: "settled" });
    }
  });
  // The work itself stands ({tiffin:'settled'}), not only its first frame: its document and the files it asks for are in, and
  // no loader of its own is up. Until then the app keeps the work's picture over it, so a wait is
  // never a page's name on a flat colour. A press in the page ends the wait whatever it says, and so does 10 s of it running,
  // unless its loader is up and still at work (its files coming, its bar moving, its thread busy: a game of 26 MB, 12-24): that waits
  // up to a minute, and says so ('waiting').
  var stoodUp = false, saidWaits = false, bar = "", busyAt = NOW(), onWay = new Map(), stirredAt = NOW(), ranFor = 0, tickAt = NOW(), LOADER = /(^|[-_\s])(ld|load|loader|loading|preload|preloader|boot|splash)([-_\s]|$)/i;
  function fileAsked(u) { try { u = new URL(u, document.baseURI).href; } catch (_) { return; } if (/^http/.test(u)) { onWay.set(u, (onWay.get(u) || 0) + 1); stirredAt = NOW(); } return u; }
  function fileCame(u) { var n = onWay.get(u); if (n > 1) onWay.set(u, n - 1); else onWay.delete(u); stirredAt = NOW(); }
  if (window.fetch) {
    var FETCH = window.fetch;
    window.fetch = function(r) {
      var u = stoodUp ? null : fileAsked(r && r.url || r), p = FETCH.apply(window, arguments);
      if (u) p.catch(function() { fileCame(u); });
      return p;
    };
  }
  var XOPEN = XMLHttpRequest.prototype.open, XSEND = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function(m, u) { this.__tfu = u; return XOPEN.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function() {
    var u = stoodUp ? null : fileAsked(this.__tfu);
    if (u) this.addEventListener("loadend", function() { fileCame(u); });
    return XSEND.apply(this, arguments);
  };
  // A file is in once its body is (its timing entry), not once its headers are.
  try { new PerformanceObserver(function(l) { if (!stoodUp) l.getEntries().forEach(function(e) { fileCame(e.name); }); }).observe({ type: "resource", buffered: true }); } catch (_) {
  }
  function shownArea(e) {
    var r = e.getBoundingClientRect(), o = 1;
    if (!r.width || !r.height || getComputedStyle(e).visibility === "hidden") return 0;
    for (var n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity;
    return o > .1 ? r.width * r.height / (innerWidth * innerHeight) : 0;
  }
  // The page's own loader: what says it is one (a progress bar), or is named one and covers the screen with nothing on it to press.
  function loaderUp() {
    return [].find.call(document.querySelectorAll("progress,[role=progressbar],[aria-busy=true],[id],[class]"), function(e) {
      if (e.matches("progress:not([value]),[role=progressbar][aria-label*=oad i],[aria-busy=true]")) return shownArea(e) > 0;
      return LOADER.test(e.id + " " + (e.getAttribute("class") || "")) && !e.querySelector("button,a[href],input,select,textarea,[role=button]") && shownArea(e) > .5;
    });
  }
  // Its own picture is on its screen ({tiffin:'pictured'}), though files of it (its sound, what comes later) are still on their way: the app
  // takes the poster off it then, and goes on counting it as loading until it stands. Looked at a few times a second until it is there, from
  // what lies on top down: what is seen through is passed, and a ground that is not (a name on it before the work begins) ends the look. It is
  // a picture if it has something drawn over much of the screen, or one thing of many colours: not a name on a flat ground, nor a wash. It is there once it has been
  // still for a moment, as its parts come in one by one, or moving for a while.
  var WIDE = 36, TALL = 72, LOOKS = 3, eye = null, seen = null, upAt = 0, sameAt = 0, pictured = false, lookedAt = 0;
  function solid(c) {
    var m = /^rgba\(.*,\s*([\d.]+)\)$|\/\s*([\d.]+)\)$/.exec(c);
    return m ? +(m[1] || m[2]) >= .5 : true;
  }
  // How much of it is there to see: nothing where it lies over less than half the screen.
  function overScreen(e) {
    var r = e.getBoundingClientRect(), w = Math.min(r.right, innerWidth) - Math.max(r.left, 0), h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0), o = 1;
    if (w <= 0 || h <= 0 || w * h < innerWidth * innerHeight * .5 || getComputedStyle(e).visibility === "hidden") return 0;
    for (var n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity;
    return o;
  }
  function loaded(i) { return i.complete && i.naturalWidth * i.naturalHeight > 9e4; }
  function pixels(e) {
    if (!eye) { var c = document.createElement("canvas"); c.width = WIDE; c.height = TALL; eye = c.getContext("2d"); eye.imageSmoothingQuality = "high"; }
    eye.clearRect(0, 0, WIDE, TALL);
    eye.drawImage(e, 0, 0, WIDE, TALL);
    return eye.getImageData(0, 0, WIDE, TALL).data;
  }
  function isPicture(d) {
    var tones = new Set(), parts = new Set(), rows = new Set();
    for (var i = 0; i < d.length; i += 4) {
      var at = i / 4, x = at % WIDE, y = (at - x) / WIDE;
      tones.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4);
      [x < WIDE - 1 ? i + 4 : -1, i + WIDE * 4].forEach(function(j) { if (j > 0 && j < d.length && Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]) > 36) { rows.add(y / 12 | 0); parts.add((y / 12 | 0) * 6 + (x / 6 | 0)); } });
    }
    return (parts.size > 9 && rows.size > 3) || (tones.size > 40 && parts.size > 6);
  }
  // What is on the screen now: 0 nothing to see yet, 1 a picture that stands still (a file of its), or the pixels of one it draws.
  function onScreen() {
    var all = document.body ? document.body.getElementsByTagName("*") : [];
    for (var i = all.length - 1; i >= 0; i--) {
      var e = all[i], o = overScreen(e), c, d, u;
      if (o < .5) continue;
      if (e.tagName === "CANVAS") {
        d = pixels(e);
        for (var k = 3, n = 0; k < d.length; k += 4) if (d[k] > 127) n++;
        if (n * 2 > WIDE * TALL) return isPicture(d) ? d : 0;
      } else if (e.tagName === "IMG") { if (loaded(e)) return 1; } else if (e.tagName === "VIDEO") { if (e.readyState > 1 && e.currentTime > .2) return 1; }
      c = getComputedStyle(e);
      u = /^url\("([^"]+)"\)/.exec(c.backgroundImage);
      if (u && /cover|contain|100%/.test(c.backgroundSize)) {
        if (/^(data|blob):/.test(u[1]) || performance.getEntriesByName(u[1]).some(function(f) { return f.responseEnd > 0; })) return 1;
      }
      if (solid(c.backgroundColor) || (/gradient/.test(c.backgroundImage) && (c.backgroundImage.match(/rgba?\([^)]*\)|color\([^)]*\)/g) || []).every(solid))) return 0;
    }
    return 0;
  }
  // Whether there was a picture to see, this time.
  function looks() {
    var d = 0, now = NOW(), moved = 0;
    try { if (!loaderUp()) d = onScreen(); } catch (_) {
    }
    if (!d) { if (eyes < 2) { seen = null; upAt = 0; } return false; }
    if (!upAt) upAt = sameAt = now;
    if (seen && d !== 1 && seen !== 1) for (var i = 0; i < d.length; i += 4) moved += Math.abs(d[i] - seen[i]) + Math.abs(d[i + 1] - seen[i + 1]) + Math.abs(d[i + 2] - seen[i + 2]);
    if (moved / (WIDE * TALL) > 12) sameAt = now;
    seen = d;
    if ((now - sameAt > 300 || now - upAt > 1200) && !pictured) { pictured = true; say({ tiffin: "pictured" }); }
    return true;
  }
  function standUp() { if (!stoodUp) { stoodUp = true; onWay.clear(); say({ tiffin: "settled" }); tellHeld(); } }
  (function lookAgain() {
    if (stoodUp) return;
    var now = NOW(), gap = now - tickAt;
    tickAt = now;
    // Held (a neighbour, or covered), its loader cannot finish either: that time is not counted.
    if (drewOnce && !gate()) ranFor += gap;
    // What it draws next is looked at, a few of its turns in case another draws first, or, where none came since (it draws off the page, or stands still), what is there now.
    if (drewOnce && !pictured && now - lookedAt > 200) { if (eyes === LOOKS) looks(); lookedAt = now; eyes = LOOKS; }
    var ld = ranFor > 3000 && loaderUp(), at = ld ? ld.outerHTML : "";
    if (at !== bar || gap > 700 || onWay.size) busyAt = now;
    bar = at;
    var waits = ld && now - busyAt < 5000;
    if (waits && !saidWaits) { saidWaits = true; say({ tiffin: "waiting" }); }
    if (ranFor > (waits ? 60000 : 10000) || (drewOnce && document.readyState === "complete" && (!onWay.size || now - stirredAt > 4000) && now - stirredAt > 400 && !loaderUp())) return standUp();
    setTimeout(lookAgain, 120);
  })();
  ["pointerdown", "keydown"].forEach(function(k) { addEventListener(k, function(e) { if (e.isTrusted) standUp(); }, true); });
  function y(t) {
    return t.screenY || t.clientY;
  }
  function x(t) {
    return t.screenX || t.clientX;
  }
  addEventListener("touchstart", function(e) {
    if (e.touches.length !== 1) {
      if (axis === "y") say({ tiffin: "release", dy: 0, v: 0 });
      if (axis === "x") say({ tiffin: "release", dx: 0, v: 0 });
      sy = null;
      return;
    }
    var t = e.touches[0];
    sx = x(t);
    sy = y(t);
    axis = null;
    dy = 0;
    dx = 0;
    pts = [[e.timeStamp, sy]];
    sc = scrolls(e.target);
    claimed = owns(e.target);
    settling = glides(e.target, e.timeStamp);
    say({ tiffin: "touch", kit: !!window.tiffinKit, claimed: claimed });
  }, { passive: true, capture: true });
  addEventListener("touchmove", function(e) {
    if (sy == null) return;
    // In Focus (State B) the drag is the page's: on what the page claims, where nothing in it scrolls that way, the finger is
    // kept, or the browser takes the drag as a pan and cancels the page's pointer mid-stroke.
    if (inside()) {
      var f = e.touches[0], fy = y(f) - sy, fx = x(f) - sx;
      if (claimed && e.cancelable && !(Math.abs(fy) >= Math.abs(fx) ? canScroll(e.target, -fy) : canScrollX(e.target, -fx))) e.preventDefault();
      return;
    }
    if (e.defaultPrevented) claimed = true;
    var t = e.touches[0], ddx = x(t) - sx, ddy = y(t) - sy, now = e.timeStamp;
    if (axis == null && (Math.abs(ddx) > 10 || Math.abs(ddy) > 10)) {
      // A drag on what the page claims, where nothing in the page would scroll, is kept on the page ("keep"): no pan of the
      // app around it takes the finger away (a pan would cancel the page's own pointer events mid-stroke).
      // State A (docs/INTERACTION_SPEC.md §1): the axis the pages turn along is the app's even there, once nothing scrolls
      // that way; only the cross axis is kept. A still scrolling page keeps the finger (settling), as everywhere.
      var vert = Math.abs(ddy) >= Math.abs(ddx), scrolls = vert ? canScroll(e.target, -ddy) : canScrollX(e.target, -ddx);
      var along = turns === "y" ? Math.abs(ddy) > 1.5 * Math.abs(ddx) : Math.abs(ddx) > 1.5 * Math.abs(ddy);
      axis = claimed ? (scrolls || settling ? "no" : along ? turns : "keep") : settling ? "no" : Math.abs(ddy) > 1.5 * Math.abs(ddx) ? (canScroll(e.target, -ddy) ? "no" : "y") : Math.abs(ddx) > 1.5 * Math.abs(ddy) ? (canScrollX(e.target, -ddx) ? "no" : "x") : "no";
      if (axis === "x") pts = [[e.timeStamp, sx]];
      if (axis === "x" || axis === "y") lock();
    }
    if (axis === "keep") {
      if (e.cancelable) e.preventDefault();
      return;
    }
    if ((axis === "y" || axis === "x") && ((claimed && axis !== turns) || moved())) {
      say(axis === "y" ? { tiffin: "release", dy: 0, v: 0 } : { tiffin: "release", dx: 0, v: 0 });
      axis = "no";
      unlock();
      return;
    }
    if (axis !== "y" && axis !== "x") return;
    if (e.cancelable) e.preventDefault();
    pts.push([now, axis === "y" ? y(t) : x(t)]);
    while (pts.length > 2 && now - pts[0][0] > 100) pts.shift();
    if (axis === "y") { dy = ddy; say({ tiffin: "drag", dy, at: performance.timeOrigin + e.timeStamp }); }
    else { dx = ddx; say({ tiffin: "drag", dx, at: performance.timeOrigin + e.timeStamp }); }
  }, { passive: false, capture: true });
  function end(e) {
    if (sy == null) return;
    sy = null;
    unlock();
    if (axis !== "y" && axis !== "x") {
      axis = null;
      return;
    }
    var a = pts[0], b = pts[pts.length - 1], v = e.timeStamp - b[0] > 160 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]);
    say(axis === "y" ? { tiffin: "release", dy, v } : { tiffin: "release", dx, v });
    axis = null;
  }
  addEventListener("touchend", end, { passive: true, capture: true });
  // Every way a finger can be taken away lets the drag go where it began, once (#570): the touch cancelled, the pointer
  // cancelled (the system took the gesture: a selection, a callout), the window losing focus, the page hidden or left.
  // The app puts a cancelled drag back and never turns on it.
  function cancel() {
    var a = axis;
    sy = null;
    axis = null;
    unlock();
    if (a === "y") say({ tiffin: "release", dy: 0, v: 0, cancel: true });
    if (a === "x") say({ tiffin: "release", dx: 0, v: 0, cancel: true });
  }
  addEventListener("touchcancel", cancel, { passive: true, capture: true });
  // In Focus no drag is the app's.
  addEventListener("pointercancel", function(e) {
    if (e.pointerType === "touch" && !inside()) cancel();
  }, { passive: true, capture: true });
  addEventListener("blur", cancel);
  addEventListener("pagehide", cancel);
  // A page that sends itself away (location.href) is gone from its card: the app puts it back (web/src/left.ts).
  addEventListener("pagehide", function() {
    say({ tiffin: "left", page: (location.pathname.match(/^\/play\/([\w-]+)/) || [])[1] });
  });
  document.addEventListener("visibilitychange", function() {
    if (document.hidden) cancel();
  });
  // While a drag is the app's, the app hears it is still held every 100 ms, even with the finger still: a drag it stops hearing
  // from (a release lost on the way) it puts back itself.
  var beat = 0;
  function lock() {
    clearInterval(beat);
    beat = setInterval(function() { say({ tiffin: "holding" }); }, 100);
    try { getSelection().removeAllRanges(); } catch (_) {}
  }
  function unlock() {
    clearInterval(beat);
    beat = 0;
  }

  // A page's words are never picked up by a press, on the stage or in focus: no selection, no handles, no Copy / Translate
  // callout (#570; owner 2026-12-16, a long press on a game and a drag over its own log both selected). Fields and what the
  // page made editable keep theirs. data-tf-stage still marks the page on the stage (not in focus).
  var STAGE = "html[data-tf-calm] *,html[data-tf-calm] *::before,html[data-tf-calm] *::after,html[data-tf-still] *,html[data-tf-still] *::before,html[data-tf-still] *::after{animation-play-state:paused!important}:not(input):not(textarea):not([contenteditable]):not([contenteditable] *){-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important}";
  function editable(t) {
    return !!t && t.nodeType === 1 && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  }
  function staged() {
    var on = !inside();
    if (on) document.documentElement.setAttribute("data-tf-stage", "");
    else document.documentElement.removeAttribute("data-tf-stage");
  }
  function stageStyle() {
    var st = document.createElement("style");
    st.setAttribute("data-tiffin", "stage");
    st.textContent = STAGE;
    (document.body || document.documentElement).appendChild(st);
    staged();
  }
  staged();
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", stageStyle);
  else stageStyle();
  ["selectstart", "contextmenu"].forEach(function(k) {
    addEventListener(k, function(e) {
      if (!editable(e.target)) e.preventDefault();
    }, true);
  });
  addEventListener("message", function(e) {
    if (e.source !== parent || !e.data || e.data.tiffin !== "inside") return;
    staged();
    if (e.data.on !== true) try { getSelection().removeAllRanges(); } catch (_) {}
  });

  // A game being played (it says so, `declare`) has the screen alone (owner 12-23: "작품설명때문에 게임에 몰입안됨"): a press or a key
  // on it sends the app's marks away at once, and neither a tap nor a mouse brings them, but at its top edge. The device's
  // own inset lies over that edge, so it is counted from under it.
  function played() {
    var m = document.querySelector('meta[name="tiffin-mode"]');
    return focused && (game || (!!m && m.getAttribute("content") === "play"));
  }
  function atTop(y) {
    return y < TOP + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tf-safe-top")) || 0);
  }
  addEventListener("pointerdown", function(e) {
    if (played() && !atTop(e.clientY)) say({ tiffin: "away" });
  }, true);
  addEventListener("keydown", function(e) {
    if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(Tab|Escape|Shift)$/.test(e.key) && played()) say({ tiffin: "away" });
  }, true);
  // While a finger, a button of the mouse or a key is down on it the whole screen is the game's, and the app's marks take no press; the last
  // one lifted, it says so, and where its words and controls stand by then, just before the marks come back. One the system lost is let go by the next finger.
  var held = new Set();
  function holds(id) { held.add(id); say({ tiffin: "hand", on: true }); }
  function lets(id) { if (held.delete(id) && !held.size) { say({ tiffin: "hand", on: false }); setTimeout(words, 1400); } }
  addEventListener("pointerdown", function(e) {
    if (!played()) return;
    if (e.isPrimary) held.clear();
    holds(e.pointerId);
  }, true);
  ["pointerup", "pointercancel"].forEach(function(k) { addEventListener(k, function(e) { lets(e.pointerId); }, true); });
  addEventListener("pointermove", function(e) { if (e.pointerType === "mouse" && !e.buttons) lets(e.pointerId); }, true);
  addEventListener("keydown", function(e) { if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(Tab|Escape|Shift)$/.test(e.key) && played()) holds(e.code); }, true);
  addEventListener("keyup", function(e) { lets(e.code); }, true);
  addEventListener("blur", function() { held.forEach(lets); });
  // A page that holds the mouse (pointer lock): the browser takes Escape to let it go, and the page never hears the key. It is the
  // menu's all the same, as in a game; the page letting the mouse go itself is not.
  var locked = false, freed = false;
  if (document.exitPointerLock) {
    var FREE = document.exitPointerLock;
    document.exitPointerLock = function() { freed = true; return FREE.call(document); };
    document.addEventListener("pointerlockchange", function() {
      var on = !!document.pointerLockElement;
      if (locked && !on && !freed && focused && document.hasFocus()) say({ tiffin: "key", key: "Escape" });
      locked = on;
      freed = false;
    });
  }
  // Every Escape pressed here is told, whatever the work does with it: over the whole screen, two lead out.
  addEventListener("keydown", function(e) { if (e.key === "Escape" && !e.repeat && e.isTrusted) say({ tiffin: "esc" }); }, true);
  // Escape a game keeps for itself (its own pause) still brings the app's marks, ✕ among them: the key is never a dead end (owner 12-23).
  var escaped = false;
  addEventListener("keydown", function(e) {
    if (e.key !== "Escape" || !played()) return;
    escaped = false;
    setTimeout(function() { if (!escaped) say({ tiffin: "tap" }); });
  }, true);
  // Touch and a moving mouse: the app only hears that they happened.
  addEventListener("pointerdown", function(e) {
    if (e.pointerType !== "touch") say({ tiffin: "touch" });
  }, true);
  // A mouse is on it by going over it: every 160 px of its way counts once.
  var way = 0, wx = null, wy = 0;
  addEventListener("pointermove", function(e) {
    if (e.pointerType !== "mouse" || !e.isTrusted) return;
    if (wx !== null) way += Math.hypot(e.clientX - wx, e.clientY - wy);
    wx = e.clientX; wy = e.clientY;
    if (way > 160) { way = 0; say({ tiffin: "passes" }); }
  }, { passive: true, capture: true });
  // The app's player curtain is down over the page ({tiffin:'under', on}, web/src/Player.tsx; owner 12-26): a still press on the page
  // closes it and presses nothing here. The page has had the finger come down, so it is told that press was called off; a drag, a
  // scroll and a long press are the page's as ever. Heard before the page's own listeners, and before the tap below.
  var below = false, lifts = false, ux = 0, uy = 0, ut = -1;
  addEventListener("message", function(e) {
    if (e.source === parent && e.data && e.data.tiffin === "under") below = e.data.on === true;
  });
  addEventListener("pointerdown", function(e) {
    lifts = false;
    ut = below && focused && e.isPrimary ? e.timeStamp : -1;
    ux = e.clientX;
    uy = e.clientY;
  }, true);
  addEventListener("pointercancel", function() { ut = -1; }, true);
  addEventListener("pointerup", function(e) {
    if (ut < 0 || !e.isPrimary || e.isTrusted === false) return;
    lifts = e.timeStamp - ut < 500 && Math.abs(e.clientX - ux) <= 10 && Math.abs(e.clientY - uy) <= 10;
    ut = -1;
    if (!lifts) return;
    e.stopImmediatePropagation();
    say({ tiffin: "under" });
    e.target.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: true }));
  }, true);
  addEventListener("touchend", function(e) {
    if (!lifts || e.isTrusted === false) return;
    e.stopImmediatePropagation();
    if (e.cancelable) { e.preventDefault(); lifts = false; }
    e.target.dispatchEvent(new TouchEvent("touchcancel", { bubbles: true, changedTouches: Array.prototype.slice.call(e.changedTouches) }));
  }, { passive: false, capture: true });
  addEventListener("click", function(e) {
    if (!lifts || e.isTrusted === false) return;
    lifts = false;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
  // A short still press (under 300 ms, within 10 px), finger or mouse: in Focus the app brings its rail and ✕ for it (owner
  // 12-21: hidden in Focus until a short tap). A drag, a stroke or a long press is not one. The page has had it too.
  var tx = 0, ty = 0, tt = -1;
  // A tap on a control of the page's is the page's alone: the app's marks came up over the very buttons being used (review
  // 12-23). Known by its tag, its role or its pointer; one as large as the page itself is no control, so there is always a way out.
  var CONTROL = "button,a[href],input,select,textarea,label,summary,[role=button],[role=link],[role=slider],[role=switch],[role=checkbox],[role=radio],[role=tab],[role=option],[onclick]";
  function takes(t) {
    for (var el = t && t.nodeType === 1 ? t : null; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      var b = el.getBoundingClientRect();
      if (b.width * b.height > innerWidth * innerHeight * 0.4) return false;
      if (el.matches(CONTROL) || el.isContentEditable || getComputedStyle(el).cursor === "pointer") return true;
    }
    return false;
  }
  addEventListener("pointerdown", function(e) {
    if (e.isPrimary) { tx = e.clientX; ty = e.clientY; tt = e.timeStamp; }
  }, true);
  addEventListener("pointerup", function(e) {
    if (!e.isPrimary || tt < 0) return;
    var quick = e.timeStamp - tt < 300 && Math.abs(e.clientX - tx) <= 10 && Math.abs(e.clientY - ty) <= 10;
    tt = -1;
    if (!quick || takes(e.target) || (played() && !atTop(e.clientY))) return;
    say({ tiffin: "tap", touch: e.pointerType === "touch" });
    // The page may answer the tap itself (a sheet put away, a view settling): the marks it brings stand by what is there then.
    setTimeout(words, 320);
  }, true);
  addEventListener("pointercancel", function() { tt = -1; }, true);
  // Esc the work did not use (it calls preventDefault when it closes something of its own): the app's to leave full screen.
  addEventListener("keydown", function(e) {
    if (e.key === "Escape") setTimeout(function() { if (!e.defaultPrevented) say({ tiffin: "escape" }); });
  });
  var eg = 0, quietly = true;
  addEventListener("pointermove", function(e) {
    if (e.pointerType !== "mouse") return;
    // `quiet`: it is held down, as a drag is, or it plays the game: the person is there, and asks for nothing of the app's.
    var n = Date.now(), quiet = focused && (e.buttons > 0 || (played() && !atTop(e.clientY)));
    if (n - eg < 500 && (quiet || !quietly)) return;
    eg = n;
    quietly = quiet;
    say(quiet ? { tiffin: "mouse", quiet: true } : { tiffin: "mouse" });
  }, { passive: true, capture: true });

  // Forms: in this sandbox Chromium drops a form before the page hears its submit, so a Go button, Enter in a field,
  // requestSubmit and a dialog's Close did nothing there (12-23, measured; WebKit tells the page). The page is told here,
  // once in either, and nothing is ever sent.
  function submitted(f, by) {
    if (!f.noValidate && !(by && by.formNoValidate) && !f.reportValidity()) return;
    var go = f.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true, submitter: by || null }));
    var box = go && f.getAttribute("method") && f.method === "dialog" && f.closest("dialog");
    if (box) box.close(by ? by.value : undefined);
  }
  function sends(b) {
    return b && b.form && !b.disabled && (b.type === "submit" || b.type === "image");
  }
  HTMLFormElement.prototype.requestSubmit = function(by) {
    submitted(this, by);
  };
  addEventListener("click", function(e) {
    var b = !e.defaultPrevented && !e.button && e.target && e.target.closest && e.target.closest("button,input");
    if (!sends(b)) return;
    e.preventDefault();
    submitted(b.form, b);
  });
  // Enter in a field clicks the form's button, heard above; a form with none is sent by the field itself.
  addEventListener("keydown", function(e) {
    var t = e.target;
    if (e.key !== "Enter" || e.isComposing || e.defaultPrevented || !t || t.tagName !== "INPUT" || !t.form || /^(button|reset|submit|image|checkbox|radio|file|color|range)$/.test(t.type)) return;
    if (Array.prototype.some.call(t.form.elements, function(b) { return b.type === "submit" || b.type === "image"; })) return;
    e.preventDefault();
    submitted(t.form, null);
  });

  // Links: an https link leaves through the app, never from the sandboxed frame.
  addEventListener("click", function(e) {
    if (e.defaultPrevented || e.button) return;
    var a = e.target && e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var h = a.href, to = a.getAttribute("href") || "";
    // A #link is a place in this page. Under the <base> of a page with files it named their folder instead, and the tap
    // left the work for a 404 (12-22, measured): it is followed in the page itself.
    if (to.charAt(0) === "#") {
      var here = location.href.split("#")[0];
      if (String(h).split("#")[0] !== here) {
        e.preventDefault();
        location.href = here + to;
      }
      return;
    }
    if (!/^https:/.test(h)) return;
    e.preventDefault();
    say({ tiffin: "open", url: h });
  });

  // window.open has nowhere to go from a frame without popups, so it did nothing (12-20, measured): it leaves through the
  // app as a tapped link does. A page never gets a window back.
  window.open = function(u) {
    try {
      var h = new URL(String(u), location.href).href;
      if (/^https:/.test(h)) say({ tiffin: "open", url: h });
    } catch (_) {
    }
    return null;
  };
  // A page that sends itself away (location.href = ...) left its frame blank and the work gone (12-20, measured). Where the
  // browser shows a page its own navigation, it is held, and an https address leaves through the app instead.
  try {
    if (window.navigation) navigation.addEventListener("navigate", function(e) {
      var d = e.destination;
      if (!e.cancelable || !d || d.sameDocument || e.hashChange || e.downloadRequest) return;
      var here = location.href.split(/[?#]/)[0], h = String(d.url || "");
      if (h.split(/[?#]/)[0] === here) return;
      e.preventDefault();
      if (/^https:/.test(h)) say({ tiffin: "open", url: h });
    });
  } catch (_) {
  }

  // Can anything under t scroll further in the direction of delta?
  function canScroll(t, delta) {
    for (var e = t; e && e.nodeType === 1; e = e.parentElement) {
      var o = getComputedStyle(e).overflowY;
      if ((o === "auto" || o === "scroll") && e.scrollHeight > e.clientHeight + 1 && (delta > 0 ? e.scrollTop + e.clientHeight < e.scrollHeight - 1 : e.scrollTop > 0)) return true;
    }
    var d = document.scrollingElement;
    return !!d && fingerScrolls() && d.scrollHeight > innerHeight + 1 && (delta > 0 ? d.scrollTop + innerHeight < d.scrollHeight - 1 : d.scrollTop > 0);
  }

  // Whether a finger can scroll the page itself: not where html or body hides overflow (the page's contract is that nothing
  // scrolls), however tall its content measures.
  function fingerScrolls() {
    var h = getComputedStyle(document.documentElement).overflowY, b = document.body ? getComputedStyle(document.body).overflowY : "visible", o = h === "visible" ? b : h;
    return o !== "hidden" && o !== "clip";
  }

  function canScrollX(t, delta) {
    for (var e = t; e && e.nodeType === 1; e = e.parentElement) {
      var o = getComputedStyle(e).overflowX;
      if ((o === "auto" || o === "scroll") && e.scrollWidth > e.clientWidth + 1 && (delta > 0 ? e.scrollLeft + e.clientWidth < e.scrollWidth - 1 : e.scrollLeft > 0)) return true;
    }
    return false;
  }

  // Keys and wheel the work did not use.
  addEventListener("keydown", function(e) {
    var k = e.key, t = e.target;
    if (e.defaultPrevented || faking) return;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    // Ctrl (Cmd on a Mac) with left or right goes along the line, in Focus too, to the next or previous work (owner 12-19):
    // the app's, whatever the page scrolls. Every other key in Focus is the page's, but Escape.
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (k === "ArrowLeft" || k === "ArrowRight")) { say({ tiffin: "key", key: k, across: true }); return; }
    // The page holds the keys in Focus: a slash it did not use still opens the curtain over it, where the app has one (hermes).
    if (inside() && k === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) setTimeout(function() { if (!e.defaultPrevented) say({ tiffin: "key", key: k }); });
    if (inside() && k !== "Escape") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // A page that can still scroll keeps the key, as it keeps the finger: only at its end, once its scroll has stood a
    // moment, does the key go to the page turn (a held arrow that runs the page to its end does not turn it on the same breath).
    var dy = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[k], dx = { ArrowRight: 1, ArrowLeft: -1 }[k];
    var at = document.activeElement && document.activeElement !== document.body ? document.activeElement : t;
    if ((dy && canScroll(at, dy)) || (dx && canScrollX(at, dx)) || ((dy || dx) && glides(at, e.timeStamp))) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Escape"].indexOf(k) > -1) { escaped = k === "Escape"; say({ tiffin: "key", key: k }); }
  });
  addEventListener("wheel", function(e) {
    if (e.defaultPrevented || inside() || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || canScroll(e.target, e.deltaY)) return;
    say({ tiffin: "wheel", dy: e.deltaY * (e.deltaMode === 1 ? 16 : 1) });
  }, { passive: true });

  // The work's timeline. Only the app holds the story (its pause: covered by a sheet, or a page waiting off stage); a touch never
  // does, the page is the finger's (owner 12-13). Let go on, it goes on, or is sent to its end.
  var T = { api: false, t: 0, d: 0, back: void 0 };
  window.tiffinTime = function(t, d) {
    if (typeof t !== "number" || typeof d !== "number" || !(d > 0) || !isFinite(d)) return;
    T.api = true;
    T.t = Math.max(0, Math.min(t, d));
    T.d = d;
    // A front the person turned to stands on its last front frame, before the page's own end would turn it over (#469).
    // A page that fades its front out before its end stands on the last frame its front was whole (#526, QA 12-15: it stood
    // on a front faded to 6%, a black stage for five minutes).
    if (L.stay && !L.held) {
      if (lit()) L.lit = T.t;
      else if (typeof L.lit === "number" && T.t > L.lit) {
        L.held = true;
        dispatchEvent(new CustomEvent("tiffinhold", { detail: { t: L.lit } }));
        dispatchEvent(new CustomEvent("tiffinseek", { detail: { t: L.lit } }));
      }
    }
    if (L.stay && !L.held && T.t >= T.d - STAY) {
      L.held = true;
      dispatchEvent(new CustomEvent("tiffinhold", { detail: { t: T.t } }));
    }
    say({ tiffin: "time", t: T.t, d });
    // Each time it tells: a turn shows in its next frame, not on the timer's next tick (a drag begun in between moved it as a front).
    setTimeout(sayFace, 0);
  };
  // A page that keeps its own time has a front and a back (the 'flip' below turns it): it says which it shows, and again
  // whenever that changes, so the app offers Turn over only where there is a back. A page that only animates says none.
  function sayFace() {
    // A single scene (no .face.back) is one face: it is never made to say it has a back (QA #514 item 6).
    if (!T.api || !(T.d > 0) || !document.querySelector(".face.back")) return;
    var b = !front();
    if (b === T.back) return;
    T.back = b;
    say({ tiffin: "face", back: b });
  }
  // `stay`: the person turned the page to its front (a 'flip'); it is not turned to its back again until they ask, or the page comes on stage anew.
  var L = { held: false, stay: false };
  var STAY = 0.3;
  function front() {
    var b = document.querySelector(".face.back");
    if (!b) return T.t < T.d - 0.05;
    var c = getComputedStyle(b);
    // A back face is away when it is hidden, not drawn, or faded out (a page that turns by opacity never sets the first two).
    return c.visibility === "hidden" || c.display === "none" || parseFloat(c.opacity) < 0.05 || b.getAttribute("aria-hidden") === "true";
  }
  // Whether the front is whole: its face (.face.front, or the face that is not the back) at full opacity, as the page last set it.
  // A page with no front face of its own is taken as whole.
  function lit() {
    var f = document.querySelector(".face.front") || document.querySelector(".face:not(.back)");
    if (!f) return true;
    var c = getComputedStyle(f), o = f.style.opacity !== "" ? parseFloat(f.style.opacity) : parseFloat(c.opacity);
    return c.visibility !== "hidden" && c.display !== "none" && !(o < 0.95);
  }
  function seekEnd() {
    dispatchEvent(new CustomEvent("tiffinseek", { detail: { t: T.d + 0.01 } }));
  }
  function hold() {
    if (!T.api || !(T.d > 0) || inside() || !front()) return;
    if (L.held) return;
    L.held = true;
    dispatchEvent(new CustomEvent("tiffinhold", { detail: { t: T.t } }));
    say({ tiffin: "hold", on: true });
  }
  function goOn() {
    L.held = false;
    say({ tiffin: "hold", on: false });
    if (inside() || !front()) return;
    var t0 = T.t;
    if (L.stay && t0 >= T.d - STAY) {
      L.held = true;
      return;
    }
    if (t0 >= T.d - 0.05) {
      seekEnd();
      return;
    }
    dispatchEvent(new CustomEvent("tiffinresume", { detail: { t: t0 } }));
    setTimeout(function() {
      if (!L.held && !L.stay && front() && T.t <= t0 + 0.05) seekEnd();
    }, 800);
  }
  // The app's pause ({tiffin:'pause', on}, a tap on the work): the story holds until the app says go on.
  addEventListener("message", function(e) {
    if (e.source !== parent || !e.data || e.data.tiffin !== "pause") return;
    var was = L.paused;
    L.paused = e.data.on === true;
    // It goes on before its story is told so, and is held once its story has been (below).
    offStage = L.paused;
    sings = offStage && e.data.sings === true;
    if (!offStage) tellHeld();
    if (L.paused !== !!was) calm(L.paused);
    if (!gate()) ungate();
    if (!L.paused && !was) return;
    if (T.api) {
      if (L.paused) hold();
      else if (L.held) goOn();
      return;
    }
    var m = media();
    if (m) {
      // Its sound goes on over a screen that only moves, and goes out before it stops.
      if (sings) return;
      if (L.paused) LATER(function() { if (L.paused && !sings) m.pause(); }, window.tiffinFade ? window.tiffinFade(true) : 0);
      else if (m.paused) m.play().catch(function() {
      });
      return;
    }
    var a = anims();
    if (a) for (var i = 0; i < a.a.length; i++) if (L.paused) a.a[i].pause();
      else if (a.a[i].playState === "paused") a.a[i].play();
  });
  addEventListener("message", function(e) { if (e.source === parent && e.data && e.data.tiffin === "pause" && offStage) tellHeld(); });
  // The app says the front on show is the one the person chose before a reload ({tiffin:'stay'}, #499): it stands as after a flip.
  addEventListener("message", function(e) {
    if (e.source !== parent || !e.data || e.data.tiffin !== "stay" || !front()) return;
    L.stay = true;
    L.lit = void 0;
  });
  addEventListener("message", function(e) {
    if (e.source !== parent || !e.data || e.data.tiffin !== "flip" || !T.api || !(T.d > 0)) return;
    L.held = false;
    if (front()) {
      L.f = T.t;
      L.stay = false;
      seekEnd();
    } else {
      L.stay = true;
      L.lit = void 0;
      // Back to the front: it plays again from where it was turned, unless the app holds it (covered by a sheet).
      var f = typeof L.f === "number" && L.f < T.d - 0.5 ? L.f : 0;
      dispatchEvent(new CustomEvent("tiffinseek", { detail: { t: f } }));
      // Turned where the front was already fading out, it comes back from its start, whole (#526).
      if (f > 0 && !lit()) { f = 0; dispatchEvent(new CustomEvent("tiffinseek", { detail: { t: 0 } })); }
      if (!L.paused) dispatchEvent(new CustomEvent("tiffinresume", { detail: { t: f } }));
    }
  });

  // Without tiffinTime, a playing <video>/<audio> or a finite animation tells where the work is.
  function media() {
    var m = document.querySelectorAll("video,audio"), b = null;
    for (var i = 0; i < m.length; i++) {
      var e = m[i];
      if (isFinite(e.duration) && e.duration > 0 && (!b || !e.paused)) b = e;
    }
    return b;
  }
  function anims() {
    if (!document.getAnimations) return null;
    var a = document.getAnimations(), f = [], end2 = 0;
    for (var i = 0; i < a.length; i++) {
      if (window.CSSTransition && a[i] instanceof CSSTransition) continue;
      var c = a[i].effect && a[i].effect.getComputedTiming && a[i].effect.getComputedTiming();
      if (c && isFinite(c.endTime) && c.endTime >= 3e3) {
        f.push(a[i]);
        end2 = Math.max(end2, (a[i].startTime || 0) + c.endTime);
      }
    }
    return f.length ? { a: f, end: end2 } : null;
  }
  setInterval(function() {
    sayFace();
    if (T.api || document.hidden) return;
    var m = media();
    if (m) {
      say({ tiffin: "time", t: m.currentTime, d: m.duration });
      return;
    }
    var a = anims();
    if (!a) return;
    var t = 0;
    for (var i = 0; i < a.a.length; i++) t = Math.max(t, (a.a[i].startTime || 0) + (a.a[i].currentTime || 0));
    say({ tiffin: "time", t: Math.min(t, a.end) / 1e3, d: a.end / 1e3 });
  }, 250);
  addEventListener("message", function(e) {
    if (e.source !== parent || !e.data || e.data.tiffin !== "seek" || typeof e.data.t !== "number") return;
    var t = e.data.t;
    // The app seeks a page that comes on stage anew: it plays as any page does again, let go of the stand a chosen front kept.
    var stood = L.stay && L.held && !L.paused;
    L.stay = false;
    if (stood) L.held = false;
    if (T.api) {
      dispatchEvent(new CustomEvent("tiffinseek", { detail: { t } }));
      if (stood) dispatchEvent(new CustomEvent("tiffinresume", { detail: { t } }));
      return;
    }
    var m = media();
    if (m) {
      m.currentTime = t;
      return;
    }
    var a = anims();
    if (a) for (var i = 0; i < a.a.length; i++) a.a[i].currentTime = Math.max(0, t * 1e3 - (a.a[i].startTime || 0));
  });
  // Offers: rows of stores that will not sell to this person go; the rest point at their checkout.
  (function() {
    var O = null, asked = 0, mo = null;
    function key(h) {
      try {
        var u = new URL(h, location.href);
        return u.protocol === "https:" ? u.origin + u.pathname.replace(/\/+$/, "") : "";
      } catch (_) {
        return "";
      }
    }
    function host(h) {
      try {
        return new URL(h).hostname.replace(/^www\./, "");
      } catch (_) {
        return "";
      }
    }
    function hide(e) {
      if (e && !e.hasAttribute("data-tiffin-gone")) {
        e.setAttribute("data-tiffin-gone", "");
        e.style.setProperty("display", "none", "important");
      }
    }
    function row(a) {
      for (var e = a; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
        if (e.matches("li,tr,[data-tiffin-offer]")) return e;
        var p = e.parentElement;
        if (!p) break;
        var n = 0, c = p.children;
        for (var i = 0; i < c.length; i++) if (c[i].tagName === e.tagName && c[i].className === e.className) n++;
        if (n >= 3) return e;
      }
      return null;
    }
    function block(a) {
      var e = a;
      for (var p = a.parentElement; p && p !== document.body; p = p.parentElement) {
        if (p.querySelectorAll('a[href^="https:"]').length > 1 || p.querySelector("img,svg,canvas,video,picture")) break;
        e = p;
      }
      return e;
    }
    function apply() {
      if (!O) return;
      var gone = {}, i;
      for (i = 0; i < O.out.length; i++) gone[O.out[i]] = 1;
      var as = document.querySelectorAll("a[href]");
      for (i = 0; i < as.length; i++) {
        var a = as[i], k = key(a.href);
        if (!k) continue;
        if (gone[k]) {
          hide(row(a) || block(a));
          continue;
        }
        var m = k.match(/^https:\/\/(?:www\.)?([^/]+)\/cart$/);
        if (m && O.carts[m[1]]) {
          if (a.href !== O.carts[m[1]]) a.href = O.carts[m[1]];
          continue;
        }
        var c = O.checkout[k];
        if (c && a.href !== c) {
          var h = host(a.href);
          a.href = c;
          if (h && (a.textContent || "").trim().replace(/^www\./, "") === h && !a.querySelector("*")) a.textContent = "Checkout";
        }
      }
    }
    function ask() {
      if (asked || !document.querySelector('a[href^="https:"],meta[name="tiffin-action"]')) return;
      asked = 1;
      say({ tiffin: "offers" });
    }
    addEventListener("message", function(e) {
      if (e.source !== parent || !e.data || e.data.tiffin !== "offersof") return;
      var d = e.data;
      O = { out: Array.isArray(d.out) ? d.out.map(String) : [], checkout: d.checkout && typeof d.checkout === "object" ? d.checkout : {}, carts: {} };
      if (d.carts && typeof d.carts === "object") for (var o in d.carts) {
        var ch = host(o);
        if (ch && typeof d.carts[o] === "string") O.carts[ch] = d.carts[o];
      }
      apply();
      if (!mo && window.MutationObserver) {
        var q = 0;
        mo = new MutationObserver(function() {
          if (q) return;
          q = 1;
          setTimeout(function() {
            q = 0;
            apply();
          }, 120);
        });
        mo.observe(document.documentElement, { childList: true, subtree: true });
      }
      dispatchEvent(new CustomEvent("tiffinoffers", { detail: { out: O.out.slice(), checkout: O.checkout, carts: d.carts && typeof d.carts === "object" ? d.carts : {} } }));
    });
    if (document.readyState === "complete") setTimeout(ask, 300);
    else addEventListener("load", function() {
      setTimeout(ask, 300);
    });
  })();

  // Taps on what does nothing in the work: the bridge notes every tap listener the work adds, so it knows.
  var keyed = [], faking = false;
  var TAPS = { click: 1, pointerdown: 1, pointerup: 1, mousedown: 1, mouseup: 1, touchstart: 1, touchend: 1 }, heard = /* @__PURE__ */ new WeakSet(), ADD = EventTarget.prototype.addEventListener;
  // And every element that listens for a moving finger: a drag on it is the page's (owns). `pads`: both, for where they stand (words).
  var MOVES = { pointermove: 1, touchmove: 1, mousemove: 1 }, moving = /* @__PURE__ */ new WeakSet(), pads = [];
  (function() {
    var add = ADD;
    EventTarget.prototype.addEventListener = function(t, f, o) {
      if (t === "keydown" || t === "keyup") keyed.push(this);
      if ((MOVES[t] || TAPS[t]) && this.nodeType === 1 && window.WeakRef && !heard.has(this) && !moving.has(this)) pads.push(new WeakRef(this));
      if (MOVES[t] && this !== window && this !== document) try {
        moving.add(this);
      } catch (_) {
      }
      if (TAPS[t] && this !== window && this !== document) try {
        heard.add(this);
      } catch (_) {
      }
      return add.call(this, t, f, o);
    };
  })();
  // State A is looked at, State B is played (docs/INTERACTION_SPEC.md §1, owner 12-19): out of Focus no press, tap or stroke
  // reaches the page (its scrolling stays), and a tap on it (a 'click', which no drag or scroll makes) asks the app in. The second
  // tap of a double tap is the way in too: for a moment after Focus begins no press reaches the page. A page that entered itself
  // (window.tiffinInside) keeps its own. Registered after the bridge's own listeners and before the page's, so it stops only theirs.
  var since = -1e9, was = false, px = 0, py = 0;
  addEventListener("message", function(e) {
    if (e.source !== parent || !e.data || e.data.tiffin !== "inside") return;
    if (e.data.on === true && !was) since = performance.now();
    was = e.data.on === true;
  });
  function looked(move) {
    return focused ? !move && performance.now() - since < SECOND : !inside();
  }
  ["pointerdown", "pointerup", "pointermove", "mousedown", "mouseup", "mousemove", "touchstart", "touchmove", "touchend", "click", "dblclick", "auxclick"].forEach(function(k) {
    var press = /click$/.test(k), move = /move$/.test(k);
    ADD.call(window, k, function(e) {
      // The page's own (el.click() as it starts, an event it dispatches) is no person's press: it is the page's to have.
      if (e.isTrusted === false) return;
      if (k === "pointerdown") { px = e.clientX; py = e.clientY; }
      if (!looked(move)) return;
      e.stopImmediatePropagation();
      if (!press) return;
      e.preventDefault();
      // A mouse pressed, dragged and let go clicks where the two ends meet: only a still press is a tap.
      if (k === "click" && !focused && !e.button && Math.abs(e.clientX - px) <= 10 && Math.abs(e.clientY - py) <= 10) say({ tiffin: "enter" });
    }, { capture: true, passive: !press });
  });

  // The page runtime (src/page/bundle.ts): a page keeps what the person did on it, and tells the curator what they
  // said, through the app, which knows who they are. window.__INITIAL_DATA__ is its data from the first frame.
  //   tiffin.load()                 -> {data, mine}: its data as it is now, and what this person kept on it
  //   tiffin.action({key: value})   -> {mine}: keeps those keys for this person, between visits
  //   tiffin.feedback(note, state)  -> {ok}: hands the curator what the person said, and where the page stood
  //   tiffin.ask(words, {label})    -> {ask}: asks the person to send the words to their own connected AI (PageAsk.tsx). The page only
  //                                    proposes: the app shows the exact words, and the person's one tap (Send) posts them; never by
  //                                    itself, never to the page's maker's agent. Asked in a tap (a gesture) while the person plays it.
  //   tiffin.command(op, body)      -> the journal's issue after a command (the journal's own page only)
  //   tiffin.listen(op, body)       -> the app plays, pauses, seeks or sets the rate of the journal's voice
  // The work's one-time ticket for an ask it proposed, put in the page as it was served (src/ask/ticket.ts): the app sends it
  // with the ask, so words only a served work proposed are marked as the work's. Taken off before any line of the page runs.
  var TICKET = "";
  try { TICKET = typeof window.__tiffinAskTicket === "string" ? window.__tiffinAskTicket : ""; window.__tiffinAskTicket = undefined; } catch (e) {}
  // A name for this document's bridge, made here before any line of the page runs and kept in this closure: every ask the
  // app takes carries it, so a message the page posts itself (no name, or another) is refused NO_GESTURE and opens no sheet.
  var NONCE = "";
  try { var NB = crypto.getRandomValues(new Uint8Array(16)); for (var ni = 0; ni < 16; ni++) NONCE += (NB[ni] < 16 ? "0" : "") + NB[ni].toString(16); } catch (e) { NONCE = ""; }
  if (NONCE.length !== 32) { NONCE = ""; for (var nj = 0; nj < 4; nj++) NONCE += ("00000000" + Math.floor(Math.random() * 4294967296).toString(16)).slice(-8); }
  say({ tiffin: "bridge", nonce: NONCE });
  var asked = {}, n = 0;
  function ask(op, body) {
    return new Promise(function(done, fail) {
      var k = ++n;
      var late = setTimeout(function() {
        if (asked[k]) { delete asked[k]; fail(failed("TIMEOUT", "tiffin did not answer")); }
      }, 8e3);
      asked[k] = [done, fail, late];
      say(op === "ask" ? { tiffin: "ask", n: k, op: op, body: body, nonce: NONCE } : { tiffin: "ask", n: k, op: op, body: body });
    });
  }
  // Why an ask failed, as Error#code: OFF_STAGE (asked while not on the stage: ask again when 'tiffinstage' says it is),
  // LEFT (the page was taken off while it asked), OFFLINE, refused, TIMEOUT.
  function failed(code, message) {
    var x = new Error(message || code);
    x.code = code;
    return x;
  }
  // tiffin.ask(words, {label}): said in a tap by the person, as 1 to 300 characters, and only while they play the page. The app
  // decides (web/src/pageask.ts, PageAsk.tsx): one prompt at a time, a cooldown, a rate per minute, and only the person's tap sends.
  var ASK_MOST = 300, LABEL_MOST = 60, gestureAt = -1e9;
  ["pointerdown", "mousedown", "touchstart", "keydown", "click"].forEach(function(k) {
    ADD.call(window, k, function(e) { if (e.isTrusted !== false) gestureAt = performance.now(); }, { capture: true, passive: true });
  });
  function pageAsk(words, opts) {
    if (typeof words !== "string") return Promise.reject(failed("BAD_WORDS", "tiffin.ask(words) takes words"));
    var text = words.replace(/\s+/g, " ").trim();
    if (!text || Array.from(text).length > ASK_MOST) return Promise.reject(failed("BAD_WORDS", "tiffin.ask(words) takes 1 to " + ASK_MOST + " characters"));
    if (!focused) return Promise.reject(failed("OFF_STAGE", "tiffin.ask() is asked while the person plays the page"));
    // A trusted press by the person, just now: the browser's own "recently activated" outlasts the tap and is no proof of one.
    if (performance.now() - gestureAt > 1500) return Promise.reject(failed("NO_GESTURE", "tiffin.ask() is asked in a tap by the person"));
    var o = opts && typeof opts === "object" ? opts : {}, label = typeof o.label === "string" ? o.label.replace(/\s+/g, " ").trim().slice(0, LABEL_MOST) : "";
    var body = label ? { words: text, label: label } : { words: text };
    if (TICKET) body.ticket = TICKET;
    return ask("ask", body);
  }
  // Devices: what a frame with no origin is not given of the phone, the app turns on for the page played in Focus while nothing
  // covers it (web/src/phone.ts), and the page asks with the browser's own names. {tiffin:'device', doc, of, on} says what this
  // document wants held on, again as Focus begins; {tiffin:'device', of, off:true} says the phone let it go or would not.
  // tiffin.supports(name) says whether this phone and browser have it at all, from the page's first line; never whether the person said yes.
  var DOC = Math.random().toString(36).slice(2), has = {
    sensors: typeof DeviceOrientationEvent === "function" && navigator.maxTouchPoints > 0,
    wakeLock: !!navigator.wakeLock,
    share: typeof navigator.share === "function",
    vibrate: typeof navigator.vibrate === "function",
    geolocation: !!navigator.geolocation,
    camera: !!navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function" && typeof HTMLCanvasElement.prototype.captureStream === "function",
    microphone: !!navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function",
    clipboard: !!navigator.clipboard && typeof navigator.clipboard.writeText === "function"
  };
  function supports(name) { return Object.prototype.hasOwnProperty.call(has, name) && has[name]; }
  // A document says that it began, and that it goes: what the one before it had held on is not this one's.
  say({ tiffin: "device", doc: DOC });
  ADD.call(window, "pagehide", function(e) { if (!e.persisted) say({ tiffin: "device", doc: DOC, of: "gone" }); });
  // What is done once, in a tap, is asked with a number and answered with it: {tiffin:'device', doc, of, n, ...} and {n, ok, error}.
  // There is no time limit: the phone's share sheet stands for as long as the person looks at it.
  var acts = {}, act = 0;
  function once(of, what) {
    return new Promise(function(done, fail) {
      acts[++act] = [done, fail];
      say(Object.assign({}, what, { tiffin: "device", doc: DOC, of: of, n: act }));
    });
  }
  function refused(name) { return name === "TypeError" ? new TypeError("This cannot be shared") : new DOMException("The request is not allowed", name || "NotAllowedError"); }
  ADD.call(window, "message", function(e) {
    var d = e.data, a = e.source === parent && d && d.tiffin === "device" && acts[d.n];
    if (!a) return;
    delete acts[d.n];
    if (d.ok) a[0](); else a[1](refused(d.error));
  });
  // Sharing and copying, by the app's window, which has the leave to. Out of Focus the browser's own answers, as it would without tiffin.
  // The pictures go as their bytes: the app reads what they are before the tap is spent (web/src/share.ts has the same limits).
  (function() {
    var PICTURE = /^image\/(png|jpeg|webp)$/, MANY = 4, BYTES = 10485760;
    function whole(u) { try { return new URL(u, document.baseURI).href; } catch (_) { return ""; } }
    function fits(o) {
      if (!o || typeof o !== "object") return false;
      var f = Array.from(o.files || []), n = 0;
      f.forEach(function(x) { n += x.size; });
      if (f.length > MANY || n > BYTES || !f.every(function(x) { return x instanceof Blob && PICTURE.test(x.type); })) return false;
      // Its own address is always one it may give: the app sends the page's link in its place.
      if (o.url !== undefined && !/^https:/.test(whole(o.url)) && whole(o.url).indexOf(location.origin + "/play/") !== 0) return false;
      return f.length > 0 || [o.title, o.text, o.url].some(function(x) { return x !== undefined; });
    }
    if (has.share) {
      var share = navigator.share, can = typeof navigator.canShare === "function";
      if (can) Object.defineProperty(navigator, "canShare", { configurable: true, enumerable: true, value: function(o) { return fits(o); } });
      Object.defineProperty(navigator, "share", { configurable: true, enumerable: true, value: function(o) {
        if (!focused) return share.call(navigator, o);
        if (!fits(o) || (!can && o.files && o.files.length)) return Promise.reject(refused("TypeError"));
        var what = { files: [] };
        ["title", "text"].forEach(function(k) { if (o[k] !== undefined) what[k] = String(o[k]); });
        if (o.url !== undefined) what.url = whole(o.url);
        // With no picture it is said in the tap itself.
        if (!o.files || !o.files.length) return once("share", what);
        return Promise.all(Array.from(o.files).map(function(f) {
          return f.arrayBuffer().then(function(b) { return { name: String(f.name || ""), bytes: b }; });
        })).then(function(files) { what.files = files; return once("share", what); });
      } });
    }
    if (has.clipboard) {
      var clip = navigator.clipboard, write = clip.writeText;
      Object.defineProperty(clip, "writeText", { configurable: true, writable: true, value: function(t) {
        return focused ? once("copy", { text: String(t) }) : write.call(clip, t);
      } });
    }
  })();
  // The buzz in the hand: the app plays it, shorter than asked where it must be (web/src/buzz.ts), and stops it as the page is covered.
  // Where the phone has none (every iPhone) there is no navigator.vibrate here either.
  if (has.vibrate) Object.defineProperty(Navigator.prototype, "vibrate", { configurable: true, enumerable: true, writable: true, value: function(p) {
    var list = Array.isArray(p) ? p : [p];
    if (!focused || !list.every(function(x) { return x >= 0; })) return false;
    say({ tiffin: "device", doc: DOC, of: "buzz", pattern: list.map(Number) });
    return true;
  } });
  // The screen kept on: a sentinel is the page's at once, wherever it plays, and is made real in Focus. As in a browser one from
  // before the app was put away gives way to the next the page asks for; one it does not ask for again goes on by itself.
  (function() {
    var kept = [], old = false;
    function tell() { if (focused) say({ tiffin: "device", doc: DOC, of: "awake", on: kept.length > 0 }); }
    function letGo(list) {
      kept = kept.filter(function(s) { return list.indexOf(s) < 0; });
      list.forEach(function(s) {
        Object.defineProperty(s, "released", { configurable: true, enumerable: true, value: true });
        s.dispatchEvent(new Event("release"));
      });
    }
    ADD.call(window, "message", function(e) {
      var d = e.data;
      if (e.source !== parent || !d) return;
      if (d.tiffin === "inside" && d.on === true) tell();
      else if (d.tiffin === "device" && d.of === "awake" && d.off === true) letGo(kept);
    });
    if (!has.wakeLock) return;
    document.addEventListener("visibilitychange", function() { if (document.hidden) old = true; });
    Object.defineProperty(navigator, "wakeLock", { configurable: true, enumerable: true, value: { request: function(type) {
      if (type !== undefined && type !== "screen") return Promise.reject(new TypeError("The wake lock type is not 'screen'"));
      if (old) letGo(kept);
      old = false;
      var s = new EventTarget(), f = null;
      Object.defineProperties(s, {
        type: { enumerable: true, value: "screen" },
        released: { configurable: true, enumerable: true, value: false },
        onrelease: { configurable: true, enumerable: true, get: function() { return f; }, set: function(v) { f = typeof v === "function" ? v : null; } },
        release: { value: function() { if (kept.indexOf(s) >= 0) { letGo([s]); if (!kept.length) tell(); } return Promise.resolve(); } }
      });
      s.addEventListener("release", function(e) { if (f) f.call(s, e); });
      if (kept.push(s) === 1) tell();
      return Promise.resolve(s);
    } } });
  })();
  // The camera, by the browser's own name: getUserMedia({video}) gives a MediaStream drawn here from the pictures the app hands over one by
  // one ({of:'camera', frame}, answered {got:true}); it stands still under a menu and goes on after. The last to ask says which way it
  // looks. The sound is never given: tiffin.hear(fn) tells fn how loud it is and how that is spread, {level, bands}, or null for a no.
  var hears = null;
  (function() {
    if (!has.camera && !has.microphone) return;
    var eyes = [], ears = [], facing = "user", own = navigator.mediaDevices.getUserMedia;
    function tellEye() { if (focused) say({ tiffin: "device", doc: DOC, of: "camera", on: eyes.length > 0, facing: facing }); }
    function tellEar() { if (focused) say({ tiffin: "device", doc: DOC, of: "mic", on: ears.length > 0 }); }
    function drop(y) { var i = eyes.indexOf(y); if (i >= 0) { eyes.splice(i, 1); if (!eyes.length) tellEye(); } }
    function look(f) {
      eyes.slice().forEach(function(y) {
        if (y.c.width !== f.width || y.c.height !== f.height) { y.c.width = f.width; y.c.height = f.height; }
        y.x.drawImage(f, 0, 0);
        if (!y.done) return;
        var s = y.c.captureStream(), t = s.getVideoTracks()[0], stop = t.stop.bind(t), done = y.done;
        y.done = null;
        y.end = function() { stop(); t.dispatchEvent(new Event("ended")); };
        t.stop = function() { stop(); drop(y); };
        done(s);
      });
      f.close();
      say({ tiffin: "device", doc: DOC, of: "camera", got: true });
    }
    ADD.call(window, "message", function(e) {
      var d = e.data, was;
      if (e.source !== parent || !d) return;
      if (d.tiffin === "inside" && d.on === true) { if (eyes.length) tellEye(); if (ears.length) tellEar(); }
      if (d.tiffin !== "device") return;
      if (d.of === "camera" && d.frame) look(d.frame);
      else if (d.of === "camera" && d.off === true) { was = eyes; eyes = []; was.forEach(function(y) { if (y.done) y.no(refused()); else y.end(); }); }
      else if (d.of === "mic" && d.heard) ears.slice().forEach(function(f) { f(d.heard); });
      else if (d.of === "mic" && d.off === true) { was = ears; ears = []; was.forEach(function(f) { f(null); }); }
    });
    hears = function(f) {
      var one = function(h) { f(h); };
      if (ears.push(one) === 1) tellEar();
      return function() { var i = ears.indexOf(one); if (i >= 0) { ears.splice(i, 1); if (!ears.length) tellEar(); } };
    };
    if (has.camera) navigator.mediaDevices.getUserMedia = function(o) {
      if (!o || (!o.video && !o.audio)) return own.call(navigator.mediaDevices, o);
      if (o.audio) return Promise.reject(new DOMException("A page is not given the sound: tiffin.hear(fn) tells how loud it is", "NotSupportedError"));
      return new Promise(function(done, no) {
        var m = o.video.facingMode, c = document.createElement("canvas");
        m = m && typeof m === "object" && !Array.isArray(m) ? m.exact || m.ideal : m;
        facing = [].concat(m)[0] === "environment" ? "environment" : "user";
        eyes.push({ c: c, x: c.getContext("2d"), done: done, no: no });
        tellEye();
      });
    };
  })();
  // Where the person is, by the browser's own names: 'near' as it comes, 'exact' where the page asks for high accuracy. The app asks the
  // person once for this page (web/src/PhoneAsk.tsx), and hears the phone while anyone here still waits or watches. A time limit runs from their yes.
  if (has.geolocation) (function() {
    var asks = [], ids = 0, live = {}, last = {};
    function some(k) { return asks.some(function(a) { return a.of === k; }); }
    function tell(k) { if (!some(k)) live[k] = last[k] = null; if (focused) say({ tiffin: "device", doc: DOC, of: k, on: some(k) }); }
    function drop(a) { var i = asks.indexOf(a); if (i < 0) return; clearTimeout(a.timer); asks.splice(i, 1); if (!some(a.of)) tell(a.of); }
    function fixed(a, p) { if (asks.indexOf(a) < 0) return; if (a.once) drop(a); a.yes(p); }
    function failed(a, code) {
      if (a.once) drop(a);
      if (a.no) a.no({ code: code, message: ["", "User denied Geolocation", "Position unavailable", "Timeout expired"][code], PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
    }
    function arm(a) { clearTimeout(a.timer); if (a.once && a.ms >= 0 && a.ms < Infinity) a.timer = setTimeout(function() { if (asks.indexOf(a) >= 0) failed(a, 3); }, a.ms); }
    function ask(yes, no, o, once) {
      if (typeof yes !== "function") throw new TypeError("The callback provided as parameter 1 is not a function");
      var k = o && o.enableHighAccuracy === true ? "exact" : "near", first = !some(k);
      var a = { id: ++ids, of: k, yes: yes, no: typeof no === "function" ? no : null, once: once, ms: o && o.timeout !== undefined ? Number(o.timeout) : Infinity };
      asks.push(a);
      if (first) tell(k);
      // Somewhere they still are is not told again by itself.
      else if (last[k]) setTimeout(function() { if (last[k]) fixed(a, last[k]); });
      else if (live[k]) arm(a);
      return a.id;
    }
    ADD.call(window, "message", function(e) {
      var d = e.data, k = e.source === parent && d && (d.of === "near" || d.of === "exact") && d.tiffin === "device" && d.of;
      if (e.source === parent && d && d.tiffin === "inside" && d.on === true) ["near", "exact"].forEach(function(x) { if (some(x)) tell(x); });
      if (!k) return;
      var mine = asks.filter(function(a) { return a.of === k; });
      if (d.on === true) { live[k] = true; mine.forEach(arm); }
      else if (d.off === true) { mine.forEach(function(a) { clearTimeout(a.timer); }); asks = asks.filter(function(a) { return a.of !== k; }); live[k] = last[k] = null; mine.forEach(function(a) { failed(a, 1); }); }
      else if (d.fix) { last[k] = d.fix; mine.forEach(function(a) { fixed(a, d.fix); }); }
      else if (d.error) mine.forEach(function(a) { failed(a, d.error); });
    });
    Object.defineProperty(navigator, "geolocation", { configurable: true, enumerable: true, value: {
      getCurrentPosition: function(yes, no, o) { ask(yes, no, o, true); },
      watchPosition: function(yes, no, o) { return ask(yes, no, o, false); },
      clearWatch: function(id) { asks.slice().forEach(function(a) { if (a.id === id && !a.once) drop(a); }); }
    } });
  })();
  // Sensors: a frame with no origin is given none, so the app hears them and sends them here (web/src/sensors.ts), in Focus and
  // while the page listens: {tiffin:'sensors', want, ask} says which it listens for, {tiffin:'sensor', kind, v} is one reading. The
  // page gets the standard events, by a listener or by on<event>, and where the browser asks the person first (an iPhone), its
  // own requestPermission is answered by the app. A page that listens and never asks is asked for on a tap in it.
  (function() {
    var MAKES = { deviceorientation: "DeviceOrientationEvent", devicemotion: "DeviceMotionEvent" }, TYPES = Object.keys(MAKES);
    var lists = { deviceorientation: [], devicemotion: [] }, asking = [], state = "ask", asks = false, add = EventTarget.prototype.addEventListener, remove = EventTarget.prototype.removeEventListener;
    function want() { return TYPES.filter(function(t) { return lists[t].length; }).map(function(t) { return t.slice(6); }); }
    function tell(ask) { if (focused) say({ tiffin: "sensors", want: want(), ask: ask === true }); }
    function ours(el, t, f) { return typeof t === "string" && Object.prototype.hasOwnProperty.call(lists, t) && f && (el == null || el === window); }
    function caught(o) { return o === true || !!(o && o.capture); }
    function drop(t, f, c) {
      var n = lists[t].length;
      lists[t] = lists[t].filter(function(l) { return l.f !== f || l.c !== c; });
      if (n && !lists[t].length) tell();
    }
    EventTarget.prototype.addEventListener = function(t, f, o) {
      add.call(this, t, f, o);
      if (!ours(this, t, f)) return;
      var c = caught(o), sig = o && o.signal;
      if ((sig && sig.aborted) || lists[t].some(function(l) { return l.f === f && l.c === c; })) return;
      if (sig) ADD.call(sig, "abort", function() { drop(t, f, c); });
      if (lists[t].push({ f: f, c: c, once: !!(o && o.once) }) === 1) tell();
    };
    EventTarget.prototype.removeEventListener = function(t, f, o) {
      remove.call(this, t, f, o);
      if (ours(this, t, f)) drop(t, f, caught(o));
    };
    TYPES.forEach(function(t) {
      var on = "on" + t, C = window[MAKES[t]], f = null;
      function run(e) { return f.call(window, e); }
      if (on in window) Object.defineProperty(window, on, { configurable: true, enumerable: true, get: function() { return f; }, set: function(v) {
        var was = f;
        f = typeof v === "function" ? v : null;
        if (f && !was) window.addEventListener(t, run);
        else if (was && !f) window.removeEventListener(t, run);
      } });
      if (!C || typeof C.requestPermission !== "function") return;
      asks = true;
      Object.defineProperty(C, "requestPermission", { configurable: true, writable: true, value: function() {
        return new Promise(function(ok, no) {
          if (state !== "ask") return ok(state);
          asking.push([ok, no]);
          if (focused) tell(true);
          else answer("ask");
        });
      } });
    });
    function answer(s) {
      var q = asking;
      state = s;
      asking = [];
      q.forEach(function(a) { if (s === "ask") a[1](new DOMException("Requesting device access requires a user gesture to prompt", "NotAllowedError")); else a[0](s); });
    }
    if (asks) ["touchend", "click"].forEach(function(k) {
      ADD.call(window, k, function(e) { if (e.isTrusted && focused && state === "ask" && want().length) tell(true); }, true);
    });
    ADD.call(window, "message", function(e) {
      var d = e.data;
      if (e.source !== parent || !d) return;
      if (d.tiffin === "inside" && d.on === true) tell();
      else if (d.tiffin === "sensors" && /^(ask|granted|denied)$/.test(d.state)) answer(d.state);
      else if (d.tiffin === "sensor" && focused && d.v && ours(null, "device" + d.kind, true)) {
        // Not every browser lets a script make one of these: an event of the name, with its values on it, is one to the page.
        var t = "device" + d.kind, ev = new Event(t), C = window[MAKES[t]];
        if (C) Object.setPrototypeOf(ev, C.prototype);
        Object.keys(d.v).forEach(function(k) { Object.defineProperty(ev, k, { value: d.v[k], enumerable: true }); });
        dispatchEvent(ev);
        lists[t].filter(function(l) { return l.once; }).forEach(function(l) { drop(t, l.f, l.c); });
      }
    });
  })();
  // Whether the page is on the stage now ({tiffin:'stage', on} from the app): window.tiffinOnStage, and 'tiffinstage' {on}.
  // A page keeps what it would save until it is. The bridge answers nothing itself: the app does.
  ADD.call(window, "message", function(e) {
    if (e.source !== parent || !e.data || e.data.tiffin !== "stage") return;
    window.tiffinOnStage = e.data.on === true;
    dispatchEvent(new CustomEvent("tiffinstage", { detail: { on: window.tiffinOnStage } }));
    // Its name once more as it comes on stage: a frame the app took from a card (web/src/inplace.ts) heard its first one before it was heard.
    if (window.tiffinOnStage) say({ tiffin: "bridge", nonce: NONCE });
  });
  ADD.call(window, "message", function(e) {
    var d = e.data;
    if (e.source !== parent || !d || d.tiffin !== "answer" || !asked[d.n]) return;
    var a = asked[d.n];
    // {held:true}: it stands before the person (tiffin.ask), who takes the time they take. Send, Cancel or the page's going answers it.
    if (d.held) { clearTimeout(a[2]); return; }
    delete asked[d.n];
    if (d.ok) a[0](d.body); else a[1](failed(d.body && d.body.error || "refused"));
  });
  // Tone: the colour at the top of the page as it shows now, so the app paints the band under the status bar in it
  // (iOS blurs that band and mixes it with what is there: one flat colour of the page's own shows as nothing).
  // The first element at the top that is really shown (a face faded to nothing is not), then up to a colour.
  function shown(e) {
    for (; e && e.nodeType === 1; e = e.parentElement) {
      var s = getComputedStyle(e);
      if (s.visibility === "hidden" || s.display === "none" || +s.opacity < 0.05) return false;
    }
    return true;
  }
  // A layer part-way through a fade is not the colour of the top: a sky fading in over .9 s reported its light gradient while
  // it was still mostly clear, and the band under the status bar flashed that light colour over a dark page.
  function settled(e) {
    for (; e && e.nodeType === 1; e = e.parentElement) if (+getComputedStyle(e).opacity < 0.99) return false;
    return true;
  }
  // gradientTop:start
  // The colour a background-image paints along its top edge. Not its first colour: a radial gradient's first stop is its
  // centre (lighter than the edge the status bar sits on), and a linear one pointing up starts at the bottom. `foot`: its bottom edge.
  function gradientTop(img, foot) {
    var at = /(linear|radial|conic)-gradient\(/.exec(img || "");
    if (!at) return "";
    var i = at.index + at[0].length, depth = 1, j = i;
    for (; j < img.length && depth; j++) depth += img[j] === "(" ? 1 : img[j] === ")" ? -1 : 0;
    var body = img.slice(i, j - 1), cols = body.match(/rgba?\([^)]*\)/g) || [];
    var first = true;
    if (at[1] === "radial") first = false;
    else if (at[1] === "linear") {
      var d = /^\s*(-?[\d.]+)deg/.exec(body), a = 180;
      if (d) a = +d[1];
      else {
        var t = /^\s*to\s+([a-z ]+?)\s*(,|$)/.exec(body);
        var dirs = { top: 0, right: 90, bottom: 180, left: 270, "top right": 45, "right top": 45, "bottom right": 135, "right bottom": 135, "bottom left": 225, "left bottom": 225, "top left": 315, "left top": 315 };
        if (t && t[1] in dirs) a = dirs[t[1]];
      }
      a = ((a % 360) + 360) % 360;
      first = a > 90 && a < 270 ? !foot : a === 90 || a === 270 || !!foot;
    }
    if (!first) cols = cols.slice().reverse();
    for (var k = 0; k < cols.length; k++) if (!/^rgba\(.*,\s*0\)$/.test(cols[k])) return cols[k];
    return "";
  }
  // gradientTop:end
  function tone() {
    var all = document.elementsFromPoint ? document.elementsFromPoint(innerWidth / 2, 2) : [document.elementFromPoint(innerWidth / 2, 2)];
    for (var i = 0; i < all.length; i++) {
      if (!all[i] || !shown(all[i]) || !settled(all[i])) continue;
      for (var e = all[i]; e && e.nodeType === 1; e = e.parentElement) {
        var st = getComputedStyle(e), c = st.backgroundColor;
        if (c && c !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c)) return c;
        // A gradient's first stop is its top: what stands under the status bar.
        var g = gradientTop(st.backgroundImage);
        if (g) return g;
      }
    }
    return "";
  }
  // pixelTone:start
  // A page that paints its top with a picture (a knitted pattern, a photo, a canvas) states no colour in CSS. What the band
  // under the status bar needs is the colour of what is there: the average of that picture, so the page runs under the band
  // as one screen instead of ending at a light bar (a knitted page in the light look).
  // One look at a picture answers the top and both marks at the foot: reading a canvas back stops the page and the app with it
  // on a phone, where they share a thread. A look is good for as long as one round of asking.
  var pixelsOf = new WeakMap();
  function lookAt(src) {
    var now = Date.now(), last = pixelsOf.get(src);
    if (last && now - last.at < 200) return last.p;
    var d = document.createElement("canvas");
    d.width = d.height = 8;
    var g = d.getContext("2d", { willReadFrequently: true });
    g.drawImage(src, 0, 0, 8, 8);
    var p = g.getImageData(0, 0, 8, 8).data;
    pixelsOf.set(src, { at: now, p: p });
    return p;
  }
  function average(src, row) {
    try {
      var p = lookAt(src), r = 0, gr = 0, b = 0, n = 0;
      for (var i = row ? row * 32 : 0; i < (row ? row * 32 + 32 : p.length); i += 4) { if (p[i + 3] < 200) continue; r += p[i]; gr += p[i + 1]; b += p[i + 2]; n++; }
      return n ? "rgb(" + Math.round(r / n) + ", " + Math.round(gr / n) + ", " + Math.round(b / n) + ")" : "";
    } catch (_) { return ""; }
  }
  function pictureAverage(e, row) {
    return new Promise(function(done) {
      var tag = e.tagName;
      if (tag === "CANVAS" || tag === "VIDEO" || tag === "IMG" && e.complete && e.naturalWidth) { done(average(e, row)); return; }
      var m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(e).backgroundImage || "");
      if (!m) { done(""); return; }
      var im = new Image();
      im.addEventListener("load", function() { done(im.naturalWidth ? average(im, row) : ""); });
      im.addEventListener("error", function() { done(""); });
      im.src = m[1];
    });
  }
  function pixelTone() {
    var all = document.elementsFromPoint ? document.elementsFromPoint(innerWidth / 2, 2) : [document.elementFromPoint(innerWidth / 2, 2)];
    var seen = all.filter(function(e) { return e && shown(e) && settled(e); });
    return seen.reduce(function(chain, e) { return chain.then(function(c) { return c || pictureAverage(e); }); }, Promise.resolve(""));
  }
  // pixelTone:end
  // footTone:start
  // The colour under the app's marks at the foot: a page light above and dark below is not one colour. The first thing painted there
  // that says or shows one: a shape's fill, a box's colour or gradient, a picture's own at that height. One that cannot be read says nothing.
  // Last the body, whose ground fills the screen where the body itself is shorter. `mark`: where one of them stands.
  function footTone(mark, soon) {
    var y = mark[1], all = document.elementsFromPoint ? document.elementsFromPoint(mark[0], y) : [];
    function there(e) { if (soon) return null; var r = e.getBoundingClientRect(); return pictureAverage(e, Math.max(1, Math.min(7, Math.floor((y - r.top) / r.height * 8)))); }
    if (all.indexOf(document.body) < 0) all = [].slice.call(all).concat(document.body || []);
    for (var i = 0; i < all.length; i++) {
      var e = all[i], tag = e.tagName.toLowerCase();
      if (!shown(e) || !settled(e)) continue;
      if (/^(canvas|video|img)$/.test(tag)) return there(e);
      if (/^(image|use|iframe)$/.test(tag)) return "";
      var st = getComputedStyle(e);
      if (/^(path|rect|circle|ellipse|polygon|polyline)$/.test(tag)) {
        if (st.fill === "none" || +st.fillOpacity < 0.9 || /rgba\(.*,\s*0\)$/.test(st.fill)) continue;
        return /^rgb\(/.test(st.fill) ? st.fill : "";
      }
      if (/^rgb\(/.test(st.backgroundColor) && st.backgroundImage === "none") return st.backgroundColor;
      if (/gradient\(/.test(st.backgroundImage)) return gradientTop(st.backgroundImage, true);
      if (/url\(/.test(st.backgroundImage)) return there(e);
    }
    return "";
  }
  // footTone:end
  var told = "";
  function say2(c, again) { if (c && (again || c !== told)) { told = c; say({ tiffin: "tone", c: c }); } }
  // Under the ✕ and under the ⋯: they stand at two heights where the page's words send one of them up. At their usual place till the app says.
  var footed = "", footedAs = null, marks = null;
  function sayFoot(again, soon) {
    Promise.all((marks || [[34, innerHeight - 44], [innerWidth - 34, innerHeight - 44]]).map(function(m) { return footTone(m, soon); })).then(function(c) {
      if (c.indexOf(null) >= 0) { if (!footedAs) return; c = footedAs; }
      if (!again && c.join() === footed) return;
      footed = c.join(); footedAs = c;
      say({ tiffin: "foot", c: c[0], more: c[1] });
    }, function() {});
  }
  // `soon`: the work is just being opened, and the app is moving. What its CSS says, or what was read before, is said now; a picture
  // is read once the opening is over (sayLater), since reading one back holds up the frames it is drawn in.
  function sayTone(again, soon) {
    if (!soon && Date.now() < openingTill) { soon = true; sayLater(); }
    sayFoot(again, soon);
    var c = tone();
    if (!c && soon) { say2(told, again); return; }
    if (c) { say2(c, again); return; }
    pixelTone().then(function(p) { say2(p, again); }, function() {});
  }
  var rereads = 0, openingTill = 0;
  function sayLater() { clearTimeout(rereads); rereads = setTimeout(function() { sayTone(true); }, Math.max(620, openingTill - Date.now() + 20)); }
  ADD.call(window, "message", function(e) { if (e.source === parent && e.data && /^(pause|away|stage|seek)$/.test(e.data.tiffin)) openingTill = Date.now() + 600; });
  ADD.call(window, "message", function(e) {
    var d = e.data;
    if (e.source === parent && d && d.tiffin === "foot" && Array.isArray(d.at) && d.at.length === 2) { marks = d.at; sayFoot(false, true); sayLater(); }
  });
  addEventListener("load", function() {
    sayTone(true, true);
    setTimeout(function() { sayTone(true); }, 600);
    setTimeout(function() { sayTone(true); }, 2000);
    setTimeout(function() { sayTone(true); }, 3000);
    try { new MutationObserver(function() { setTimeout(sayTone, 400); setTimeout(sayTone, 900); setTimeout(sayTone, 1400); }).observe(document.body, { attributes: true, attributeFilter: ["class"] }); } catch (_) {}
  });
  ADD.call(window, "message", function(e) {
    if (e.source === parent && e.data && e.data.tiffin === "seek") { setTimeout(function() { sayTone(true, true); }, 50); sayLater(); }
  });
  // Sound (src/sound/bridge.ts): a page asks and the app decides. The mood is kept and said again when the app sets the page on stage,
  // since a neighbour's words are not heard until it is the one playing.
  var mood = null;
  ADD.call(window, "message", function(e) {
    if (e.source === parent && e.data && e.data.tiffin === "pause" && mood) say({ tiffin: "ambience", mood: mood });
  });
  // Live (src/page/live.ts, web/src/live.ts): tiffin.live(fn) says the page moves with its API. While it is on the stage the
  // app asks for its moving values and sends {tiffin:'data', set, at}: the bridge lays set over window.__INITIAL_DATA__, then
  // calls fn(data, {set, at}) and fires 'tiffindata' {data, set, at}, so the page changes its shape with each new value.
  var hearers = [];
  function laid(into, set) {
    for (var k in set) {
      if (!Object.prototype.hasOwnProperty.call(set, k) || k === "__proto__" || k === "constructor" || k === "prototype") continue;
      var v = set[k];
      if (v && typeof v === "object" && !Array.isArray(v) && into[k] && typeof into[k] === "object" && !Array.isArray(into[k])) laid(into[k], v);
      else into[k] = v;
    }
    return into;
  }
  ADD.call(window, "message", function(e) {
    var d = e.data;
    if (e.source !== parent || !d || d.tiffin !== "data" || !d.set || typeof d.set !== "object" || Array.isArray(d.set)) return;
    var data = window.__INITIAL_DATA__;
    if (!data || typeof data !== "object") data = window.__INITIAL_DATA__ = {};
    laid(data, d.set);
    var said = { data: data, set: d.set, at: typeof d.at === "number" ? d.at : Date.now() };
    for (var i = 0; i < hearers.length; i++) { try { hearers[i](data, said); } catch (x) {} }
    dispatchEvent(new CustomEvent("tiffindata", { detail: said }));
  });
  window.tiffin = {
    live: function(fn) {
      if (typeof fn === "function") hearers.push(fn);
      say({ tiffin: "live" });
    },
    sound: function(kind, volume) {
      if (typeof kind === "string") say({ tiffin: "sound", kind: kind.slice(0, 16), volume: typeof volume === "number" ? volume : 1 });
    },
    ambience: function(m) {
      if (typeof m !== "string") return;
      mood = m.slice(0, 16);
      say({ tiffin: "ambience", mood: mood });
    },
    supports: supports,
    hear: function(fn) {
      if (typeof fn !== "function") return function() {};
      if (!has.microphone) { setTimeout(function() { fn(null); }); return function() {}; }
      return hears(fn);
    },
    load: function() { return ask("load"); },
    action: function(set) { return ask("action", { set: set }); },
    feedback: function(note, state) { return ask("feedback", { note: note, state: state }); },
    ask: pageAsk,
    // The journal's page (src/squirrel/): a command on its issue, checked by tiffin as the person's own (src/squirrel/commands.ts),
    // and the app's player for its voice, which plays in the app and not in the page; the app tells the page where it is
    // as {tiffin:'listen', op:'state', t, d, playing, rate}.
    command: function(op, body) { return ask("command", { op: op, body: body }); },
    listen: function(op, body) { if (typeof op === "string") say({ tiffin: "listen", op: op.slice(0, 16), body: body || {} }); }
  };

})();
