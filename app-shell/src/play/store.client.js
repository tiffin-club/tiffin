// What a page keeps, where its sandbox denies it a place (src/play/store.ts says when it is added and why).
// Plain ES2020 in one function, no imports: it runs first inside other people's pages, and changes nothing a browser allows.
// But first, the one thing it takes away: WebRTC. A page reaches no server (src/play/serve.ts), and connect-src does not
// govern a peer connection: one made here sent what the page knew to any address, in its STUN packets. No policy holds it
// (Chromium 159 calls the CSP directive webrtc unrecognized, and logs an error for it), so the constructors go, for good.
// A child document a page writes (an iframe's srcdoc) is a new window with its own: it is given this same script first.
// Not reached: a frame inside a shadow tree the parser itself made closed (a template with shadowrootmode="closed").
(function fence(window, document) {
  ["RTCPeerConnection", "webkitRTCPeerConnection", "mozRTCPeerConnection", "RTCDataChannel", "RTCIceTransport", "RTCDtlsTransport", "RTCSctpTransport", "RTCRtpSender", "RTCRtpReceiver"].forEach(function(n) {
    try {
      Object.defineProperty(window, n, { configurable: false, enumerable: false, writable: false, value: void 0 });
    } catch (_) {
    }
  });
  if (typeof MutationObserver !== "function" || !document || !document.documentElement) return;
  var mine = "<script>(" + String(fence).replace(/<\/script/gi, "<\\/script") + ")(window,document)<\/script>", set = new WeakMap(), seen = new WeakSet();
  function child(f) {
    try {
      var d = f.getAttribute("srcdoc");
      if (d === null || set.get(f) === d) return;
      set.set(f, mine + d);
      f.setAttribute("srcdoc", mine + d);
    } catch (_) {
    }
  }
  function sweep(el) {
    if (!el || el.nodeType !== 1 && el.nodeType !== 11) return;
    if (el.localName === "iframe") child(el);
    if (el.shadowRoot) watch(el.shadowRoot);
    var all = el.querySelectorAll ? el.querySelectorAll(document.readyState === "loading" ? "*" : "iframe") : [];
    for (var i = 0; i < all.length; i++) {
      if (all[i].localName === "iframe") child(all[i]);
      if (all[i].shadowRoot) watch(all[i].shadowRoot);
    }
  }
  function watch(root) {
    if (seen.has(root)) return;
    seen.add(root);
    new MutationObserver(function(list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].type === "attributes") child(list[i].target);
        else for (var j = 0; j < list[i].addedNodes.length; j++) sweep(list[i].addedNodes[j]);
      }
    }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["srcdoc"] });
    sweep(root.nodeType === 9 ? root.documentElement : root);
  }
  watch(document);
  // A shadow tree is not under the document's eye: each one a page makes is watched as it is made, open or closed.
  try {
    var attach = Element.prototype.attachShadow;
    Object.defineProperty(Element.prototype, "attachShadow", { configurable: false, writable: false, value: function() {
      var r = attach.apply(this, arguments);
      watch(r);
      return r;
    } });
  } catch (_) {
  }
})(window, document);
(function() {
  // Web Storage: the play origin's sandbox gives a work no origin, so touching localStorage throws and a page made
  // elsewhere stops on its first line. It gets a store of the same shape. sessionStorage holds for this visit. In the app
  // localStorage is kept on the person's device (web/src/kept.ts): what was kept comes in the frame's name, before the
  // page's first line, and each change is told to the app. The name follows, so a page that loads itself again has it too.
  var APP = "tiffin-app", name = String(window.name || ""), inApp = window.parent && window.parent !== window && (name === APP || name.indexOf(APP + "\n") === 0);
  var was = [], tell = function() {
  };
  if (inApp) {
    try {
      was = JSON.parse(name.slice(APP.length + 1) || "[]");
    } catch (_) {
    }
    var raw = Object.getOwnPropertyDescriptor(window, "name"), shown = APP, keys = {}, due = 0, last = 0, later = window.setTimeout, all = null, named = 0;
    if (raw && raw.set) Object.defineProperty(window, "name", { configurable: true, enumerable: true, get: function() {
      return shown;
    }, set: function(v) {
      shown = String(v);
    } });
    else window.name = APP;
    var rename = function() {
      named = Date.now();
      if (raw && raw.set) raw.set.call(window, APP + (all.size ? "\n" + JSON.stringify(Array.from(all)) : ""));
    };
    var send = function() {
      due = 0;
      if (!Object.keys(keys).length) return;
      last = Date.now();
      rename();
      window.parent.postMessage({ tiffin: "kept", keys: keys }, "*");
      keys = {};
    };
    // At once, then five times a second at most: a game may keep its place on every frame.
    tell = function(m, k, v) {
      all = m, keys[k] = v;
      // Named before the page goes on: one that keeps and loads itself again in one breath is given the name it had as it asked to.
      if (Date.now() - named >= 200) rename();
      if (!due) due = later.call(window, send, Math.max(0, last + 200 - Date.now()));
    };
    window.addEventListener("pagehide", function() {
      send();
    });
    if (document.addEventListener) document.addEventListener("visibilitychange", function() {
      if (document.hidden) send();
    });
  }
  ["localStorage", "sessionStorage"].forEach(function(n) {
    try {
      window[n].length;
    } catch (_) {
      var local = n === "localStorage", m = new Map(), told = local ? tell : function() {
      };
      if (local) try {
        m = new Map(was);
      } catch (_2) {
      }
      var has = function(k) {
        return typeof k === "string" && m.has(k);
      };
      var store = {
        getItem: function(k) {
          return m.has(String(k)) ? m.get(String(k)) : null;
        },
        setItem: function(k, v) {
          m.set(String(k), String(v));
          told(m, String(k), String(v));
        },
        removeItem: function(k) {
          if (m.delete(String(k))) told(m, String(k), null);
        },
        clear: function() {
          Array.from(m.keys()).forEach(store.removeItem);
        },
        key: function(i) {
          var k = Array.from(m.keys())[i];
          return k === void 0 ? null : k;
        },
        get length() {
          return m.size;
        }
      };
      Object.keys(store).forEach(function(k) {
        Object.defineProperty(store, k, { enumerable: false });
      });
      try {
        // By a key's own name too (localStorage.wins = 3), as a browser's is.
        Object.defineProperty(window, n, { configurable: true, value: new Proxy(store, {
          get: function(t, k) {
            return k in t || !has(k) ? t[k] : m.get(k);
          },
          set: function(t, k, v) {
            if (typeof k === "string") store.setItem(k, v);
            return true;
          },
          has: function(t, k) {
            return k in t || has(k);
          },
          deleteProperty: function(t, k) {
            if (has(k)) store.removeItem(k);
            return true;
          },
          ownKeys: function(t) {
            return Reflect.ownKeys(t).concat(Array.from(m.keys()).filter(function(k) { return !(k in t); }));
          },
          getOwnPropertyDescriptor: function(t, k) {
            return !(k in t) && has(k) ? { configurable: true, enumerable: true, writable: true, value: m.get(k) } : Object.getOwnPropertyDescriptor(t, k);
          }
        }) });
      } catch (_2) {
      }
    }
  });

  // Cookies: reading or setting document.cookie throws there too. A jar for this visit keeps name=value; of the attributes
  // only an expiry in the past (max-age<=0, an old expires) counts, as it is how a cookie is deleted.
  try {
    document.cookie;
  } catch (_) {
    var jar = new Map();
    try {
      Object.defineProperty(document, "cookie", { configurable: true,
        get: function() {
          return Array.from(jar, function(e) { return e[0] ? e[0] + "=" + e[1] : e[1]; }).join("; ");
        },
        set: function(s) {
          var a = String(s).split(";"), i = a[0].indexOf("="), n = i < 0 ? "" : a[0].slice(0, i).trim(), v = a[0].slice(i + 1).trim();
          var gone = a.slice(1).some(function(x) {
            var m = /^\s*(max-age|expires)\s*=(.*)$/i.exec(x);
            return !!m && (m[1].toLowerCase() === "max-age" ? Number(m[2]) <= 0 : Date.parse(m[2]) <= Date.now());
          });
          if (gone) jar.delete(n);
          else jar.set(n, v);
        } });
    } catch (_2) {
    }
  }

  // Pictures and media: a page with no origin is another site to its own files, so a canvas that draws its own picture
  // is tainted (getImageData, toDataURL and WebGL's texImage2D throw), and Web Audio hears its own sound as silence.
  // tiffin serves a page's files to anyone (CORS *), so where the page has no origin, its own pictures and media are
  // asked for in CORS mode, unless the page chose a mode itself. Other addresses are left as the page wrote them.
  if (String(self.origin) === "null" && typeof HTMLImageElement !== "undefined") {
    var mine = function(u) {
      try {
        return new URL(String(u), document.baseURI).origin === new URL(document.baseURI).origin;
      } catch (_) {
        return false;
      }
    };
    var ask = function(el, u) {
      if (el.getAttribute("crossorigin") === null && mine(u)) el.crossOrigin = "anonymous";
    };
    [HTMLImageElement, HTMLMediaElement].forEach(function(K) {
      var d = Object.getOwnPropertyDescriptor(K.prototype, "src");
      if (!d || !d.set) return;
      Object.defineProperty(K.prototype, "src", { configurable: true, enumerable: d.enumerable, get: d.get, set: function(v) {
        ask(this, v);
        d.set.call(this, v);
      } });
    });
    var setAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function(n, v) {
      if ((this instanceof HTMLImageElement || this instanceof HTMLMediaElement) && String(n).toLowerCase() === "src") ask(this, v);
      return setAttr.call(this, n, v);
    };
    // In the page's own markup: asked again in CORS mode as soon as it is in the document.
    var seen = function(n) {
      if (n instanceof HTMLImageElement || n instanceof HTMLMediaElement) {
        if (n.getAttribute("src") !== null) ask(n, n.getAttribute("src"));
      } else if (n.querySelectorAll) n.querySelectorAll("img[src],video[src],audio[src]").forEach(function(e) {
        ask(e, e.getAttribute("src"));
      });
    };
    new MutationObserver(function(ms) {
      ms.forEach(function(m) {
        m.addedNodes.forEach(seen);
      });
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  // IndexedDB: a page with no origin may not open a database (a SecurityError, or no answer at all), and idb-keyval,
  // Dexie and idb do not fall back from it. Where the page has no origin, a database is kept in memory for this visit.
  // An opaque origin is new at every load, so a real one would keep nothing longer. Asking indexedDB.open would make one elsewhere.
  if (String(self.origin) !== "null") return;
  function err(name, msg) {
    return new DOMException(msg || name, name);
  }
  // Keys, compared as the spec orders them: numbers < dates < strings < binary < arrays.
  function rank(k) {
    if (typeof k === "number") return k === k ? 0 : -1;
    if (k instanceof Date) return k.getTime() === k.getTime() ? 1 : -1;
    if (typeof k === "string") return 2;
    if (k instanceof ArrayBuffer || ArrayBuffer.isView(k)) return 3;
    if (Array.isArray(k)) return k.every(function(x) { return rank(x) >= 0; }) ? 4 : -1;
    return -1;
  }
  function key(k) {
    if (rank(k) < 0) throw err("DataError", "not a valid key");
    return k;
  }
  function bytes(k) {
    return k instanceof ArrayBuffer ? new Uint8Array(k) : new Uint8Array(k.buffer, k.byteOffset, k.byteLength);
  }
  function cmp(a, b) {
    var ra = rank(key(a)), rb = rank(key(b)), i, c;
    if (ra !== rb) return ra < rb ? -1 : 1;
    if (ra >= 3) {
      if (ra === 3) a = bytes(a), b = bytes(b);
      for (i = 0; i < a.length && i < b.length; i++) if (c = ra === 4 ? cmp(a[i], b[i]) : a[i] - b[i]) return c < 0 ? -1 : 1;
      a = a.length, b = b.length;
    }
    if (ra === 1) a = a.getTime(), b = b.getTime();
    return a === b ? 0 : a < b ? -1 : 1;
  }
  class KeyRange {
    constructor(l, u, lo, uo) {
      this.lower = l, this.upper = u, this.lowerOpen = !!lo, this.upperOpen = !!uo;
    }
    includes(k) {
      var c = this.lower === void 0 ? 1 : cmp(k, this.lower), d = this.upper === void 0 ? -1 : cmp(k, this.upper);
      return (c > 0 || c === 0 && !this.lowerOpen) && (d < 0 || d === 0 && !this.upperOpen);
    }
    static only(k) {
      return new KeyRange(key(k), k);
    }
    static lowerBound(k, o) {
      return new KeyRange(key(k), void 0, o);
    }
    static upperBound(k, o) {
      return new KeyRange(void 0, key(k), false, o);
    }
    static bound(l, u, lo, uo) {
      var c = cmp(l, u);
      if (c > 0 || c === 0 && (lo || uo)) throw err("DataError", "the lower bound is above the upper");
      return new KeyRange(l, u, lo, uo);
    }
  }
  function range(q) {
    return q == null ? null : q instanceof KeyRange ? q : typeof q === "object" && "lowerOpen" in q ? new KeyRange(q.lower, q.upper, q.lowerOpen, q.upperOpen) : KeyRange.only(q);
  }
  // A query that must name something: a key or a range.
  function sure(q) {
    if (q == null) throw err("DataError", "no key or range given");
    return range(q);
  }
  function at(v, p) {
    if (Array.isArray(p)) {
      var all = p.map(function(x) { return at(v, x); });
      return all.indexOf(void 0) < 0 ? all : void 0;
    }
    if (p === "") return v;
    p = p.split(".");
    for (var i = 0; i < p.length; i++) {
      if (v == null) return void 0;
      v = v[p[i]];
    }
    return v;
  }
  function list(a) {
    a = a.slice().sort();
    a.contains = function(n) { return a.indexOf(n) >= 0; };
    a.item = function(i) { return a[i] === void 0 ? null : a[i]; };
    return a;
  }
  // Each job runs in a task of its own, as a request's answer does, with the page's promises settled between them.
  var jobs = [], ch = new MessageChannel();
  ch.port1.onmessage = function() {
    jobs.shift()();
  };
  if (ch.port1.unref) ch.port1.unref();
  function task(f) {
    jobs.push(f);
    ch.port2.postMessage(0);
  }
  class Target extends EventTarget {
    _fire(type, more) {
      var e = new Event(type, { cancelable: type === "error" }), h = this["on" + type];
      for (var p in more) Object.defineProperty(e, p, { value: more[p] });
      this.dispatchEvent(e);
      if (typeof h === "function") {
        try {
          h.call(this, e);
        } catch (x) {
          setTimeout(function() { throw x; });
        }
      }
      return e;
    }
  }
  class Request extends Target {
    constructor(src, tx) {
      super();
      this.source = src || null, this.transaction = tx || null, this.result = void 0, this.error = null, this.readyState = "pending";
    }
  }
  class OpenRequest extends Request {
  }
  // A store is {name, keyPath, auto, next, rows: [key, value] sorted by key, idx: Map of {name, keyPath, unique, multiEntry}}.
  function seek(rows, k) {
    var lo = 0, hi = rows.length;
    while (lo < hi) {
      var m = lo + hi >> 1;
      if (cmp(rows[m][0], k) < 0) lo = m + 1;
      else hi = m;
    }
    return lo;
  }
  function keysOf(ix, v) {
    var k = at(v, ix.keyPath);
    if (!ix.multiEntry || !Array.isArray(k)) return rank(k) < 0 ? [] : [k];
    return k.filter(function(x, i) { return rank(x) >= 0 && k.findIndex(function(y) { return rank(y) >= 0 && cmp(x, y) === 0; }) === i; });
  }
  // What a query reads, in order: [key in the source, primary key, value].
  function select(s, ix, q, dir) {
    var r = range(q), e = [];
    s.rows.forEach(function(w) {
      (ix ? keysOf(ix, w[1]) : [w[0]]).forEach(function(k) { if (!r || r.includes(k)) e.push([k, w[0], w[1]]); });
    });
    if (ix) e.sort(function(a, b) { return cmp(a[0], b[0]) || cmp(a[1], b[1]); });
    if (/unique/.test(dir)) e = e.filter(function(x, i) { return !i || cmp(x[0], e[i - 1][0]) !== 0; });
    return /prev/.test(dir) ? e.reverse() : e;
  }
  // The checks a put makes when it is called; the rest when it runs.
  function prep(s, v, k) {
    v = structuredClone(v);
    if (s.keyPath !== null) {
      if (k !== void 0) throw err("DataError", "the store has a key path");
      k = at(v, s.keyPath);
      if (k !== void 0) key(k);
      else if (!s.auto) throw err("DataError", "the value has no key");
    } else if (k !== void 0) key(k);
    else if (!s.auto) throw err("DataError", "no key given");
    return [v, k];
  }
  function write(s, vk, add) {
    var v = structuredClone(vk[0]), k = vk[1];
    if (k === void 0) {
      k = s.next;
      if (s.keyPath !== null) {
        var p = s.keyPath.split("."), o = v;
        for (var i = 0; i < p.length - 1; i++) o = o[p[i]] = o[p[i]] || {};
        o[p[p.length - 1]] = k;
      }
    }
    k = structuredClone(k);
    if (s.auto && typeof k === "number" && k >= s.next) s.next = Math.floor(k) + 1;
    var at_ = seek(s.rows, k), same = at_ < s.rows.length && cmp(s.rows[at_][0], k) === 0;
    if (same && add) throw err("ConstraintError", "the key is already in the store");
    s.idx.forEach(function(ix) {
      if (ix.unique) keysOf(ix, v).forEach(function(n) {
        s.rows.forEach(function(w) {
          if (cmp(w[0], k) && keysOf(ix, w[1]).some(function(x) { return cmp(x, n) === 0; })) throw err("ConstraintError", "the index " + ix.name + " is unique");
        });
      });
    });
    if (same) s.rows[at_] = [k, v];
    else s.rows.splice(at_, 0, [k, v]);
    return k;
  }
  // Transactions not yet finished, in the order they were made: one that writes waits for those before it on the same stores.
  var live = [];
  function settle(t) {
    live.splice(live.indexOf(t), 1);
    live.forEach(function(w) { if (w._wait) w._wait = false, w._kick(); });
  }
  class Transaction extends Target {
    constructor(db, names, mode) {
      super();
      this.db = db, this.mode = mode, this.error = null, this.durability = "default", this._names = names, this._q = [], this._end = false, this._kept = new Map();
      var st = db._rec.stores;
      this._snap = mode === "readonly" ? [] : (names || Array.from(st.keys())).map(function(n) { var s = st.get(n); return [s, s.rows.slice(), s.next]; });
      live.push(this);
      this._kick();
    }
    get objectStoreNames() {
      return list(this._names || Array.from(this.db._rec.stores.keys()));
    }
    objectStore(n) {
      if (this._end) throw err("InvalidStateError", "the transaction has finished");
      var s = this.db._rec.stores.get(n);
      if (!s || !this.objectStoreNames.contains(n)) throw err("NotFoundError", "no object store " + n);
      if (!this._kept.has(s)) this._kept.set(s, new ObjectStore(this, s));
      return this._kept.get(s);
    }
    _req(src, f, req) {
      if (this._end) throw err("TransactionInactiveError", "the transaction has finished");
      req = req || new Request(src, this);
      req.readyState = "pending";
      this._q.push([req, f]);
      return req;
    }
    _kick() {
      var t = this;
      task(function() {
        t._step();
      });
    }
    // One request a task; once a task finds none left, the page's promises have had their turn and it is complete.
    _blocked() {
      for (var i = 0, t; (t = live[i]) !== this; i++) {
        if (t.db._rec === this.db._rec && (t.mode !== "readonly" || this.mode !== "readonly") && (!t._names || !this._names || t._names.some(function(n) { return this._names.indexOf(n) >= 0; }, this))) return true;
      }
      return false;
    }
    _step() {
      if (this._end) return;
      if (!this._on && this._blocked()) return void (this._wait = true);
      this._on = true;
      var j = this._q.shift();
      if (!j) {
        this._end = true;
        settle(this);
        this._fire("complete");
        if (this._done) this._done(false);
        return;
      }
      var r = j[0];
      try {
        r.result = j[1](), r.error = null;
      } catch (x) {
        r.result = void 0, r.error = x;
      }
      r.readyState = "done";
      if (!r.error) r._fire("success");
      else if (!r._fire("error").defaultPrevented) this._abort(r.error);
      if (!this._end) this._kick();
    }
    _abort(e) {
      if (this._end) return;
      this._end = true, this.error = e;
      settle(this);
      this._snap.forEach(function(x) { x[0].rows = x[1], x[0].next = x[2]; });
      var t = this, left = this._q;
      this._q = [];
      task(function() {
        left.forEach(function(j) {
          j[0].readyState = "done", j[0].error = err("AbortError", "the transaction was aborted");
          j[0]._fire("error");
        });
        t._fire("abort");
        if (t._done) t._done(true);
      });
    }
    abort() {
      if (this._end) throw err("InvalidStateError", "the transaction has finished");
      this._abort(null);
    }
    commit() {
    }
  }
  class Cursor {
    constructor(src, req, dir) {
      this.source = src, this.request = req, this.direction = dir, this._l = [], this._i = -1;
    }
    get key() {
      return this._l[this._i][0];
    }
    get primaryKey() {
      return this._l[this._i][1];
    }
    _on(test) {
      do this._i++;
      while (this._i < this._l.length && test && !test(this._l[this._i]));
      if (this._i >= this._l.length) return null;
      if (this instanceof CursorWithValue) this.value = structuredClone(this._l[this._i][2]);
      return this;
    }
    _go(test) {
      var c = this;
      this.source.transaction._req(this.source, function() { return c._on(test); }, this.request);
    }
    continue(k) {
      if (k === void 0) return this._go();
      var back = /prev/.test(this.direction);
      key(k);
      this._go(function(e) { var d = cmp(e[0], k); return back ? d <= 0 : d >= 0; });
    }
    advance(n) {
      if (!(n >= 1)) throw new TypeError("advance needs a count of 1 or more");
      this._go(function() { return --n <= 0; });
    }
    continuePrimaryKey(k, p) {
      key(k), key(p);
      this._go(function(e) { var d = cmp(e[0], k); return d > 0 || d === 0 && cmp(e[1], p) >= 0; });
    }
    update(v) {
      var st = this.source.objectStore || this.source;
      return st.put(v, st.keyPath === null ? this.primaryKey : void 0);
    }
    delete() {
      return (this.source.objectStore || this.source).delete(this.primaryKey);
    }
  }
  class CursorWithValue extends Cursor {
  }
  // What a store and an index both read.
  class Source {
    _r(f) {
      return this.transaction._req(this, f);
    }
    _sel(q, dir) {
      var s = this._s, ix = this._ix;
      return function() { return select(s, ix, q, dir); };
    }
    get(q) {
      var f = this._sel(sure(q));
      return this._r(function() { var e = f()[0]; return e && structuredClone(e[2]); });
    }
    getKey(q) {
      var f = this._sel(sure(q));
      return this._r(function() { var e = f()[0]; return e && e[1]; });
    }
    getAll(q, n) {
      var f = this._sel(range(q));
      return this._r(function() { return f().slice(0, n || void 0).map(function(e) { return structuredClone(e[2]); }); });
    }
    getAllKeys(q, n) {
      var f = this._sel(range(q));
      return this._r(function() { return f().slice(0, n || void 0).map(function(e) { return e[1]; }); });
    }
    count(q) {
      var f = this._sel(range(q));
      return this._r(function() { return f().length; });
    }
    openCursor(q, dir) {
      return this._open(q, dir, CursorWithValue);
    }
    openKeyCursor(q, dir) {
      return this._open(q, dir, Cursor);
    }
    _open(q, dir, C) {
      var f = this._sel(range(q), dir = dir || "next"), req = new Request(this, this.transaction), c = new C(this, req, dir);
      return this.transaction._req(this, function() { c._l = f(); c._i = -1; return c._on(); }, req);
    }
  }
  class ObjectStore extends Source {
    constructor(tx, s) {
      super();
      this.transaction = tx, this._s = s, this._ix = null;
    }
    get name() {
      return this._s.name;
    }
    get keyPath() {
      return this._s.keyPath;
    }
    get autoIncrement() {
      return this._s.auto;
    }
    get indexNames() {
      return list(Array.from(this._s.idx.keys()));
    }
    _w() {
      if (this.transaction.mode === "readonly") throw err("ReadOnlyError", "the transaction is read-only");
    }
    put(v, k) {
      this._w();
      var s = this._s, vk = prep(s, v, k);
      return this._r(function() { return write(s, vk, false); });
    }
    add(v, k) {
      this._w();
      var s = this._s, vk = prep(s, v, k);
      return this._r(function() { return write(s, vk, true); });
    }
    delete(q) {
      this._w();
      var s = this._s, r = sure(q);
      return this._r(function() { s.rows = s.rows.filter(function(w) { return !r.includes(w[0]); }); });
    }
    clear() {
      this._w();
      var s = this._s;
      return this._r(function() { s.rows = []; });
    }
    index(n) {
      var ix = this._s.idx.get(n);
      if (!ix) throw err("NotFoundError", "no index " + n);
      return new Index(this, ix);
    }
    createIndex(n, kp, o) {
      this.transaction.db._upgrading();
      if (this._s.idx.has(n)) throw err("ConstraintError", "the index " + n + " is already there");
      var ix = { name: n, keyPath: kp, unique: !!(o && o.unique), multiEntry: !!(o && o.multiEntry) };
      this._s.idx.set(n, ix);
      return new Index(this, ix);
    }
    deleteIndex(n) {
      this.transaction.db._upgrading();
      if (!this._s.idx.delete(n)) throw err("NotFoundError", "no index " + n);
    }
  }
  class Index extends Source {
    constructor(st, ix) {
      super();
      this.objectStore = st, this.transaction = st.transaction, this._s = st._s, this._ix = ix;
    }
    get name() {
      return this._ix.name;
    }
    get keyPath() {
      return this._ix.keyPath;
    }
    get unique() {
      return this._ix.unique;
    }
    get multiEntry() {
      return this._ix.multiEntry;
    }
  }
  class Database extends Target {
    constructor(rec) {
      super();
      this._rec = rec, this.name = rec.name, this.version = rec.version, this._up = null, this._closed = false;
    }
    get objectStoreNames() {
      return list(Array.from(this._rec.stores.keys()));
    }
    _upgrading() {
      if (!this._up || this._up._end) throw err("InvalidStateError", "not in an upgrade");
    }
    transaction(names, mode) {
      if (this._closed) throw err("InvalidStateError", "the connection is closed");
      if (this._up && !this._up._end) throw err("InvalidStateError", "an upgrade is running");
      names = typeof names === "string" ? [names] : Array.from(names);
      if (!names.length) throw err("InvalidAccessError", "no object store named");
      var st = this._rec.stores;
      names.forEach(function(n) { if (!st.has(n)) throw err("NotFoundError", "no object store " + n); });
      return new Transaction(this, names, mode === "readwrite" ? "readwrite" : "readonly");
    }
    createObjectStore(n, o) {
      this._upgrading();
      if (this._rec.stores.has(n)) throw err("ConstraintError", "the object store " + n + " is already there");
      var kp = o && o.keyPath != null ? o.keyPath : null, auto = !!(o && o.autoIncrement);
      if (auto && (kp === "" || Array.isArray(kp))) throw err("InvalidAccessError", "an autoIncrement store needs a plain key path");
      var s = { name: n, keyPath: kp, auto: auto, next: 1, rows: [], idx: new Map() };
      this._rec.stores.set(n, s);
      return this._up.objectStore(n);
    }
    deleteObjectStore(n) {
      this._upgrading();
      if (!this._rec.stores.delete(n)) throw err("NotFoundError", "no object store " + n);
    }
    close() {
      this._closed = true;
    }
  }
  var dbs = new Map();
  class Factory {
    open(name, version) {
      if (version !== void 0 && !(Number.isInteger(version) && version >= 1)) throw new TypeError("the version must be a whole number of 1 or more");
      name = String(name);
      var req = new OpenRequest();
      task(function() {
        var rec = dbs.get(name) || { name: name, version: 0, stores: new Map() }, old = rec.version, v = version === void 0 ? old || 1 : version;
        req.readyState = "done";
        if (v < old) {
          req.error = err("VersionError", "the database is at version " + old);
          return req._fire("error");
        }
        dbs.set(name, rec);
        rec.version = v;
        var db = req.result = new Database(rec);
        if (v === old) return req._fire("success");
        var tx = db._up = req.transaction = new Transaction(db, null, "versionchange");
        tx._done = function(aborted) {
          req.transaction = null;
          if (!aborted) return req._fire("success");
          rec.version = db.version = old, req.result = void 0, req.error = err("AbortError", "the upgrade was aborted");
          if (!old) dbs.delete(name);
          req._fire("error");
        };
        req._fire("upgradeneeded", { oldVersion: old, newVersion: v });
      });
      return req;
    }
    deleteDatabase(name) {
      var req = new OpenRequest();
      task(function() {
        var rec = dbs.get(String(name));
        dbs.delete(String(name));
        req.readyState = "done";
        req._fire("success", { oldVersion: rec ? rec.version : 0, newVersion: null });
      });
      return req;
    }
    databases() {
      return Promise.resolve(Array.from(dbs.values(), function(r) { return { name: r.name, version: r.version }; }));
    }
    cmp(a, b) {
      return cmp(a, b);
    }
  }
  var put = { indexedDB: new Factory(), IDBFactory: Factory, IDBKeyRange: KeyRange, IDBRequest: Request, IDBOpenDBRequest: OpenRequest, IDBDatabase: Database, IDBTransaction: Transaction, IDBObjectStore: ObjectStore, IDBIndex: Index, IDBCursor: Cursor, IDBCursorWithValue: CursorWithValue };
  for (var n in put) {
    try {
      Object.defineProperty(window, n, { configurable: true, writable: true, value: put[n] });
    } catch (_) {
    }
  }
})();
