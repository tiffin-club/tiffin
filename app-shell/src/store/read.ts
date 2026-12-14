import { privateHost } from '../play/serve.js';

/*
 * A store, read as it answers for itself. Every figure on a store's tiffin (name, price, colours, whether it is in
 * stock) comes from the structured data the store publishes on its own product pages (schema.org JSON-LD, which
 * Cafe24, Shopify and most shop builders emit) and is kept as read: nothing is typed by whoever made the tiffin, and
 * nothing is guessed. Links and pictures are kept only on the store's own sites.
 */

/** One way the store sells a product (a colour, a size): its name and price as the store states them, its photograph where it has one. */
export interface Colour { name: string; image?: string; available: boolean; price?: number | null }
export interface Item {
  name: string; url: string; price: number | null; currency: string; available: boolean;
  /** Photos of the product itself: the store's structured data first, then its gallery. */
  images: string[];
  /** The store's own photos of it in use, from its description. */
  scenes: string[];
  colours: Colour[]; about: string; rating?: { value: number; count: number };
  /** A clip the product's own page shows. */
  clip?: string;
}
/** How the store presents itself (CONTEXT.md: brand kit), as its own pages show it. */
export interface Kit { logo?: string; color?: string; banners: string[]; /** The logo inline, so the page may read its colors. */ logoData?: string }
export interface Store { origin: string; host: string; name: string; mark: string; kit: Kit; items: Item[]; videos: string[]; channel?: string }

const MAX_ITEMS = 20, MAX_BYTES = 3_000_000, UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1 tiffin';

/** The part of a host that names the store: m.yarn-a.com and www.yarn-a.com are both yarn-a.com. */
export const base = (host: string): string => host.toLowerCase().replace(/^(www|m|shop|store)\./, '');
/** Picture hosts the shop builders serve a store's own photos from. */
const BUILDER_PICTURES = /(^|\.)(cdn\.shopify\.com|cafe24\.com|cafe24img\.com|imweb\.me|sixshop\.kr)$/;

/** A store address someone typed: https, public, and nothing but where it points. */
export function storeUrl(raw: unknown): URL | null {
  try {
    const u = new URL(String(raw ?? '').trim());
    if (u.protocol !== 'https:' || u.username || u.password || u.port || privateHost(u.hostname) || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(u.hostname)) return null;
    return u;
  } catch { return null; }
}

/** One of the store's own addresses (its site, any subdomain), as https. */
function own(raw: unknown, store: string, at: string): string | null {
  try {
    const u = new URL(String(raw), at);
    if (u.protocol === 'http:') u.protocol = 'https:';
    return u.protocol === 'https:' && base(u.hostname) === store ? u.toString() : null;
  } catch { return null; }
}
/** One of the store's photos: on its own site, or where its shop builder keeps them. */
function picture(raw: unknown, store: string, at: string): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const u = new URL(String(raw).replace(/^\/\//, 'https://'), at);
    if (u.protocol === 'http:') u.protocol = 'https:';
    return u.protocol === 'https:' && (base(u.hostname) === store || BUILDER_PICTURES.test(u.hostname)) ? u.toString() : null;
  } catch { return null; }
}

/** What reading has found so far, as it finds it: the store's name, then each product. */
export type Seen = { store: { mark: string; host: string } } | { item: { name: string; image: string } };
export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

// What was read is kept in R2, so the logo may be a real one, not a thumbnail.
const MAX_LOGO = 400_000;
/** A small picture as a data: address, or nothing. */
async function inline(get: Fetch, url: string): Promise<string | null> {
  try {
    const r = await get(url, { headers: { 'user-agent': UA, accept: 'image/*' }, signal: AbortSignal.timeout(8_000) });
    const type = r.headers.get('content-type') ?? '';
    if (!r.ok || !/^image\/(png|jpeg|webp|gif)$/.test(type)) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > MAX_LOGO) return null;
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return `data:${type};base64,${btoa(bin)}`;
  } catch { return null; }
}

async function page(get: Fetch, url: string): Promise<string | null> {
  try {
    const r = await get(url, { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(8_000) });
    if (!r.ok || !/html/i.test(r.headers.get('content-type') ?? 'text/html')) return null;
    const text = await r.text();
    return text.length > MAX_BYTES ? text.slice(0, MAX_BYTES) : text;
  } catch { return null; }
}

/** Every JSON-LD object on a page, @graph opened. */
export function jsonld(html: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    out.push(o);
    if (o['@graph']) walk(o['@graph']);
  };
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1]!.trim())); } catch { /* a store's broken block is left out */ }
  }
  return out;
}
const isType = (o: Record<string, unknown>, t: string): boolean => ([] as unknown[]).concat(o['@type']).includes(t);
const text = (v: unknown, n: number): string => String(v ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const meta = (html: string, key: string): string | null => {
  const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']*)["']`, 'i')) ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${key}["']`, 'i'));
  return m ? m[1]! : null;
};
/** YouTube clips a page embeds or links to. */
export const clips = (html: string): string[] => [...new Set([...html.matchAll(/(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/g)].map((m) => m[1]!))];

/** Every picture a page shows, in order. */
const pictures = (html: string): string[] => [...html.matchAll(/<img\b[^>]*?\s(?:ec-data-src|data-src|src)=["']([^"']+)["']/gi)].map((m) => m[1]!.replace(/&amp;/g, '&'));
const PHOTO = /\.(jpe?g|webp)(\?|$)/i;
/** A product's gallery: Cafe24's big and extra photos, Shopify's product photos. */
const GALLERY = /\/product\/(big|extra\/big)\/|cdn\.shopify\.com\/.+\/products\//i;
/** Photos placed in a product's description by the store's editor: the product in use. */
const SCENE = /\/(NNEditor|SmartEditor|editor)\/|cdn\.shopify\.com\/s\/files\/.+\/files\//i;
/** Wide pictures on a front page that sell: banners, slides, landing visuals. */
const BANNER = /\/(banner\d*|slides?|main|visual|hero|landing)\//i;

/** A store's brand kit from its front page: its logo, its color, its banners. */
function kitOf(home: string, at: string, store: string): Kit {
  const org = jsonld(home).find((o) => isType(o, 'Organization'));
  const logo = picture(imagesOf(org?.logo)[0] ?? home.match(/(?:class|id)=["'][^"']*\blogo\b[^"']*["'][^>]*>\s*(?:<a\b[^>]*>\s*)?<img\b[^>]*?\ssrc=["']([^"']+)["']/i)?.[1] ?? pictures(home).find((u) => /\/logo\//i.test(u)), store, at);
  const color = meta(home, 'theme-color')?.trim().toLowerCase();
  const banners = [...new Set(pictures(home).filter((u) => BANNER.test(u) && PHOTO.test(u) && !/logo|icon|bg/i.test(u)).map((u) => picture(u, store, at)).filter((u): u is string => Boolean(u)))].slice(0, 8);
  return { ...(logo ? { logo } : {}), ...(color && /^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(color) ? { color } : {}), banners };
}

interface Offer { price: number | null; currency: string; available: boolean; url?: string }
function offerOf(v: unknown): Offer {
  const o = (Array.isArray(v) ? v[0] : v) as Record<string, unknown> | undefined;
  const p = Number(o?.price ?? o?.lowPrice);
  return { price: Number.isFinite(p) && p >= 0 ? p : null, currency: /^[A-Z]{3}$/.test(String(o?.priceCurrency)) ? String(o!.priceCurrency) : 'USD', available: !/OutOfStock|SoldOut|Discontinued/i.test(String(o?.availability ?? '')), ...(o?.url ? { url: String(o.url) } : {}) };
}
const imagesOf = (v: unknown): unknown[] => ([] as unknown[]).concat(v ?? []).map((x) => (x && typeof x === 'object' ? (x as { url?: unknown }).url : x));

/** The product a product page describes, from its JSON-LD: a single product, or a group of variants by colour. */
export function itemOf(html: string, at: string, store: string): Item | null {
  const ld = jsonld(html);
  const group = ld.find((o) => isType(o, 'ProductGroup')), single = ld.find((o) => isType(o, 'Product'));
  const root = group ?? single;
  if (!root || !text(root.name, 200)) return null;
  const variants = (group ? ([] as unknown[]).concat(group.hasVariant ?? []) : [single]) as Record<string, unknown>[];
  const first = variants[0] ?? root;
  const offer = offerOf(first.offers ?? root.offers);
  const shown = pictures(html);
  const ours = (list: unknown[]): string[] => [...new Set(list.map((u) => picture(u, store, at)).filter((u): u is string => Boolean(u)))];
  const images = ours([...imagesOf(root.image), ...variants.flatMap((v) => imagesOf(v.image)), ...shown.filter((u) => GALLERY.test(u))]).slice(0, 8);
  const scenes = ours(shown.filter((u) => SCENE.test(u) && PHOTO.test(u))).filter((u) => !images.includes(u)).slice(0, 6);
  // A variant named only by its whole name (Cafe24: "Product name Option") is named by what follows the product's name.
  const productName = text(root.name, 200);
  const optionName = (v: Record<string, unknown>): string => {
    const raw = text(v.color ?? v.size ?? v.name, 200);
    const rest = raw.startsWith(productName) ? raw.slice(productName.length).replace(/^[\s:·,/-]+/, '') : raw;
    return text(rest || raw, 40);
  };
  const named = new Set<string>();
  const colours = group ? variants.map((v) => ({ name: optionName(v), image: picture(imagesOf(v.image)[0], store, at) ?? undefined, available: offerOf(v.offers).available, price: offerOf(v.offers).price }))
    .filter((c) => c.name && !named.has(c.name) && named.add(c.name)).slice(0, 24) : [];
  const r = (root.aggregateRating ?? first.aggregateRating) as { ratingValue?: unknown; reviewCount?: unknown } | undefined;
  const rating = r && Number(r.reviewCount) > 0 ? { value: Math.round(Number(r.ratingValue) * 10) / 10, count: Number(r.reviewCount) } : undefined;
  const price = group ? Math.min(...variants.map((v) => offerOf(v.offers).price ?? Infinity)) : offer.price;
  return {
    name: text(root.name, 120),
    url: own(root.url ?? (root['@id'] && String(root['@id']).startsWith('http') ? root['@id'] : null) ?? offer.url ?? at, store, at) ?? at,
    price: Number.isFinite(price) ? price : null,
    currency: offer.currency,
    available: group ? colours.some((c) => c.available) : offer.available,
    images: images.length ? images : [picture(meta(html, 'og:image'), store, at)].filter((u): u is string => Boolean(u)),
    scenes,
    colours,
    about: text(root.description ?? first.description ?? meta(html, 'og:description'), 400),
    ...(rating && Number.isFinite(rating.value) ? { rating } : {}),
  };
}

/** The product pages a store's front page leads to, in its own order: Cafe24 and Shopify shapes. */
export function productLinks(html: string, at: string, store: string): string[] {
  const seen = new Set<string>(), out: string[] = [];
  for (const m of html.matchAll(/href=["']([^"']+)["']/gi)) {
    const raw = m[1]!.replace(/&amp;/g, '&');
    let key: string | null = null, url: string | null = null;
    const cafe = raw.match(/\/product\/(?:[^/]+\/)?(\d+)(?:\/|$)/) ?? raw.match(/product_no=(\d+)/);
    const shop = raw.match(/\/products\/([a-z0-9][a-z0-9-]*)/i);
    if (cafe) { key = 'c' + cafe[1]; url = own(`/product/detail.html?product_no=${cafe[1]}`, store, at); }
    else if (shop) { key = 's' + shop[1]!.toLowerCase(); url = own(`/products/${shop[1]}`, store, at); }
    if (!key || !url || seen.has(key)) continue;
    seen.add(key); out.push(url);
  }
  return out;
}

/** The short name a store goes by: the Latin name it puts in brackets ("야나(YARN-A)" → YARN-A), or its name. */
export function markOf(name: string): string {
  const m = name.match(/\(([A-Za-z0-9][A-Za-z0-9 .&'-]{1,24})\)/);
  return m ? m[1]!.trim() : name.replace(/^.*쇼핑몰\s*/, '').trim() || name;
}

/** Reads a store from its address: its name, up to twelve products from its own pages, and the clips it shows. */
export async function readStore(at: URL, get: Fetch = fetch, seen: (e: Seen) => void = () => {}): Promise<Store | null> {
  const store = base(at.hostname);
  const home = await page(get, at.toString());
  if (!home) return null;
  const org = jsonld(home).find((o) => isType(o, 'Organization'));
  const name = text(meta(home, 'og:site_name') ?? org?.name ?? store, 60);
  seen({ store: { mark: markOf(name), host: at.hostname } });
  const links = productLinks(home, at.toString(), store);
  const items: Item[] = [];
  let videos = clips(home);
  for (let i = 0; i < links.length && items.length < MAX_ITEMS; i += 4) {
    const got = await Promise.all(links.slice(i, i + 4).map(async (u) => { const h = await page(get, u); return h ? { h, u } : null; }));
    for (const g of got) {
      if (!g || items.length >= MAX_ITEMS) continue;
      const it = itemOf(g.h, g.u, store);
      const own = clips(g.h);
      if (it && it.images.length) { items.push(own[0] ? { ...it, clip: own[0] } : it); seen({ item: { name: it.name, image: it.images[0]! } }); }
      videos = [...videos, ...own];
    }
  }
  const channel = ([] as unknown[]).concat(org?.sameAs ?? []).map(String).find((s) => /^https:\/\/(www\.)?youtube\.com\//.test(s));
  // A picture more than one product carries (a notice, a size chart) is the store's boilerplate, not a scene.
  const carried = new Map<string, number>();
  for (const it of items) for (const u of it.scenes) carried.set(u, (carried.get(u) ?? 0) + 1);
  for (const it of items) it.scenes = it.scenes.filter((u) => carried.get(u) === 1);
  const kit = kitOf(home, at.toString(), store);
  const logoData = kit.logo ? await inline(get, kit.logo) : null;
  return { origin: at.origin, host: at.hostname, name, mark: markOf(name), kit: logoData ? { ...kit, logoData } : kit, items, videos: [...new Set(videos)].slice(0, 6), ...(channel ? { channel } : {}) };
}

/** What a store's front page says it is, read in one call: enough for the agent to see what field it belongs to. */
export interface Glance { host: string; name: string; about: string }

/** One look at a store's front page: its name and how it describes itself. null when it does not answer. */
export async function glance(at: URL, get: Fetch = fetch): Promise<Glance | null> {
  const home = await page(get, at.toString());
  if (!home) return null;
  const title = home.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const name = text(meta(home, 'og:site_name') ?? meta(home, 'og:title') ?? title ?? base(at.hostname), 60);
  const about = [meta(home, 'og:description'), meta(home, 'description'), meta(home, 'keywords'), title].map((v) => text(v, 200)).filter(Boolean);
  return { host: at.hostname, name, about: [...new Set(about)].join(' / ').slice(0, 400) };
}

/** A picture a card may show as it is: the store's own https address, nothing that could end the CSS around it. */
const cardPicture = (u: string | undefined): string | undefined => (u && /^https:\/\/[^\s"'()\\]+$/.test(u) ? u : undefined);
/**
 * The pictures of a store tiffin's cards, in its pages' order: the cover's (its first banner, or its first product's
 * photo), then each chosen product's own photo. The store's own photos are what those pages play.
 */
export const cardPictures = (s: Store, pieces: readonly string[]): (string | undefined)[] => [
  cardPicture(s.kit?.banners?.[0] ?? s.items[0]?.images[0]),
  ...pieces.map((name) => cardPicture(s.items.find((it) => it.name === name)?.images[0])),
];
