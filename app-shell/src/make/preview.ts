import { DRAG, ERRS, FLAT_CHARS, FRAMES, LOOK_BASE, SHOT, forLook, heard } from './critic.js';
import { outside } from './verdict.js';
import { inFocusBox } from '../page/covers.js';
import { kindOf } from '../page/bundle.js';
import type { CSideEnv } from './capture.js';

/*
 * What a connected agent sees of its own page before it keeps it (owner 2026-12-21, "Tiffin MCP — expand what AI can
 * create"): a Voyager film went up as a flat Canvas 2D sketch and passed every gate, because the agent that made it never
 * saw it play. The gate says whether a page plays; this says what it looks like while it plays, so the agent judges that
 * itself and makes it again. Nothing is kept but the frames, held an hour like any capture, so one can be a cover.
 *
 * The page plays in C-Side on one phone (the card's Focus box, as the cover is shot), and is shot at the seconds the agent
 * asks for. Each second is reached two ways at once: tiffinseek for a page that runs its clock by it (tk.scrub), and the
 * wall clock for one that does not, up to REAL_S; each frame says how long the page had really played.
 */

/** The most frames a preview shoots. */
export const FRAMES_AT_MOST = 8;
/** The most seconds a page that does not hear tiffinseek is played for real before its last frame. */
export const REAL_S = 20;
/** How long the box is waited for: a client stops a tool call at about 60 s (reference_publish_timeout_link_lost). */
export const PREVIEW_MS = 50_000;
/** The seconds shot when none are asked for: the arrival, the page settled, and its end. */
export const DEFAULT_AT = [1.5, 6, 999] as const;
/** The most of a page and its files sent, in characters: under the box's body limit (cside/box/server.mjs MAX_BODY). */
export const PREVIEW_MAX = 20_000_000;

const SNAP = { shot: { qualities: [62, 45, 32], maxChars: 260_000 } };
const settle = 'new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(function(){setTimeout(r,120)})})})';
/** Brings the page to second `t`: told by tiffinseek, and played for real until then where it is not past REAL_S. Answers the milliseconds really played. */
export const AT = (t: number): string => `(async function(){dispatchEvent(new CustomEvent('tiffinseek',{detail:{t:${t}}}));var w=Math.min(${t * 1000},${REAL_S * 1000})-performance.now();if(w>0)await new Promise(function(r){setTimeout(r,w)});await ${settle};return Math.round(performance.now())})()`;

export interface PreviewAsk { at?: readonly number[]; touch?: boolean }
export interface Frame { at: number; playedMs: number | null; base64: string | null; blank: boolean; same: boolean; touched?: boolean }
export interface Preview { frames: Frame[]; errors: string[]; frameMs: number | null; reached: string[]; ms: number }

/** The seconds to shoot: the ones asked for, each 0 to 600, at most FRAMES_AT_MOST, in order; DEFAULT_AT when none are. */
export function secondsOf(at: unknown): number[] {
  const asked = Array.isArray(at) ? at.map(Number).filter((t) => Number.isFinite(t) && t >= 0).map((t) => Math.min(600, Math.round(t * 10) / 10)) : [];
  const out = [...new Set(asked.length ? asked : DEFAULT_AT)].sort((a, b) => a - b);
  return out.slice(0, FRAMES_AT_MOST);
}

/** The steps the box plays, each by name: a frame for each second, a drag and a frame after it, then what was measured. */
export function stepsOf(seconds: readonly number[], touch: boolean): { names: string[]; steps: Record<string, unknown>[] } {
  const names: string[] = [], steps: Record<string, unknown>[] = [];
  const add = (name: string, step: Record<string, unknown>): void => { names.push(name); steps.push(step); };
  seconds.forEach((t, i) => { add(`at${i}`, { eval: AT(t) }); add(`shot${i}`, SNAP); });
  if (touch) { add('drag', { eval: DRAG }); add('dragged', { eval: `(async function(){await ${settle};await new Promise(function(r){setTimeout(r,500)});return Math.round(performance.now())})()` }); add('shotdrag', SNAP); }
  add('frames', { eval: FRAMES }); add('errs', { eval: ERRS });
  return { names, steps };
}

const jpeg = (x: unknown): string | null => (typeof x === 'string' && x.startsWith('/9j/') ? x : null);

/**
 * Plays the page on a phone and shoots it at `ask.at`. Null where no box is bound; throws, saying why, where the box did
 * not answer in PREVIEW_MS or answered with no picture, so the agent hears that it is the box and not its page.
 */
export async function previewOf(env: CSideEnv, box: string, html: string, files: readonly { name: string; base64: string; type?: string }[], ask: PreviewAsk = {}): Promise<Preview | null> {
  if (!env.CSIDE) return null;
  const t0 = Date.now(), seconds = secondsOf(ask.at), { names, steps } = stepsOf(seconds, ask.touch === true);
  const r = await env.CSIDE.fetch('https://cside/load', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) },
    body: JSON.stringify({ page: forLook(inFocusBox(html)), files: files.map((f) => ({ name: f.name, base64: f.base64, type: f.type ?? kindOf(f.name) ?? 'application/octet-stream' })), loads: [{ net: 'work', settleMs: 1500, viewport: { ...SHOT, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, steps }] }),
    signal: AbortSignal.timeout(PREVIEW_MS),
  });
  if (!r.ok) throw new Error(`C-Side ${r.status}: ${(await r.text().catch(() => '')).slice(0, 120)}`);
  const o = ((await r.json()) as { outs?: { ok?: boolean; error?: string; outputs?: unknown[]; errors?: unknown[]; asked?: unknown }[] }).outs?.[0];
  if (!o?.ok || !Array.isArray(o.outputs)) throw new Error(`the page did not open in the box${o?.error ? `: ${o.error.slice(0, 160)}` : ''}`);
  const out = (n: string): unknown => o.outputs![names.indexOf(n)];
  const frames: Frame[] = [];
  const push = (at: number, played: unknown, shot: unknown, touched?: boolean): void => {
    const base64 = jpeg(shot), prev = frames[frames.length - 1];
    frames.push({ at, playedMs: typeof played === 'number' ? played : null, base64, blank: base64 !== null && base64.length < FLAT_CHARS, same: base64 !== null && prev?.base64 === base64, ...(touched ? { touched } : {}) });
  };
  seconds.forEach((t, i) => push(t, out(`at${i}`), out(`shot${i}`)));
  if (ask.touch === true) push(seconds[seconds.length - 1]!, out('dragged'), out('shotdrag'), out('drag') === true);
  if (!frames.some((f) => f.base64)) throw new Error('the box took no picture of the page');
  const ms = out('frames');
  return {
    frames,
    errors: heard(html, out('errs'), o.errors ?? []),
    frameMs: typeof ms === 'number' && Number.isFinite(ms) ? Math.round(ms * 10) / 10 : null,
    reached: [...new Set(outside(Array.isArray(o.asked) ? o.asked.filter((u): u is string => typeof u === 'string' && !u.startsWith(LOOK_BASE.slice(0, 27))) : []).map((u) => { try { return new URL(u).host; } catch { return u.slice(0, 60); } }))].slice(0, 8),
    ms: Date.now() - t0,
  };
}

const b64 = (bytes: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

/**
 * The files a preview plays beside its html, from the assets as publish_page takes them (after fromUploads): base64 or
 * bytes as sent, a capture by its id, an https address fetched once. What is past PREVIEW_MAX with the html, or could
 * not be had, is named in `left`, so the agent knows the frames are without it.
 */
export async function filesOfAssets(assets: unknown, html: string, take: (id: unknown) => Promise<{ type: string; bytes: Uint8Array } | null>, get: typeof fetch = fetch): Promise<{ files: { name: string; base64: string; type?: string }[]; left: string[] }> {
  const files: { name: string; base64: string; type?: string }[] = [], left: string[] = [];
  let size = html.length;
  for (const a of Array.isArray(assets) ? assets : []) {
    if (!a || typeof a !== 'object') continue;
    const x = a as { name?: unknown; base64?: unknown; bytes?: unknown; capture?: unknown; url?: unknown };
    if (typeof x.name !== 'string' || !x.name) continue;
    let base64: string | null = null, type: string | undefined;
    if (typeof x.base64 === 'string') base64 = x.base64.replace(/^data:[^,]*,/, '');
    else if (x.bytes instanceof Uint8Array) base64 = b64(x.bytes);
    else if (x.capture !== undefined) { const c = await take(x.capture); if (c) { base64 = b64(c.bytes); type = c.type; } }
    else if (typeof x.url === 'string' && /^https:\/\//.test(x.url)) {
      const r = await get(x.url, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
      if (r?.ok) { base64 = b64(new Uint8Array(await r.arrayBuffer())); type = r.headers.get('content-type')?.split(';')[0] ?? undefined; }
    }
    if (base64 === null || (size += base64.length) > PREVIEW_MAX) { left.push(x.name); continue; }
    files.push({ name: x.name, base64, ...(type ? { type } : {}) });
  }
  return { files, left };
}
