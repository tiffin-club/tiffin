/*
 * The work order (src/page/make.ts SPEC) as code: its shape, how an answer becomes one, and what a finished page does
 * not keep of it. The floor every page keeps, whatever order it was made to, is src/make/inspect.ts.
 */

export interface Spec { title: string; theme: string; palette: string[]; kit: unknown; front: string; touch: string; back: { role: string; text: string; link: string | null }[]; pictures: string[]; copy: string[]; scene: Scene | null; added?: string[] }
type V3 = [number, number, number];
/** The scene of a page the finger moves, in numbers (stage 1 of the three: numbers, references, a look at the screen). */
export interface Scene {
  kind: 'three' | 'shader' | 'canvas'; region: { w: number; h: number };
  camera: { fov: number; position: V3; target: V3 } | null;
  lights: { kind: string; color: string; intensity: number; position: V3 }[];
  materials: { part: string; color: string; roughness: number; metalness: number; ref: string }[];
  gestures: { gesture: string; changes: string }[];
  budget: { frameMs: number; pixelRatio: number };
}
const HEX = /^#[0-9a-f]{6}$/i;
const GESTURES = ['drag', 'pinch', 'slider', 'tap', 'tilt'];

/** A scene whose numbers are whole, or null. A light, a material or a gesture that is only words makes it null. */
export function sceneOf(v: unknown): Scene | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const num = (x: unknown, lo: number, hi: number): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : null);
  const v3 = (x: unknown): V3 | null => (Array.isArray(x) && x.length === 3 && x.every((n) => num(n, -1e4, 1e4) !== null) ? x as V3 : null);
  const list = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.filter((i) => i && typeof i === 'object') as Record<string, unknown>[] : []);
  const kind = o.kind === 'three' || o.kind === 'shader' || o.kind === 'canvas' ? o.kind : null;
  const r = (o.region ?? {}) as Record<string, unknown>, w = num(r.w, 40, 2000), h = num(r.h, 40, 2000);
  const c = o.camera as Record<string, unknown> | undefined;
  const camera = c ? { fov: num(c.fov, 5, 150), position: v3(c.position), target: v3(c.target) } : null;
  const lights = list(o.lights).map((l) => ({ kind: String(l.kind ?? ''), color: String(l.color ?? '').toLowerCase(), intensity: num(l.intensity, 0, 1000), position: v3(l.position) }));
  const materials = list(o.materials).map((m) => ({ part: String(m.part ?? '').trim(), color: String(m.color ?? '').toLowerCase(), roughness: num(m.roughness, 0, 1), metalness: num(m.metalness, 0, 1), ref: String(m.ref ?? '').trim() }));
  const gestures = list(o.gestures).map((g) => ({ gesture: String(g.gesture ?? ''), changes: String(g.changes ?? '').trim() }));
  const b = (o.budget ?? {}) as Record<string, unknown>;
  if (!kind || !w || !h || !gestures.length || !gestures.every((g) => GESTURES.includes(g.gesture) && g.changes)) return null;
  if (camera && (camera.fov === null || !camera.position || !camera.target)) return null;
  if (!lights.every((l) => l.kind && HEX.test(l.color) && l.intensity !== null && l.position)) return null;
  if (!materials.every((m) => m.part && HEX.test(m.color) && m.roughness !== null && m.metalness !== null && m.ref)) return null;
  if (kind === 'three' && (!camera || !lights.length || !materials.length)) return null;
  return { kind, region: { w, h }, camera: camera as Scene['camera'], lights: lights as Scene['lights'], materials: materials as Scene['materials'], gestures, budget: { frameMs: num(b.frameMs, 4, 33) ?? 11, pixelRatio: Math.min(2, num(b.pixelRatio, 1, 3) ?? 2) } };
}

/** The work order in a model's answer, whole and well formed, or null. */
export function specOf(answer: string): Spec | null {
  let o: Record<string, unknown>;
  try { o = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1)) as Record<string, unknown>; } catch { return null; }
  const strs = (v: unknown): string[] | null => Array.isArray(v) && v.every((x) => typeof x === 'string') ? v as string[] : null;
  // A picture is its file, whatever the order wrote beside it (staging 2026-12-11: "assets/web-1.jpg: 앞면 15~18초, …").
  const pictures = [...new Set((strs(o.pictures) ?? []).flatMap((p) => { const m = p.match(/(?:assets\/)?([\w-]+\.(?:jpe?g|png|webp|gif))/i); return m ? ['assets/' + m[1]] : []; }))];
  const palette = strs(o.palette), copy = strs(o.copy) ?? [];
  const back = Array.isArray(o.back) ? (o.back as Record<string, unknown>[]).map((b) => ({ role: String(b?.role ?? ''), text: String(b?.text ?? ''), link: typeof b?.link === 'string' && /^https:\/\//.test(b.link) ? b.link : null })) : null;
  if (typeof o.title !== 'string' || !o.title.trim() || typeof o.theme !== 'string' || !HEX.test(o.theme) || !palette || palette.length < 2 || !palette.every((c) => HEX.test(c)) || !back?.length) return null;
  // A scene asked for and not whole is an order not whole: a scene in words is the still card again.
  const scene = o.scene === undefined || o.scene === null ? null : sceneOf(o.scene);
  if (o.scene && !scene) return null;
  return { title: o.title.trim().slice(0, 40), theme: o.theme, palette: palette.map((c) => c.toLowerCase()), kit: o.kit ?? null, front: String(o.front ?? ''), touch: String(o.touch ?? ''), back, pictures, copy: copy.map((c) => c.trim()).filter(Boolean).slice(0, 40), scene };
}

const text = (html: string, scripts = false): string => (scripts ? html : html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').toLowerCase();

const SUP: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
/** The figures in a text, thousands commas out and superscripts as their own figures (10⁶ holds 10 and 6). */
const figuresIn = (t: string): string[] => t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (d) => ' ' + SUP[d]!).replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?/g) ?? [];
/**
 * A line of figures is on the page when each of its figures is, at the line's precision (87.97 drawn by toFixed(1) holds
 * 88.0), and each of its words of two letters or more: a page that draws its data by script holds the facts, not the
 * line's spelling (staging 2026-12-11).
 */
function figuresHeld(line: string, page: string): boolean {
  const there = figuresIn(page).map(Number);
  const figures = figuresIn(line).every((f) => {
    const d = f.split('.')[1]?.length ?? 0, n = Number(f);
    return there.some((p) => Math.abs(p - n) <= 0.5 * 10 ** -d + 1e-9);
  });
  return figures && (line.match(/\p{L}{2,}/gu) ?? []).every((w) => page.includes(w));
}

/**
 * A work order that leaves out every picture tiffin captured for its subject is held to show the largest of them
 * (staging 12-11: pages went out with no photograph while photographs had been given). Which one, and where, stays the
 * order's call when it names any. The picture added here is `added`: the builder is told to show it, but a page is never
 * refused for leaving it out (`refusing`); staging 12-17: a daily puzzle and a plain date card were refused, every time,
 * for not showing a news photo their order had not chosen.
 */
export function withPictures(spec: Spec | null, given: readonly string[]): Spec | null {
  return spec && given.length && !spec.pictures.some((f) => given.includes(f)) ? { ...spec, pictures: [...spec.pictures, given[0]!], added: [given[0]!] } : spec;
}

/** The faults a page is refused for: all but a picture the order did not choose itself (`withPictures`). */
export function refusing(spec: Spec, faults: readonly string[]): string[] {
  const told = new Set((spec.added ?? []).map((f) => `the picture ${f} is shown`));
  return faults.filter((f) => !told.has(f));
}

/** What the finished page does not keep of its work order: each is something a machine can see. Empty when it holds. */
export function orderFaults(spec: Spec, html: string): string[] {
  const lower = html.toLowerCase(), said = text(html), out: string[] = [];
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/\s+/g, ' ').trim();
  if (title !== spec.title) out.push(`the <title> is "${spec.title}"`);
  if ((html.match(/<meta\s+name=["']theme-color["']\s+content=["'](#[0-9a-f]{6})["']/i)?.[1] ?? '').toLowerCase() !== spec.theme.toLowerCase()) out.push(`theme-color is ${spec.theme}`);
  // A color is written as CSS writes it or as three.js does (0xRRGGBB).
  const has = (hex: string): boolean => lower.includes(hex.toLowerCase()) || lower.includes('0x' + hex.slice(1).toLowerCase());
  for (const c of spec.palette) if (!has(c)) out.push(`the palette color ${c} is used`);
  for (const f of spec.pictures) if (!html.includes(f)) out.push(`the picture ${f} is shown`);
  for (const b of spec.back) if (b.link && !html.includes(b.link)) out.push(`the link ${b.link} is on the page`);
  // A fact line is on the page when it is said whole, or when each of its words is there, as its text splits them across
  // markup or its script draws them (staging 2026-12-10: a 3D page's labels, drawn by script, failed it twice).
  const drawn = text(html, true);
  const holds = (c: string): boolean => said.includes(c.replace(/\s+/g, ' ').toLowerCase()) || (/\d/.test(c) ? figuresHeld(c.toLowerCase(), drawn) : c.toLowerCase().split(/\s+/).filter(Boolean).every((w) => drawn.includes(w)));
  for (const c of spec.copy) if (!holds(c)) out.push(`the line "${c.slice(0, 80)}" is on the page word for word`);
  for (const svg of html.match(/<svg\b[^>]*\bclass=["'][^"']*\bdiagram\b[\s\S]*?<\/svg>/gi) ?? []) {
    if ((svg.match(/<g\b[^>]*\bclass=["'][^"']*\bnode\b/gi) ?? []).length > 9) out.push('the diagram has at most 9 nodes');
    if ((svg.match(/<path\b[^>]*\bclass=["'][^"']*\bedge\b/gi) ?? []).length > 12) out.push('the diagram has at most 12 edges');
    if (/<filter\b|drop-shadow|feDropShadow|box-shadow/i.test(svg)) out.push('the diagram casts no shadow');
  }
  const sc = spec.scene;
  if (sc) {
    if (sc.camera && !new RegExp(`PerspectiveCamera\\(\\s*${sc.camera.fov}\\b|fov\\s*[:=]\\s*${sc.camera.fov}\\b`).test(html)) out.push(`the camera's field of view is ${sc.camera.fov}`);
    for (const l of sc.lights) if (!has(l.color)) out.push(`the ${l.kind} light is ${l.color}`);
    for (const m of sc.materials) if (!has(m.color)) out.push(`the ${m.part} is ${m.color}`);
    if (!/Math\.min\([^()]*devicePixelRatio[^()]*(?:\([^()]*\)[^()]*)?,\s*[12](?:\.\d+)?\s*\)|Math\.min\(\s*[12](?:\.\d+)?\s*,[^()]*devicePixelRatio/.test(html)) out.push(`the canvas runs at a pixel ratio of ${sc.budget.pixelRatio} at most`);
    if (sc.gestures.some((g) => g.gesture === 'drag' || g.gesture === 'pinch') && !/touch-action\s*:\s*none|touchAction\s*=\s*['"]none/i.test(html)) out.push('the dragged element takes touch-action: none, so a drag moves the scene and not the page');
    if (!/['"]pointer(?:down|move)['"]|onpointer(?:down|move)|['"]touchstart['"]|type=["']range/i.test(html)) out.push('the page listens for pointer events, so the finger moves the scene');
  }
  return out;
}
