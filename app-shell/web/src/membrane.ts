import { fitOf, SPEED, LAMBDA, WIDEN, SHIFT, CORE, WAVE_FADE, durationOf } from './wave.js';
import { TEAR_MS, holeAt, pullOf, type Step } from './shield.js';

/*
 * The card's surface, drawn (owner 2026-12-20). One WebGL canvas, laid over the card only while something moves on it, draws
 * the card's own picture bent:
 * - the quick tap's ripple (wave.ts): the picture shifted along the water's slope, no rim and no shade;
 * - the slow press's pull (shield.ts): the membrane drawn in toward the finger, so the picture bends into it;
 * - the tear: a ragged hole at the fingertip that opens past the screen's edges, the membrane's pieces thrown outward and
 *   gone, while the work in Focus comes up from behind (App.tsx, the stage's data-torn).
 * A card with no picture is its colour. Where WebGL is missing, nothing is drawn and the card's own give and the beats stay.
 *
 * Over a card whose page plays in place (InPlace.tsx, owner 12-21: since #873 the ripple bent the poster under the page and
 * was not seen), the page's pixels cannot be read: the canvas lies over the page and draws the water's light and shade alone,
 * from the same slope, at the strength the 12-20 wave had (#758: a shade riding the crests), and the pull's dip and rim.
 * What the membrane does to such a page is done to the page itself (owner 12-23: a grey sheet lay over the work and went in
 * blots): the veil, a sheet of glass clear about the finger, softens the rest as it strains and is what the hole opens in;
 * the canvas draws the hole's lit edge and the threads that part along it; the page's own frame comes forward (shield.ts growOf).
 */

/** How much light a unit of the ripple's slope casts over a page that plays (the slope peaks near 0.35 at the finger: about 0.25). */
export const LIT = 0.7;

const VERT = `attribute vec2 aPos; varying vec2 vUv; void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

/** The fragment shader: wave.ts's shiftAt and shield.ts's pull and hole, per pixel. Its constants are wave.ts's. */
export const FRAG = `precision highp float;
uniform sampler2D uTex; uniform float uHasTex; uniform vec3 uTint;
uniform vec2 uSize; uniform vec4 uCard; uniform vec4 uFit; uniform vec2 uTap; uniform vec3 uSeed;
uniform float uRipple; uniform float uT; uniform float uReach; uniform float uLife;
uniform float uPull; uniform float uHole; uniform float uOpen; uniform float uFade; uniform float uOver;
varying vec2 vUv;
const float SPEED = ${SPEED.toFixed(1)}; const float LAMBDA = ${LAMBDA.toFixed(1)}; const float WIDEN = ${WIDEN.toFixed(2)};
const float SHIFT = ${SHIFT.toFixed(1)}; const float CORE = ${CORE.toFixed(1)}; const float FADE = ${WAVE_FADE.toFixed(1)};
const float LIT = ${LIT.toFixed(2)};
float wob(float a) { return 0.5 * sin(3.0 * a + uSeed.x) + 0.3 * sin(5.0 * a + uSeed.y) + 0.2 * sin(8.0 * a + uSeed.z); }
float shiftAt(float r) {
  if (uRipple < 0.5 || uT >= uLife) return 0.0;
  float x = r / max(1.0, uReach), front = SPEED * uT / 1000.0, mid = front - 1.5 * LAMBDA, w = 1.1 * LAMBDA;
  float k = (r - mid) / w, env = exp(-k * k) * (1.0 - smoothstep(front - 0.3 * LAMBDA, front, r));
  float fall = exp(-3.0 * pow(max(x, 0.0), 1.3)), lam = LAMBDA * (1.0 + WIDEN * clamp(x, 0.0, 1.0));
  float fade = 1.0 - smoothstep(uLife - FADE, uLife, uT);
  return SHIFT * fall * smoothstep(0.0, CORE, r) * env * cos(6.2831853 * (r - front) / lam) * fade;
}
void main() {
  vec2 px = vec2(vUv.x * uSize.x, (1.0 - vUv.y) * uSize.y);
  if (px.x < uCard.x || px.y < uCard.y || px.x > uCard.x + uCard.z || px.y > uCard.y + uCard.w) { gl_FragColor = vec4(0.0); return; }
  vec2 d = px - uTap; float r0 = length(d); vec2 dir = r0 > 0.001 ? d / r0 : vec2(0.0); float a = atan(d.y, d.x);
  float r = r0 * (1.0 + 0.035 * wob(a));
  if (uOver > 0.5) {
    // Over a page that plays: light where a crest faces the finger, shade where it falls away; the pull's dip and rim; the tear's veil.
    float lit = -LIT * (shiftAt(r + 1.5) - shiftAt(r - 1.5)) / 3.0;
    if (uPull > 0.0) {
      float R = 120.0 + 90.0 * uPull, v = r0 / (R * 0.55), w2 = (r0 - R * 0.9) / (R * 0.35);
      lit += -0.34 * uPull * exp(-v * v) + 0.14 * uPull * exp(-w2 * w2);
    }
    if (uHole > 0.0) {
      // The hole's edge: a thin line of light with a breath of shade outside it, so it is seen on a light page too; threads run
      // out ahead of it along the seams, and hang into it, thinner and shorter as it opens.
      float edge = uHole * (1.0 + 0.045 * wob(a + 1.7) + 0.006 * sin(23.0 * a + uSeed.x * 3.0) + 0.003 * sin(61.0 * a + uSeed.y));
      float e = r0 - edge, seams = 21.0 * (a / 6.2831853 + 0.5) + 1.4 * wob(a * 2.0), id = floor(seams);
      float far = fract(sin(id * 12.9898 + uSeed.z) * 43758.5453), off = abs(fract(seams) - 0.5) * 6.2831853 * r0 / 21.0;
      float ahead = (6.0 + 54.0 * far * far) * (1.0 - uOpen), hang = 12.0 * far * (1.0 - uOpen);
      float reach = e > 0.0 ? 1.0 - smoothstep(0.0, ahead, e) : 1.0 - smoothstep(0.0, hang, -e);
      float thread = (1.0 - smoothstep(0.0, 1.1, off)) * reach * reach;
      // The light lies along the edge as on a film: bright on one side, nearly nothing on the other.
      float lie = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(a + uSeed.x + 0.8 * wob(a)), 1.6);
      float line = exp(-e * e / 1.1), glow = e > 0.0 ? exp(-e / 22.0) : 0.0;
      float light = uFade * lie * clamp(0.6 * line + 0.13 * glow + 0.3 * thread, 0.0, 0.8), shade = uFade * (e > 0.0 ? 0.13 * exp(-e / 26.0) : 0.0);
      gl_FragColor = vec4(vec3(1.0, 0.985, 0.955) * light, light + shade * (1.0 - light));
      return;
    }
    float k = clamp(abs(lit), 0.0, 0.6);
    gl_FragColor = lit > 0.0 ? vec4(k, k, k, k) : vec4(0.0, 0.0, 0.0, k);
    return;
  }
  float sh = shiftAt(r);
  vec2 s = px - dir * sh;
  float light = 1.0 + 0.02 * sh / SHIFT;
  if (uPull > 0.0) {
    float R = 120.0 + 90.0 * uPull, u = r0 / R, v = r0 / (R * 0.55), w2 = (r0 - R * 0.9) / (R * 0.35);
    s += d * (0.42 * uPull * exp(-u * u));
    light *= 1.0 - 0.16 * uPull * exp(-v * v) + 0.06 * uPull * exp(-w2 * w2);
  }
  float alpha = 1.0;
  if (uHole > 0.0) {
    float edge = uHole * (1.0 + 0.045 * wob(a + 1.7) + 0.006 * sin(23.0 * a + uSeed.x * 3.0) + 0.003 * sin(61.0 * a + uSeed.y));
    if (r0 < edge) { gl_FragColor = vec4(0.0); return; }
    float near = 1.0 - smoothstep(0.0, 90.0, r0 - edge);
    s -= dir * near * (10.0 + 30.0 * uOpen);
    float seam = abs(fract(a * 7.0 / 6.2831853 + 0.15 * wob(a * 2.0)) - 0.5);
    light *= (1.0 - 0.35 * near * (1.0 - smoothstep(0.0, 0.06, seam))) * (1.0 - 0.25 * near);
    alpha = uFade * (1.0 - 0.5 * near * uOpen);
  }
  vec2 q = clamp(s - uCard.xy, vec2(0.0), uCard.zw);
  vec2 uv = (q - uFit.xy) / uFit.zw, off = abs(uv - 0.5);
  vec4 c = uHasTex > 0.5 && max(off.x, off.y) < 0.5005 ? texture2D(uTex, uv) : vec4(uTint, 1.0);
  gl_FragColor = vec4(c.rgb * light * alpha * c.a, alpha * c.a);
}`;

type GL = WebGLRenderingContext;
type Pic = { url: string; img: HTMLImageElement; ready: boolean };
let canvas: HTMLCanvasElement | null = null, gl: GL | null = null, prog: WebGLProgram | null = null, broken = false;
let tex: WebGLTexture | null = null, texOf = '';
const pics = new Map<string, Pic>();
const loc: Record<string, WebGLUniformLocation | null> = {};

/** The one canvas and its program, made once; null where WebGL is missing. */
function ready(): GL | null {
  if (gl || broken) return gl;
  try {
    canvas = document.createElement('canvas'); canvas.className = 'membrane'; canvas.setAttribute('aria-hidden', 'true');
    const g = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }) as GL | null;
    if (!g) throw new Error('no webgl');
    const sh = (type: number, src: string): WebGLShader => {
      const s = g.createShader(type)!; g.shaderSource(s, src); g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    const p = g.createProgram()!; g.attachShader(p, sh(g.VERTEX_SHADER, VERT)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('link');
    g.useProgram(p);
    const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
    const at = g.getAttribLocation(p, 'aPos'); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
    for (const n of ['uTex', 'uHasTex', 'uTint', 'uSize', 'uCard', 'uFit', 'uTap', 'uSeed', 'uRipple', 'uT', 'uReach', 'uLife', 'uPull', 'uHole', 'uOpen', 'uFade', 'uOver']) loc[n] = g.getUniformLocation(p, n);
    gl = g; prog = p;
    document.documentElement.dataset.membrane = 'on';
  } catch (e) {
    // A phone with no WebGL draws nothing; a shader that does not build is a fault, said where the release's play test reads it.
    document.documentElement.dataset.membrane = (e as Error).message === 'no webgl' ? 'none' : 'broken';
    broken = true; gl = null; canvas = null;
  }
  return gl;
}

const wholeIn = (el: HTMLElement): boolean => getComputedStyle(el).backgroundSize === 'contain';

/** The card's picture, or null for a card that is its colour. */
const urlOf = (el: HTMLElement): string | null => /url\(["']?([^"')]+)["']?\)/.exec(el.style.backgroundImage || getComputedStyle(el).backgroundImage)?.[1] ?? null;
/** Starts loading a card's picture, so a press finds it ready (the browser has it already: the card shows it). */
export function prime(el: HTMLElement): Pic | null {
  const url = urlOf(el); if (!url) return null;
  let p = pics.get(url);
  if (!p) {
    const img = new Image(); p = { url, img, ready: false }; pics.set(url, p);
    const q = p; img.onload = () => { q.ready = img.naturalWidth > 0; }; img.src = url;
    if (pics.size > 24) pics.delete(pics.keys().next().value!);
  }
  return p;
}
const tintOf = (el: HTMLElement): [number, number, number] => {
  const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [20, 20, 20];
  return [(m[0] ?? 20) / 255, (m[1] ?? 20) / 255, (m[2] ?? 20) / 255];
};

/** What one draw needs. Positions are in the canvas's CSS pixels. */
type Scene = {
  card: DOMRect | { x: number; y: number; width: number; height: number }; size: { w: number; h: number }; tap: { x: number; y: number };
  pic: Pic | null; whole: boolean; tint: [number, number, number]; seed: [number, number, number];
  ripple?: { t: number; reach: number; life: number }; pull?: number; hole?: { r: number; open: number; fade: number }; over?: boolean;
};
function draw(s: Scene): void {
  const g = gl, c = canvas; if (!g || !c || !prog) return;
  const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(s.size.w * dpr), H = Math.round(s.size.h * dpr);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  g.viewport(0, 0, W, H);
  const has = Boolean(s.pic?.ready);
  if (has && s.pic && texOf !== s.pic.url) {
    tex ??= g.createTexture(); g.bindTexture(g.TEXTURE_2D, tex);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    // A picture the canvas may not read is left to the card itself: nothing is drawn over it.
    try { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, s.pic.img); texOf = s.pic.url; } catch { texOf = ''; s.pic.ready = false; return; }
  }
  const cw = s.card.width, ch = s.card.height;
  const fit = has && s.pic ? fitOf(cw, ch, s.pic.img.naturalWidth, s.pic.img.naturalHeight, s.whole) : [0, 0, cw, ch];
  g.uniform1i(loc.uTex!, 0); g.uniform1f(loc.uHasTex!, has && texOf ? 1 : 0); g.uniform3f(loc.uTint!, ...s.tint);
  g.uniform2f(loc.uSize!, s.size.w, s.size.h); g.uniform4f(loc.uCard!, s.card.x, s.card.y, cw, ch); g.uniform4f(loc.uFit!, fit[0]!, fit[1]!, fit[2]!, fit[3]!);
  g.uniform2f(loc.uTap!, s.tap.x, s.tap.y); g.uniform3f(loc.uSeed!, ...s.seed);
  g.uniform1f(loc.uRipple!, s.ripple ? 1 : 0); g.uniform1f(loc.uT!, s.ripple?.t ?? 0); g.uniform1f(loc.uReach!, s.ripple?.reach ?? 1); g.uniform1f(loc.uLife!, s.ripple?.life ?? 1);
  g.uniform1f(loc.uOver!, s.over ? 1 : 0);
  g.uniform1f(loc.uPull!, s.pull ?? 0); g.uniform1f(loc.uHole!, s.hole?.r ?? 0); g.uniform1f(loc.uOpen!, s.hole?.open ?? 0); g.uniform1f(loc.uFade!, s.hole?.fade ?? 1);
  g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
}

/** On a wide stage a card's picture lies out of focus (styles.css): the canvas has no such picture to bend. */
const softIn = (el: HTMLElement): boolean => getComputedStyle(el, '::before').filter.startsWith('blur');
/** The card's slot when its page plays in place and is drawn, or its picture is out of focus: the canvas then lies over it, and draws light alone. */
const overOf = (el: HTMLElement): HTMLElement | null => (el.parentElement?.querySelector(':scope > .card-live[data-drawn]') || softIn(el) ? el.parentElement : null);

/** The veil: one sheet of glass over the screen, clear in a circle about the finger. It softens what lies under it, whoever drew it. */
let sheet: HTMLElement | null = null;
function veil(x: number, y: number, clear: number, feather: number, soft: number): void {
  if (!sheet) { sheet = document.createElement('i'); sheet.className = 'membrane-glass'; sheet.setAttribute('aria-hidden', 'true'); }
  const blur = `blur(${soft.toFixed(2)}px)`, hole = `radial-gradient(circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, transparent ${clear.toFixed(1)}px, #000 ${(clear + feather).toFixed(1)}px)`;
  sheet.style.setProperty('-webkit-backdrop-filter', blur); sheet.style.setProperty('backdrop-filter', blur);
  sheet.style.setProperty('-webkit-mask-image', hole); sheet.style.setProperty('mask-image', hole);
  // Under the hand button, which lights up as the press gets there (styles.css .held).
  if (!sheet.isConnected) (document.querySelector('.scene') ?? document.body).append(sheet);
}
/** How soft the veil makes what it covers, at the most, in pixels; how far out from the finger it is clear while it strains, and how gently that ends. */
const SOFT = 7, CLEAR = 40, FEATHER = 260;

/** What is drawing now: one at a time, a new one ends the last. */
let live: { stop: () => void } | null = null;
const seedOf = (): [number, number, number] => [Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28];
/** Lays the canvas over the card (or the whole screen for the tear), drawn only once the picture is there. */
function lay(on: HTMLElement | null): void {
  const c = canvas; if (!c) return;
  if (!on) { c.remove(); c.removeAttribute('data-screen'); return; }
  if (on === document.body) c.setAttribute('data-screen', ''); else c.removeAttribute('data-screen');
  if (c.parentElement !== on) on.append(c);
}

/** The quick tap's ripple on a card, from a point in it (card pixels). */
export function ripple(el: HTMLElement, x: number, y: number, reach: number): void {
  live?.stop();
  if (!ready()) return;
  const over = overOf(el), pic = over ? null : prime(el), tint = tintOf(el), whole = wholeIn(el), seed = seedOf(), life = durationOf(reach), t0 = performance.now();
  let frame = 0, on = true;
  const stop = (): void => { on = false; cancelAnimationFrame(frame); if (live === me) { live = null; lay(null); } };
  const me = { stop };
  live = me;
  const tick = (now: number): void => {
    if (!on) return;
    const t = now - t0;
    if (t >= life) { stop(); return; }
    if (!pic || pic.ready) {
      const w = el.offsetWidth, h = el.offsetHeight;
      lay(over ?? el);
      draw({ card: { x: 0, y: 0, width: w, height: h }, size: { w, h }, tap: { x, y }, pic, whole, tint, seed, ripple: { t, reach, life }, over: Boolean(over) });
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

/** A slow press on a card: its depth is set every frame; at the commit it tears and Focus comes up from behind. */
export type Hold = { depth: (p: number) => void; /** `way`: how the page that plays in the card comes forward. */ tear: (way?: Step[]) => void; drop: () => void };
export function hold(el: HTMLElement, x: number, y: number): Hold {
  const none: Hold = { depth: () => undefined, tear: () => undefined, drop: () => undefined };
  live?.stop();
  if (!ready()) return none;
  const over = overOf(el), pic = over ? null : prime(el), tint = tintOf(el), whole = wholeIn(el), seed = seedOf();
  let pull = 0, on = true, frame = 0;
  const stop = (): void => { on = false; cancelAnimationFrame(frame); if (live === me) { live = null; lay(null); sheet?.remove(); } };
  const me = { stop };
  live = me;
  /** Where the finger is on the screen, however far the card has sunk. */
  const fingerOf = (): { card: DOMRect; tap: { x: number; y: number } } => {
    const card = el.getBoundingClientRect(), k = card.width / (el.offsetWidth || card.width);
    return { card, tap: { x: card.x + x * k, y: card.y + y * k } };
  };
  return {
    depth: (p) => {
      if (!on) return;
      pull = pullOf(p);
      if (pull <= 0 || (pic && !pic.ready)) { lay(null); return; }
      // Inside the card, which sinks by a transform: its own unscaled box, so the canvas sinks with it.
      const w = el.offsetWidth, h = el.offsetHeight;
      lay(over ?? el);
      if (over) { const { tap } = fingerOf(); veil(tap.x, tap.y, CLEAR, FEATHER, SOFT * pull); }
      draw({ card: { x: 0, y: 0, width: w, height: h }, size: { w, h }, tap: { x, y }, pic, whole, tint, seed, pull, over: Boolean(over) });
    },
    tear: (way) => {
      if (!on || (pic && !pic.ready)) { stop(); return; }
      // The card at its place on the screen: the canvas leaves the card for the whole screen, over Focus as it comes up.
      const { card, tap } = fingerOf(), W = innerWidth, H = innerHeight;
      const reach = Math.max(Math.hypot(tap.x, tap.y), Math.hypot(W - tap.x, tap.y), Math.hypot(tap.x, H - tap.y), Math.hypot(W - tap.x, H - tap.y));
      const t0 = performance.now(), from = pull;
      // The page that plays is the one Focus goes on with (inplace.ts): it grows out of its card to the whole stage.
      const page = over?.querySelector<HTMLElement>(':scope > .card-live[data-drawn]');
      if (way) page?.animate(way, { duration: TEAR_MS, easing: 'cubic-bezier(.32, .72, 0, 1)' });
      lay(document.body);
      const tick = (now: number): void => {
        if (!on) return;
        const t = now - t0, u = Math.min(1, t / TEAR_MS);
        if (u >= 1) { stop(); return; }
        const r = holeAt(t, reach), fade = 1 - Math.max(0, (u - 0.35) / 0.65) ** 1.4;
        if (over) veil(tap.x, tap.y, r, 24 + FEATHER * (1 - u) * 0.3, SOFT * (1 - u * u));
        draw({ card: over ? { x: 0, y: 0, width: W, height: H } : card, size: { w: W, h: H }, tap, pic, whole, tint, seed, pull: from * (1 - u), hole: { r, open: u, fade }, over: Boolean(over) });
        frame = requestAnimationFrame(tick);
      };
      tick(t0);
    },
    drop: stop,
  };
}
