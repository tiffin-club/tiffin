/*
 * What a page is like, read once at upload from its own html and ground colour, by plain code (owner 2026-12-20, Phase 3
 * item 13: "features extracted once at upload: kind, colour, motion level"). No model reads it, and nothing here runs when
 * the Lounge is served: the person's device weighs these against their own signals (web/src/rank.ts).
 */
import { categoryOf, type About, type Category } from './tags.js';

/** What a work holds, as Mine is narrowed by it: read from its html's own calls. */
export type Kind = 'sound' | 'touch' | 'film' | 'solid' | 'camera';
const HAS: Record<Kind, RegExp> = {
  sound: /AudioContext|<audio\b|new Audio\(/,
  touch: /\b(?:pointer|touch|mouse)(?:down|start|move)\b|\bonclick\b|['"]click['"]/i,
  film: /<video\b/i,
  solid: /\bthree\b|webgl|THREE\./i,
  camera: /getUserMedia/,
};
export const kindsOf = (html: string): Kind[] => (Object.keys(HAS) as Kind[]).filter((k) => HAS[k].test(html));

export interface Feat {
  /** scene: 3D (WebGL or three); canvas: drawn on a 2D canvas; svg: drawn in SVG; text: set in type. */
  kind: 'scene' | 'canvas' | 'svg' | 'text';
  /** The ground colour's hue in twelve steps (0 red, 4 green, 8 blue), or -1 where it is grey. */
  hue: number;
  dark: boolean;
  /** 0 stands still, 1 moves by CSS (an animation or a transition), 2 draws every frame. */
  motion: 0 | 1 | 2;
  /** What there is to do or meet in it, as its html says; absent where it was read before this was. */
  has?: Kind[];
  /** Its category, the one shown on its card, and its own tags and audiences, as its upload said (tags.ts). */
  cat?: Category; tags?: string[]; aud?: string[];
}

export function featOf(html: string, color: string, about?: About): Feat {
  const kind = HAS.solid.test(html) ? 'scene' : /<canvas\b/i.test(html) ? 'canvas' : /<svg\b/i.test(html) ? 'svg' : 'text';
  const motion = /requestAnimationFrame|tk\.scrub\(/.test(html) ? 2 : /@keyframes|animation\s*:|transition\s*:|\.animate\(/.test(html) ? 1 : 0;
  const m = /^#?([0-9a-f]{6})$/i.exec(color.trim());
  let hue = -1, dark = true;
  if (m) {
    const n = parseInt(m[1]!, 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo;
    dark = l < 0.35;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (s >= 0.12 && d > 0.02) {
      const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
      hue = Math.round(h * 2) % 12;
    }
  }
  return { kind, hue, dark, motion, has: kindsOf(html), ...(about ?? {}) };
}

/** A feat as kept, or null where it was kept badly or never. */
export function featRead(kept: string | null): Feat | null {
  try { const f = JSON.parse(kept ?? 'null') as Feat | null; return f && typeof f.kind === 'string' && typeof f.hue === 'number' ? f : null; } catch { return null; }
}

/** Lounge pages made before features were kept are read once, a few at a time, from their html. */
export async function fillFeats(env: { DB: D1Database; R2?: R2Bucket }, pages: { id: string; color: string; title?: string; tiffin?: string; feat?: Feat }[]): Promise<void> {
  if (!env.R2) return;
  // A page kept before categories were (tags.ts) gets one read from its title and subject, with its feat as it was.
  for (const p of pages.filter((x) => x.feat && !x.feat.cat && x.id.startsWith('pg_')).slice(0, 24)) {
    p.feat = { ...p.feat!, cat: categoryOf(p.title, p.tiffin) };
    await env.DB.prepare('UPDATE pages SET feat = ? WHERE id = ?').bind(JSON.stringify(p.feat), p.id).run();
  }
  for (const p of pages.filter((x) => !x.feat && x.id.startsWith('pg_')).slice(0, 12)) {
    const html = await env.R2.get(`pages/${p.id}/index.html`).then((o) => (o ? o.text() : null)).catch(() => null);
    if (html === null) continue;
    p.feat = featOf(html, p.color, { cat: categoryOf(p.title, p.tiffin) });
    await env.DB.prepare('UPDATE pages SET feat = ? WHERE id = ?').bind(JSON.stringify(p.feat), p.id).run();
  }
}

/** A person's own works kept before what they hold was, read once, the newest first, a few a time. */
export async function fillKinds(env: { DB: D1Database; R2?: R2Bucket }, person: string, place: string): Promise<void> {
  if (!env.R2) return;
  const { R2, DB } = env, old = (await DB.prepare(`SELECT id, title, color, feat FROM pages WHERE made_by = ? AND place = ? AND deleted_at IS NULL AND (feat IS NULL OR json_extract(feat, '$.has') IS NULL) ORDER BY made_at DESC LIMIT 12`)
    .bind(person, place).all<{ id: string; title: string; color: string | null; feat: string | null }>()).results;
  await Promise.all(old.map(async (p) => {
    const html = await R2.get(`pages/${p.id}/index.html`).then((o) => (o ? o.text() : null)).catch(() => null), was = featRead(p.feat);
    if (html !== null) await DB.prepare('UPDATE pages SET feat = ? WHERE id = ?').bind(JSON.stringify(was ? { ...was, has: kindsOf(html) } : featOf(html, p.color ?? '', { cat: categoryOf(p.title) })), p.id).run();
  }));
}
