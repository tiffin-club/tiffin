// Run inside a page: what the first shown element of `selector` under `root` is, in the root's own pixels.
export function measure([rootSel, selector]) {
  const root = document.querySelector(rootSel);
  if (!root) return null;
  const r = root.getBoundingClientRect(), k = r.width / (root.offsetWidth || r.width);
  const shown = (e) => { const b = e.getBoundingClientRect(), s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom; };
  const el = root.matches(selector) ? root : [...(rootSel === 'body' ? document : root).querySelectorAll(selector)].find(shown);
  if (!el) return null;
  const b = el.getBoundingClientRect(), s = getComputedStyle(el), n = (v) => Math.round((v / k) * 10) / 10;
  return {
    x: n(b.left - r.left), y: n(b.top - r.top), w: n(b.width), h: n(b.height),
    family: s.fontFamily.split(',')[0].replace(/["']/g, '').replace(/ Variable$/, ''),
    size: s.fontSize, weight: s.fontWeight, line: s.lineHeight, spacing: s.letterSpacing,
    color: s.color, ground: s.backgroundColor, radius: parseFloat(s.borderTopLeftRadius) || 0,
  };
}
