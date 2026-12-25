/*
 * The door of the club, the first time tiffin is opened on a device (public/look.js plays it, index.html draws it): what the
 * app has to know of it. DOM-light: only the state look.js keeps on <html>.
 */
/** The film is on its way or playing over the app. */
export const doorUp = (): boolean => /^(soon|on)$/.test((globalThis as unknown as { document: { documentElement: { dataset: { door?: string } } } }).document.documentElement.dataset.door ?? '');
/** How long the way in through the light takes. */
export const THROUGH_MS = 950;

/** Does `then` `ms` from now, or that long after the door has let them in. Gives back what calls it off. */
export function afterDoor(then: () => void, ms: number): () => void {
  let t: ReturnType<typeof setTimeout>;
  const wait = (was: boolean): void => { t = setTimeout(() => { if (doorUp()) wait(true); else if (was) t = setTimeout(then, THROUGH_MS); else then(); }, ms); };
  wait(false);
  return () => clearTimeout(t);
}
