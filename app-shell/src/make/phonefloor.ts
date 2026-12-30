/*
 * What lets a work play in the hand as if it were the phone's own, in one place: told to whoever makes one before they begin (src/connector/frame.ts), and
 * read back from what they send, for what a machine can read (phoneAdvice). Advice, never a refusal, and the same of any work, whatever it is.
 * The numbers are of the Lounge itself (12-30): sixty works timed as they start on the iPhone's engine held its one thread for 0.4 to 14 s, whatever they weighed.
 */
export const PHONE_FLOOR = {
  start: 'An iPhone runs the work and tiffin on one thread, so while the work is busy starting, nothing answers a finger. Draw a first picture at once, then build in steps of 50 ms or less, a frame between them (await new Promise(requestAnimationFrame)): a few objects, a texture, a sound at a time. In three.js await renderer.compileAsync(scene, camera) before the first render of a scene; decode pictures with createImageBitmap or img.decode(); make large geometry or data in a Worker, or bring it ready made.',
  touch: 'touch-action: none on what a finger drags, so the phone does not scroll or zoom instead; pointer events with setPointerCapture, so a finger that leaves the thing still moves it; user-select and -webkit-touch-callout none on what is held. What only lies over the work (a score, a glow, a frame) has pointer-events: none, so a press goes through to the work; what is pressed is 44 px or more and lies over no other.',
  screen: '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">, heights in dvh, and laid out again on resize.',
  film: 'A <video> has playsinline, or an iPhone opens it over everything; one that starts by itself is muted, unless the person has touched the work.',
  calm: '@media (prefers-reduced-motion: reduce) shows the same work standing still, or moving only under the finger.',
  weight: 'Pictures are WebP or AVIF, as wide as they are drawn on a phone and no wider than 1290 px; a scene brings the small files first and the large ones once it plays.',
  fails: 'A file that does not come is asked for once more, then done without, in the work\'s own look: never a blank screen or an endless loader. A canvas that draws with WebGL itself hears webglcontextlost (preventDefault) and draws again on webglcontextrestored: a phone takes it from a page that is left.',
  shared: 'three.js is kept on the device for every work: import it from \'three\' and \'three/addons/<path>\', in the html or in a file of yours, and leave it out of your bundle.',
} as const;

const VIEWPORT = /<meta\b[^>]*\bname\s*=\s*["']?viewport[^>]*>/i;
/** The scripts and styles among a work's files, as text. */
export const codeOf = (files: readonly { name: string; bytes?: Uint8Array }[]): string[] => files.filter((f) => f.bytes && /\.(?:m?js|css)$/i.test(f.name)).map((f) => new TextDecoder().decode(f.bytes));
/** What of it a work's own text says is missing, in one line of advice; null where nothing is. `code`: its scripts and styles, since they may hold what the html lacks. */
export function phoneAdvice(html: string, code: readonly string[] = []): string | null {
  const text = [html, ...code].join('\n');
  const says: string[] = [], port = VIEWPORT.exec(html)?.[0];
  if (!port) says.push('<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">, or a phone lays it out as a desktop page where it is opened by itself');
  else if (!/viewport-fit\s*=\s*cover/i.test(port)) says.push('viewport-fit=cover in its viewport, or it stops short of the screen\'s edges where it is opened by itself');
  if (/["'](?:pointermove|touchmove)["']|\bon(?:pointer|touch)move\b/.test(text) && !/touch-?action/i.test(text)) says.push('touch-action: none on what a finger drags, or the phone scrolls instead');
  if (/<video\b|createElement\(\s*["']video["']/i.test(text) && !/playsinline/i.test(text)) says.push('playsinline on its video, or an iPhone opens it over everything');
  if (/getContext\(\s*["'](?:webgl2?|experimental-webgl)["']/.test(text) && !/WebGLRenderer/.test(text) && !/webglcontextlost/.test(text)) says.push('webglcontextlost heard (preventDefault) and the scene drawn again on webglcontextrestored, since a phone takes the canvas from a page that is left');
  return says.length ? `PHONE_FLOOR: on a phone it still needs ${says.join('; ')}` : null;
}
/** A start that stands still longer than this is told to whoever changes the work (ms). */
export const START_TOLD_MS = 1000;
/** How long phones stood still as the work started, as they timed it before this change (src/page/starts.ts); null where it was short, or never timed. */
export const startAdvice = (ms: number | null): string | null => (ms !== null && ms > START_TOLD_MS ? `START_LONG: on the phones it has played on, everything stood still for about ${(ms / 1000).toFixed(1)} s as it started, before this change. ${PHONE_FLOOR.start}` : null);
