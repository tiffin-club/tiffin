import { come, pictureIn } from './opening/land.js';

/*
 * A card in the Lounge, in Mine or on a maker's page whose picture is really late has an objet of the sign-in stand in it until it
 * comes (opening/waits.ts); its code is asked for only then, or is there already from the app's opening. A picture that is there,
 * or comes soon, is only there. Nothing is said, and nothing about the card changes: what stands in it takes no press.
 */
/** A picture that has not come so long after its card was seen is late (ms). */
export const LATE_MS = 300;
/** The cards that show one picture. */
export const CARDS = ':is(.work .slot:not([data-bare]) > .card, .maker-works .slot:not([data-bare]) > .card, .cover-face:not(.cover-many))';

/** Watches the cards of `root`, and those that come later. */
export function lateIn(root: HTMLElement): () => void {
  const known = new WeakSet<Element>(), inSight = new WeakSet<Element>();
  let gone = false, asked = 0;
  const wait = (card: HTMLElement, url: string): void => {
    let here = false, one: ReturnType<typeof import('./opening/waits.js').stand> = null;
    const i = new Image(); i.src = url;
    void i.decode().catch(() => undefined).then(() => { here = true; one?.come(); });
    const late = (): void => {
      if (here || gone || !card.isConnected) return;
      // Under the app's opening nothing waits to be seen, before that gives way (opening/open.ts).
      if (document.documentElement.dataset.open === '') { window.setTimeout(late, 50); return; }
      void import('./opening/waits.js').then((m) => { if (!here && !gone && card.isConnected) one = m.stand(card, () => inSight.has(card)); }, () => undefined);
    };
    window.setTimeout(late, LATE_MS);
  };
  const io = new IntersectionObserver((seen) => { for (const e of seen) { const card = e.target as HTMLElement; if (!e.isIntersecting) { inSight.delete(card); continue; } inSight.add(card); if (known.has(card)) continue; known.add(card); const url = pictureIn(card.style.backgroundImage); if (url && !come(url)) wait(card, url); } });
  const watched = new WeakSet<Element>(), look = (): void => { asked = 0; for (const c of root.querySelectorAll(CARDS)) if (!watched.has(c)) { watched.add(c); io.observe(c); } };
  const more = new MutationObserver(() => { asked ||= requestAnimationFrame(look); });
  look(); more.observe(root, { childList: true, subtree: true });
  return () => { gone = true; cancelAnimationFrame(asked); more.disconnect(); io.disconnect(); };
}
