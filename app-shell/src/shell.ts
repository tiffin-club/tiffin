/*
 * The app page: one page playing full screen, and the app's side of the bridge (src/play/bridge.ts). It is the seed
 * the curtain, the page turn and the store exit are built on; for now it plays one page, draws its timeline as a line,
 * pauses it on a tap that the page does not use, and opens an https link the page hands it in a new tab.
 */
export const SHELL = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>tiffin</title>
<meta name="theme-color" content="#0A0A0A">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="tiffin">
<link rel="manifest" href="/manifest.webmanifest">
<style>
  html, body { margin: 0; height: 100%; background: #0A0A0A; overflow: hidden; }
  iframe { position: fixed; inset: 0; width: 100%; height: 100%; border: 0; display: block; }
  #line { position: fixed; left: 0; bottom: 0; height: 2px; width: 100%; background: #F7F5EF; opacity: .7; transform-origin: left; transform: scaleX(0); pointer-events: none; }
</style>
</head>
<body>
<iframe id="page" src="/play/first" title="tiffin page" sandbox="allow-scripts allow-pointer-lock" allow="autoplay; fullscreen"></iframe>
<div id="line"></div>
<script>
  var frame = document.getElementById('page'), line = document.getElementById('line'), paused = false;
  addEventListener('message', function (e) {
    var m = e.data;
    if (e.source !== frame.contentWindow || !m || typeof m.tiffin !== 'string') return;
    if (m.tiffin === 'time' && m.d > 0) line.style.transform = 'scaleX(' + Math.min(1, m.t / m.d) + ')';
    else if (m.tiffin === 'tap') { paused = !paused; frame.contentWindow.postMessage({ tiffin: 'pause', on: paused }, '*'); }
    else if (m.tiffin === 'open' && /^https:\\/\\//.test(String(m.url))) window.open(String(m.url), '_blank', 'noopener');
  });
</script>
</body>
</html>`;

/** Only this page's own scripts and frames: the page it plays is a sandboxed frame from this origin. */
export const SHELL_CSP = "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-src 'self'; img-src 'self' data:; frame-ancestors 'none'";
