/*
 * Capture ("C-Side가 이미지를 캡처한다"): the pictures a page shows once it is drawn, as the browser
 * received them, so a page tiffin makes can show what the web shows. Pure where it can be: the page-side string that
 * lists what the page shows, and the choice of which of those to keep. server.mjs wires them to a real page.
 */

/**
 * Run in the page: what it shows as pictures, and where it says so. Lazy pictures have been scrolled into view.
 * A page shows a picture at the size of its slot and names sharper versions of it beside that: in its srcset (and its
 * <picture>'s sources), in the attribute a gallery keeps its large one in, in a link around it that is a picture file.
 * `best` is those, the sharpest first, three at most, and `bw` the widest width the page declares for one (0: not said).
 */
export const FIND_JS = `(() => {
  var out = [], seen = {};
  function abs(u) { try { var x = new URL(u, location.href).href; return /^https:/.test(x) ? x : ''; } catch (e) { return ''; } }
  function sharper(i, shown) {
    var c = [], slot = i.clientWidth || i.naturalWidth || 0, a = i.closest && i.closest('a[href]'), pic = i.parentNode && i.parentNode.nodeName === 'PICTURE' ? i.parentNode : null;
    function set(v) { var re = /(\\S+)\\s+([\\d.]+)([wx])\\s*(?:,|$)/g, m; while ((m = re.exec(String(v || '')))) c.push({ u: m[1], n: m[3] === 'w' ? +m[2] : Math.round(+m[2] * slot) }); }
    if (a && /\\.(jpe?g|png|webp|avif)(\\?|#|$)/i.test(a.getAttribute('href'))) c.push({ u: a.getAttribute('href'), n: 0 });
    ['data-zoom-image', 'data-zoom-src', 'data-large', 'data-large-src', 'data-full', 'data-full-src', 'data-hires', 'data-original'].forEach(function (k) { if (i.getAttribute(k)) c.push({ u: i.getAttribute(k), n: 0 }); });
    var sets = [];
    set(i.getAttribute('srcset')); set(i.getAttribute('data-srcset'));
    if (pic) Array.prototype.forEach.call(pic.querySelectorAll('source'), function (s) { if (!s.type || /jpeg|png|webp|avif/.test(s.type)) { set(s.getAttribute('srcset')); set(s.getAttribute('data-srcset')); } });
    // Named large ones first (their width is not said), then the srcset: the widest up to 2400 first, wider ones after.
    sets = c.filter(function (x) { return x.n > 0; }).sort(function (x, y) { return (x.n > 2400) - (y.n > 2400) || (x.n > 2400 ? x.n - y.n : y.n - x.n); });
    var best = [], bw = 0, had = {};
    c.filter(function (x) { return x.n === 0; }).concat(sets).forEach(function (x) { var u = abs(x.u); if (!u || u === shown || had[u] || best.length >= 3) return; had[u] = 1; best.push(u); if (x.n <= 2400) bw = Math.max(bw, x.n); });
    return { best: best, bw: bw };
  }
  function add(src, alt, w, h, more) { if (!src || seen[src] || !/^https:/.test(src)) return; seen[src] = 1; out.push({ src: src, alt: String(alt || '').replace(/\\s+/g, ' ').trim().slice(0, 160), w: w | 0, h: h | 0, best: more ? more.best : [], bw: more ? more.bw : 0 }); }
  var og = document.querySelector('meta[property="og:image"],meta[name="twitter:image"]');
  if (og && og.content) { try { add(new URL(og.content, location.href).href, document.title, 0, 0); } catch (e) {} }
  Array.prototype.forEach.call(document.images, function (i) {
    var cap = i.closest && i.closest('figure') ? (i.closest('figure').querySelector('figcaption') || {}).textContent : '';
    var shown = i.currentSrc || i.src;
    add(shown, i.alt || i.title || i.getAttribute('aria-label') || cap, i.naturalWidth, i.naturalHeight, sharper(i, shown));
  });
  return out;
})()`;

/** Run in the page before looking: scroll through it so pictures that load as they come into view have loaded. */
export const SCROLL_JS = `(async () => { var h = Math.min(document.documentElement.scrollHeight, 9000); for (var y = 0; y < h; y += 700) { window.scrollTo(0, y); await new Promise(function (r) { setTimeout(r, 120); }); } window.scrollTo(0, 0); })()`;

const TYPES = /^image\/(jpeg|png|webp|avif)$/;

/** What a picture's own words say it is: a mark, or a moment that is not a face (a spray, a podium, a crowd, a helmet). */
const MARK = /\b(logo|logos|crest|badge|emblem|wordmark|icon)\b/i;
const MOMENT = /champagne|podium|celebrat|trophy|spray|crowd|helmet|from behind|back of|silhouette/i;
const WORDS = (v) => String(v || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];

const u32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
/** A picture's own pixels and kind, read from its first bytes (JPEG, PNG, WebP, AVIF); nothing when they do not say. */
export function sizeOf(b) {
  if (!b || b.length < 30) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { type: 'image/png', w: u32(b, 16), h: u32(b, 20) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i += 1; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: 'image/jpeg', w: (b[i + 7] << 8) | b[i + 8], h: (b[i + 5] << 8) | b[i + 6] };
      if (m === 0xff || m === 0x00 || (m >= 0xd0 && m <= 0xd9)) { i += 1; continue; }
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
    return null;
  }
  const tag = (i) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
  if (tag(0) === 'RIFF' && tag(8) === 'WEBP') {
    const k = tag(12);
    if (k === 'VP8X') return { type: 'image/webp', w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
    if (k === 'VP8 ') return { type: 'image/webp', w: (b[26] | (b[27] << 8)) & 0x3fff, h: (b[28] | (b[29] << 8)) & 0x3fff };
    if (k === 'VP8L') return { type: 'image/webp', w: 1 + (((b[22] & 0x3f) << 8) | b[21]), h: 1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6)) };
    return null;
  }
  if (tag(4) === 'ftyp' && /avi[fs]/.test(tag(8))) {
    for (let i = 16, end = Math.min(b.length, 8192) - 16; i < end; i++) if (b[i] === 0x69 && tag(i) === 'ispe') return { type: 'image/avif', w: u32(b, i + 8), h: u32(b, i + 12) };
  }
  return null;
}

/**
 * Which of what a page shows to keep: photographs of a size worth showing (the big ones first; a picture whose size the
 * page does not say, such as its og:image, after them), each once, within the bytes allowed. `have(url)` is what the
 * browser already received for it, `get(url)` fetches one it did not; both give { type, bytes } or nothing.
 *
 * Owner 12-10: a team's official logo was dropped as too small, and a champagne shot was kept for a driver. `kind`
 * 'logo' lowers the floor for a mark and puts what calls itself one first; 'portrait' puts a face-on shot (upright,
 * not a spray or a podium) first; `about` (a name) puts what names it first. Without them nothing here changes.
 *
 * Owner 12-21: kept pictures came out coarse where a page plays them. A page shows a picture at its slot's size (a
 * 465 px card, a 250 px thumbnail) and that was what was kept, or dropped as too small. Now the sharpest version the
 * page names (`best`) is kept in its place when it is a picture, within the bytes, and no smaller than the one shown;
 * the size and kind told are the file's own, read from its bytes, and a file below the floor is dropped whatever the
 * page said of it.
 */
export async function pickPictures(found, have, get, { max = 6, maxBytes = 1_500_000, minBytes = 8_000, minW = 480, minH = 320, kind, about } = {}) {
  if (kind === 'logo') { minW = 64; minH = 64; minBytes = 500; }
  const names = WORDS(about);
  const rank = (f) => (kind === 'logo' ? (MARK.test(f.alt) ? 2 : 0) : kind === 'portrait' ? (MOMENT.test(f.alt) ? -9 : 0) + (f.h >= f.w * 0.9 && f.h > 0 ? 1 : 0) : 0) + (names.length ? Math.min(3, WORDS(f.alt).filter((w) => names.includes(w)).length) * 2 : 0);
  // The size a picture can be kept at: the widest the page declares for it, at the shape it is shown in.
  const can = (f) => { const w = Math.max(f.w, f.bw | 0); return { w, h: f.w > 0 ? Math.round(w * f.h / f.w) : f.h }; };
  const bySize = (a, b) => can(b).w * can(b).h - can(a).w * can(a).h;
  // Worth a look: large as shown, or as declared, or shown small with a large one named whose size is not said.
  const worth = (f) => { const c = can(f); return (c.w >= minW && c.h >= minH) || (f.w >= 64 && f.h >= 64 && (f.best?.length ?? 0) > 0 && !(f.bw > 0)); };
  const sized = found.filter(worth).sort(kind || names.length ? (a, b) => rank(b) - rank(a) || bySize(a, b) : bySize);
  const unsized = found.filter((f) => !worth(f) && f.w === 0 && f.h === 0);
  const out = [], seenBytes = new Set();
  for (const f of [...sized, ...unsized]) {
    if (out.length >= max) break;
    for (const u of [...(f.best ?? []), f.src]) {
      let got = have(u);
      // A browser is handed kinds a page cannot count on (a JPEG XL, seen 12-21): such a one is asked for again, plainly.
      if (got && !TYPES.test(sizeOf(got.bytes)?.type ?? got.type)) got = null;
      if (!got) { try { got = await get(u); } catch { got = null; } }
      if (!got) continue;
      const px = sizeOf(got.bytes), type = px?.type ?? got.type;
      if (!TYPES.test(type) || got.bytes.length < minBytes || got.bytes.length > maxBytes) continue;
      // A sharper version is taken only when its bytes say it is one; the one shown, on the page's word where they do not.
      if (u !== f.src && (!px || px.w < f.w)) continue;
      const w = px?.w ?? f.w, h = px?.h ?? f.h;
      if (px ? w < minW || h < minH : f.w > 0 && (f.w < minW || f.h < minH)) continue;
      const sig = got.bytes.length + ':' + Buffer.from(got.bytes.subarray(0, 64)).toString('base64');
      if (seenBytes.has(sig)) break;
      seenBytes.add(sig);
      out.push({ src: u, alt: f.alt, w, h, type, b64: Buffer.from(got.bytes).toString('base64') });
      break;
    }
  }
  return out;
}
