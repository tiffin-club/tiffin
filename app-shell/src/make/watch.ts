import type { CSideEnv } from './capture.js';

/*
 * Watching a clip (owner 12-09: "유튜브 영상을 본다, 거기서 이미지를 가져온다"): what a YouTube clip says, by time, from its
 * own captions, and stills of its picture at the seconds asked. Both are C-Side's: the captions through /captions, the
 * stills by playing the clip in its browser, because YouTube refuses the media itself to a cloud box (cside/box/watch).
 * A still is a picture a page may show, like any capture (src/make/capture.ts); no video is made or kept.
 */

/** The 11-character id of a YouTube clip from a watch, short, shorts or embed address; null for anything else. */
export function clipOf(u: unknown): string | null {
  try {
    const x = new URL(String(u));
    const host = x.hostname.replace(/^(www|m)\./, '');
    const id = host === 'youtu.be' ? x.pathname.slice(1) : host === 'youtube.com' ? (x.searchParams.get('v') ?? x.pathname.match(/^\/(?:shorts|embed)\/([\w-]{11})/)?.[1] ?? '') : '';
    return x.protocol === 'https:' && /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

/** One still: the second it was taken at, its type and its bytes in base64. */
export interface Still { readonly t: number; readonly type: string; readonly base64: string }
export interface Watched { readonly id: string; readonly lang: string | null; readonly lines: [number, string][]; readonly stills: Still[] }

/** At most this many stills of one clip in one go. */
export const STILLS_AT_MOST = 6;

/**
 * What the clip says and, where `at` names seconds, its stills there. Null where C-Side is not bound or is down; a clip
 * with no captions or a still that does not come is simply missing from the answer.
 */
export async function watch(env: CSideEnv, box: string, url: unknown, at: readonly number[] = []): Promise<Watched | null> {
  const id = clipOf(url);
  if (!env.CSIDE || !id) return null;
  const head = { 'content-type': 'application/json', 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) };
  const seconds = [...new Set(at.map((t) => Math.floor(Number(t))).filter((t) => Number.isFinite(t) && t >= 0 && t < 36000))].slice(0, STILLS_AT_MOST);
  const call = async (path: string, body: unknown, ms: number): Promise<unknown> => {
    const r = await env.CSIDE!.fetch('https://cside' + path, { method: 'POST', headers: head, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
    return r.ok ? r.json() : null;
  };
  try {
    const [said, shot] = await Promise.all([
      call('/captions', { ids: [id] }, 45_000).catch(() => null) as Promise<{ clips?: { lang?: string | null; lines?: unknown[] }[] } | null>,
      seconds.length ? call('/load', { loads: [{ url: `https://www.youtube.com/watch?v=${id}`, net: 'open', settleMs: 3000, viewport: { width: 1280, height: 720 }, steps: [{ frames: { at: seconds } }] }] }, 90_000).catch(() => null) as Promise<{ outs?: { ok?: boolean; outputs?: unknown[] }[] } | null> : Promise.resolve(null),
    ]);
    const clip = said?.clips?.[0];
    const lines = (clip?.lines ?? []).filter((l): l is [number, string] => Array.isArray(l) && typeof l[0] === 'number' && typeof l[1] === 'string').map(([t, w]) => [t, w.slice(0, 400)] as [number, string]).slice(0, 400);
    const out = shot?.outs?.[0];
    const got = out?.ok && Array.isArray(out.outputs?.[0]) ? out.outputs![0] as { t?: unknown; type?: unknown; b64?: unknown }[] : [];
    const stills = got.filter((s) => s.type === 'image/jpeg' && typeof s.b64 === 'string' && typeof s.t === 'number').map((s) => ({ t: s.t as number, type: 'image/jpeg', base64: s.b64 as string }));
    return { id, lang: clip?.lang ?? null, lines, stills };
  } catch { return null; }
}
