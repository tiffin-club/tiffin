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
