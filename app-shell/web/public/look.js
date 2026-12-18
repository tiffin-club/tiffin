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
