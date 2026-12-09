/*
 * Capture (owner 12-09: "C-Side가 이미지를 캡처한다"): the pictures a page shows once it is drawn, as the browser
 * received them, so a page tiffin makes can show what the web shows. Pure where it can be: the page-side string that
 * lists what the page shows, and the choice of which of those to keep. server.mjs wires them to a real page.
 */

/** Run in the page: what it shows as pictures, and where it says so. Lazy pictures have been scrolled into view. */
export const FIND_JS = `(() => {
  var out = [], seen = {};
  function add(src, alt, w, h) { if (!src || seen[src] || !/^https:/.test(src)) return; seen[src] = 1; out.push({ src: src, alt: String(alt || '').replace(/\\s+/g, ' ').trim().slice(0, 160), w: w | 0, h: h | 0 }); }
  var og = document.querySelector('meta[property="og:image"],meta[name="twitter:image"]');
  if (og && og.content) { try { add(new URL(og.content, location.href).href, document.title, 0, 0); } catch (e) {} }
  Array.prototype.forEach.call(document.images, function (i) {
    var cap = i.closest && i.closest('figure') ? (i.closest('figure').querySelector('figcaption') || {}).textContent : '';
    add(i.currentSrc || i.src, i.alt || i.title || i.getAttribute('aria-label') || cap, i.naturalWidth, i.naturalHeight);
  });
  return out;
})()`;

/** Run in the page before looking: scroll through it so pictures that load as they come into view have loaded. */
export const SCROLL_JS = `(async () => { var h = Math.min(document.documentElement.scrollHeight, 9000); for (var y = 0; y < h; y += 700) { window.scrollTo(0, y); await new Promise(function (r) { setTimeout(r, 120); }); } window.scrollTo(0, 0); })()`;

const TYPES = /^image\/(jpeg|png|webp|avif)$/;

/**
 * Which of what a page shows to keep: photographs of a size worth showing (the big ones first; a picture whose size the
 * page does not say, such as its og:image, after them), each once, within the bytes allowed. `have(url)` is what the
 * browser already received for it, `get(url)` fetches one it did not; both give { type, bytes } or nothing.
 */
export async function pickPictures(found, have, get, { max = 6, maxBytes = 1_500_000, minBytes = 8_000, minW = 480, minH = 320 } = {}) {
  const sized = found.filter((f) => f.w >= minW && f.h >= minH).sort((a, b) => b.w * b.h - a.w * a.h);
  const unsized = found.filter((f) => !(f.w >= minW && f.h >= minH) && f.w === 0 && f.h === 0);
  const out = [], seenBytes = new Set();
  for (const f of [...sized, ...unsized]) {
    if (out.length >= max) break;
    let got = have(f.src);
    if (!got) { try { got = await get(f.src); } catch { got = null; } }
    if (!got || !TYPES.test(got.type) || got.bytes.length < minBytes || got.bytes.length > maxBytes) continue;
    const sig = got.bytes.length + ':' + Buffer.from(got.bytes.subarray(0, 64)).toString('base64');
    if (seenBytes.has(sig)) continue;
    seenBytes.add(sig);
    out.push({ src: f.src, alt: f.alt, w: f.w, h: f.h, type: got.type, b64: Buffer.from(got.bytes).toString('base64') });
  }
  return out;
}
