/*
 * The AI-slop essay gate (2026-12-27, owner after "22만 GPU의 진짜 의미": a ChatGPT page that was a dark page of a grid,
 * two sliders and walls of prose — "prevent such kind of bullshit").
 *
 * A connected agent's page that is a long scroll of prose with no scene and nothing that moves is refused, before the
 * look and without a browser: a document of paragraphs dressed as a page (a blog post, an essay, a report), where the
 * text is most of what a person gets and no picture, drawing or moving thing carries any of it. It is read from the page
 * as sent, by plain code: the words, the blocks they stand in, and whether the page draws (a canvas or WebGL scene, a
 * photograph, a clip, a 3D model, a background picture) or moves (a keyframe animation, requestAnimationFrame, a clip).
 * A slider or a button is not a scene, and a gradient is not a picture. A short page of words, a page with a scene and
 * no motion, or a page that moves is never refused by it: only the long scroll of text alone.
 *
 * What refusal says is one thing to do (the handbook's worst problem / where / exact fix), never a list.
 */
export type SlopCode = 'AI_SLOP_ESSAY';

export interface Slop {
  code: SlopCode;
  /** Non-space characters of the page's visible words. */
  chars: number;
  /** Text blocks (p, li, h2–h6, blockquote, dd, figcaption, pre) that hold some of them. */
  blocks: number;
  /** Sentences in those words. */
  sentences: number;
  /** How many 390 by 844 phone screens the words alone fill (characters of words on one screen: about 480, TEXT_WALL). */
  screens: number;
  /** The one thing to fix first: the exact line a maker acts on. */
  fix: string;
  /** The same as a worst-first row: problem / where / exact fix. */
  says: string;
  where: string;
}

/** Non-space characters of prose alone, past which a page with no scene and no motion is a long scroll of text. */
export const SLOP_CHARS = 1600;
/** The same read whole: this many and it is refused however its words are broken into blocks. */
export const SLOP_CHARS_SURE = 3200;
/** Text blocks and sentences that hold the prose, for a page under SLOP_CHARS_SURE. */
export const SLOP_BLOCKS = 6, SLOP_SENTENCES = 20;
/** Characters of words one phone screen holds (src/make/geometry.ts TEXT_WALL), to say how many screens a scroll fills. */
export const SCREEN_CHARS = 480;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#160': ' ' };
/** The words a person reads on the page: its html without scripts, styles, comments or tags; and the blocks they stand in. */
export function proseOf(html: string): { text: string; chars: number; blocks: number; sentences: number } {
  const bare = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg|head)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#?\w+);/g, (_, n: string) => ENTITIES[n.toLowerCase()] ?? ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const chars = bare.replace(/\s/g, '').length;
  const blocks = (html.match(/<(?:p|li|h[2-6]|blockquote|dd|figcaption|pre)\b/gi) ?? []).length;
  const sentences = (bare.match(/[.!?。！？](?:\s|$)/g) ?? []).length;
  return { text: bare, chars, blocks, sentences };
}

/** A drawn scene or the real subject: a picture, a clip, a canvas or WebGL scene, a 3D model, a background picture. */
const SCENE_FILE = /\.(?:jpe?g|png|webp|avif|gif|mp4|webm|glb|gltf|hdr|ktx2|ply|spz|splat)$/i;
const SCENE_TAG = /<(?:img|video|canvas|picture|model-viewer)\b/i;
const DRAWN = /\bgetContext\s*\(|\bWebGLRenderer\b|\bnew\s+THREE\.|\bTHREE\.(?:Scene|PerspectiveCamera|WebGLRenderer)\b|\bfrom\s+['"]three(?:['"/]|$)|\bfrom\s+['"]three\/|\bPIXI\.|\bcreateGraphics\s*\(|\bOffscreenCanvas\b|\bBabylon\./;
const BG_PICTURE = /background(?:-image)?\s*:[^;}"']*url\(\s*['"]?(?!data:)[^)"']+\.(?:jpe?g|png|webp|avif|gif)\b/i;

/** Something that moves by itself: a keyframe animation, a frame loop, a clip. */
const MOTION = /@(?:-webkit-)?keyframes\b|\banimation(?:-name)?\s*:\s*[^;}"']+|\brequestAnimationFrame\s*\(|\b\.animate\s*\(|<video\b/i;

/** An inline svg drawn as a scene rather than an icon: it holds several shapes, or is sized as a picture (120 px or more). */
function bigSvg(html: string): boolean {
  for (const m of html.matchAll(/<svg\b[^>]*>([\s\S]*?)<\/svg\s*>/gi)) {
    const open = m[0].slice(0, m[0].indexOf('>') + 1), shapes = (m[1]!.match(/<(?:path|rect|circle|ellipse|line|polygon|polyline|image|text|use)\b/gi) ?? []).length;
    const box = /viewBox\s*=\s*["']\s*[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(open);
    const w = Number(/(?:^|\s)width\s*=\s*["']?([\d.]+)/i.exec(open)?.[1] ?? 0), h = Number(/(?:^|\s)height\s*=\s*["']?([\d.]+)/i.exec(open)?.[1] ?? 0);
    if (shapes >= 4 || Math.max(Number(box?.[1] ?? 0), Number(box?.[2] ?? 0), w, h) >= 120) return true;
  }
  return false;
}

const codeOf = (html: string, files: readonly { name: string; bytes?: Uint8Array }[]): string => `${html}\n${files
  .filter((f) => /\.m?js$/i.test(f.name) && f.bytes)
  .map((f) => new TextDecoder().decode(f.bytes)).join('\n')}`;

/** Whether the page brings in what it is of: a scene, the subject's picture or a clip. */
export function sceneOf(html: string, files: readonly { name: string; bytes?: Uint8Array }[] = []): boolean {
  if (files.some((f) => SCENE_FILE.test(f.name))) return true;
  const code = codeOf(html, files);
  return SCENE_TAG.test(html) || bigSvg(html) || DRAWN.test(code) || BG_PICTURE.test(html);
}

/** Whether anything on the page moves by itself. */
export function motionOf(html: string, files: readonly { name: string; bytes?: Uint8Array }[] = []): boolean {
  return MOTION.test(codeOf(html, files));
}

/**
 * The AI-slop essay in a page, or null where it is not one: long prose (SLOP_CHARS non-space characters, in blocks or
 * sentences, or SLOP_CHARS_SURE) with no scene and nothing that moves. Measured from the page alone.
 */
export function slopOf(html: string, files: readonly { name: string; bytes?: Uint8Array }[] = []): Slop | null {
  const { chars, blocks, sentences } = proseOf(html);
  const heavy = chars >= SLOP_CHARS_SURE || (chars >= SLOP_CHARS && (blocks >= SLOP_BLOCKS || sentences >= SLOP_SENTENCES));
  if (!heavy || sceneOf(html, files) || motionOf(html, files)) return null;
  const screens = Math.max(1, Math.ceil(chars / SCREEN_CHARS));
  const where = blocks >= SLOP_BLOCKS ? `the scroll of ${blocks} text blocks (p, h2, li)` : 'the scroll of text (body)';
  const problem = `${chars.toLocaleString('en-US')} characters of prose over about ${screens} phone screens, with no picture, no drawing, no 3D and nothing that moves: a long scroll of text that reads as a prompt dropped on a page`;
  const fix = 'cut it to one screen (100dvh): one headline, one figure that carries the point, the rest behind a tap — and bring the subject itself (its real photograph, a canvas or three.js scene) with something that moves and carries the data; then preview_page and publish_page again';
  return { code: 'AI_SLOP_ESSAY', chars, blocks, sentences, screens, fix, where, says: `${problem} / where: ${where} / exact fix: ${fix}` };
}

/** The one line a refusal tells its agent to fix first (mcp refusedWith: "fix this one line first: ..."). */
export const slopFix = (s: Slop): string => `AI_SLOP_ESSAY: ${s.fix}`;
