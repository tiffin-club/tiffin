import { softOf } from './glass.js';
import { SIDE } from './sidework.js';
import { BACK, FALL, fitsBand, HEM, LIFT, lifted, part, restOf, shift, SLOP, swell, vividOf, type Kind, type Screen, type Shape } from './cloth-shape.js';

/*
 * The cloth: one curtain that comes down from the top, ribbed as an umbrella and lit by the work it hangs over. The app steps down
 * under its hem and stays in use. One thing hangs on it at a time: the line to paste to an agent (PasteAgent.tsx), a film or a song (Player.tsx).
 */
const VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }';
const CLOTH = `precision highp float;
uniform sampler2D T; uniform vec2 R; uniform float D, H, B, S, F, W, N, V, Y, AP, G; uniform vec3 GC;
vec3 soft(vec2 u) { vec3 o = vec3(0.); for (int i = 0; i < 25; i++) o += texture2D(T, clamp(u + (vec2(mod(float(i), 5.), floor(float(i) / 5.)) - 2.) * .035, .02, .98)).rgb; return o / 25.; }
void main() {
  vec2 p = vec2(gl_FragCoord.x, R.y * D - gl_FragCoord.y) / D; float u = p.x / R.x * 2. - 1., a = fract((u * .5 + .5) * N) * 2. - 1., e = H - B * u * u - S * (1. - a * a) - p.y;
  /* Its ribs run together far above, as an umbrella's do. */
  float top = -AP, x = R.x * .5 + (p.x - R.x * .5) * (H - top) / (p.y - top), f = fract(x / R.x * N) * 2. - 1., g = sin(x * .031 + 1. + Y) * .5 + sin(x * .083 + 2.3 - Y * .7) * .32 + sin(x * .0127) * .4;
  float fall = clamp(p.y / max(H, 1.), 0., 1.), rim = smoothstep(16., 0., e); vec2 v = vec2(p.x / R.x - f * F * .07 - g * .012, .08 + .84 * fall + rim * .10);
  vec3 o = soft(v); float l = dot(o, vec3(.3, .59, .11)); vec3 c = mix(vec3(l), o, 1.6);
  float deep = smoothstep(.62, 1., fall); vec3 b = max(c, 0.) / max(max(c.r, max(c.g, c.b)), .22), q = mix(c * mix(.42, .74, deep) + .02, mix(b, vec3(1.), mix(.74, .42, deep)), W); o = mix(o, q, V);
  float s = F * (-f * .26 - pow(abs(f), 9.) * .34 + .05) + g * (.018 + F * .10); o *= 1. + s * mix(1.5, .62, W * V); o += max(s, 0.) * .10;
  /* Its hem is glass: one hair of light, and what is behind it gathered. */
  o += rim * rim * mix(.10, .16, W) * V + smoothstep(1.6, 0., abs(e - .9)) * mix(.26, .5, W) * V;
  float k = smoothstep(-.7, .7, e), sh = .26 * exp(min(e, 0.) / 20.) * (1. - k) * min(1., H / 60.);
  /* The light behind it comes out under its hem, and lies along the hem as a line. */
  float hang = (1. - .72 * u * u) * G, out1 = hang * (1. - k) * (exp(min(e, 0.) / 34.) * .62 + exp(min(e, 0.) / 9.) * .34) * smoothstep(-118., -30., e); o = mix(o, mix(GC, vec3(1.), .42), min(1., hang) * smoothstep(15., 0., e) * .94);
  vec3 c1 = mix(GC, vec3(1.), .30 * exp(min(e, 0.) / 7.)); out1 = min(out1, 1.); gl_FragColor = vec4(clamp(o, 0., 1.) * k + c1 * out1, max(k + sh * (1. - G), k + out1));
}`;

export const rub = (x: number, h: number): number => (1 - 1 / ((x * .55) / h + 1)) * h;
export const screenNow = (): Screen => (matchMedia(SIDE).matches ? 'side' : innerWidth >= 600 ? 'mid' : 'small');
/** Runs `f` from 0 to 1 over `ms`; asked for less motion, it is there at once. */
export function tween(ms: number, f: (k: number) => void, end?: () => void): () => void {
  if (ms < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) { f(1); end?.(); return () => undefined; }
  const t0 = performance.now(); let on = true;
  const go = (t: number): void => { if (!on) return; const k = Math.min(1, Math.max(0, (t - t0) / ms)); f(k); if (k < 1) requestAnimationFrame(go); else end?.(); };
  requestAnimationFrame(go); return () => { on = false; };
}

/** What hangs on it. */
export interface Hung {
  kind: Kind;
  /** How far down it takes the cloth. */ height: () => number;
  /** The cloth is wanted by something else, or was pulled up by hand. */ away: (why: 'taken' | 'pulled') => void;
  /** Pulled down it has more to show: how far it is pulled, in px, and where it goes let go at `v` px/s; true where it went. */ more?: { pull: (d: number) => void; let: (d: number, v: number) => boolean };
  /** Where the cloth is now. */ lay?: (h: number, o: Shape) => void;
}

/** What came back, while it is not open: the light behind the cloth (News.tsx). */
export interface Light { soft: HTMLCanvasElement; colour: [number, number, number]; /** It hangs as a band, stands as light alone, or is behind something else. */ on: (is: 'peek' | 'lit' | null) => void; lay: (h: number) => void; /** Being read: it does not go up yet. */ held: () => boolean }

class Cloth {
  /** What came back and waits to be looked at, the glow under the hem from 0 to 1, and when the band goes up. */
  private news: Light | null = null; private g1 = 0; private o: Shape | null = null; private glow: (() => void) | null = null; private stays = 0; private colour = [0, 0, 0];
  now: Hung | null = null;
  h = 0; H = 0; s = 0; moving = false;
  /** Where what is written on it stands (a portal's place). */
  readonly inner: HTMLElement;
  private readonly el: HTMLElement; private readonly win: HTMLElement; private readonly canvas: HTMLCanvasElement;
  private g: WebGLRenderingContext | null = null; private at: Record<string, WebGLUniformLocation | null> = {}; private p: WebGLProgram | null = null;
  private stop: (() => void) | null = null; private kind: Kind | null = null;
  constructor() {
    const make = (cls: string, tag = 'div'): HTMLElement => { const e = document.createElement(tag); e.className = cls; return e; };
    this.el = make('cloth'); this.canvas = make('cloth-lit', 'canvas') as HTMLCanvasElement; this.canvas.setAttribute('aria-hidden', 'true'); this.win = make('cloth-win'); this.inner = make('cloth-in'); this.win.append(this.inner);
    const hold = make('cloth-hold', 'i'); hold.setAttribute('aria-hidden', 'true');
    this.el.append(this.canvas, this.win, hold); this.el.dataset.up = ''; this.el.translate = false; document.body.append(this.el);
    this.pullBy(this.el); addEventListener('resize', () => this.fit());
  }
  /** The safe area above, in px. */
  get safe(): number { return parseFloat(getComputedStyle(this.el).paddingTop) || 0; }
  private app(): HTMLElement | null { return document.querySelector<HTMLElement>('.app'); }
  private lay(h: number, s = 0): void {
    const W = innerWidth, on = screenNow(), B = Math.max(0, Math.min(h * .8, restOf(this.kind, on, W) + (on === 'small' ? 60 : 84) * s)), o: Shape = { H: h, B, S: 12 * s, N: W < 600 ? 5 : W < 1100 ? 7 : 9 }, y = Math.max(0, h - B * (on === 'small' ? 1 : .72)) * shift(this.kind, h), up = h <= .5;
    this.h = h; this.s = s; this.o = o; this.el.toggleAttribute('data-up', up); this.win.style.height = `${h}px`; this.el.style.setProperty('--hy', `${h}px`);
    this.inner.style.opacity = String(part(h / (this.H || 1), .35, .95));
    // The app stands where the hem's middle leaves it. Up, nothing is left on it: a transform would be a new ground for what is fixed in it.
    const app = this.app(); if (app) app.style.transform = y > .5 ? `translateY(${y}px)` : '';
    document.documentElement.style.setProperty('--cloth-y', `${y}px`); document.documentElement.style.setProperty('--cloth-k', String(this.kind === 'paste' || this.kind === 'news' ? Math.min(1, h / (this.H || 1)) : 0));
    if (!up) this.weave(o);
    this.now?.lay?.(h, o); if (this.kind === 'hem') this.news?.lay(h);
  }
  private open(): WebGLRenderingContext | null {
    if (this.g) return this.g;
    const g = this.canvas.getContext('webgl', { antialias: false, alpha: true, preserveDrawingBuffer: true }); this.el.toggleAttribute('data-flat', !g); if (!g) return null;
    const sh = (t: number, s: string): WebGLShader => { const q = g.createShader(t)!; g.shaderSource(q, s); g.compileShader(q); return q; }, p = g.createProgram()!;
    g.attachShader(p, sh(g.VERTEX_SHADER, VERT)); g.attachShader(p, sh(g.FRAGMENT_SHADER, CLOTH)); g.linkProgram(p); g.useProgram(p); this.p = p; this.at = {};
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const a = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    g.bindTexture(g.TEXTURE_2D, g.createTexture()); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]] as const) g.texParameteri(g.TEXTURE_2D, k, v);
    this.g = g; this.paint();
    this.canvas.addEventListener('webglcontextlost', () => { this.g = null; }, { once: true });
    return g;
  }
  /** The light it takes: the work's picture, softened; without one, the page's own colour. */
  private lit: HTMLCanvasElement | null = null; private soft: HTMLCanvasElement | null = null;
  /** The hue of the AI on it, and how far it has come into the cloth, from 0 to 1. */
  private dyed: [string, string] | null = null; private dye1 = 0; private dyes: (() => void) | null = null;
  /** An AI is on it: the cloth takes its hue, from the light it hangs in; with none it goes back to that light. */
  dye(hue: [string, string] | null, ms = 520): void {
    if (hue ? hue === this.dyed && this.dye1 === 1 : !this.dyed) return;
    this.dyes?.(); let at = 0; const a = hue && hue !== this.dyed ? 0 : this.dye1; if (hue) this.dyed = hue;
    this.dyes = tween(ms, (k) => { const now = performance.now(); if (k < 1 && now - at < 32) return; at = now; this.dye1 = a + ((hue ? 1 : 0) - a) * (1 - (1 - k) ** 3); this.paint(); if (!this.moving && (k === 1 || now - this.wove > 24) && this.h > .5 && this.o) this.weave(this.o); }, () => { this.dyes = null; if (!hue) this.dyed = null; });
  }
  private plain(): void { this.dyes?.(); this.dyes = null; this.dyed = null; this.dye1 = 0; }
  private paint(): void {
    const g = this.g; if (!g) return;
    let c = (this.kind === 'hem' || this.kind === 'news') && this.soft ? this.soft : this.lit; if (!c) { c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d')!; x.fillStyle = tint; x.fillRect(0, 0, 1, 1); }
    if (this.dyed && this.dye1 > 0 && this.kind === 'paste') {
      const on = document.createElement('canvas'); on.width = 8; on.height = 32; const x = on.getContext('2d')!, l = x.createLinearGradient(0, 0, 0, 32);
      l.addColorStop(0, this.dyed[0]); l.addColorStop(1, this.dyed[1]); x.drawImage(c, 0, 0, 8, 32); x.globalAlpha = this.dye1; x.fillStyle = l; x.fillRect(0, 0, 8, 32); c = on;
    }
    g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, c);
  }
  light(c: HTMLCanvasElement | null): void { this.lit = c; this.paint(); if (this.h > .5 && !this.moving) this.lay(this.h, this.s); }
  /** When it was last drawn: what else changes on it is drawn with that, and not a second time. */
  private wove = 0;
  private weave(o: Shape): void {
    this.wove = performance.now();
    const g = this.open(); if (!g || !this.p || !this.H) return;
    const W = innerWidth, h = this.H + (this.g1 > 0 ? 124 : 64), d = Math.min(2, devicePixelRatio || 1), c = this.canvas, w1 = Math.round(W * d), h1 = Math.round(h * d);
    if (c.width !== w1 || c.height !== h1) { c.width = w1; c.height = h1; c.style.height = `${h}px`; } g.viewport(0, 0, w1, h1);
    const u = (n: string): WebGLUniformLocation | null => (this.at[n] ??= g.getUniformLocation(this.p!, n));
    g.uniform2f(u('R'), W, h);
    g.uniform3f(u('GC'), this.colour[0]!, this.colour[1]!, this.colour[2]!);
    const light = document.documentElement.dataset.look === 'light' ? 1 : 0;
    for (const [n, v] of Object.entries({ ...o, D: d, F: .1 + .9 * this.s, W: light, V: this.kind === 'film' ? 0 : 1, Y: 0, G: this.g1, AP: screenNow() === 'small' ? 242 : Math.max(180, this.H * .44) })) g.uniform1f(u(n), v);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
  /** A still of it, hung `h` down with nothing on it, drawn into `to`: a project nobody made anything with yet (Library.tsx). */
  still(to: HTMLCanvasElement, W: number, h: number): boolean {
    const g = this.h > .5 ? null : this.open(); if (!g || !this.p) return false;
    const on = screenNow(), small = on === 'small', d = Math.min(2, devicePixelRatio || 1), R = h + 40, c = this.canvas; c.width = Math.round(W * d); c.height = Math.round(R * d); g.viewport(0, 0, c.width, c.height);
    const u = (n: string): WebGLUniformLocation | null => (this.at[n] ??= g.getUniformLocation(this.p!, n)); this.paint(); g.uniform2f(u('R'), W, R);
    for (const [n, v] of Object.entries({ H: h, B: restOf('paste', on, W) + (small ? 60 : 84) * .4, S: 14, N: W < 600 ? 5 : W < 1100 ? 7 : 9, D: d, F: .42, W: document.documentElement.dataset.look === 'light' ? 1 : 0, V: 1, Y: 0, G: 0, AP: small ? 242 : Math.max(180, h * .44) })) g.uniform1f(u(n), v);
    g.drawArrays(g.TRIANGLES, 0, 3); to.width = c.width; to.height = c.height; to.getContext('2d')?.drawImage(c, 0, 0); return true;
  }
  private go(to: number, ms: number, done?: () => void): void {
    this.stop?.(); const a = this.h, far = Math.min(1, Math.abs(to - a) / 160); this.moving = true;
    this.stop = tween(ms, (k) => this.lay(a + (to - a) * swell(k), k < 1 ? far * (9 * k * Math.exp(1 - 9 * k)) ** .7 : 0), () => { this.stop = null; this.moving = false; done?.(); });
  }
  /** Something hangs on it and it comes down. What hung there before gives its place. */
  take(u: Hung, done?: () => void, light?: Light | null, ms = FALL): void {
    const was = this.now; this.now = null; if (was && was !== u) was.away('taken');
    clearTimeout(this.stays); if (this.kind === 'hem') this.news?.on(null);
    this.plain(); this.now = u; this.kind = u.kind; delete this.el.dataset.lit; if (light) this.hued(light); else this.paint(); if (this.g1) this.glows(0, u.kind === 'news' ? HEM.open : 200); this.el.dataset.kind = u.kind; document.body.dataset.cloth = u.kind;
    this.H = u.height(); this.go(this.H, ms, done);
  }
  /** It goes up, by the one that hangs on it. */
  drop(u: Hung, ms = LIFT, done?: () => void): void {
    if (this.now !== u) { done?.(); return; }
    this.now = null; delete document.body.dataset.cloth;
    if (u.kind === 'news') this.news = null; else if (this.news) { this.lits(ms, done); return; }
    this.go(0, ms, () => { if (!this.now) { this.kind = null; if (this.news) this.lits(); } done?.(); });
  }
  /** Its picture and its colour are the cloth's while it shows. */
  private hued(l: Light): void { this.soft = l.soft; this.colour = l.colour; this.el.style.setProperty('--nc', `rgb(${l.colour.map((v) => Math.round(v * 255)).join(' ')})`); this.paint(); }
  /** The glow, to `to`: from nothing it swells once past it. */
  private glows(to: number, ms: number): void {
    this.glow?.(); const a = this.g1, past = to && !a ? .5 : 0; this.el.style.setProperty('--ng', String(to));
    this.glow = tween(ms, (k) => { this.g1 = k === 1 ? to : a + (to - a) * (1 - (1 - k) ** 4) + past * Math.sin(Math.PI * k) ** 2; if (!this.moving && this.h > .5 && this.o) this.weave(this.o); }, () => { this.glow = null; });
  }
  /** Something came back. It hangs a band down for a while; with something else on the cloth it waits, and `quiet` only its light comes. */
  bring(l: Light, quiet: boolean): void {
    this.news = l; if (this.now || (this.kind && this.kind !== 'hem')) return;
    if (quiet) { this.lits(); return; }
    this.kind = 'hem'; this.el.dataset.kind = 'hem'; this.hued(l); this.H = fitsBand(screenNow(), this.safe); l.on('peek'); this.band = true; delete this.el.dataset.lit;
    this.glows(1, this.g1 ? HEM.down : HEM.swell); this.go(this.H, HEM.down, () => this.waits());
  }
  private band = false;
  private waits(): void { clearTimeout(this.stays); this.stays = window.setTimeout(() => { if (!this.news || this.kind !== 'hem') return; if (this.news.held()) this.waits(); else this.lits(); }, HEM.stay); }
  /** Drawn back to its light: it stands so for as long as nobody has looked. */
  lits(ms: number = HEM.up, done?: () => void): void {
    const l = this.news; clearTimeout(this.stays); if (!l || this.now) { done?.(); return; }
    this.kind = 'hem'; this.el.dataset.kind = 'hem'; this.band = false; this.el.dataset.lit = ''; this.hued(l); this.H = Math.max(this.H, HEM.band.small); l.on('lit'); this.glows(1, this.g1 ? ms : HEM.swell); this.go(HEM.lit, ms, done);
  }
  /** Pulled by its hem. */
  tug(h: number): void { if (this.kind !== 'hem') return; clearTimeout(this.stays); this.stop?.(); this.stop = null; this.moving = true; this.lay(h, .2); this.moving = false; }
  /** Looked at another way: its light goes out. */
  leave(ms: number = HEM.up): void {
    const l = this.news; this.news = null; clearTimeout(this.stays); if (!l || this.kind !== 'hem') return;
    l.on(null); this.glows(0, ms); this.go(0, ms, () => { if (!this.now) { this.kind = null; if (this.news) this.lits(); } });
  }
  /** Another size of screen, or more written on it: it hangs where it would have there. */
  fit(): void { if (!this.now) { if (this.kind === 'hem') { this.stop?.(); this.stop = null; this.moving = false; if (this.band) { this.H = fitsBand(screenNow(), this.safe); this.waits(); } this.lay(this.band ? this.H : HEM.lit); } else if (!this.moving) this.lay(0); return; } this.stop?.(); this.stop = null; this.moving = false; this.H = this.now.height(); this.lay(this.H); }
  private readonly pulls = new WeakSet<HTMLElement>();
  /** Pulled up by hand from anywhere on `el`: it follows one to one, and is let go up or comes back. */
  pullBy(el: HTMLElement): void {
    if (this.pulls.has(el)) return; this.pulls.add(el);
    let g: { x: number; y: number; id: number; on: boolean; d: number; l: [number, number][] } | null = null, pulled = false;
    const speed = (l: [number, number][]): number => { const a = l[0]!, b = l[l.length - 1]!; return performance.now() - b[0] > 160 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]) * 1000; };
    el.addEventListener('pointerdown', (e) => {
      const t = e.target as Element;
      // A mouse on the words chooses them.
      if (!this.now || !e.isPrimary || e.button || t.closest('button') || (e.pointerType === 'mouse' && t.closest('p'))) return;
      g = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false, d: 0, l: [[performance.now(), e.clientY]] };
    });
    el.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id) return; const dy = e.clientY - g.y;
      if (!g.on) { if (Math.abs(dy) < SLOP || Math.abs(dy) < Math.abs(e.clientX - g.x)) return; g.on = true; g.y += Math.sign(dy) * SLOP; this.stop?.(); this.stop = null; this.moving = true; el.setPointerCapture(g.id); getSelection()?.removeAllRanges(); return; }
      g.l.push([performance.now(), e.clientY]); while (g.l.length > 2 && g.l[g.l.length - 1]![0] - g.l[0]![0] > 90) g.l.shift();
      g.d = dy; const more = this.now?.more; if (more && dy > 0) { if (this.h !== this.H) this.lay(this.H); more.pull(dy); return; } more?.pull(0);
      this.lay(Math.max(0, this.H + (dy > 0 ? rub(dy, 60) : dy)), this.s + (Math.min(.6, Math.abs(speed(g.l)) / 2600) - this.s) * .3);
    });
    for (const n of ['pointerup', 'pointercancel'] as const) el.addEventListener(n, () => {
      const o = g; g = null; if (!o?.on) return; pulled = true; setTimeout(() => { pulled = false; }, 60);
      if (this.now?.more) { const v = speed(o.l); if (n === 'pointerup' ? this.now.more.let(o.d, v) : (this.now.more.let(0, 0), false)) return; }
      if (n === 'pointerup' && this.now && !this.now.more && lifted(this.h - this.H, speed(o.l))) this.now.away('pulled'); else if (this.now) this.go(this.H, BACK);
    });
    el.addEventListener('click', (e) => { if (pulled) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
}
let one: Cloth | null = null;
export const cloth = (): Cloth => (one ??= new Cloth());

let tint = '#666', from = '';
const softs = new Map<string, HTMLCanvasElement>();
const SETTLED_MS = 700;
/** The work it hangs over: its picture gives the cloth its light. */
export function clothOver(cover: string | undefined, color?: string): void {
  if (color) tint = color; from = cover ?? '';
  if (!cover) { one?.light(null); return; }
  const held = softs.get(cover); if (held) { if (one) one.light(held); return; }
  if (!one) return;
  lightUp(cover);
}
function lightUp(cover: string): void {
  const img = new Image(); img.decoding = 'async';
  // Read once a turn has settled, and not at all for a work already gone past: reading pixels holds the screen.
  img.onload = () => { setTimeout(() => { if (from !== cover) return; try { const c = softOf(img, 8) as HTMLCanvasElement; softs.set(cover, c); if (softs.size > 8) softs.delete(softs.keys().next().value!); one?.light(c); } catch { /* a picture it may not read: the colour stays */ } }, SETTLED_MS); };
  img.src = cover;
}
/** Asked for as something is about to hang on it: pictures are read only then. */
export const clothLit = (): void => { cloth(); clothOver(from || undefined); };

/** The light of a work that came back: its picture softened, and the clearest colour in it; without one that can be read, the page's own colour. */
export async function lightOf(cover: string | undefined, color: string): Promise<Pick<Light, 'soft' | 'colour'>> {
  let soft: HTMLCanvasElement | null = null;
  if (cover) try { const img = new Image(); img.decoding = 'async'; img.src = cover; await img.decode(); soft = softOf(img, 8) as HTMLCanvasElement; return { soft, colour: vividOf(soft.getContext('2d')!.getImageData(0, 0, soft.width, soft.height).data) }; } catch { soft = null; }
  soft = document.createElement('canvas'); soft.width = soft.height = 1; const x = soft.getContext('2d')!; x.fillStyle = color; x.fillRect(0, 0, 1, 1);
  return { soft, colour: vividOf(x.getImageData(0, 0, 1, 1).data) };
}
