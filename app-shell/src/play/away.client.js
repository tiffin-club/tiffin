/*
 * A page played away from tiffin: in an AI app's own message (src/connector/card.ts, src/connector/picker.ts), where the frame
 * refuses a <base> and gives the page no server of its own. This stands first in its head and reads every address the page
 * writes while it runs against the page's own files on tiffin, as its <base> does at home; src/play/away.ts did the same for
 * what is written in its html. It opens nothing: the frame's policy still decides what may load.
 */
(function () {
  var me = document.currentScript, HOME = me && me.getAttribute('data-at');
  if (!HOME) return;
  var ROOT = new URL('/', HOME).href, here = document.baseURI, WRONG = '', AWAY = '';
  try { WRONG = new URL('.', here).href; AWAY = new URL('/', here).href; } catch (e) { /* about:srcdoc: nothing resolves against it */ }
  // An address the page made itself against where it stands (a.href, new URL(x, location)) is brought home too.
  function at(u) {
    if (u instanceof URL) u = u.href;
    if (typeof u !== 'string') return u;
    var s = u.trim();
    if (!s || s[0] === '#') return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) {
      if (WRONG && s.indexOf(ROOT) !== 0) { if (s.indexOf(WRONG) === 0) return HOME + s.slice(WRONG.length); if (s.indexOf(AWAY) === 0) return ROOT + s.slice(AWAY.length); }
      return u;
    }
    try { return new URL(s, HOME).href; } catch (e) { return u; }
  }
  function set(v) { return typeof v === 'string' ? v.split(/,\s+/).map(function (p) { var m = /^(\s*)(\S+)([\s\S]*)$/.exec(p); return m ? m[1] + at(m[2]) + m[3] : p; }).join(', ') : v; }
  function css(v) { return typeof v === 'string' && v.indexOf('url(') >= 0 ? v.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi, function (all, q, u) { return 'url(' + q + at(u) + q + ')'; }) : v; }
  function html(v) {
    if (typeof v !== 'string' || !/\b(?:src|href|poster|srcset|style)\s*=|url\(/i.test(v)) return v;
    return v.replace(/<(?!a\b|area\b)[a-z][^\s/>]*\s[^>]*>/gi, function (tag) {
      return tag.replace(/(\s(?:src|href|xlink:href|poster)\s*=\s*)(?:"([^"]*)"|'([^']*)')/gi, function (all, k, a, b) { return k + '"' + String(at(a === undefined ? b : a)).replace(/"/g, '&quot;') + '"'; })
        .replace(/(\ssrcset\s*=\s*)(?:"([^"]*)"|'([^']*)')/gi, function (all, k, a, b) { return k + '"' + set(a === undefined ? b : a) + '"'; });
    }).replace(/url\(\s*(&quot;|["']?)([^"'&)]+)\1\s*\)/gi, function (all, q, u) { return 'url(' + q + at(u) + q + ')'; });
  }

  try { Object.defineProperty(document, 'baseURI', { configurable: true, get: function () { return HOME; } }); } catch (e) { /* as it is */ }

  /** A setter that reads its value first. */
  function through(proto, name, read) {
    var d = proto && Object.getOwnPropertyDescriptor(proto, name);
    if (!d || !d.set) return;
    Object.defineProperty(proto, name, { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) { d.set.call(this, read(v)); } });
  }
  function calls(proto, name, read) {
    var f = proto && proto[name];
    if (typeof f !== 'function') return;
    proto[name] = function () { return f.apply(this, read([].slice.call(arguments), this)); };
  }
  var P = function (n) { return window[n] && window[n].prototype; };
  ['HTMLImageElement', 'HTMLMediaElement', 'HTMLSourceElement', 'HTMLScriptElement', 'HTMLTrackElement', 'HTMLEmbedElement', 'HTMLInputElement'].forEach(function (n) { through(P(n), 'src', at); });
  through(P('HTMLLinkElement'), 'href', at);
  through(P('HTMLVideoElement'), 'poster', at);
  through(P('HTMLImageElement'), 'srcset', set);
  through(P('HTMLSourceElement'), 'srcset', set);
  through(P('Element'), 'innerHTML', html);
  through(P('Element'), 'outerHTML', html);
  through(P('ShadowRoot'), 'innerHTML', html);
  calls(P('Element'), 'insertAdjacentHTML', function (a) { a[1] = html(a[1]); return a; });
  calls(P('Range'), 'createContextualFragment', function (a) { a[0] = html(a[0]); return a; });
  calls(P('Document'), 'write', function (a) { return a.map(html); });
  // A link the person follows is the app's to open (the bridge), and a #part of an svg is in the page.
  function attr(el, k, v) {
    k = String(k).toLowerCase();
    if (k === 'src' || k === 'poster' || ((k === 'href' || k === 'xlink:href') && !/^(?:a|area)$/i.test(el.tagName))) return at(v);
    return k === 'srcset' ? set(v) : k === 'style' ? css(v) : v;
  }
  calls(P('Element'), 'setAttribute', function (a, el) { a[1] = attr(el, a[0], a[1]); return a; });
  calls(P('Element'), 'setAttributeNS', function (a, el) { a[2] = attr(el, a[1], a[2]); return a; });

  // Pictures and typefaces named in styles. Chromium keeps a style's own names on each style and gives way to one on the
  // prototype; other engines keep them there already.
  var S = P('CSSStyleDeclaration'), set1 = S && S.setProperty;
  calls(S, 'setProperty', function (a) { a[1] = css(a[1]); return a; });
  through(S, 'cssText', css);
  ['background', 'background-image', 'mask', 'mask-image', '-webkit-mask', '-webkit-mask-image', 'border-image', 'border-image-source', 'list-style-image', 'content', 'cursor', 'filter', 'clip-path'].forEach(function (k) {
    if (!S) return;
    var camel = k.replace(/^-/, '').replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); });
    [k, camel].concat(k[0] === '-' ? camel[0].toUpperCase() + camel.slice(1) : []).forEach(function (n) {
      var o = S; while (o && !Object.getOwnPropertyDescriptor(o, n)) o = Object.getPrototypeOf(o);
      if (o) return through(o, n, css);
      Object.defineProperty(S, n, { configurable: true, enumerable: true, get: function () { return this.getPropertyValue(k); }, set: function (v) { set1.call(this, k, css(v === null ? '' : String(v))); } });
    });
  });
  calls(P('CSSStyleSheet'), 'insertRule', function (a) { a[0] = css(a[0]); return a; });
  calls(P('CSSStyleSheet'), 'replaceSync', function (a) { a[0] = css(a[0]); return a; });
  calls(P('CSSStyleSheet'), 'replace', function (a) { a[0] = css(a[0]); return a; });
  /** The same thing made with its first argument read. */
  function made(name, read) {
    var C = window[name];
    if (typeof C !== 'function') return;
    window[name] = new Proxy(C, { construct: function (T, a, N) { return Reflect.construct(T, read(a), N === window[name] ? T : N); } });
  }
  made('FontFace', function (a) { a[1] = css(a[1]); return a; });
  made('Audio', function (a) { if (a.length) a[0] = at(a[0]); return a; });
  made('Request', function (a) { a[0] = at(a[0]); return a; });
  if (window.MutationObserver) new MutationObserver(function (seen) {
    seen.forEach(function (m) { m.addedNodes.forEach(function (n) {
      if (n.nodeName !== 'STYLE' || (n.textContent || '').indexOf('url(') < 0) return;
      var t = css(n.textContent); if (t !== n.textContent) n.textContent = t;
    }); });
  }).observe(document.documentElement, { childList: true, subtree: true });

  // What the page fetches: its own files at home, and what it holds itself (blob:, data:) given back without asking anyone.
  var held = {}, make = URL.createObjectURL, drop = URL.revokeObjectURL, F = window.fetch;
  if (make) URL.createObjectURL = function (b) { var u = make.call(URL, b); if (window.Blob && b instanceof Blob) held[u] = b; return u; };
  if (drop) URL.revokeObjectURL = function (u) { delete held[u]; return drop.call(URL, u); };
  function own(u) {
    if (typeof u !== 'string') return null;
    if (held[u]) return new Response(held[u], { headers: { 'content-type': held[u].type || 'application/octet-stream' } });
    var m = /^data:([^,]*),([\s\S]*)$/i.exec(u);
    if (!m) return null;
    var kind = m[1].replace(/;base64$/i, ''), text = decodeURIComponent(m[2].replace(/%(?![0-9a-f]{2})/gi, '%25')), bytes = text;
    if (/;base64$/i.test(m[1])) { var raw = atob(text.replace(/\s/g, '')); bytes = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); }
    return new Response(bytes, { headers: { 'content-type': kind || 'text/plain;charset=US-ASCII' } });
  }
  if (F) window.fetch = function (u, o) {
    var kept = null;
    try { kept = own(u instanceof URL ? u.href : u); } catch (e) { /* the browser says what is wrong with it */ }
    return kept ? Promise.resolve(kept) : F.call(window, at(u), o);
  };
  calls(P('XMLHttpRequest'), 'open', function (a) { a[1] = at(a[1]); return a; });
})();
