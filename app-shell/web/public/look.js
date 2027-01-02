/* Light or dark before the first paint (src/look.ts): a kept choice (the device's own among them), else dark. A file, not inline: the shell's CSP is script-src 'self'. */
(function () {
  var k = localStorage.getItem('tiffin.look'), l = k === 'light' || (k === 'system' && matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
  document.documentElement.dataset.look = l;
  document.querySelector('meta[name="theme-color"]').setAttribute('content', l === 'light' ? '#f6f6f4' : '#111112');
})();
/* The tone of the dark look (src/tone.ts), set the same way. */
try { var t = localStorage.getItem('tiffin.tone'); if (t) document.documentElement.dataset.tone = t; } catch (e) {}
/* A link that names a page (/?p=pg_…) opens on that page with no mark before it (owner 12-18, VC Lounge A1): index.html hides #opening. */
if (/[?&]p=pg_[a-z0-9]{12,32}(?:&|$)/.test(location.search)) document.documentElement.dataset.arrive = 'page';
/* What the first screen is made of is asked for now, not once the app's own code has been read: each answer waits for whoever asks for the same address (src/early.ts), a while. */
function early(u) {
  var all = window.tiffinAsked = window.tiffinAsked || {}, r = all[u] = fetch(u, { credentials: 'same-origin' });
  r.catch(function () {}); setTimeout(function () { if (all[u] === r) delete all[u]; }, 15000);
}
/* Who is here; and the Lounge, in the tongue this device reads first (src/tongue.ts tongueNow), but for a link that opens on a page of its own. */
try {
  if (location.pathname === '/') {
    early('/api/me');
    if (/^(\?auth=ok)?$/.test(location.search)) {
      var hl = localStorage.getItem('tiffin.as-written') !== null ? '' : (navigator.languages || []).map(function (l) {
        var a = l.toLowerCase().split(/[-_]/), b = a.shift();
        return b === 'zh' ? (a.some(function (r) { return /^(hant|tw|hk|mo)$/.test(r); }) ? 'zh-Hant' : 'zh-Hans') : /^(ko|en|ja|es|fr|de)$/.test(b) ? b : '';
      }).filter(Boolean)[0];
      early('/api/feed?tab=lounge' + (hl ? '&hl=' + hl : ''));
    }
  }
} catch (e) {}
/* The work a link names (src/arrive.ts). One opened by a key kept on the device is asked for there. */
try {
  var q = new URLSearchParams(location.search), p = q.get('p') || '', k = q.get('k');
  if (document.documentElement.dataset.arrive === 'page' && (k || !(localStorage.getItem('tiffin.tokeep') || '').includes(p))) {
    early('/api/pages/' + p + (k ? '?k=' + encodeURIComponent(k) : ''));
  }
} catch (e) {}
/* The colour of the work the Lounge opens on, where the mark stood (src/opened.ts). Not for a link to a page, which has its own front. */
try {
  var g = localStorage.getItem('tiffin.ground');
  if (g && localStorage.getItem('tiffin.lounge') && document.documentElement.dataset.arrive !== 'page' && /^#[0-9a-fA-F]{6}$/.test(g)) {
    document.documentElement.style.setProperty('--ground', g);
    document.documentElement.dataset.ground = '';
    var f = localStorage.getItem('tiffin.front');
    if (f && /^\/play\/pg_[a-z0-9]{12,32}\/assets\/[\w.-]+(?:\?hl=[\w-]+)?$/.test(f)) new Image().src = f;
  }
} catch (e) {}
/* With every work played as it was written (src/tongue.ts), the page is the app's own, in English: a browser has nothing to translate. A link's front is then the work's own too (src/page/share.ts). */
try { if (localStorage.getItem('tiffin.as-written') !== null) { document.documentElement.lang = 'en'; document.documentElement.dataset.written = ''; } } catch (e) {}
/* The app is opened, on the Lounge: what it opens with (src/opening/open.ts) is asked for at once, before the app's own code. Back from signing in too. */
try {
  var o = document.querySelector('meta[name="tiffin-opening"]'), files = o && o.content ? o.content.split(' ') : [];
  if (files.length && /^(\?auth=ok)?$/.test(location.search) && (location.search || localStorage.getItem('tiffin.lounge'))) {
    document.documentElement.dataset.open = '';
    files.slice(1).forEach(function (f) { var l = document.createElement('link'); l.rel = 'modulepreload'; l.href = f; document.head.appendChild(l); });
    import(files[0]).catch(function () {});
  }
} catch (e) {}
/* The app's own code or style was not there: as a release comes up, the page and the files it names can be of two of them. The mark stays, and once
   the page as it is now has its files it is loaded again, where it was opened; three times at most, until one opens whole. Nothing is loaded again with no network. */
try { (function () {
  var KEY = 'tiffin.again', short = false, own = /\/assets\/main-[\w-]+\.(?:js|css)/, all = /\/assets\/[\w-]+\.(?:js|css)/g;
  function count() { try { return Number(sessionStorage.getItem(KEY)) || 0; } catch (e) { return 3; } }
  function there(f) { return fetch(f).then(function (r) { if (!r.ok) throw 0; }); }
  function look(n) {
    setTimeout(function () {
      fetch('/', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) { var f = t.match(all); if (!f) throw 0; return Promise.all(f.map(there)); })
        .then(function () { sessionStorage.setItem(KEY, count() + 1); location.reload(); }, function () { if (n < 60) look(n + 1); });
    }, n < 5 ? 1000 : 3000);
  }
  document.addEventListener('error', function (e) {
    var at = e.target && (e.target.src || e.target.href);
    if (short || !at || at.indexOf(location.origin + '/assets/main-') || !own.test(at)) return;
    short = true; if (count() < 3) look(0);
  }, true);
  addEventListener('load', function () { if (!short) try { sessionStorage.removeItem(KEY); } catch (e) {} });
})(); } catch (e) {}
