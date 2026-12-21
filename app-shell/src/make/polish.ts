import { onPhone, type Look } from './critic.js';

/*
 * The quiet return (owner 2026-12-21): pages that play but read as slop went up through MCP and fill what tiffin passes
 * on. The gate refuses only what never plays (D2), so these are not refused. A connected agent's first upload that shows
 * one is sent back to that agent once, between tiffin and the agent, with the page's own frames and what was measured;
 * the agent makes it again, or sends it again with keep_as_is and it is kept as it is. Nothing here judges a style:
 * each signal is measured on the phone (src/make/geometry.ts), and with no look nothing is sent back.
 *
 * Held to the owner's labels (24 staging pages, 12-21): each signal sends back at least one page labeled slop and none
 * rated 5/10 or better. A website wearing an app's bar is not one: a tool's own dock is its
 * own (D3), and the bar of the landing page labeled slop was not measured.
 */
/** How long a sent-back page's title stays answered: sent again within it, the page is kept as it is. */
export const POLISH_S = 24 * 3600;

export interface Polish { code: 'POSTER' | 'WORD_BROKEN' | 'TEXT_WALL'; says: string }

/** A photograph, a clip or a drawn scene in the page: a picture file, an <img>/<video>/<picture>, a canvas or WebGL. */
const PICTURE_FILE = /\.(jpe?g|png|webp|avif|gif|mp4|webm|glb|gltf|hdr|ktx2)$/i;
export const hasPicture = (html: string, files: readonly { name: string }[]): boolean =>
  files.some((f) => PICTURE_FILE.test(f.name)) || /<(img|video|picture|canvas)\b|getContext\(|WebGLRenderer|url\(\s*["']?[^)"']+\.(jpe?g|png|webp|avif)/i.test(html);

/** What the phone's look showed of slop, each as the agent fixes it. Empty for a page that shows none, or with no look. */
export function polishOf(html: string, files: readonly { name: string }[], look: Pick<Look, 'still' | 'defects'> | null): Polish[] {
  if (!look) return [];
  const out: Polish[] = [];
  const on = (kind: string) => (look.defects ?? []).find((d) => d.kind === kind && onPhone(d));
  if (look.still && !hasPicture(html, files)) out.push({ code: 'POSTER', says: 'on the phone it stands still and shows no photograph, clip or drawn scene: it reads as a poster of words and boxes. Bring the subject in (real photographs or stills with look_at_page or watch_video), or let it move' });
  const wall = on('TEXT_WALL');
  if (wall) out.push({ code: 'TEXT_WALL', says: `one phone screen holds ${wall.px.replace(/ on one screen$/, '')}: it reads as a wall of text. Say it in fewer words and let a picture, a motion or a touch carry the rest` });
  const cut = on('WORD_BROKEN');
  if (cut) out.push({ code: 'WORD_BROKEN', says: `${cut.px} (at ${cut.selector}): set word-break: keep-all with overflow-wrap: break-word on its text` });
  return out;
}
