import { Lens } from './glass.js';

/** The bending glass under the first card's Play, over the card's cover. Without WebGL or a cover, the plain glass stays. */
export function leadGlass(button: HTMLButtonElement | null): (() => void) | void {
  const slot = button?.parentElement, card = slot?.querySelector<HTMLElement>('.card');
  if (!button || !slot || !card) return;
  const canvas = document.createElement('canvas'); canvas.className = 'glass'; canvas.setAttribute('aria-hidden', 'true');
  let lens: Lens | null = null, url = '', frame = 0, gone = false;
  const draw = (): void => {
    if (!lens?.img || !canvas.clientWidth) return;
    const c = canvas.getBoundingClientRect(), b = button.getBoundingClientRect();
    lens.lenses = [{ x: b.left - c.left, y: b.top - c.top, w: b.width, h: b.height }];
    lens.light = document.documentElement.dataset.look === 'light' ? 1 : 0; lens.v.U = 0; lens.draw(); slot.dataset.glass = '';
    // The mark turns dark on a bright place of the picture, and stays white elsewhere.
    const l = lens.lightAt(b.left - c.left + b.width / 2, b.top - c.top + b.height / 2);
    slot.style.setProperty('--ink-on', (lens.light ? l * .8 + .2 : l * .93 + .07) > .52 ? '#161614' : '#fff');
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
        lens.picture(img); draw();
      } catch { canvas.remove(); delete slot.dataset.glass; }
    };
    img.src = url;
  };
  // While a finger holds Play it is drawn out of shape: the glass goes with it until it has settled.
  const follow = (): void => { cancelAnimationFrame(frame); let n = 0; const step = (): void => { draw(); if (++n < 60) frame = requestAnimationFrame(step); }; frame = requestAnimationFrame(step); };
  const marks = new MutationObserver(load); marks.observe(card, { attributes: true, attributeFilter: ['style'] });
  const size = new ResizeObserver(draw); size.observe(slot);
  const events = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const;
  events.forEach((e) => button.addEventListener(e, follow));
  load();
  return () => { gone = true; marks.disconnect(); size.disconnect(); cancelAnimationFrame(frame); events.forEach((e) => button.removeEventListener(e, follow)); canvas.remove(); delete slot.dataset.glass; };
}
