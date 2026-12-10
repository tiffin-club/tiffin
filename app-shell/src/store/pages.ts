import type { Item, Store } from './read.js';

/*
 * A store tiffin is its cover, then a page for each of its chosen products (owner 12-08; src/store/piece.ts).
 *
 * The cover sells the brand in motion: a promotional film of sixteen seconds drawn from the store's own pictures. A
 * thread draws itself and the logo comes up; the products turn on a stage in depth; the camera moves through the
 * store's photos of them in use; the logo locks up over a wall of everything it sells, and stays. Every frame is a
 * function of the page's time, so the app can hold it, scrub it and turn it.
 *
 * Pages follow the house page protocol (pages/first.html): the page keeps its own time and reports it (tiffinTime);
 * the app can hold or seek it (src/play/bridge.ts). Text stays clear of what the app lays over every page: its header
 * at the top, its rail at the right, the page's name at the foot.
 */

export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const money = (n: number | null, currency: string): string => n === null ? '' : new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: /^(KRW|JPY|VND|IDR|CLP|TWD)$/.test(currency) ? 0 : 2 }).format(n);
export const site = (s: Store): string => s.host.replace(/^(www|m)\./, '');

/** The hosts a store's page shows pictures from (for the page's policy). */
export const pictureSites = (s: Store): string[] => [...new Set([
  ...s.items.flatMap((i) => [...i.images, ...(i.scenes ?? []), ...i.colours.map((c) => c.image ?? '')]),
  ...(s.kit?.banners ?? []), s.kit?.logo ?? '',
].filter(Boolean).map((u) => new URL(u).hostname))];

/** Film length, in seconds. */
const D = 16;

/** The products the film turns on its stage: enough cards to make a ring, the store's order kept. */
function stage(items: Item[]): Item[] {
  const lit = items.filter((i) => i.images.length);
  if (!lit.length) return [];
  const ring = lit.slice(0, 8);
  while (ring.length < 6) ring.push(...lit.slice(0, 6 - ring.length));
  return ring;
}

/**
 * Photographs of the products beyond their packshots: each product's own gallery first (reliably photographs), then
 * the store's pictures of them in use (which can carry text); one per product before any second.
 */
function scenes(items: Item[]): string[] {
  const rounds = [items.map((i) => i.images[1]), items.map((i) => i.scenes?.[0]), items.map((i) => i.images[2]), items.flatMap((i) => i.scenes?.slice(1) ?? [])];
  return [...new Set(rounds.flat().filter((u): u is string => Boolean(u)))].slice(0, 8);
}



const LOGO = (s: Store, cls: string): string => s.kit?.logoData
  ? `<img class="${cls}" src="${esc(s.kit.logoData)}" alt="${esc(s.mark)}">`
  : `<span class="${cls} word">${esc(s.mark.slice(0, 1))}</span>`;

const CSS = `
  :root { --ease: cubic-bezier(.22, 1, .36, 1); --ink: #f3efe8; --paper: #f4f1ec; --char: #1b1917; --mute: #8a847a; --line: rgba(27,25,23,.08); --brand: #1b1917; --on-brand: #f4f1ec; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #121110; color: var(--ink); overflow: hidden; -webkit-font-smoothing: antialiased;
    font: 15px/22px -apple-system, 'SF Pro Text', 'Apple SD Gothic Neo', 'Pretendard', system-ui, sans-serif; }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
  a { color: inherit; text-decoration: none; }
  img { display: block; }
  .tab { font-variant-numeric: tabular-nums; }
  .face { position: absolute; inset: 0; transition: opacity 480ms var(--ease), transform 480ms var(--ease); }

  /* Front: four scenes, each a layer; tick() sets every value from the time. */
  .scene { position: absolute; inset: 0; overflow: hidden; }
  .a { background: var(--paper); }
  .a svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .a path { fill: none; stroke: var(--brand); stroke-width: 3; stroke-linecap: round; }
  .a .mark-logo { position: absolute; left: 50%; top: 32%; width: 112px; height: 112px; margin: -56px 0 0 -56px; border-radius: 28px; object-fit: contain; background: #fff; }
  .word { display: grid; place-items: center; font-size: 48px; font-weight: 500; color: var(--brand); background: #fff; }
  .a h1 { position: absolute; left: 24px; right: 24px; top: calc(32% + 80px); margin: 0; text-align: center; color: var(--char); font-size: 44px; line-height: 1.04; font-weight: 500; letter-spacing: -.03em; }
  .a h1 span { display: inline-block; }
  .a p { position: absolute; left: 24px; right: 24px; top: calc(32% + 140px); margin: 0; text-align: center; color: var(--mute); font-size: 13px; line-height: 20px; }
  .b { background: #121110; perspective: 900px; }
  .ring { position: absolute; left: 50%; top: 40%; width: 0; height: 0; transform-style: preserve-3d; }
  .card { position: absolute; left: -90px; top: -120px; width: 180px; height: 240px; border-radius: 16px; overflow: hidden; backface-visibility: hidden; background: #1b1917; }
  .card img { width: 100%; height: 100%; object-fit: cover; }
  .card i { position: absolute; inset: 0; background: #121110; }
  .floor { position: absolute; left: 20%; right: 20%; top: calc(40% + 156px); height: 20px; border-radius: 50%; background: rgba(0,0,0,.6); filter: blur(12px); }
  .caption { position: absolute; left: 24px; right: 96px; bottom: 168px; }
  .caption b { display: block; font-size: 22px; line-height: 28px; font-weight: 500; letter-spacing: -.01em; }
  .caption span { display: block; margin-top: 4px; font-size: 15px; color: rgba(243,239,232,.64); }
  .caption.swap { animation: swap 420ms var(--ease) both; }
  @keyframes swap { from { opacity: 0; transform: translateY(10px); } }
  .c { background: #121110; perspective: 800px; }
  .rig { position: absolute; inset: 0; transform-style: preserve-3d; }
  .plane { position: absolute; border-radius: 16px; overflow: hidden; background: #1b1917; box-shadow: 0 24px 48px rgba(0,0,0,.4); }
  .plane img { width: 100%; height: 100%; object-fit: cover; }
  .plane.p0 { left: 24px; top: 104px; width: 248px; height: 320px; }
  .plane.p1 { right: 24px; top: 300px; width: 196px; height: 248px; }
  .plane.p2 { left: 48px; top: 480px; width: 176px; height: 208px; }
  .d { background: #121110; perspective: 1000px; }
  .wall { position: absolute; left: -35%; top: -10%; width: 170%; display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; transform-origin: 50% 40%; }
  .wall img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 12px; }
  .d .scrim { position: absolute; inset: 0; background: rgba(18,17,16,.62); }
  .lock { position: absolute; left: 24px; right: 24px; top: 28%; display: flex; flex-direction: column; align-items: center; gap: 16px; text-align: center; }
  .lock .mark-logo { width: 88px; height: 88px; border-radius: 24px; object-fit: contain; }
  .lock h2 { margin: 0; font-size: 48px; line-height: 1.02; font-weight: 500; letter-spacing: -.03em; }
  .lock p { margin: 0; font-size: 15px; color: rgba(243,239,232,.72); }
  .lock .n { display: inline-flex; height: 32px; align-items: center; padding: 0 12px; border-radius: 16px; background: var(--brand); color: var(--on-brand); font-size: 13px; }

`;

/** A store tiffin's cover: the brand in motion. */
export function coverPage(s: Store): string {
  const ring = stage(s.items), shots = scenes(s.items);
  const wall = s.items.flatMap((i) => i.images.slice(0, 1));
  while (wall.length && wall.length < 35) wall.push(...wall.slice(0, 35 - wall.length));
  const letters = [...s.mark].map((c) => `<span>${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
  // A store's stated color, checked as a color before it is written into the page's script.
  const stated = s.kit?.color && /^#[0-9a-f]{3,6}$/i.test(s.kit.color) ? s.kit.color : null;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(s.mark)}</title>
<style>${CSS}</style>
</head>
<body>
  <section class="face front" aria-label="${esc(s.mark)}, in motion">
    <div class="scene d">
      <div class="wall">${wall.map((u) => `<img src="${esc(u)}" alt="">`).join('')}</div>
      <div class="scrim"></div>
      <div class="lock">${LOGO(s, 'mark-logo')}<h2>${esc(s.mark)}</h2><p>${esc(site(s))}</p><span class="n tab">${s.items.length} pieces</span></div>
    </div>
    <div class="scene c"><div class="rig">${shots.slice(0, 3).map((u, i) => `<div class="plane p${i}"><img src="${esc(u)}" alt=""></div>`).join('')}</div></div>
    <div class="scene b">
      <div class="floor"></div>
      <div class="ring">${ring.map((it) => `<div class="card"><img src="${esc(it.images[0]!)}" alt=""><i></i></div>`).join('')}</div>
      <div class="caption"><b></b><span class="tab"></span></div>
      <div hidden>${ring.map((it) => `<p data-name="${esc(it.name)}" data-price="${esc(money(it.price, it.currency))}"></p>`).join('')}</div>
    </div>
    <div class="scene a">
      <svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path pathLength="1" d="M-20 600 C 60 500, 120 700, 190 600 S 300 420, 250 520 S 150 690, 260 700 S 380 610, 420 640"/></svg>
      ${LOGO(s, 'mark-logo')}
      <h1 aria-label="${esc(s.mark)}">${letters}</h1>
      <p>${esc(site(s))}</p>
    </div>
  </section>

<script>
  // The brand's color, read from its logo (carried inline, so it may be read); the store's stated color first.
  (function () {
    var root = document.documentElement.style, stated = ${JSON.stringify(stated)};
    function use(r, g, b) {
      root.setProperty('--brand', 'rgb(' + r + ',' + g + ',' + b + ')');
      root.setProperty('--on-brand', (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6 ? '#1b1917' : '#f4f1ec');
    }
    if (stated) { var h = stated.slice(1); if (h.length === 3) h = h.replace(/./g, '$&$&'); use(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)); return; }
    var logo = document.querySelector('img.mark-logo');
    if (!logo || logo.src.indexOf('data:') !== 0) return;
    function read() {
      try {
        var c = document.createElement('canvas'); c.width = c.height = 32;
        var x = c.getContext('2d'); x.drawImage(logo, 0, 0, 32, 32);
        var px = x.getImageData(0, 0, 32, 32).data, bins = {}, best = null;
        for (var i = 0; i < px.length; i += 4) {
          var r = px[i], g = px[i + 1], b = px[i + 2], a = px[i + 3], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
          if (a < 200 || mx - mn < 40 || mx < 50 || mn > 230) continue;
          var k = (r >> 5) + ',' + (g >> 5) + ',' + (b >> 5), e = bins[k] || (bins[k] = [0, 0, 0, 0]);
          e[0] += r; e[1] += g; e[2] += b; e[3]++;
          if (!best || e[3] > bins[best][3]) best = k;
        }
        if (best) { var w = bins[best]; use(Math.round(w[0] / w[3]), Math.round(w[1] / w[3]), Math.round(w[2] / w[3])); }
      } catch (_) {}
    }
    if (logo.complete) read(); else logo.addEventListener('load', read);
  })();

  // The film: every value from the time t (seconds), so it plays, holds and scrubs the same.
  var A = document.querySelector('.a'), B = document.querySelector('.b'), C = document.querySelector('.c'), Dd = document.querySelector('.d');
  var thread = A.querySelector('path'), aLogo = A.querySelector('.mark-logo'), aLetters = A.querySelectorAll('h1 span'), aSite = A.querySelector('p');
  var cards = B.querySelectorAll('.card'), shades = B.querySelectorAll('.card i'), ring = B.querySelector('.ring'), said = B.querySelectorAll('[data-name]');
  var cap = B.querySelector('.caption'), capName = cap.querySelector('b'), capPrice = cap.querySelector('span');
  var rig = C.querySelector('.rig'), planes = C.querySelectorAll('.plane'), wall = Dd.querySelector('.wall'), lock = Dd.querySelector('.lock');
  var N = cards.length, R = N ? Math.round(90 / Math.tan(Math.PI / N) * 1.18) : 0, front = -1;
  thread.style.strokeDasharray = '1';
  function seg(t, a, b) { return Math.min(1, Math.max(0, (t - a) / (b - a))); }
  function out3(x) { return 1 - Math.pow(1 - x, 3); }
  function inout(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function vis(el, o, tf) { el.style.opacity = o; el.style.visibility = o > 0.001 ? 'visible' : 'hidden'; if (tf !== undefined) el.style.transform = tf; }
  window.tick = function (t) {
    // A: the thread draws itself; the logo comes up; the name rises letter by letter.
    var aOut = out3(seg(t, 2.6, 3.3));
    vis(A, 1 - aOut, 'scale(' + (1 + aOut * .12) + ')');
    thread.style.strokeDashoffset = String(1 - inout(seg(t, 0, 2)));
    var l = out3(seg(t, .7, 1.5));
    aLogo.style.opacity = l; aLogo.style.transform = 'translateY(' + (1 - l) * 16 + 'px) scale(' + (.86 + .14 * l) + ')';
    for (var i = 0; i < aLetters.length; i++) { var p = out3(seg(t, 1.2 + i * .05, 1.8 + i * .05)); aLetters[i].style.opacity = p; aLetters[i].style.transform = 'translateY(' + (1 - p) * 24 + 'px)'; }
    aSite.style.opacity = out3(seg(t, 1.9, 2.4));

    // B: the products turn on a stage; the one in front is named.
    var bIn = out3(seg(t, 2.8, 3.6)), bOut = out3(seg(t, 8.6, 9.3));
    vis(B, bIn * (1 - bOut));
    if (N && bIn > 0 && bOut < 1) {
      var spin = -Math.max(0, t - 2.8) * (360 / N) / .8 - (1 - bIn) * 40;
      ring.style.transform = 'translateZ(' + (-R - 140 + bIn * 140 + bOut * 260) + 'px) rotateX(-8deg) rotateY(' + spin + 'deg)';
      var bestF = -2, bestI = 0;
      for (var j = 0; j < N; j++) {
        var ang = j * 360 / N, f = Math.cos((ang + spin) * Math.PI / 180);
        cards[j].style.transform = 'rotateY(' + ang + 'deg) translateZ(' + R + 'px)';
        shades[j].style.opacity = (0.82 * (1 - f) / 2).toFixed(3);
        if (f > bestF) { bestF = f; bestI = j; }
      }
      if (bestI !== front) {
        front = bestI;
        capName.textContent = said[bestI].getAttribute('data-name'); capPrice.textContent = said[bestI].getAttribute('data-price');
        cap.classList.remove('swap'); void cap.offsetWidth; cap.classList.add('swap');
      }
      cap.style.opacity = out3(seg(t, 3.4, 3.9)) * (1 - bOut);
    }

    // C: the camera moves through the store's photos of its pieces in use.
    var cIn = out3(seg(t, 9, 9.6)), cOut = out3(seg(t, 12.4, 13));
    vis(C, cIn * (1 - cOut));
    var e = inout(seg(t, 9, 13));
    rig.style.transform = 'translateZ(' + (-220 + 300 * e) + 'px) rotateY(' + (10 - 18 * e) + 'deg) rotateX(' + (4 - 6 * e) + 'deg)';
    for (var k = 0; k < planes.length; k++) {
      var q = out3(seg(t, 9.2 + k * .55, 9.9 + k * .55));
      planes[k].style.opacity = q; planes[k].style.transform = 'translateZ(' + (k * 120 - (1 - q) * 160) + 'px)';
    }

    // D: the logo locks up over a wall of everything the store sells.
    vis(Dd, out3(seg(t, 12.6, 13.3)));
    wall.style.transform = 'rotateX(40deg) rotateZ(-20deg) translateY(' + (40 - Math.max(0, t - 12.6) * 36) + 'px)';
    var m = out3(seg(t, 13.2, 14));
    lock.style.opacity = m; lock.style.transform = 'translateY(' + (1 - m) * 20 + 'px) scale(' + (.96 + .04 * m) + ')';
  };

</script>
<script>
  var d = ${D}, t = 0, held = false, last = 0;
  function show() {
    document.body.style.setProperty('--t', (t / d).toFixed(4));
    if (window.tiffinTime) window.tiffinTime(t, d);
    if (window.tick) window.tick(t);
  }
  function frame(now) {
    if (last && !held && t < d) { t = Math.min(d, t + Math.min(.1, (now - last) / 1000)); show(); }
    last = now; requestAnimationFrame(frame);
  }
  addEventListener('tiffinhold', function () { held = true; });
  addEventListener('tiffinresume', function () { held = false; });
  addEventListener('tiffinseek', function (e) { t = Math.max(0, e.detail.t); show(); });
  show(); requestAnimationFrame(frame);
</script>
</body>
</html>`;
}
