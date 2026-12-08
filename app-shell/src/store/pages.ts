import type { Item, Store } from './read.js';

/*
 * A store tiffin is one page with two faces (CONTEXT.md).
 *
 * Front face: the brand sold in motion, a promotional film of sixteen seconds drawn from the store's own pictures. A
 * thread draws itself and the logo comes up; the products turn on a stage in depth; the camera moves through the
 * store's photos of them in use; the logo locks up over a wall of everything it sells. Every frame is a function of
 * the page's time, so the app can hold it, scrub it and turn it.
 *
 * Back face: still, but it works like a small app, made to the brand kit (its logo, and its color read from the logo).
 * Laid out as an editorial index: a masthead, one featured product edge to edge, then every other product in an
 * asymmetric rhythm with numbers, a reel of the store's photos in use, its clips, its own banners. Each product opens
 * a sheet (its gallery, colors as the store states them, Buy).
 *
 * Pages follow the house page protocol (pages/first.html): the page keeps its own time, reports it (tiffinTime), and
 * turns to its back at the end; the app can hold, seek or turn it (src/play/bridge.ts). Text stays clear of what the
 * app lays over every page: its header at the top, its rail at the right, the page's name at the foot.
 */

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const money = (n: number | null, currency: string): string => n === null ? '' : new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: /^(KRW|JPY|VND|IDR|CLP|TWD)$/.test(currency) ? 0 : 2 }).format(n);
const thumb = (id: string): string => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const watch = (id: string): string => `https://www.youtube.com/watch?v=${id}`;
const site = (s: Store): string => s.host.replace(/^(www|m)\./, '');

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

/** The piece the storefront leads with: in stock, then the most rated, then the most colors. */
const leadOf = (items: Item[]): Item | undefined => [...items].filter((i) => i.images.length)
  .sort((a, b) => Number(b.available) - Number(a.available) || (b.rating?.count ?? 0) - (a.rating?.count ?? 0) || b.colours.length - a.colours.length)[0];

/** The store's clips: the first as a full-width film, the rest beside each other under it. */
const clipsHtml = (ids: string[]): string => {
  const one = (id: string): string => `<a class="film" href="${esc(watch(id))}" aria-label="Watch on YouTube"><b style="background-image:url('${thumb(id)}')"></b><i></i></a>`;
  return one(ids[0]!) + (ids.length > 1 ? `<div class="films">${ids.slice(1, 3).map(one).join('')}</div>` : '');
};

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
  .face.back { opacity: 0; visibility: hidden; transform: translateX(12px); background: var(--paper); color: var(--char); overflow-y: auto; scrollbar-width: none; }
  .face.back::-webkit-scrollbar { display: none; }
  body.turned .face.front { opacity: 0; transform: translateX(-12px); }
  body.turned .face.back { opacity: 1; visibility: visible; transform: none; }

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

  /* Back: the storefront as an editorial index (Kinetic Luxe: serif display, asymmetric grid, scale contrast, one
     accent). Photographs run edge to edge; words keep clear of the app's rail at the right. */
  .serif { font-family: 'Fraunces', 'Iowan Old Style', Georgia, serif; font-optical-sizing: auto; font-weight: 400; }
  .store { padding: 104px 0 168px; }
  .pad { padding: 0 64px 0 24px; }
  .mast .mrow { display: flex; align-items: center; gap: 8px; font-size: 13px; line-height: 20px; color: var(--mute); }
  .mast .mrow .mark-logo { width: 28px; height: 28px; border-radius: 8px; object-fit: contain; background: #fff; box-shadow: 0 0 0 1px var(--line); font-size: 15px; }
  .mast h2 { margin: 20px 0 0; font-size: 64px; line-height: .92; letter-spacing: -.035em; color: var(--char); overflow-wrap: anywhere; }
  .mast .dek { margin: 16px 0 0; max-width: 18rem; font-size: 15px; line-height: 22px; color: #5c5550; }
  .rule { display: block; width: 48px; height: 2px; margin: 28px 0 0; background: var(--brand); }
  .feature { display: block; width: 100%; margin: 40px 0 0; text-align: left; }
  .feature .ph { display: block; width: 100%; aspect-ratio: 4 / 5; overflow: hidden; background: #e8e3db; transition: transform 180ms var(--ease); }
  .feature img, .work img, .reel img { width: 100%; height: 100%; object-fit: cover; }
  .cap { display: grid; grid-template-columns: 40px 1fr auto; align-items: baseline; gap: 0 8px; padding: 12px 64px 0 24px; }
  .cap .no { font-size: 15px; color: var(--mute); }
  .cap b { font-size: 15px; line-height: 20px; font-weight: 500; color: var(--char); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .cap em { font-style: normal; font-size: 17px; color: var(--char); }
  .feature .cap { grid-template-columns: 1fr; gap: 4px; padding-top: 16px; }
  .feature .cap b { font-size: 17px; line-height: 24px; }
  .feature .cap em { font-size: 24px; line-height: 1.2; }
  .sect { margin: 72px 0 0; }
  .sect h3 { margin: 0 0 24px; display: flex; align-items: baseline; justify-content: space-between; font-size: 32px; line-height: 1; letter-spacing: -.02em; color: var(--char); }
  .sect h3 span { font-family: inherit; font-size: 13px; letter-spacing: 0; color: var(--mute); }
  /* The index: rhythm by position, never equal tiles. */
  .index { display: grid; grid-template-columns: repeat(12, 1fr); gap: 40px 12px; padding: 0 24px; }
  .work { display: block; text-align: left; min-width: 0; }
  .work .ph { display: block; overflow: hidden; background: #e8e3db; border-radius: 4px; }
  .work .cap { grid-template-columns: 28px 1fr; padding: 10px 0 0; }
  .work .cap em { grid-column: 2; font-size: 15px; margin-top: 2px; }
  .work[data-out] img { opacity: .45; }
  .work[data-out] .cap em { color: var(--mute); font-size: 13px; }
  .w-wide { grid-column: 1 / -1; margin: 0 -24px; }
  .w-wide .ph { aspect-ratio: 4 / 3; border-radius: 0; }
  .w-wide .cap { padding: 10px 64px 0 24px; }
  .w-tall { grid-column: 1 / 8; }
  .w-tall .ph { aspect-ratio: 3 / 4; }
  .w-side { grid-column: 8 / -1; margin-top: 72px; }
  .w-side .ph { aspect-ratio: 3 / 4; }
  .w-inset { grid-column: 4 / -1; }
  .w-inset .ph { aspect-ratio: 1; }
  .w-left { grid-column: 1 / 10; }
  .w-left .ph { aspect-ratio: 5 / 4; }
  .reel { display: flex; gap: 12px; padding: 0 24px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding: 24px; scrollbar-width: none; touch-action: pan-x; }
  .reel::-webkit-scrollbar { display: none; }
  .reel figure { flex: none; width: 272px; margin: 0; scroll-snap-align: start; }
  .reel .ph { display: block; width: 272px; height: 340px; overflow: hidden; border-radius: 4px; background: #e8e3db; }
  .reel figcaption { margin-top: 10px; font-size: 13px; line-height: 18px; color: var(--mute); display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
  .film { position: relative; display: block; width: 100%; aspect-ratio: 16 / 9; background: #1b1917; }
  .film b { position: absolute; inset: 0; background: center / cover no-repeat; }
  .film i { position: absolute; left: 24px; bottom: 20px; width: 48px; height: 48px; border-radius: 24px; background: var(--paper); }
  .film i::after { content: ''; position: absolute; left: 19px; top: 15px; border: 9px solid transparent; border-left: 13px solid var(--char); border-right: 0; }
  .films { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 12px 64px 0 24px; }
  .films .film { border-radius: 4px; overflow: hidden; }
  .films .film i { left: 8px; bottom: 8px; width: 32px; height: 32px; }
  .films .film i::after { left: 12px; top: 9px; border-width: 7px; border-left-width: 10px; }
  .news img { width: 100%; height: auto; margin: 0 0 12px; background: #e8e3db; }
  .visit { display: flex; align-items: baseline; justify-content: space-between; margin: 72px 64px 0 24px; padding: 24px 0 0; box-shadow: inset 0 1px 0 rgba(27,25,23,.16); color: var(--char); }
  .visit b { font-size: 28px; line-height: 1.1; letter-spacing: -.02em; font-weight: 400; }
  .visit span { font-size: 13px; color: var(--mute); }
  .go { display: flex; align-items: center; justify-content: center; height: 52px; border-radius: 26px; background: var(--brand); color: var(--on-brand); font-weight: 600; font-size: 16px; transition: transform 140ms var(--ease); }
  .go:active, .work:active .ph, .feature:active .ph { transform: scale(.98); }

  /* A product's sheet, over the storefront: its photographs edge to edge, then what to know, then Buy. */
  .sheet { position: fixed; inset: 0; z-index: 2; visibility: hidden; }
  .sheet .veil { position: absolute; inset: 0; background: rgba(18,17,16,.48); opacity: 0; transition: opacity 240ms var(--ease); }
  .sheet .in { position: absolute; left: 0; right: 0; bottom: 0; top: 72px; overflow-y: auto; padding: 0 0 152px; border-radius: 20px 20px 0 0; background: var(--paper); transform: translateY(100%); transition: transform 420ms var(--ease); scrollbar-width: none; }
  .sheet.on { visibility: visible; }
  .sheet.on .veil { opacity: 1; }
  .sheet.on .in { transform: none; }
  .grip { position: absolute; left: 50%; top: 8px; z-index: 1; width: 36px; height: 4px; margin-left: -18px; border-radius: 2px; background: rgba(244,241,236,.8); }
  .gallery { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; touch-action: pan-x; }
  .gallery::-webkit-scrollbar { display: none; }
  .gallery img { flex: none; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; scroll-snap-align: start; background: #e8e3db; }
  .sheet .body { padding: 20px 64px 0 24px; }
  .sheet h4 { margin: 0; font-size: 20px; line-height: 28px; font-weight: 500; color: var(--char); }
  .facts { display: flex; align-items: baseline; gap: 12px; margin: 8px 0 20px; }
  .facts .serif { font-size: 28px; line-height: 1; color: var(--char); }
  .facts span + span { font-size: 13px; color: var(--mute); }
  .about { margin: 0 0 20px; font-size: 15px; line-height: 24px; color: #3d3833; }
  .colors { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 24px; padding: 0; list-style: none; }
  .colors li { padding: 6px 12px; border-radius: 16px; box-shadow: inset 0 0 0 1px rgba(27,25,23,.16); font-size: 13px; line-height: 20px; color: var(--char); }
  .colors li[data-out] { color: var(--mute); text-decoration: line-through; box-shadow: inset 0 0 0 1px rgba(27,25,23,.06); }
  .gone { color: var(--mute); font-size: 15px; }
`;

/** One product's sheet: its photographs, what the store says of it, its colors, and Buy if it is in stock. */
const sheet = (it: Item, n: number): string => `<div class="sheet" id="s${n}" aria-hidden="true">
    <div class="veil" data-close></div>
    <div class="in" role="dialog" aria-label="${esc(it.name)}">
      <i class="grip" data-close></i>
      <div class="gallery">${it.images.map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div>
      <div class="body">
        <h4>${esc(it.name)}</h4>
        <p class="facts"><span class="serif tab">${esc(money(it.price, it.currency))}</span>${it.rating ? `<span class="tab">★ ${it.rating.value.toFixed(1)} · ${it.rating.count}</span>` : ''}</p>
        ${it.about ? `<p class="about">${esc(it.about)}</p>` : ''}
        ${it.colours.length ? `<ul class="colors">${it.colours.slice(0, 24).map((c) => `<li${c.available ? '' : ' data-out'}>${esc(c.name)}</li>`).join('')}</ul>` : ''}
        ${it.available ? `<a class="go" href="${esc(it.url)}">Buy</a>` : '<p class="gone">Sold out</p>'}
      </div>
    </div>
  </div>`;

/** The index's rhythm: a wide plate, a tall one beside a lower one, an inset, a left plate; then again. */
const SPANS = ['w-wide', 'w-tall', 'w-side', 'w-inset', 'w-left'];
const no = (n: number): string => String(n + 1).padStart(2, '0');

export function storePage(s: Store): string {
  const ring = stage(s.items), shots = scenes(s.items), lead = leadOf(s.items);
  const wall = s.items.flatMap((i) => i.images.slice(0, 1));
  while (wall.length && wall.length < 35) wall.push(...wall.slice(0, 35 - wall.length));
  const letters = [...s.mark].map((c) => `<span>${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
  const clips = s.videos.slice(0, 4);
  // A store's stated color, checked as a color before it is written into the page's script.
  const stated = s.kit?.color && /^#[0-9a-f]{3,6}$/i.test(s.kit.color) ? s.kit.color : null;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(s.mark)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300..500&display=swap">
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

  <section class="face back" aria-hidden="true">
    <div class="store">
      <header class="mast pad">
        <div class="mrow">${LOGO(s, 'mark-logo')}<a href="${esc(s.origin)}">${esc(site(s))}</a></div>
        <h2 class="serif">${esc(s.mark)}</h2>
        <i class="rule"></i>
      </header>
      ${lead ? `<button class="feature" type="button" data-open="${s.items.indexOf(lead)}">
        <span class="ph"><img src="${esc(lead.images[0] ?? '')}" alt="${esc(lead.name)}"></span>
        <span class="cap"><b>${esc(lead.name)}</b><em class="serif tab">${esc(money(lead.price, lead.currency))}</em></span>
      </button>` : ''}
      <section class="sect">
        <h3 class="serif pad">The pieces<span class="tab">${s.items.length}</span></h3>
        <div class="index">${s.items.filter((it) => it !== lead).map((it, k) => [it, k, s.items.indexOf(it)] as const).map(([it, k, n]) => `<button class="work ${SPANS[k % SPANS.length]}" type="button" data-open="${n}"${it.available ? '' : ' data-out'}>
          <span class="ph"><img src="${esc(it.images[0] ?? '')}" alt="" loading="lazy"></span>
          <span class="cap"><span class="no serif tab">${no(k)}</span><b>${esc(it.name)}</b><em class="serif tab">${esc(it.available ? money(it.price, it.currency) : 'Sold out')}</em></span>
        </button>`).join('')}</div>
      </section>
      ${shots.length ? `<section class="sect"><h3 class="serif pad">In use</h3><div class="reel">${shots.map((u) => `<figure><span class="ph"><img src="${esc(u)}" alt="" loading="lazy"></span><figcaption>${esc(s.items.find((i) => i.images.includes(u) || i.scenes?.includes(u))?.name ?? '')}</figcaption></figure>`).join('')}</div></section>` : ''}
      ${clips.length ? `<section class="sect"><h3 class="serif pad">Watch</h3>${clipsHtml(clips)}</section>` : ''}
      ${s.kit?.banners.length ? `<section class="sect"><h3 class="serif pad">From the store</h3><div class="news">${s.kit.banners.slice(0, 3).map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div></section>` : ''}
      <a class="visit" href="${esc(s.origin)}"><b class="serif">Visit the store</b><span>${esc(site(s))}</span></a>
    </div>
    ${s.items.map(sheet).join('')}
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

  // The back: the featured photo leans a little under the finger; every product opens its sheet.
  var lead = document.querySelector('.feature .ph');
  if (lead) {
    lead.addEventListener('pointermove', function (ev) {
      var r = lead.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - .5, y = (ev.clientY - r.top) / r.height - .5;
      lead.style.transform = 'perspective(800px) rotateY(' + (x * 6) + 'deg) rotateX(' + (-y * 6) + 'deg)';
    });
    ['pointerleave', 'pointerup', 'pointercancel'].forEach(function (n) { lead.addEventListener(n, function () { lead.style.transform = ''; }); });
  }
  function sheetOf(n, on) {
    var el = document.getElementById('s' + n); if (!el) return;
    el.classList.toggle('on', on); el.setAttribute('aria-hidden', on ? 'false' : 'true');
  }
  document.querySelectorAll('[data-open]').forEach(function (b) { b.addEventListener('click', function () { sheetOf(b.getAttribute('data-open'), true); }); });
  document.querySelectorAll('[data-close]').forEach(function (v) { v.addEventListener('click', function () { sheetOf(v.closest('.sheet').id.slice(1), false); }); });
</script>
<script>
  var d = ${D}, t = 0, held = false, last = 0, back = document.querySelector('.face.back');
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
}
