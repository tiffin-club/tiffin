import { esc, money, site } from './pages.js';
import type { Item, Store } from './read.js';

/*
 * A product page: one product on one screen, built to be bought from, the way Campsite's shopping pages
 * work. Its photograph leads, filling a stage. A tap makes it grow to the whole screen, where a sideways
 * drag goes through its photos; a tap brings it back. Choosing an option (a colour, a size, as the store sells it)
 * changes the price, whether it is in stock, and the photograph where the store has one for it. Buy opens the product
 * on the store's own site, in the app's in-app browser. Nothing scrolls up and down.
 *
 * It plays, too: when it comes on stage it goes through its photographs by itself, slowly, and stops on the first.
 * A touch stops it at once. The app holds, seeks and reads its time like any page (src/play/bridge.ts).
 * Every figure is the store's own (src/store/read.ts). Words keep clear of the app's header, rail and the page's name.
 */


/** Seconds each photograph holds while the page plays by itself; it plays through at most four. */
const HOLD = 2.4, PLAYED = 4;

/**
 * The products a store's tiffin gives a page each, after its cover: in stock first, then the most rated, then the most
 * photographs, the store's own order kept between equals.
 */
export function piecesOf(items: readonly Item[], max = 6): Item[] {
  return items.map((it, i) => ({ it, i })).filter(({ it }) => it.images.length)
    .sort((a, b) => Number(b.it.available) - Number(a.it.available) || (b.it.rating?.count ?? 0) - (a.it.rating?.count ?? 0) || photosOf(b.it).length - photosOf(a.it).length || a.i - b.i)
    .slice(0, max).map(({ it }) => it);
}

/** The most product pages a tiffin is published with, after its cover. */
export const MAX_PAGES = 6;

/** The page counts offered for a store with `n` products that could lead: 1, 3 and 6, none past what it can fill. */
export const pageChoices = (n: number): number[] => [...new Set([1, 3, MAX_PAGES].map((c) => Math.max(1, Math.min(c, n))))];

/**
 * A product page's title at the app's foot: the store's name for it without what the store puts in brackets (product
 * codes, brand tags), which made it run long. A name that is all brackets stays as it is. The page itself
 * keeps the whole name.
 */
export function titleOf(name: string): string {
  const t = name.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
  return t || name;
}

/** The products offered to lead a store's tiffin: its best, each with its first photograph. */
export const leadsOf = (items: readonly Item[]): { name: string; image: string }[] => piecesOf(items).map((it) => ({ name: it.name, image: it.images[0]! }));

/** The pages a tiffin is published with: the product chosen to lead, then the best of the rest; null if it is not there. */
export function chosen(items: readonly Item[], lead: string, pages: number): Item[] | null {
  const first = items.find((it) => it.name === lead && it.images.length);
  return first ? [first, ...piecesOf(items.filter((it) => it !== first), pages - 1)] : null;
}

/** The photographs a product page goes through: its own, then the store's of it in use. */
export const photosOf = (it: Item): string[] => [...new Set([...it.images, ...(it.scenes ?? [])])].slice(0, 10);

const CSS = `
  :root { --ease: cubic-bezier(.22, 1, .36, 1); --ink: #f3efe8; --mute: rgba(243,239,232,.64); --faint: rgba(243,239,232,.4); --line: rgba(243,239,232,.12); --brand: #f3efe8; --on-brand: #1b1917; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #121110; color: var(--ink); overflow: hidden; -webkit-font-smoothing: antialiased; user-select: none; -webkit-user-select: none;
    font: 15px/22px -apple-system, 'SF Pro Text', 'Apple SD Gothic Neo', 'Pretendard', system-ui, sans-serif; }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
  button:focus-visible, a:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
  a { color: inherit; text-decoration: none; }
  img { display: block; -webkit-user-drag: none; }
  .tab { font-variant-numeric: tabular-nums; }
  .serif { font-family: 'Fraunces', 'Iowan Old Style', Georgia, serif; font-optical-sizing: auto; font-weight: 400; }

  .p { position: absolute; inset: 0; display: flex; flex-direction: column; gap: 12px; padding: calc(env(safe-area-inset-top) + 68px) 16px 112px; }
  .stage { position: relative; flex: 1; min-height: 0; margin: 0; border-radius: 24px; background: #e8e3db; overflow: hidden; touch-action: pan-y;
    transition: border-radius 420ms var(--ease), background-color 420ms var(--ease); }
  .stage img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transform: scale(1.02); transition: opacity 420ms var(--ease), transform 2400ms linear; }
  .stage img.on { opacity: 1; transform: scale(1); }
  .bars { position: absolute; left: 16px; right: 16px; bottom: 14px; z-index: 1; display: flex; gap: 4px; }
  .bars i { flex: 1; height: 2px; border-radius: 1px; background: rgba(27,25,23,.12); overflow: hidden; }
  .bars i b { display: block; height: 100%; width: 100%; background: rgba(27,25,23,.56); transform-origin: left; transform: scaleX(0); }
  .bars i.past b { transform: scaleX(1); }
  .watch { position: absolute; right: 12px; top: 10px; z-index: 1; display: flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px 0 10px; border-radius: 16px; background: rgba(27,25,23,.86); color: #f3efe8; font-size: 13px; }
  .watch svg { width: 12px; height: 12px; }

  /* Grown: the photograph takes the whole screen; a sideways drag goes through them, a tap brings it back. */
  .p.big .stage { position: fixed; inset: 0; z-index: 3; border-radius: 0; background: #000; touch-action: none; }
  .p.big .stage img { object-fit: contain; }
  .p.big .bars i { background: rgba(255,255,255,.2); } .p.big .bars i b { background: rgba(255,255,255,.8); }
  .p.big .bars { bottom: calc(env(safe-area-inset-bottom) + 20px); }
  .p > :not(.stage) { transition: opacity 240ms var(--ease); }
  .p.big > :not(.stage) { opacity: 0; }

  /* Under the photograph, everything keeps clear of the app's rail at the right. */
  .head, .price, .buy { margin-right: 48px; }
  .head { display: flex; align-items: flex-end; gap: 12px; }
  .head .name { flex: 1; min-width: 0; }
  .head h1 { margin: 0; font-size: 17px; line-height: 22px; font-weight: 500; letter-spacing: -.01em; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .price { display: flex; align-items: baseline; gap: 8px; }
  .price b { font-size: 28px; line-height: 32px; font-weight: 400; letter-spacing: -.02em; }
  .price span { font-size: 13px; color: var(--mute); }
  .price.swap b { animation: swap 360ms var(--ease) both; }
  @keyframes swap { from { opacity: 0; transform: translateY(6px); } }

  .opts { display: flex; gap: 8px; margin: 0 48px 0 -16px; padding: 0 0 0 16px; overflow-x: auto; scrollbar-width: none; touch-action: pan-x; scroll-padding: 16px; }
  .opts::-webkit-scrollbar { display: none; }
  .opt { flex: none; display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px 0 6px; border-radius: 18px; box-shadow: inset 0 0 0 1px var(--line); font-size: 13px; color: var(--mute);
    transition: background-color 160ms var(--ease), color 160ms var(--ease), box-shadow 160ms var(--ease), transform 140ms var(--ease); }
  .opt:not(:has(img)) { padding-left: 14px; }
  .opt img { width: 24px; height: 24px; border-radius: 12px; object-fit: cover; background: #fff; }
  .opt[aria-pressed='true'] { background: var(--ink); color: #1b1917; box-shadow: none; }
  .opt[data-out] { text-decoration: line-through; color: var(--faint); }
  .opt:active { transform: scale(.97); }

  .buy { display: flex; align-items: center; justify-content: space-between; gap: 12px; height: 52px; padding: 0 20px; border-radius: 26px; background: var(--brand); color: var(--on-brand); font-weight: 500; transition: transform 140ms var(--ease), opacity 160ms var(--ease); }
  .buy span { font-size: 13px; font-weight: 400; opacity: .72; }
  .buy:active { transform: scale(.98); }
  .buy[aria-disabled='true'] { opacity: .4; pointer-events: none; }

  /* Coming on stage: the photograph settles, then the words. */
  .p.in .stage { animation: settle 560ms var(--ease) both; }
  .p.in .head, .p.in .opts, .p.in .buy { animation: rise 480ms var(--ease) both; }
  .p.in .head { animation-delay: 120ms; } .p.in .opts { animation-delay: 170ms; } .p.in .buy { animation-delay: 220ms; }
  @keyframes settle { from { opacity: 0; transform: scale(.97); } }
  @keyframes rise { from { opacity: 0; transform: translateY(8px); } }
  @media (prefers-reduced-motion: reduce) { .stage img { transition: opacity 200ms linear; transform: none !important; } .p.in .stage, .p.in .head, .p.in .opts, .p.in .buy { animation: none; } }
`;

/** One product's page: its photographs on a stage, its name and price, its options, and Buy. */
/** `go` is where Buy goes for a product address (src/store/go.ts: the handoff is kept on the way); without it, straight to the store. */
export function piecePage(s: Store, it: Item, go: (to: string) => string = (to) => to): string {
  const photos = photosOf(it);
  // Options show their own photograph only where the store gives them different ones (Cafe24 gives each the product's).
  const own = new Set(it.colours.map((c) => c.image).filter(Boolean)).size > 1;
  const options = it.colours.map((c) => {
    const src = own ? c.image : undefined;
    return { name: c.name, image: src && photos.includes(src) ? photos.indexOf(src) : src ? -1 : null, src, price: c.price ?? it.price, available: c.available };
  });
  // An option's own photograph that is not among the product's is added to the stage.
  for (const o of options) if (o.image === -1 && o.src) { photos.push(o.src); o.image = photos.length - 1; }
  const first = options.findIndex((o) => o.available);
  const picked = options.length ? Math.max(0, first) : -1;
  const price = picked >= 0 ? options[picked]!.price : it.price;
  const stated = s.kit?.color && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(s.kit.color) ? s.kit.color : null;
  const clip = it.clip ? `https://www.youtube.com/watch?v=${it.clip}` : null;
  const data = { photos: photos.length, options: options.map((o) => ({ p: o.price === null ? '' : money(o.price, it.currency), i: o.image, a: o.available, n: o.name })), hold: HOLD, played: Math.min(PLAYED, photos.length) };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(it.name)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300..500&display=swap">
<style>${CSS}</style>
</head>
<body>
<main class="p in">
  <figure class="stage" aria-label="Photographs of ${esc(it.name)}">
    ${photos.map((u, i) => `<img src="${esc(u)}" alt="${i ? '' : esc(it.name)}"${i ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async">`).join('')}
    ${photos.length > 1 ? `<div class="bars" aria-hidden="true">${photos.map(() => '<i><b></b></i>').join('')}</div>` : ''}
    ${clip ? `<a class="watch" href="${esc(clip)}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5v9l7.5-4.5z" fill="currentColor"/></svg>Watch</a>` : ''}
  </figure>
  <div class="head">
    <div class="name"><h1>${esc(it.name)}</h1></div>
  </div>
  <div class="price"><b class="serif tab">${esc(money(price, it.currency))}</b>${it.rating ? `<span class="tab">★ ${it.rating.value.toFixed(1)} · ${it.rating.count}</span>` : ''}</div>
  ${options.length > 1 ? `<div class="opts" role="group" aria-label="Options">${options.map((o, i) => `<button class="opt" type="button" data-o="${i}" aria-pressed="${i === picked}"${o.available ? '' : ' data-out'}>${o.src ? `<img src="${esc(o.src)}" alt="" loading="lazy">` : ''}${esc(o.name)}</button>`).join('')}</div>` : ''}
  <a class="buy" href="${esc(go(it.url))}"${it.available ? '' : ' aria-disabled="true"'}>${it.available ? 'Buy' : 'Sold out'}<span>${esc(site(s))}</span></a>
</main>
<script>
  var D = ${JSON.stringify(data)}, stated = ${JSON.stringify(stated)};
  // The store's stated color, if it gave one, is Buy's.
  if (stated) {
    var h = stated.slice(1); if (h.length === 3) h = h.replace(/./g, '$&$&');
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16), root = document.documentElement.style;
    root.setProperty('--brand', stated); root.setProperty('--on-brand', (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6 ? '#1b1917' : '#f4f1ec');
  }
  var page = document.querySelector('.p'), stage = page.querySelector('.stage'), shots = stage.querySelectorAll('img'), bars = stage.querySelectorAll('.bars i');
  var price = page.querySelector('.price'), priceB = price.querySelector('b'), buy = page.querySelector('.buy'), at = 0, touched = false;
  function show(i) {
    at = (i + shots.length) % shots.length;
    for (var j = 0; j < shots.length; j++) shots[j].classList.toggle('on', j === at);
    for (var k = 0; k < bars.length; k++) { bars[k].classList.toggle('past', k < at); var bb = bars[k].firstChild; if (bb) bb.style.transform = k < at ? 'scaleX(1)' : 'scaleX(0)'; }
  }
  show(0);

  // It plays by itself through its first photographs, then holds on the first; a touch stops it.
  var d = shots.length > 1 ? D.hold * D.played : 0.6, t = 0, held = false, last = 0;
  function tick() {
    if (!touched && shots.length > 1) {
      var i = Math.min(D.played - 1, Math.floor(t / D.hold));
      if (t >= d) i = 0;
      if (i !== at) show(i);
      if (t < d && bars[i] && bars[i].firstChild) bars[i].firstChild.style.transform = 'scaleX(' + Math.min(1, (t - i * D.hold) / D.hold).toFixed(3) + ')';
    }
    if (window.tiffinTime) window.tiffinTime(t, d);
  }
  function frame(now) {
    if (last && !held && t < d) { t = Math.min(d, t + Math.min(.1, (now - last) / 1000)); tick(); }
    last = now; requestAnimationFrame(frame);
  }
  addEventListener('tiffinhold', function () { held = true; });
  addEventListener('tiffinresume', function () { held = false; });
  addEventListener('tiffinseek', function (e) {
    t = Math.max(0, e.detail.t);
    if (t === 0) { touched = false; page.classList.remove('in'); void page.offsetWidth; page.classList.add('in'); show(0); }
    tick();
  });
  tick(); requestAnimationFrame(frame);
  function stop() { if (!touched) { touched = true; for (var k = 0; k < bars.length; k++) if (bars[k].firstChild) bars[k].firstChild.style.transform = k < at ? 'scaleX(1)' : 'scaleX(0)'; } }

  // A tap grows the photograph to the whole screen and brings it back; grown, a sideways drag goes through them.
  var down = null;
  stage.addEventListener('pointerdown', function (e) { if (e.target.closest('.watch')) return; down = { x: e.clientX, y: e.clientY }; stop(); });
  stage.addEventListener('pointerup', function (e) {
    if (!down) return;
    var dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
    var big = page.classList.contains('big');
    if (big && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { show(at + (dx < 0 ? 1 : -1)); return; }
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) page.classList.toggle('big');
  });
  stage.addEventListener('pointercancel', function () { down = null; });
  addEventListener('keydown', function (e) {
    if (!page.classList.contains('big')) return;
    if (e.key === 'Escape') page.classList.remove('big');
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { stop(); show(at + (e.key === 'ArrowRight' ? 1 : -1)); e.stopPropagation(); }
  }, true);

  // An option changes the price, whether it can be bought, and the photograph where the store has one for it.
  page.querySelectorAll('.opt').forEach(function (b) {
    b.addEventListener('click', function () {
      stop();
      var o = D.options[+b.getAttribute('data-o')];
      page.querySelectorAll('.opt').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      if (o.i !== null && o.i >= 0) show(o.i);
      if (o.p && priceB.textContent !== o.p) { priceB.textContent = o.p; price.classList.remove('swap'); void price.offsetWidth; price.classList.add('swap'); }
      buy.setAttribute('aria-disabled', o.a ? 'false' : 'true');
      buy.firstChild.textContent = o.a ? 'Buy' : 'Sold out';
      b.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
    });
  });
</script>
</body>
</html>`;
}
