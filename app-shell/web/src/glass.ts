// @ts-nocheck
// The glass, as it was designed: one shader that bends a picture behind the lenses laid on it. Carried over whole, so it is not
// typed; the one change is that it draws nothing outside the glass, for the work under it to show.
export const GL = { z: 0, q: 1 };
const LENSES = 7, VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }';
export const FRAG = `precision highp float;
uniform sampler2D T, B, S, X; uniform vec2 R, F, FS, FX; uniform vec2 FI; uniform float D, K, M, A, Y, W, E, U, J, Z, N, DM, r0;
uniform vec4 L[${LENSES}], Q[${LENSES}], P, G, V, B1, I1, H, SG; uniform vec2 PU, FO; uniform vec3 NX; uniform vec3 B2, C, O;
float box(vec2 p, vec4 l, float r) { vec2 q = abs(p - l.xy) - l.zw + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float field(vec2 p) { float d = 1e4; for (int i = 0; i < ${LENSES}; i++) if (Q[i].y > .01) d = melt(d, box(p, vec4(L[i].xy, L[i].zw * Q[i].y), Q[i].x * Q[i].y), K); return d; }
vec3 veil(vec3 o) { vec3 v = mix(vec3(dot(o, vec3(.3, .59, .11))), o, 1.7); return mix(v * .38, mix(v, vec3(1.), .88), W); }
/* The edge of the card is the frame of a skin: its sides may come after its corners. */
float rim(vec2 p, vec4 g, float r) { vec2 q = p - g.xy, e = clamp(q / g.zw, -1., 1.); return box(p, vec4(g.xy, g.zw + vec2(mix(SG.x, SG.y, step(0., q.x)) * (1. - e.y * e.y), mix(SG.z, SG.w, step(0., q.y)) * (1. - e.x * e.x))), r); }
/* The skin gives round the finger alone and comes along with it; the frame holds it, so the rest of the picture stays as it is. */
float give(vec2 p) { vec2 q = p - H.xy; return exp(-dot(q, q) / (H.w * H.w)) * smoothstep(0., .4 * H.w, -box(p, vec4(G.xy + G.zw * .5, G.zw * .5), r0)); }
vec2 drawn(vec2 p) { return H.w > 0. ? p + ((p - H.xy) * H.z * .36 - PU) * give(p) : p; }
/* While one work is turned to the next, both stand edge to edge and go by together: NX is how far, and whether there is one beside it. */
vec3 shown(vec2 u, float soft) {
  float y = u.y; if (NX.x != 0.) { y -= NX.x / G.w; if (y < 0. || y > 1.) { if (NX.y < .5) return O; vec2 v = (vec2(u.x, fract(y)) - .5) * FX + .5; if (soft < .05) return texture2D(X, v).rgb; vec3 s = vec3(0.); for (int i = 0; i < 49; i++) s += texture2D(X, v + (vec2(mod(float(i), 7.), floor(float(i) / 7.)) - 3.) * .0055 * soft).rgb; return s / 49.; } }
  vec2 v = (vec2(u.x, y) - .5) * F + .5 + FO; return mix(texture2D(T, v).rgb, texture2D(B, v).rgb, soft);
}
float card(vec2 p) { return smoothstep(.6, -.6, rim(p, vec4(G.xy + G.zw * .5, G.zw * .5), r0)); }
vec3 ground(vec2 p, float soft) {
  vec4 g = vec4(G.xy + G.zw * .5, G.zw * .5); float c = rim(p, g, r0); p = drawn(p);
  vec3 s = texture2D(S, (p / R - .5) * FS + .5).rgb; s = mix(O, mix(veil(s), s * .5, NX.z), U);
  s *= 1. - mix(.34, .16, W) * exp(-max(box(p - vec2(0., 14.), g, r0), 0.) / 26.);
  float t = .98 * smoothstep(A, Y, p.y / R.y);
  if (c < 1.) {
    float m = M; vec2 e = (p - g.xy) / G.zw, q = p - (p - g.xy) * m * .16 * N * dot(e, e);
    vec3 o = shown((q - g.xy) / G.zw + .5, max(soft, m * .8));
    if (V.z > 0.) { float w = length(p - V.xy) - V.z; vec2 z = p; if (w < 0.) z += normalize(p - V.xy + 1e-4) * 30. * N * exp(w / 14.); o = mix(o, texture2D(X, (z - g.xy) / G.zw * FX + .5).rgb, smoothstep(.8, -.8, w)); o += .5 * exp(-abs(w) / 1.6) * V.w; }
    o = mix(o, veil(o), m);
    return mix(mix(s, C, t), mix(o, C, t * J), smoothstep(.6, -.6, c));
  }
  return mix(s, C, t);
}
/* A thin rim of glass goes with the edge of the card while it moves. */
float edge(vec2 p) { return rim(p, B1, B2.x); }
/* The colour of the work, and the one beside it, as light through a thick edge parts. */
vec3 hue(vec2 p) { return mix(mix(C, C.gbr, .5 + .5 * sin((p.x - p.y) * .008)), vec3(1.), .4); }
vec3 inner(vec2 p, float soft) { vec2 u = (p - I1.xy - I1.zw * .5) / I1.zw * FI + .5 + FO; return mix(texture2D(T, u).rgb, texture2D(B, u).rgb, soft); }
vec3 world(vec2 p, float soft) { return B2.z > 0. && edge(p) < 0. ? inner(p, soft) : ground(p, soft); }
vec4 wave(vec2 p) {
  vec2 e = vec2(1., 0.), n = normalize(vec2(edge(p + e.xy) - edge(p - e.xy), edge(p + e.yx) - edge(p - e.yx)) + 1e-5); vec3 g = hue(p); float b = edge(p), l = dot(n, normalize(vec2(-.5, -.86))), s = B2.z;
  if (b < 0.) {
    float u = 1. - clamp(-b / B2.y, 0., 1.), sl = u * u / max(sqrt(max(1. - u * u, 0.)), .3); vec2 f = -n * sl * B2.y * .4 * s; float w = u * .35 * s;
    vec3 o = vec3(inner(p + f * .9, w).r, inner(p + f, w).g, inner(p + f * 1.12, w).b);
    o = mix(o, g, s * .62 * u * u); o += s * .34 * smoothstep(5., 0., abs(b + 2.));
    return vec4(o, 1.);
  }
  float q = exp(-b / (B2.y * .8 + 6.)); vec2 z = p + n * min(64., B2.y * .5) * s * q; float k = max(U, card(z)), dark = .1 * s * q, lit = .6 * s * exp(-b / (B2.y * .3 + 2.));
  vec3 o = k > 0. ? ground(z, .8 * q * s) : vec3(0.);
  return vec4(o * k * (1. - dark) * (1. - lit) + g * lit, max(k + (1. - k) * dark, lit));
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, R.y * D - gl_FragCoord.y) / D; float d = field(p), c = 1. - DM;
  /* Clear where no glass stands: the work itself shows through. */
  vec4 o = vec4(0.);
  /* Pushed in, the skin has a lit side and a side in its own shade: that is what makes it a thing and not a picture. */
  if (H.w > 0.) { vec2 q = (p - H.xy) / H.w; float w = give(p), l = dot(q, vec2(.5, .86)), z = clamp(H.z, -1., 1.1); o.rgb = clamp(o.rgb + o.a * w * z * (max(l, 0.) * .36 + min(l, 0.) * .32 - .06), 0., 1.); float d = length(q), a = max(dot(q / max(d, 1e-3), vec2(.5, .86)), 0.); o.rgb += o.a * abs(z) * smoothstep(.34, 0., abs(d - 1.02)) * (.02 + .18 * a * a) * min(1., w * 4.); }
  /* It lies on the picture: one faint shadow, and no height. */
  if (d < 40.) o.a = c * step(-1., d) * .09 * exp(-max(field(p - vec2(0., 3.)), 0.) / 9.);
  if (d < 1.) {
    vec2 e = vec2(1., 0.), n = normalize(vec2(field(p + e.xy) - field(p - e.xy), field(p + e.yx) - field(p - e.yx)) + 1e-5);
    float u = 1. - clamp(-d / E, 0., 1.), sl = u * u / max(sqrt(max(1. - u * u, 0.)), .24), l = dot(n, normalize(vec2(-.5, -.86)));
    vec2 f = -n * sl * E * .46 * (1. - .7 * Z) * N, g = P.z > 0. ? (P.xy - p) * .22 * N * P.z * exp(-dot(p - P.xy, p - P.xy) / 2600.) : vec2(0.);
    float soft = mix(mix(.8, .3 * (1. - u * u), N), 1., Z);
    vec3 x = vec3(world(p + f * .94 + g, soft).r, world(p + f + g, soft).g, world(p + f * 1.07 + g, soft).b);
    x = mix(x, vec3(1.), mix(.09, .24, W)); x = mix(x, x * 1.06, .5); x = mix(x, mix(vec3(.12, .12, .13), vec3(1.), W), Z * .86);
    /* One skin: a single hair of light, a little brighter where the light comes from. */
    x += smoothstep(1.1, 0., abs(d + .6)) * (.16 + .22 * max(l, 0.) + .08 * max(-l, 0.));
    if (P.z > 0.) x += .24 * P.z * exp(-dot(p - P.xy, p - P.xy) / 1500.);
    o = mix(o, vec4(x, 1.), smoothstep(.7, -.7, d) * c);
  }
  gl_FragColor = o;
}`;
/** Each place of a line becomes the middle of the `q` before it and after it, the line's ends going on; one running sum a line, for the phone does it as a work opens. */
export function softened(from: Float32Array, to: Float32Array, len: number, lines: number, on: number, next: number, q: number): void {
  for (let l = 0; l < lines; l++) for (let k = 0; k < 3; k++) {
    const at = l * next + k, last = at + (len - 1) * on; let v = from[at]! * (q + 1);
    for (let r = 1; r <= q; r++) v += from[Math.min(last, at + r * on)]!;
    for (let i = 0; i < len; i++) { to[at + i * on] = v / (2 * q + 1); v += from[Math.min(last, at + (i + q + 1) * on)]! - from[Math.max(at, at + (i - q) * on)]!; }
  }
}
/** A soft copy of the picture, once: what stands behind the middle of the glass, and round a framed work. */
export function softOf(img, n = 3) {
  const w = 72, h = Math.round(w * img.height / img.width), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), a = d.data; let s = Float32Array.from(a); const q = n > 5 ? 5 : 2;
  let t = new Float32Array(s.length);
  for (let m = 0; m < n; m++) for (const [len, lines, on, next] of [[w, h, 4, w * 4], [h, w, w * 4, 4]]) { softened(s, t, len, lines, on, next, q); [s, t] = [t, s]; }
  for (let i = 0; i < a.length; i++) a[i] = i % 4 === 3 ? 255 : s[i];
  x.putImageData(d, 0, 0); return c;
}
const cover = (img, w, h) => { const a = img.width / img.height, b = w / h; return a > b ? [b / a, 1] : [1, a / b]; };
export class Lens {
  [key: string]: any;
  constructor(canvas) {
    this.c = canvas; this.lenses = []; this.v = { M: 0, A: 1, Y: 1.4, K: 10, E: 16, U: 1, J: 1, Z: 0, DM: 0, /* bends what is behind: a still picture can be bent, a work that plays cannot */ N: 1 }; this.wave = null; /* where the skin is pressed: x, y, how deep, how far it is pulled, how wide it gives; how far each side of the card lags */ this.dent = null; this.sag = null; this.off = [0, 0]; this.turn = [0, 0]; this.own = 0; this.fit = null; this.over = [0, 0, 0, 0]; this.press = [0, 0, 0]; this.tint = [0, 0, 0]; this.floor = [0, 0, 0]; this.light = 1; this.card = null; this.r0 = 0;
    const g = this.g = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true }); if (!g) return;
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(o)); return o; };
    const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VERT)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(p); g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const a = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    const at = {}; this.u = (n) => (at[n] ??= g.getUniformLocation(p, n)); this.t = [0, 1, 2, 3].map(() => g.createTexture());
  }
  load(i, s) { const g = this.g; if (!g) return; g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, this.t[i]); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, s); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); }
  picture(img) { this.img = img; this.soft = img.soft3 ??= softOf(img); this.wide = img.soft8 ??= softOf(img, 8); this.load(0, img); this.load(1, this.soft); this.load(2, this.wide); if (!this.was) this.before(img); }
  /** The picture that stood beside this one is the one on the screen now, and this one stands beside it. */
  swap(img) { const t = this.t, g = this.g; [t[0], t[3]] = [t[3], t[0]]; if (g) for (const i of [0, 3]) { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t[i]); } this.was = this.img; this.img = img; this.soft = img.soft3 ??= softOf(img); this.wide = img.soft8 ??= softOf(img, 8); this.load(1, this.soft); this.load(2, this.wide); }
  /** The picture that shows through while it is held: how the work was before. */
  before(img) { this.was = img; this.load(3, img); }
  /** The picture alone, as it lies in its place: enough for a skin over it. */
  bare(img, fit, off) { this.img = this.was = img; this.fit = fit; this.off = off; this.card = null; this.load(0, img); }
  /** How light it is there, 0 to 1: a mark on the glass turns dark or light by it. */
  lightAt(x, y) {
    const w = this.c.clientWidth || 1, h = this.c.clientHeight || 1, g = this.card ?? [0, 0, w, h], inside = x > g[0] && x < g[0] + g[2] && y > g[1] && y < g[1] + g[3], s = inside ? this.soft : this.wide, b = inside ? g : [0, 0, w, h], f = cover(this.img, b[2], b[3]);
    const u = ((x - b[0]) / b[2] - .5) * f[0] + .5, v = ((y - b[1]) / b[3] - .5) * f[1] + .5, d = s.getContext('2d').getImageData(Math.floor(Math.min(.99, Math.max(0, u)) * s.width), Math.floor(Math.min(.99, Math.max(0, v)) * s.height), 1, 1).data, l = (d[0] * .3 + d[1] * .59 + d[2] * .11) / 255;
    return inside ? l : this.light ? .88 + .12 * l : l * .38;
  }
  draw() {
    const g = this.g, w = this.c.clientWidth, h = this.c.clientHeight; if (!g || !this.img || !w) return; const D = Math.min(2, devicePixelRatio || 1) * (this.dense || 1);
    if (this.c.width !== Math.round(w * D) || this.c.height !== Math.round(h * D)) { this.c.width = Math.round(w * D); this.c.height = Math.round(h * D); }
    g.viewport(0, 0, this.c.width, this.c.height); const u = this.u, l = [], q = [], c = this.card ?? [0, 0, w, h];
    for (let i = 0; i < LENSES; i++) { const o = this.lenses[i]; if (o) { l.push(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, o.h / 2); q.push(o.r ?? Math.min(o.w, o.h, 76) / 2, Math.max(0, o.on ?? 1), 0, 0); } else { l.push(0, 0, 0, 0); q.push(0, 0, 0, 0); } }
    ['T', 'B', 'S', 'X'].forEach((n, i) => g.uniform1i(u(n), i)); g.uniform2f(u('R'), w, h); g.uniform2f(u('F'), ...(this.fit ?? cover(this.img, c[2], c[3]))); g.uniform2f(u('FO'), ...this.off); g.uniform3f(u('NX'), ...this.turn, this.own); g.uniform2f(u('FS'), ...cover(this.img, w, h)); g.uniform2f(u('FX'), ...cover(this.was, c[2], c[3])); g.uniform1f(u('D'), D); g.uniform1f(u('W'), this.light); g.uniform1f(u('r0'), this.r0);
    this.v.Z = GL.z; for (const k in this.v) g.uniform1f(u(k), this.v[k]);
    g.uniform4fv(u('L'), l); g.uniform4fv(u('Q'), q); g.uniform4f(u('G'), ...c); g.uniform4f(u('V'), ...this.over); { const q = this.wave, b = q?.b ?? [0, 0, 1, 1], i = q?.i ?? [0, 0, 1, 1]; g.uniform4f(u('B1'), b[0] + b[2] / 2, b[1] + b[3] / 2, b[2] / 2, b[3] / 2); g.uniform3f(u('B2'), q?.r ?? 0, q?.band ?? 1, q?.s ?? 0); { const t = this.dent ?? [0, 0, 0, 0, 0, 0]; g.uniform4f(u('H'), t[0], t[1], t[2], t[5]); g.uniform2f(u('PU'), t[3], t[4]); } g.uniform4f(u('SG'), ...(this.sag ?? [0, 0, 0, 0])); g.uniform4f(u('I1'), ...i); g.uniform2f(u('FI'), ...cover(this.img, i[2], i[3])); } g.uniform4f(u('P'), ...this.press, 0); g.uniform3f(u('C'), ...this.tint); g.uniform3f(u('O'), ...this.floor);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
