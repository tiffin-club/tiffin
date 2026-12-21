/*
 * Workers a page starts on its own files. A page plays with no origin of its own (src/play/serve.ts), so the browser
 * refuses `new Worker('w.js')` ("cannot be accessed from origin 'null'"), and a blob: module worker fails even with code
 * written inline; a shared worker is refused outright. Built apps start workers all the time (Vite, wasm runtimes,
 * video encoders in wasm, pdf.js), so every played page gets this shim first in its head (probe on hermes, 2026-12-21).
 *
 * It starts each worker from a small blob: loader (the CSP's `worker-src blob:`), which hands the real address to the
 * browser's own loader inside the worker: importScripts for a classic worker, import() for a module, so the construction
 * stays synchronous and import.meta.url is the file's own. The page's CSP, which the worker inherits, still decides what
 * loads: its own files and the libraries it may use, nothing else. Inside, relative importScripts, fetch, XHR and
 * location are read against the file, not the blob. A module's messages wait until it has run, as they would.
 * A shared worker is a dedicated one per address and name that hears a `connect` for each page-side SharedWorker.
 * Not covered: a relative Request object inside a worker, and workers a worker starts.
 */
export const WORKERS_CLIENT = `(function () {
  var W = window.Worker;
  if (!W || !window.Blob || !URL.createObjectURL) return;
  var inside = function (b, m, s) {
    var a = function (u) { try { return typeof u === 'string' || u instanceof URL ? new URL(u, b).href : u; } catch (e) { return u; } };
    try { Object.defineProperty(self, 'location', { value: new URL(b), configurable: true }); } catch (e) {}
    var I = self.importScripts; self.importScripts = function () { return I.apply(self, [].map.call(arguments, a)); };
    var F = self.fetch; if (F) self.fetch = function (u, o) { return F.call(self, a(u), o); };
    var X = self.XMLHttpRequest && XMLHttpRequest.prototype.open; if (X) XMLHttpRequest.prototype.open = function (x, u) { var r = [].slice.call(arguments); r[1] = a(u); return X.apply(this, r); };
    var q = [], hold = function (e) { e.stopImmediatePropagation(); q.push(e); };
    if (m) self.addEventListener('message', hold);
    if (s) self.addEventListener('message', function (e) {
      if (!e.data || e.data.tiffinConnect !== 1) return;
      e.stopImmediatePropagation();
      var c = new MessageEvent('connect', { ports: [e.ports[0]] });
      self.dispatchEvent(c); if (typeof self.onconnect === 'function') self.onconnect(c);
    });
    if (!m) return I.call(self, b);
    import(b).then(function () {
      self.removeEventListener('message', hold);
      q.forEach(function (e) { self.dispatchEvent(new MessageEvent('message', { data: e.data, ports: e.ports })); });
    }, function (e) { setTimeout(function () { throw e; }); });
  };
  var start = function (url, o, s) {
    var u; try { u = new URL(String(url), document.baseURI); } catch (e) { if (s) throw e; return null; }
    if (!s && !/^https?:$/.test(u.protocol) && !(u.protocol === 'blob:' && o.type === 'module')) return null;
    var src = '(' + inside + ')(' + JSON.stringify(u.href) + ',' + (o.type === 'module') + ',' + !!s + ')';
    return new W(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), o.name ? { name: o.name } : {});
  };
  var Worker = function Worker(url, opts) {
    if (!new.target) throw new TypeError("Failed to construct 'Worker': Please use the 'new' operator.");
    return start(url, opts || {}) || new W(url, opts);
  };
  Worker.prototype = W.prototype;
  window.Worker = Worker;
  var shared = {};
  var SharedWorker = function SharedWorker(url, opts) {
    if (!new.target) throw new TypeError("Failed to construct 'SharedWorker': Please use the 'new' operator.");
    var o = typeof opts === 'string' ? { name: opts } : opts || {};
    var k = new URL(String(url), document.baseURI).href + ' ' + (o.name || '');
    var w = shared[k] || (shared[k] = start(url, o, true)), c = new MessageChannel(), me = Object.setPrototypeOf(new EventTarget(), SharedWorker.prototype);
    w.postMessage({ tiffinConnect: 1 }, [c.port2]);
    me.port = c.port1; me.onerror = null;
    w.addEventListener('error', function () { var e = new Event('error'); me.dispatchEvent(e); if (typeof me.onerror === 'function') me.onerror(e); });
    return me;
  };
  SharedWorker.prototype = Object.create(EventTarget.prototype, { constructor: { value: SharedWorker } });
  window.SharedWorker = SharedWorker;
})();`;

const TAG = `<script>${WORKERS_CLIENT}</script>`;

/** Puts the shim inside <head> (or right after <html>/doctype), before any script of the page. */
export function withWorkers(html: string): string {
  const at = html.match(/<head\b[^>]*>/i) ?? html.match(/<html\b[^>]*>/i) ?? html.match(/<!doctype[^>]*>/i);
  if (at && at.index !== undefined) { const i = at.index + at[0].length; return html.slice(0, i) + TAG + html.slice(i); }
  return TAG + html;
}
