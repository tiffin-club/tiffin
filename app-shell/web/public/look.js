/* Light or dark before the first paint (src/look.ts): a kept choice, else dark. A file, not inline: the shell's CSP is script-src 'self'. */
(function () {
  var k = localStorage.getItem('tiffin.look'), l = k === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.look = l;
  document.querySelector('meta[name="theme-color"]').setAttribute('content', l === 'light' ? '#f2f2f7' : '#0f0f10');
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
    if (f && /^\/play\/pg_[a-z0-9]{12,32}\/assets\/[\w.-]+$/.test(f)) new Image().src = f;
  }
} catch (e) {}
/* The first time tiffin is opened on a device, he comes to the club's door and the light inside is the Lounge (owner 12-24, index.html .door).
   It plays over the app while that loads, once, and any touch or key goes straight in. Not over a work someone was sent, not with less
   motion, not where the film is not here in 1.6 s or may not play by itself, and not for a machine that checks the app (navigator.webdriver). */
try {
  if (!location.search && !navigator.webdriver && !localStorage.getItem('tiffin.door') && matchMedia('(prefers-reduced-motion: no-preference)').matches) (function () {
    var html = document.documentElement, v = document.createElement('video'), t0 = performance.now(), skip = false, tall = innerWidth * 3 < innerHeight * 2;
    html.dataset.door = 'soon';
    v.className = 'door'; v.muted = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
    // Whole before it plays, from a blob: Safari plays a file only from a server that answers in ranges.
    fetch('/assets/door-1-' + (tall ? 'tall' : 'wide') + '.mp4').then(function (r) { return r.ok ? r.blob() : Promise.reject(); }).then(function (b) { v.src = URL.createObjectURL(b); }).catch(function () { t0 = -9999; });
    var through = function () { skip = true; };
    addEventListener('pointerdown', through, true); addEventListener('keydown', through, true);
    /* 'soon' until the film can play, 'on' while it does, then 'through' the door or, touched, 'skip'. The app says it is there by .ready (src/App.tsx). */
    var end = function (how) {
      var o = document.getElementById('opening');
      removeEventListener('pointerdown', through, true); removeEventListener('keydown', through, true);
      if (how) { html.dataset.door = how; localStorage.setItem('tiffin.door', '1'); } else { delete html.dataset.door; v.remove(); }
      if (o) { if (how === 'through') o.appendChild(document.createElement('i')); o.classList.add('gone'); setTimeout(function () { o.remove(); URL.revokeObjectURL(v.src); }, how === 'through' ? 1000 : 400); }
    };
    (function look() {
      var o = document.getElementById('opening'), ready = o && o.classList.contains('ready');
      if (html.dataset.door === 'soon') {
        if (o && !v.isConnected) o.appendChild(v);
        if (o && v.readyState > 2 && !v.dataset.asked) { v.dataset.asked = '1'; v.play().then(function () { html.dataset.door = 'on'; }, function () { t0 = -9999; }); }
        else if (skip || performance.now() - t0 > 1600) { if (ready) return end(''); if (performance.now() - t0 > 1600) v.remove(); }
      } else {
        // Where the light stands on this screen: a point of the film, under object-fit: cover.
        var w = innerWidth, h = innerHeight, s = Math.max(w / v.videoWidth, h / v.videoHeight), px = tall ? .5 : .62;
        o.style.setProperty('--dx', (tall ? .583 : .625) * v.videoWidth * s - (v.videoWidth * s - w) * px + 'px'); o.style.setProperty('--dy', .055 * v.videoHeight * s - (v.videoHeight * s - h) / 2 + 'px');
        if (ready && skip) return end('skip');
        if (ready && v.currentTime > 1.75) return end('through');
      }
      requestAnimationFrame(look);
    })();
  })();
} catch (e) {}
