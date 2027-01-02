import type { Line, LineNode } from './api.js';
import { seatOf, sideOf } from './sidework.js';

/*
 * The versions of a work and what came of them, as one picture at three distances (Tree.tsx): the family, a stretch of the line, and
 * all of the line at once. Where every card and every arm between them stands. No DOM.
 */

/** A work of the family: its versions, the first first, and the works each of them came to be. */
export interface Work { id: string; vs: LineNode[]; /** The one that plays for everyone. */ now: LineNode; /** What was made from each version, by its place in `vs`. */ kids: string[][]; likes: number; said: number }
export interface Family { of: Work; works: Map<string, Work>; /** What it was made from: that work, and the version of it. */ from: { id: string; v: number } | null; /** Every work made from it, told of or not. */ made: number }

export function familyOf(line: Pick<Line, 'nodes' | 'more'>, page: string): Family | null {
  const works = new Map<string, Work>(), at = new Map(line.nodes.map((n) => [n.handle, n]));
  for (const n of line.nodes) { const w = works.get(n.page_id) ?? { id: n.page_id, vs: [], now: n, kids: [], likes: 0, said: 0 }; works.set(n.page_id, w); if (n.gone) continue; w.vs.push(n); if (n.current) { w.now = n; w.likes = n.likes ?? 0; w.said = n.said ?? 0; } }
  for (const [id, w] of works) if (!w.vs.length) works.delete(id);
  // A change that waits for its maker's word has no number yet: it is the last.
  for (const w of works.values()) { w.vs.sort((a, b) => (a.version ?? Infinity) - (b.version ?? Infinity)); w.kids = w.vs.map(() => []); }
  /** The version a work began from; where that one is kept no longer, the one before it. */
  const place = (n: LineNode): number => { const w = works.get(n.page_id); if (!w) return -1; const i = w.vs.indexOf(n); return i >= 0 ? i : Math.max(0, w.vs.findLastIndex((v) => (v.version ?? Infinity) < (n.version ?? 0))); };
  const began = new Map<string, { id: string; v: number }>();
  for (const n of line.nodes) { const from = n.made_from === null ? undefined : at.get(n.made_from), v = from ? place(from) : -1; if (!from || v < 0 || !works.has(n.page_id)) continue; works.get(from.page_id)!.kids[v]!.push(n.page_id); began.set(n.page_id, { id: from.page_id, v }); }
  for (const w of works.values()) for (const k of w.kids) k.sort((a, b) => works.get(b)!.likes - works.get(a)!.likes);
  const of = works.get(page), from = began.get(page) ?? null;
  return of ? { of, works, from, made: under(works, page).length + (from ? 0 : line.more) } : null;
}

/** Every work that came of this one, near first. */
export function under(works: Family['works'], id: string, v?: number): string[] {
  const w = works.get(id), of = !w ? [] : v === undefined ? w.kids.flat() : w.kids[v] ?? [];
  return of.flatMap((k) => [k, ...under(works, k)]);
}
/** Of what came of a version, those that stand by themselves; the others lie in a pile. */
export const shownOf = (kids: readonly string[]): string[] => (kids.length > 3 ? kids.slice(0, 1) : [...kids]);
/** A picture's own things: only where there is something to say of a family is there more than a line. */
export const hasFamily = (f: Family): boolean => Boolean(f.from || f.of.kids.some((k) => k.length));

/** The room: `top` is how far the head stands lower than where it is drawn. */
export interface Room { W: number; H: number; small: boolean; side: boolean; big: boolean; e: number; top: number }
export function roomOf(W: number, H: number, head: number): Room {
  const small = W < 600, side = sideOf(W, H), big = side && W >= 1200, s = seatOf(W, H);
  return { W, H, small, side, big, e: small ? 16 : big ? s.e : 24, top: head - (side ? 28 : 44) };
}
const R = Math.round;
export const padOf = (z: Room): number => (z.small ? 24 : z.side ? (z.big ? 112 : 96) : 64);

export interface Box { x: number; y: number; w: number; h: number }
export interface Arm { d: string; i: number; /** Along the line itself. */ line?: boolean }
export interface Month { name: string; a: number; b: number }
export interface Kid extends Box { id: string; d: number; tw: number }
export interface LineLay {
  W: number; ox: number; total: number; months: (Box & Month)[]; org: Box | null; vers: (Box & { i: number; slot: number })[]; kids: Kid[]; piles: (Box & { v: number; n: number; d: number; ids: string[]; at: number })[]; arms: Arm[]; /** Where the line rests, one for each that stands on it. */ stops: number[]; last: number; cut: number;
}

export const monthOf = (at: number | null): string => new Date(at ?? 0).toLocaleDateString('en-US', { month: 'long' });

/** The last ten versions stand one by one, the ones before them lie together by month, and what others made of a version hangs under it. */
export function layLine(f: Family, z: Room): LineLay {
  const all = f.of.vs, cut = all.length > 14 ? all.length - 10 : 0, l = all.slice(cut), n = l.length, alone = !f.of.kids.slice(cut).some((k) => k.length);
  const top = (z.side || z.small ? 100 : 116) + z.top, cap = 86, lg = z.small ? 18 : 22, arm = z.small ? 30 : 40, least = R(Math.max(76, Math.min(132, z.H * .147)));
  const most = alone ? Math.min(z.H - top - cap - 104, z.W * (z.small ? .66 : z.side ? .32 : .46) / .8) : Math.min(z.H - top - cap - arm - 2 * (least + lg) - 6, z.W * (z.small ? .5 : z.side ? .24 : .34) / .8);
  const y0 = alone ? top + R(Math.max(0, z.H - top - cap - most - 104) / 2) : top, lh = R(Math.max(least, Math.min(z.small ? 148 : 190, (z.H - y0 - cap - arm - most - 20) / 2 - lg))), lw = R(lh * .8), g = z.small ? 32 : 48, tw = z.small ? 92 : 112, base = y0 + cap + most, reach = z.small ? 24 : 34;
  let x = 0; const ends: [number, number] = [-1e9, -1e9], arms: Arm[] = [], kids: Kid[] = [], before: { x: number; w: number }[] = [], piles: LineLay['piles'] = [];
  const elbow = (px: number, py: number, nx: number, my: number): string => { const r = Math.min(18, nx - px); return `M${px} ${py}V${my - r}Q${px} ${my} ${px + r} ${my}H${nx - 6}`; };
  const add = (id: string, px: number, py: number, lane: 0 | 1, d: number): void => {
    const nx = Math.max(px + reach, ends[lane] + 26), ny = base + arm + lane * (lh + lg), free = nx <= px + reach, c = Math.min(8, (ny - 4 - py) / 2), cx = nx + lw / 2;
    arms.push({ d: free ? elbow(px, py, nx, ny + lh / 2) : `M${px} ${py}Q${px} ${py + c} ${px + c} ${py + c}H${cx - c}Q${cx} ${py + c} ${cx} ${py + 2 * c}V${ny - 4}`, i: d });
    ends[lane] = nx + lw + 10 + tw; kids.push({ id, x: nx, y: ny, w: lw, h: lh, tw, d });
    for (const q of f.works.get(id)!.kids.flat()) add(q, nx + lw / 2, ny + lh + 5, 1, d + 1);
  };
  const h0 = R(most * .5), w0 = R(h0 * .8);
  let org: Box | null = null;
  if (f.from) { before.push({ x, w: w0 }); org = { x, y: base - h0, w: w0, h: h0 }; x += Math.max(w0, 150) + g; }
  const months: LineLay['months'] = [];
  all.slice(0, cut).forEach((q, i) => { const name = monthOf(q.at), o = months.at(-1); if (o?.name === name) o.b = i + 1; else months.push({ name, a: i, b: i + 1, x: 0, y: base - h0, w: w0, h: h0 }); });
  for (const o of months) { before.push({ x, w: w0 + R(h0 * .4) }); o.x = x; x += Math.max(w0 + R(h0 * .4), 130) + g; }
  const vers = l.map((_, j): LineLay['vers'][number] => {
    const i = j + cut, h = R(most * (n < 2 ? 1 : .5 + .5 * j / (n - 1))), w = R(h * .8), slot = Math.max(w, 150), of = f.of.kids[i]!, shown = shownOf(of), leg = Math.min(w / 2, 60), rest = of.length > shown.length;
    if (of.length) x = Math.max(x, ends[0] + 12 - leg);
    const o = { i, x, y: base - h, w, h, slot }; x += slot + g;
    for (const c of shown) add(c, o.x + leg, base + 6, 0, j);
    if (rest) {
      const px = o.x + leg, nx = shown.length ? ends[0] + 14 : Math.max(px + reach, ends[0] + 26), ny = base + arm, cx = nx + lw / 2, y = base + 14, ids = under(f.works, f.of.id, i), had = new Set(shown.flatMap((q) => [q, ...under(f.works, q)]));
      arms.push({ d: shown.length ? `M${px} ${base + 6}Q${px} ${y} ${px + 8} ${y}H${cx - 8}Q${cx} ${y} ${cx} ${y + 8}V${ny - 4}` : elbow(px, base + 6, nx, ny + lh / 2), i: j + 1 });
      piles.push({ v: i, n: ids.length, d: j + 1, ids: ids.filter((q) => !had.has(q)).slice(0, 4).reverse(), x: nx, y: ny, w: lw, h: lh, at: lw + R(lh * .4) }); ends[0] = nx + lw + R(lh * .4) + 72;
    }
    return o;
  });
  const row = [...before.map((o) => ({ ...o, slot: o.w })), ...vers];
  row.slice(0, -1).forEach((o, i) => arms.push({ d: `M${o.x + o.w + 7} ${base - 40}H${row[i + 1]!.x - 7}`, i, line: true }));
  const total = Math.max(x - g, ...ends), pad = padOf(z), room = z.W - 2 * pad, ox = total < room ? (z.W - total) / 2 : pad, W = Math.max(z.W, ox + total + (total < room ? ox : pad)), end = vers.at(-1)!;
  return { W, ox, total, months, org, vers, kids, piles, arms, stops: row.map((o) => Math.max(0, ox + o.x + o.slot / 2 - z.W / 2)), last: Math.max(0, ox + end.x + end.slot + pad - z.W), cut };
}

export interface Node extends Box { id: string; d: number; tw: number; /** Its words stand beside it. */ beside: boolean; org?: true }
export interface KinLay { root: Box; nodes: Node[]; arms: Arm[] }
/** A way with round corners: down and across where it grows down, across and down where it grows to the side. */
function bend(x0: number, y0: number, x1: number, y1: number, down: boolean): string {
  const s = Math.sign(down ? x1 - x0 : y1 - y0), m = down ? (y0 + y1) / 2 : (x0 + x1) / 2, r = Math.min(16, Math.abs(down ? x1 - x0 : y1 - y0) / 2, Math.abs(down ? y1 - y0 : x1 - x0) / 2);
  return !s ? `M${x0} ${y0}L${x1} ${y1}` : down ? `M${x0} ${y0}V${m - r}Q${x0} ${m} ${x0 + s * r} ${m}H${x1 - s * r}Q${x1} ${m} ${x1} ${m + r}V${y1}` : `M${x0} ${y0}H${m - r}Q${m} ${y0} ${m} ${y0 + s * r}V${y1 - s * r}Q${m} ${y1} ${m + r} ${y1}H${x1}`;
}
/** The family. Taller than wide it grows down, wider than tall to the side; few enough to be read at once. */
/** Under a picture on a phone: its name, and whose it is. */
const SAID = 50;
export function layKin(f: Family, z: Room): KinLay {
  const love = (id: string): string[] => f.works.get(id)!.kids.flat().sort((a, b) => f.works.get(b)!.likes - f.works.get(a)!.likes);
  const W = z.W - 2 * padOf(z), y0 = (z.side ? 100 : 116) + z.top, foot = z.side ? 56 : 104, A = z.H - y0 - foot, l1 = love(f.of.id).slice(0, z.small ? 3 : 4), l2 = l1.map((id) => love(id)[0]), n = l1.length, deep = l2.some(Boolean), arms: Arm[] = [], nodes: Node[] = [], pw = R(z.side ? 72 : 64), ph = R(pw * 1.25), src = f.from ? ph + 38 : 0;
  const node = (id: string, x: number, y: number, w: number, h: number, tw: number, d: number, org?: true): void => { nodes.push({ id, x, y, w, h, tw, d, beside: z.side || Boolean(org), ...(org ? { org } : {}) }); };
  if (!z.side) {
    const s = Math.min(1.7, A / ((f.from ? 118 : 0) + 192 + 64 + 40 + (n ? 125 + SAID : 0) + (deep ? 129 + SAID : 0)), n ? W / (n * 100 + (n - 1) * 20) : 1.7), cw = R(100 * s), ch = R(125 * s), gw = R(76 * s), gh = R(95 * s), used = src + 64 + (n ? R(40 * s) + ch + SAID : 0) + (deep ? R(34 * s) + gh + SAID : 0);
    const rh = Math.min(R((n ? 260 : 400) * s), A - used), rw = R(rh * .8), rx = R((z.W - rw) / 2), ry = y0 + Math.max(0, R((A - used - rh) / 2)) + src;
    if (f.from) { node(f.from.id, z.W / 2 - pw / 2, ry - ph - 38, pw, ph, 150, 0, true); arms.push({ d: `M${z.W / 2} ${ry - 32}V${ry - 6}`, i: 0 }); }
    const y1 = ry + rh + 64 + R(40 * s), gap = n > 1 ? Math.min(R(44 * s), (W - n * cw) / (n - 1)) : 0, x0 = (z.W - n * cw - (n - 1) * gap) / 2;
    l1.forEach((id, i) => { const x = R(x0 + i * (cw + gap)); node(id, x, y1, cw, ch, 0, 1 + i); arms.push({ d: bend(z.W / 2, ry + rh + 62, x + cw / 2, y1 - 6, true), i: 1 + i }); const k = l2[i]; if (k) { const gy = y1 + ch + SAID + R(34 * s); node(k, x + R((cw - gw) / 2), gy, gw, gh, 0, 4 + i); arms.push({ d: `M${x + cw / 2} ${y1 + ch + SAID}V${gy - 6}`, i: 4 + i }); } });
    return { root: { x: rx, y: ry, w: rw, h: rh }, nodes, arms };
  }
  const gap = z.big ? 40 : 20, ch = R(Math.min(z.big ? 168 : 132, (A - (n - 1) * gap) / Math.max(n, 1))), cw = R(ch * .8), gh = R(ch * .8), gw = R(gh * .8), tw = z.big ? 150 : 108, g1 = z.big ? 88 : 44, g2 = z.big ? 56 : 28, right = n ? g1 + cw + 14 + tw + (deep ? g2 + gw + 14 + tw : 0) : 0;
  const rh = R(Math.min(A - 40 - src, (W - right) / .8 / 1.2, z.big ? 600 : 460)), rw = R(rh * .8), x0 = padOf(z) + Math.max(0, (W - rw * 1.2 - right) / 2), rx = R(x0), ry = R(y0 + (A - rh - 36 - src) / 2) + src;
  if (f.from) { node(f.from.id, rx + rw / 2 - pw / 2, ry - ph - 38, pw, ph, 190, 0, true); arms.push({ d: `M${rx + rw / 2} ${ry - 32}V${ry - 6}`, i: 0 }); }
  const x1 = R(x0 + rw * 1.2 + g1), mid = ry + rh / 2, tall = n * ch + (n - 1) * gap, top = Math.max(y0, Math.min(y0 + A - tall, mid - tall / 2));
  l1.forEach((id, i) => { const y = R(top + i * (ch + gap)); node(id, x1, y, cw, ch, tw, 1 + i); arms.push({ d: bend(R(x0 + rw * 1.2 + 4), mid, x1 - 8, y + ch / 2, false), i: 1 + i }); const k = l2[i]; if (k) { const gx = x1 + cw + 14 + tw + g2; node(k, gx, y + (ch - gh) / 2, gw, gh, tw, 4 + i); arms.push({ d: `M${gx - g2 + 2} ${y + ch / 2}H${gx - 8}`, i: 4 + i }); } });
  return { root: { x: rx, y: ry, w: rw, h: rh }, nodes, arms };
}

export interface FarLay { pic: Box; map: Box; cap: number; /** Tiles to a row, and how wide one is. */ c: number; cw: number; gx: number; gy: number }
/** All of it on one screen in its order, small, and the one under the finger large above it. */
export function layFar(n: number, z: Room): FarLay {
  const pad = padOf(z), W = z.W - 2 * pad, y0 = (z.small ? 106 : z.side ? 108 : 116) + z.top, foot = z.small ? 104 : 112, cap = z.small ? 92 : 100, gx = z.small ? 5 : 8, gy = z.small ? 11 : 14, most = z.small ? 64 : 104;
  const fit = (w: number, h: number): [number, number, number] => { let b: [number, number, number] = [1, 12, n]; for (let c = 1; c <= 40; c++) { const cw = Math.min(most, (w - (c - 1) * gx) / c), r = Math.ceil(n / c); if (cw > b[1] && r * (cw * 1.25 + gy) <= h) b = [c, cw, r]; } return b; };
  if (z.side) {
    const h = z.H - y0 - cap - 40, w = Math.min(h * .8, W * .46), gap = z.big ? 96 : 56, map = { x: pad + w + gap, y: y0, w: W - w - gap, h: z.H - y0 - foot }, [c, cw] = fit(map.w, map.h);
    return { pic: { x: pad, y: y0, w, h: w * 1.25 }, map, cap, c, cw, gx, gy };
  }
  const A = z.H - y0 - cap - foot, [c, cw, r] = fit(W, A * .36), mh = r * (cw * 1.25 + gy), pic = { x: pad, y: y0, w: W, h: Math.min(A - mh - 8, W * 1.25) };
  return { pic, map: { x: pad, y: y0 + pic.h + cap, w: W, h: mh }, cap, c, cw, gx, gy };
}
/** Which tile lies under a place of the map. */
export const tileAt = (l: FarLay, n: number, x: number, y: number): number => Math.min(n - 1, Math.max(0, Math.min(Math.ceil(n / l.c) - 1, Math.floor(y / (l.cw * 1.25 + l.gy)))) * l.c + Math.max(0, Math.min(l.c - 1, Math.floor(x / (l.cw + l.gx)))));
/** How much larger a tile is for lying near the one under the finger. */
export function swellOf(l: FarLay, j: number, i: number): number { const d = Math.hypot((j % l.c) - (i % l.c), (Math.floor(j / l.c) - Math.floor(i / l.c)) * 1.25) * l.cw / (l.cw * 1.4); return 1 + .7 * Math.exp(-d * d * 2.6); }
/** Where it stands long enough to be read as the line goes by: the first, the last, and those most was made of; all of a short one. */
export function standsAt(made: readonly number[]): Set<number> {
  const own = made.map((m, i) => [m, i] as const).filter(([m]) => m).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([, i]) => i);
  return new Set([0, made.length - 1, ...own, ...(made.length < 9 ? made.keys() : [])]);
}

export interface WallLay { pad: number; cols: number; gap: number; ch: number; W: number; hh: number; arms: string[] }
export function layWall(n: number, z: Room): WallLay {
  const pad = z.small ? 20 : z.big ? 112 : z.e + 16, W = z.W - 2 * pad, gap = z.small ? 12 : 24, cols = Math.max(3, Math.floor((W + gap) / (z.small ? 120 : z.big ? 176 : 150))), cw = (W - gap * (cols - 1)) / cols, hh = z.small ? 120 : 160, x0 = R(hh * .8) / 2;
  return { pad, cols, gap, ch: R(cw * 1.25), W, hh, arms: Array.from({ length: Math.min(cols, n) }, (_, j) => { const cx = j * (cw + gap) + cw / 2, s = Math.sign(cx - x0), r = Math.min(10, Math.abs(cx - x0) / 2); return `M${x0} 4V${18 - r}Q${x0} 18 ${x0 + s * r} 18H${cx - s * r}Q${cx} 18 ${cx} ${18 + r}V32`; }) };
}

export interface Hand { key: string; app?: string; who?: { name: string; face: string; page: string }; line: string; n: number; likes?: number; said?: number; pics: LineNode[]; /** The versions an AI made, the latest first. */ did?: { n: LineNode; i: number; model: string }[] }
/** Who made a work together: the AIs that changed it, the busiest first, then the people who made something of it, the most loved first. */
export function handsOf(f: Family, read: (n: LineNode) => { app: string; name: string; levels: string[] } | undefined, nameOf: (app: string) => string): Hand[] {
  const by = new Map<string, { n: LineNode; i: number; model: string }[]>();
  f.of.vs.forEach((n, i) => { const m = read(n); if (m) by.set(m.app, [...(by.get(m.app) ?? []), { n, i, model: [m.name, ...m.levels].join(', ') }]); });
  const ais = [...by].sort((a, b) => b[1].length - a[1].length).map(([app, l]): Hand => {
    const own = nameOf(app), names = [...new Set(l.map((x) => read(x.n)!.name))].filter((m) => m !== own).slice(-2).reverse().map((m) => m.replace(`${own} `, ''));
    return { key: `ai:${app}`, app, line: names.join(', '), n: l.length, pics: l.slice(-3).map((x) => x.n), did: [...l].reverse() };
  });
  const people = new Map<string, Work[]>();
  for (const id of new Set(under(f.works, f.of.id))) { const w = f.works.get(id)!, m = w.now.maker; if (m) people.set(m, [...(people.get(m) ?? []), w]); }
  const loved = (l: Work[]): number => l.reduce((n, w) => n + w.likes, 0);
  return [...ais, ...[...people].sort((a, b) => loved(b[1]) - loved(a[1])).map(([name, l]): Hand => { const top = [...l].sort((a, b) => a.likes - b.likes), best = top.at(-1)!; return { key: `who:${name}`, who: { name, face: best.now.face ?? '', page: best.id }, line: best.now.title, n: l.length, likes: loved(l), said: l.reduce((n, w) => n + w.said, 0), pics: top.slice(-3).map((w) => w.now) }; })];
}
