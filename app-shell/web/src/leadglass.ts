import { Lens } from './glass.js';
import { PRESS } from './press.js';
import { lentNow, onLent } from './lent.js';
import { movingNow } from './moving.js';
import { onGlass, under as tintAt } from './glassway.js';

/** The bending glass under the first card's Play, over the card's cover, and under `also` beside it. Without WebGL or a cover, the plain glass stays. */
export function leadGlass(button: HTMLElement | null, also: HTMLElement | null = null): (() => void) | void {
  const slot = button?.parentElement, card = slot?.querySelector<HTMLElement>('.card');
  if (!button || !slot || !card) return;
  const canvas = document.createElement('canvas'); canvas.className = 'glass'; canvas.setAttribute('aria-hidden', 'true');
  let lens: Lens | null = null, url = '', frame = 0, gone = false, drawn = '', inked = -1e3, dark = false, darkToo = false;
  const draw = (): void => {
    if (!lens?.img || !canvas.clientWidth) return;
    const c = canvas.getBoundingClientRect(), b = button.getBoundingClientRect();
    const o = also?.getBoundingClientRect();
    lens.lenses = [b, ...(o ? [o] : [])].map((r) => ({ x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }));
    lens.light = document.documentElement.dataset.look === 'light' ? 1 : 0; lens.v.U = 0;
    // Only the place round Play is drawn again: the rest of the canvas is clear and stays so.
    const g = lens.g, d = canvas.width / canvas.clientWidth, pad = 40, again = !also && drawn === `${canvas.clientWidth}x${canvas.clientHeight}`;
    if (again) { g.enable(g.SCISSOR_TEST); g.scissor(Math.floor((b.left - c.left - pad) * d), Math.floor(canvas.height - (b.bottom - c.top + pad) * d), Math.ceil((b.width + pad * 2) * d), Math.ceil((b.height + pad * 2) * d)); }
    lens.draw(); g.disable(g.SCISSOR_TEST); drawn = `${canvas.clientWidth}x${canvas.clientHeight}`; slot.dataset.glass = '';
    // The mark turns dark on a bright place and stays white elsewhere; a few times a second at most, and only when plainly so.
    if (performance.now() - inked < 260) return;
    inked = performance.now();
    const l = lens.lightAt(b.left - c.left + b.width / 2, b.top - c.top + b.height / 2), k = tintAt(l, Boolean(lens.light));
    dark = dark ? k > .46 : k > .56;
    slot.style.setProperty('--ink-on', dark ? '#161614' : '#fff');
    if (also && o) { const j = tintAt(lens.lightAt(o.left - c.left + o.width / 2, o.top - c.top + o.height / 2), Boolean(lens.light)); darkToo = darkToo ? j > .46 : j > .56; also.style.setProperty('--ink-on', darkToo ? '#161614' : '#fff'); }
  };
  // Over the work as it plays: its own canvas or film, handed out by the glass's eye inside its frame (src/play/glass.client.js),
  // is laid over the cover where the glass stands.
  const live = document.createElement('canvas');
  let work: HTMLIFrameElement | null = null, seen = true, softAt = 0, cover: HTMLImageElement | null = null;
  // Below 45 frames a second while bending a moving work, the plain glass it is, for as long as this card stands.
  let wait = 0, slow = false, count = 0, since = 0, meter = 0, windows = 0, under = 0;
  const measure = (t: number): void => {
    if (slot.dataset.glassLive === undefined) { meter = 0; return; }
    if (!since) { since = t; count = 0; } else count++;
    // The first stretch is the app and the work loading; after it, two slow ones in a row.
    if (t - since >= 2000) {
      if (windows++ > 0) { if (count * 1000 / (t - since) >= 45) under = 0; else if (++under >= 2) { slow = true; meter = 0; slot.dataset.glassPlain = ''; return ask(); } }
      since = t; count = 0;
    }
    meter = requestAnimationFrame(measure);
  };
  const ask = (): void => {
    const f = slot.querySelector<HTMLIFrameElement>('.card-live[data-drawn]'), on = f && seen && !slow && !document.hidden && !lentNow() ? f : null;
    if (work && work !== on) work.contentWindow?.postMessage({ tiffin: 'glass', id: 'lead', at: null }, '*');
    if (work !== on) {
      delete slot.dataset.glassLive; if (lens && cover) { lens.picture(cover); draw(); }
      // Until a piece comes the glass over the cover stays; a work that hands nothing over in three seconds gets the plain one.
      clearTimeout(wait); if (!slow) delete slot.dataset.glassPlain;
      if (on) wait = window.setTimeout(() => { slot.dataset.glassPlain = ''; }, 3000);
    }
    work = on;
    if (!on) return;
    const r = on.getBoundingClientRect(), b = button.getBoundingClientRect(), s = r.width / on.offsetWidth || 1, out = 24;
    on.contentWindow?.postMessage({ tiffin: 'glass', id: 'lead', at: [[(b.left - r.left - out) / s, (b.top - r.top - out) / s, (b.width + out * 2) / s, (b.height + out * 2) / s]] }, '*');
  };
  const heard = (e: MessageEvent): void => {
    const m = e.data as { tiffin?: unknown; id?: unknown; at?: unknown; bitmap?: unknown } | null;
    if (!work || e.source !== work.contentWindow || m?.id !== 'lead') return;
    if (m.tiffin === 'glass-need') { const to = work; void import('../../src/play/painter.gen.js').then((p) => { if (work === to) to.contentWindow?.postMessage({ tiffin: 'glass-paint', code: p.PAINTER_CLIENT }, '*'); }); return; }
    if (m.tiffin !== 'glassed' || !(m.bitmap instanceof ImageBitmap)) return;
    const bit = m.bitmap, at = m.at as number[], now = performance.now();
    if (slot.dataset.glassLive !== undefined && movingNow()) return bit.close();
    if (lens?.img && cover && Array.isArray(at) && at.length === 4 && at.every(Number.isFinite) && bit.width <= 4096 && bit.height <= 4096) {
      const c = canvas.isConnected ? slot.getBoundingClientRect() : null, r = work.getBoundingClientRect(), s = r.width / work.offsetWidth || 1;
      if (c?.width) {
        const g = live.getContext('2d')!;
        const under = (): void => { const k = Math.max(live.width / cover!.width, live.height / cover!.height); g.drawImage(cover!, (live.width - cover!.width * k) / 2, (live.height - cover!.height * k) / 2, cover!.width * k, cover!.height * k); };
        if (live.width !== Math.round(c.width) || live.height !== Math.round(c.height) || slot.dataset.glassLive === undefined) {
          live.width = Math.round(c.width); live.height = Math.round(c.height); under(); softAt = 0;
        }
        const x = r.left - c.left + at[0]! * s, y = r.top - c.top + at[1]! * s, w = at[2]! * s, h = at[3]! * s;
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.clearRect(x, y, w, h); under(); g.drawImage(bit, x, y, w, h); g.restore();
        // The soft copies cost more than the sharp one: they follow three times a second.
        if (now - softAt > 330) { softAt = now; delete (live as any).soft3; delete (live as any).soft8; lens.picture(live); } else lens.load(0, live);
        clearTimeout(wait); delete slot.dataset.glassPlain; slot.dataset.glassLive = ''; draw();
        if (!meter) { since = 0; meter = requestAnimationFrame(measure); }
      }
    }
    bit.close();
  };
  const load = (): void => {
    const next = /url\("?(.*?)"?\)/.exec(getComputedStyle(card).backgroundImage)?.[1] ?? '';
    if (next === url) return draw();
    url = next;
    if (!url) { delete slot.dataset.glass; canvas.remove(); return; }
    const img = new Image();
    img.onload = () => {
      if (gone || url !== next) return;
      try {
        if (!canvas.isConnected) button.before(canvas);
        lens ??= new Lens(canvas); if (!lens.g) return canvas.remove();
        cover = img; lens.picture(img); draw(); ask();
      } catch { canvas.remove(); delete slot.dataset.glass; }
    };
    img.src = url;
  };
  // While a finger holds Play it is drawn out of shape: the glass goes with it until it has settled.
  const follow = (): void => { cancelAnimationFrame(frame); const end = performance.now() + PRESS.ms + 80; const step = (): void => { draw(); if (performance.now() < end) frame = requestAnimationFrame(step); }; frame = requestAnimationFrame(step); };
  const marks = new MutationObserver(load); marks.observe(card, { attributes: true, attributeFilter: ['style'] });
  const size = new ResizeObserver(() => { draw(); ask(); }); size.observe(slot);
  const works = new MutationObserver(ask); works.observe(slot, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-drawn'] });
  const sight = new IntersectionObserver(([x]) => { seen = x!.isIntersecting; ask(); }); sight.observe(slot);
  addEventListener('message', heard); document.addEventListener('visibilitychange', ask);
  const events = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const;
  events.forEach((e) => button.addEventListener(e, follow));
  const away = onLent(ask), slid = onGlass(() => { inked = -1e3; draw(); });
  load();
  return () => { slid(); away(); gone = true; cancelAnimationFrame(meter); clearTimeout(wait); delete slot.dataset.glassPlain; work?.contentWindow?.postMessage({ tiffin: 'glass', id: 'lead', at: null }, '*'); works.disconnect(); sight.disconnect(); removeEventListener('message', heard); document.removeEventListener('visibilitychange', ask); delete slot.dataset.glassLive; marks.disconnect(); size.disconnect(); cancelAnimationFrame(frame); events.forEach((e) => button.removeEventListener(e, follow)); canvas.remove(); delete slot.dataset.glass; };
}
