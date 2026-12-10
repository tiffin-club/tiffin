import type { Attached } from '../model/ask.js';
import type { CSideEnv } from './capture.js';

/*
 * Looking at a page (owner 12-10): a model that writes a page blind makes it worse than the same model does where it
 * can see what it drew. So C-Side draws the page as a phone draws it, at three seconds and at its end, and the model is
 * shown the two screens with whatever the page said went wrong (src/page/make.ts LOOK). The page is drawn with its own
 * files in it, or the model would see a broken picture and take it out.
 *
 * Never throws: a box that is down, slow or refused is no look, and the page is kept as it was made.
 */
export interface Seen { readonly shots: readonly Attached[]; readonly errors: readonly string[] }

/** A file the page names as assets/<name>: its type and its bytes in base64. */
export interface Own { readonly name: string; readonly type: string; readonly base64: string }

/** The seconds a page is drawn at: early in its front, and past its end, where the front has gone and the back stands. */
const AT = [3, 600];
const seek = (t: number): string => `new Promise(function (done) { dispatchEvent(new CustomEvent('tiffinseek', { detail: { t: ${t} } })); requestAnimationFrame(function () { requestAnimationFrame(function () { setTimeout(function () { done(true); }, 250); }); }); })`;
const SHOT = { shot: { qualities: [72, 55], maxChars: 300_000 } };
/** The most a body to the box may be: it takes 6 MB, and a page with its photographs in it must leave room. */
const MAX_BODY = 5_000_000;

export async function look(env: CSideEnv, box: string, html: string, own: readonly Own[]): Promise<Seen | null> {
  if (!env.CSIDE) return null;
  const drawn = own.reduce((h, f) => h.split('assets/' + f.name).join(`data:${f.type};base64,${f.base64}`), html);
  if (drawn.length > MAX_BODY) return null;
  try {
    const r = await env.CSIDE.fetch('https://cside/load', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) },
      body: JSON.stringify({ loads: [{ html: drawn, net: 'work', settleMs: 3000, viewport: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, steps: AT.flatMap((t) => [{ eval: seek(t) }, SHOT]) }] }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!r.ok) return null;
    const o = ((await r.json()) as { outs?: { ok?: boolean; outputs?: unknown[]; errors?: unknown[] }[] }).outs?.[0];
    if (!o?.ok || !Array.isArray(o.outputs)) return null;
    const shots = [o.outputs[1], o.outputs[3]].filter((b): b is string => typeof b === 'string' && b.length > 0);
    if (shots.length !== AT.length) return null;
    return { shots: shots.map((data, i) => ({ type: 'image/jpeg', data, name: i ? 'end.jpg' : 'early.jpg' })), errors: (o.errors ?? []).slice(0, 6).map((e) => String(e).slice(0, 160)) };
  } catch { return null; }
}
