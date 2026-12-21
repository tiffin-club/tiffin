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
/* The Lounge's last first card where the logo stood (src/poster.ts, M2): its picture under #opening before the first paint.
   Not for a link to a page, which has its own front. The same checks as readPoster. */
try {
  var pv = JSON.parse(localStorage.getItem('tiffin.poster') || 'null');
  if (pv && document.documentElement.dataset.arrive !== 'page' && typeof pv.img === 'string' && /^\/play\/pg_[a-z0-9]{12,32}\/assets\/[A-Za-z0-9._\-/]{1,200}$/.test(pv.img) && pv.img.indexOf('..') < 0 && typeof pv.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(pv.color)) {
    document.documentElement.style.setProperty('--poster', 'url("' + pv.img + '")');
    document.documentElement.style.setProperty('--poster-tint', pv.color);
    document.documentElement.dataset.poster = '';
  }
} catch (e) {}
