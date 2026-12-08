import type { Item, Store } from './read.js';

/*
 * A store's tiffin as pages: a cover, then one page per product. Every page has two faces. A product's front is its
 * photograph, edge to edge, with its colours and the way to buy; its back is what a person wants to know before buying
 * (what it is, every colour and whether it is in, what buyers rated it, the store's own clip). The cover's front lays
 * the store's photos down row by row, the way a piece is made, and its back is the whole tiffin at a glance.
 *
 * Pages follow the house page protocol (pages/first.html): each keeps its own time, tells it (tiffinTime), and turns
 * to its back at the end; the app can hold it, seek it, or turn it (src/play/bridge.ts). Room is left for what the app
 * lays over every page: its header at the top, its rail at the right, the page's name at the foot.
 */

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const money = (n: number | null, currency: string): string => n === null ? '' : new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: /^(KRW|JPY|VND|IDR|CLP|TWD)$/.test(currency) ? 0 : 2 }).format(n);
const thumb = (id: string): string => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const watch = (id: string): string => `https://www.youtube.com/watch?v=${id}`;
/** A clip: its thumbnail as a background, so one that cannot load leaves a plain card, never a broken picture. */
const clipCard = (id: string, cls = 'clip'): string => `<a class="${cls}" href="${esc(watch(id))}" aria-label="Watch on YouTube"><b style="background-image:url('${thumb(id)}')"></b><i></i></a>`;
const CLIP_CSS = `
  .clip { position: relative; display: block; margin: 0 0 24px; border-radius: 16px; overflow: hidden; aspect-ratio: 16 / 9; background: #e8e3db; }
  .clip b, .reel b { position: absolute; inset: 0; background: center / cover no-repeat; }
  .clip i, .reel i { position: absolute; left: 50%; top: 50%; width: 48px; height: 48px; margin: -24px 0 0 -24px; border-radius: 24px; background: rgba(18,17,16,.72); }
  .clip i::after, .reel i::after { content: ''; position: absolute; left: 19px; top: 15px; border: 9px solid transparent; border-left: 13px solid var(--ink); border-right: 0; }`;

/** The hosts a store's pages show pictures from (for the page's policy). */
export const pictureSites = (s: Store): string[] => [...new Set(s.items.flatMap((i) => [...i.images, ...i.colours.map((c) => c.image ?? '')]).filter(Boolean).map((u) => new URL(u).hostname))];

const HEAD = (title: string, css: string): string => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<style>
  :root { --ease: cubic-bezier(.22, 1, .36, 1); --ink: #f3efe8; --paper: #f4f1ec; --char: #1b1917; --mute: #8a847a; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #121110; color: var(--ink); overflow: hidden; -webkit-font-smoothing: antialiased;
    font: 15px/22px -apple-system, 'SF Pro Text', 'Apple SD Gothic Neo', 'Pretendard', system-ui, sans-serif; }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
  a { color: inherit; text-decoration: none; }
  .face { position: absolute; inset: 0; transition: opacity 480ms var(--ease), transform 480ms var(--ease); }
  .face.back { opacity: 0; visibility: hidden; transform: translateX(12px); background: var(--paper); color: var(--char); overflow-y: auto; scrollbar-width: none; padding: 96px 80px 128px 24px; }
  .face.back::-webkit-scrollbar { display: none; }
  body.turned .face.front { opacity: 0; transform: translateX(-12px); }
  body.turned .face.back { opacity: 1; visibility: visible; transform: none; }
  .from { margin: 0 0 8px; font-size: 13px; line-height: 20px; color: var(--mute); }
  .go { display: inline-flex; align-items: center; justify-content: center; height: 48px; padding: 0 24px; border-radius: 24px; background: var(--ink); color: var(--char); font-weight: 600; font-size: 15px; transition: transform 140ms var(--ease); }
  .go:active { transform: scale(.97); }
  .tab { font-variant-numeric: tabular-nums; }
${css}
</style>
</head>
<body>`;

/** The page's clock: the house protocol, the same on every page. */
const CLOCK = (d: number): string => `<script>
  var d = ${d}, t = 0, held = false, last = 0, back = document.querySelector('.face.back');
  function show() {
    document.body.style.setProperty('--t', (t / d).toFixed(4));
    var turned = t >= d;
    document.body.classList.toggle('turned', turned);
    back.setAttribute('aria-hidden', turned ? 'false' : 'true');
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

/** The cover: the store's photos laid row by row, the store's name over them; behind it, every piece at a glance. */
export function cover(s: Store): string {
  const tiles = s.items.flatMap((i) => i.images.slice(0, 1)).slice(0, 12);
  while (tiles.length && tiles.length < 12) tiles.push(...tiles.slice(0, 12 - tiles.length));
  // Row by row, each row the other way from the last, as a piece is knitted.
  const order = tiles.map((_, i) => { const r = Math.floor(i / 3), c = i % 3; return r * 3 + (r % 2 ? 2 - c : c); });
  const css = `
  .mosaic { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(4, 1fr); gap: 2px; }
  .mosaic img { width: 100%; height: 100%; object-fit: cover; display: block; opacity: 0; transform: scale(1.04); transition: opacity 600ms var(--ease), transform 900ms var(--ease); }
  .mosaic img.in { opacity: 1; transform: none; }
  .scrim { position: absolute; inset: 0; background: rgba(18,17,16,.56); opacity: 0; transition: opacity 900ms var(--ease); }
  .name { position: absolute; left: 24px; right: 24px; top: 40%; margin: 0; font-size: 56px; line-height: 1.02; font-weight: 500; letter-spacing: -.03em; opacity: 0; transform: translateY(12px); transition: opacity 700ms var(--ease), transform 700ms var(--ease); overflow-wrap: anywhere; }
  body.named .scrim, body.named .name { opacity: 1; transform: none; }
  .back h1 { margin: 0 0 20px; font-size: 28px; line-height: 1.15; font-weight: 500; letter-spacing: -.01em; }
  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px 12px; margin: 0 0 24px; padding: 0; list-style: none; }
  .grid img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 12px; display: block; background: #e8e3db; }
  .grid span { display: block; margin-top: 8px; font-size: 13px; line-height: 16px; color: var(--char); }
  .grid li[data-out] img { opacity: .4; }
  .foot { display: flex; align-items: center; gap: 12px; }
  .reel { position: relative; flex: none; width: 96px; height: 48px; border-radius: 24px; overflow: hidden; background: #e8e3db; }
  .reel i { transform: scale(.75); }
${CLIP_CSS}`;
  return `${HEAD(s.mark, css)}
  <section class="face front">
    <div class="mosaic">${tiles.map((u, i) => `<img src="${esc(u)}" alt="" data-at="${order.indexOf(i)}">`).join('')}</div>
    <div class="scrim"></div>
    <h1 class="name">${esc(s.mark)}</h1>
  </section>
  <section class="face back" aria-hidden="true">
    <p class="from">${esc(s.name)}</p>
    <h1>${esc(s.mark)}</h1>
    <ul class="grid">${s.items.slice(0, 9).map((i) => `<li${i.available ? '' : ' data-out'}><a href="${esc(i.url)}"><img src="${esc(i.images[0]!)}" alt="${esc(i.name)}"><span class="tab">${esc(money(i.price, i.currency))}</span></a></li>`).join('')}</ul>
    <div class="foot"><a class="go" href="${esc(s.origin)}">${esc(s.host.replace(/^(www|m)\./, ''))}</a>${s.videos[0] ? clipCard(s.videos[0], 'reel') : ''}</div>
  </section>
<script>
  var tiles = document.querySelectorAll('.mosaic img');
  window.tick = function (t) {
    for (var i = 0; i < tiles.length; i++) tiles[i].classList.toggle('in', t > .15 + Number(tiles[i].dataset.at) * .2);
    document.body.classList.toggle('named', t > 2.6);
  };
</script>
${CLOCK(6)}`;
}

/** A product: its photograph and the way to buy; behind it, what it is, every colour, what buyers said, the clip. */
export function product(s: Store, it: Item): string {
  const clip = it.clip ?? s.videos[0];
  const shots = (it.colours.length ? it.colours.map((c) => c.image).filter((u): u is string => Boolean(u)) : []).length ? [it.images[0]!, ...it.colours.map((c) => c.image).filter((u): u is string => Boolean(u))] : it.images;
  const photos = [...new Set(shots)].slice(0, 12);
  // A colour shows its own photo only when the store gives each colour one; many stores reuse the product's photo.
  const ownPhotos = new Set(it.colours.map((c) => c.image).filter(Boolean)).size > 1;
  const swatches = ownPhotos ? it.colours.filter((c) => c.image).slice(0, 6) : [];
  const more = ownPhotos ? it.colours.filter((c) => c.image).length - swatches.length : 0;
  const price = money(it.price, it.currency);
  const css = `
  .photo { position: absolute; inset: 0; background: #1b1917; }
  .photo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transform: scale(calc(1.06 - var(--t, 0) * .06)); transition: opacity 480ms var(--ease); }
  .photo img.on { opacity: 1; }
  .veil { position: absolute; left: 0; right: 0; bottom: 0; height: 56%; background: linear-gradient(rgba(18,17,16,0), rgba(18,17,16,.72)); }
  .buy { position: absolute; left: 24px; right: 24px; bottom: 120px; display: flex; flex-direction: column; gap: 16px; opacity: 0; transform: translateY(12px); transition: opacity 600ms var(--ease) 200ms, transform 600ms var(--ease) 200ms; }
  body.ready .buy { opacity: 1; transform: none; }
  .swatches { display: flex; gap: 8px; }
  .swatches button { width: 36px; height: 36px; border-radius: 18px; overflow: hidden; box-shadow: 0 0 0 1px rgba(243,239,232,.24); transition: box-shadow 160ms var(--ease); }
  .swatches button[aria-pressed='true'] { box-shadow: 0 0 0 2px var(--ink); }
  .swatches img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .count { margin: 0; font-size: 13px; line-height: 20px; color: rgba(243,239,232,.72); }
  .swatches .n { height: 36px; display: grid; place-items: center; padding: 0 4px; font-size: 13px; color: rgba(243,239,232,.72); }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
  .price { font-size: 24px; line-height: 28px; font-weight: 500; letter-spacing: -.01em; }
  .price[data-out] { color: rgba(243,239,232,.56); }
  .back h1 { margin: 0 0 8px; font-size: 24px; line-height: 30px; font-weight: 500; letter-spacing: -.01em; }
  .facts { display: flex; gap: 12px; margin: 0 0 20px; font-size: 15px; color: var(--char); }
  .facts span + span { color: var(--mute); }
  .about { margin: 0 0 24px; font-size: 15px; line-height: 24px; color: #3d3833; }
  .colours { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px 8px; margin: 0 0 24px; padding: 0; list-style: none; }
  .colours img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 12px; display: block; background: #e8e3db; }
  .colours span { display: block; margin-top: 4px; font-size: 12px; line-height: 16px; color: #3d3833; overflow-wrap: anywhere; }
  .colours li[data-out] img { opacity: .36; }
  .colours li[data-out] span { color: var(--mute); text-decoration: line-through; }
  .colours.names { display: flex; flex-wrap: wrap; gap: 8px; }
  .colours.names span { margin: 0; padding: 6px 12px; border-radius: 16px; background: #e8e3db; font-size: 13px; line-height: 20px; }
${CLIP_CSS}
  .buyrow { margin: 0 0 24px; }
  .back .go { background: var(--char); color: var(--paper); }`;
  return `${HEAD(it.name, css)}
  <section class="face front">
    <div class="photo">${photos.map((u, i) => `<img src="${esc(u)}" alt="${i ? '' : esc(it.name)}"${i ? '' : ' class="on"'}>`).join('')}</div>
    <div class="veil"></div>
    <div class="buy">
      ${swatches.length > 1 ? `<div class="swatches">${swatches.map((c) => `<button type="button" aria-label="${esc(c.name)}" aria-pressed="false" data-src="${esc(c.image!)}"><img src="${esc(c.image!)}" alt=""></button>`).join('')}${more > 0 ? `<span class="n tab">+${more}</span>` : ''}</div>` : it.colours.length > 1 ? `<p class="count tab">${it.colours.length} colors</p>` : ''}
      <div class="row"><span class="price tab"${it.available ? '' : ' data-out'}>${esc(price)}</span>${it.available ? `<a class="go" href="${esc(it.url)}">Buy</a>` : ''}</div>
    </div>
  </section>
  <section class="face back" aria-hidden="true">
    <p class="from">${esc(s.mark)}</p>
    <h1>${esc(it.name)}</h1>
    <p class="facts"><span class="tab">${esc(price)}</span>${it.rating ? `<span class="tab">★ ${it.rating.value.toFixed(1)} · ${it.rating.count}</span>` : ''}</p>
    ${it.about ? `<p class="about">${esc(it.about)}</p>` : ''}
    ${it.available ? `<p class="buyrow"><a class="go" href="${esc(it.url)}">Buy</a></p>` : ''}
    ${it.colours.length ? `<ul class="colours${ownPhotos ? '' : ' names'}">${it.colours.slice(0, 24).map((c) => `<li${c.available ? '' : ' data-out'}>${ownPhotos && c.image ? `<img src="${esc(c.image)}" alt="">` : ''}<span>${esc(c.name)}</span></li>`).join('')}</ul>` : ''}
    ${clip ? clipCard(clip) : ''}
  </section>
<script>
  var photos = document.querySelectorAll('.photo img');
  document.querySelectorAll('.swatches button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.swatches button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      photos.forEach(function (p) { p.classList.toggle('on', p.getAttribute('src') === b.dataset.src); });
    });
  });
  window.tick = function (t) { document.body.classList.toggle('ready', t > .2); };
</script>
${CLOCK(9)}`;
}
