import { Color, DataTexture, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Quaternion, RepeatWrapping, RGBAFormat, Vector3, Euler } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stdMat } from '../render.js';
import { fx, player, quality, scene, snd, panOf, world } from '../game.js';

/** Foam: laid on the ground it stands as a wall for a while; on them it sets hard; on a wound it holds. */
const { abs, cos, exp, floor, hypot, max, min, PI, random: rand, sin, sqrt } = Math;
const range = (a, b) => a + (b - a) * rand(), clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const CELL = 1.05;
const MOST = 90, LAST = 46;
let cells = new Map(), mesh, uSelf = { value: 0.04 }, uPale = { value: 1 };
export const walls = () => list;
let list = [];
const key = (x, z) => floor(x / CELL) * 4096 + floor(z / CELL);

/** a sheet of bubbles, seamless: how each one bulges (rg), how high it stands (b), which one it is (a) */
function bubbles(n = 256, g = 20) {
  const d = new Uint8Array(n * n * 4), pt = [];
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < g * g; i++) pt.push([r(), r(), 0.5 + 0.62 * r() * r() + 0.12, r()]);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / n) * g, v = (y / n) * g, cu = floor(u), cv = floor(v);
      let best = 9, bx = 0, by = 0, id = 0;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const p = pt[((cv + j + g) % g) * g + ((cu + i + g) % g)], dx = u - (cu + i + 0.2 + 0.6 * p[0]), dy = v - (cv + j + 0.2 + 0.6 * p[1]), q = hypot(dx, dy) / p[2];
          if (q < best) (best = q), (bx = dx / p[2]), (by = dy / p[2]), (id = p[3]);
        }
      const k = (y * n + x) * 4;
      d[k] = 127.5 + 127 * clamp(bx, -1, 1);
      d[k + 1] = 127.5 + 127 * clamp(by, -1, 1);
      d[k + 2] = 255 * sqrt(max(0, 1 - min(1, best * best)));
      d[k + 3] = 255 * id;
    }
  const t = new DataTexture(d, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
/** a heap: a few swells run together, broad at the foot */
function heap() {
  const v = new Vector3(), parts = [];
  for (const [x, y, z, r] of [[0, 0.42, 0, 0.62], [0.42, 0.24, 0.16, 0.44], [-0.36, 0.26, 0.3, 0.46], [-0.2, 0.2, -0.44, 0.44], [0.3, 0.3, -0.34, 0.42], [0.1, 0.8, 0.06, 0.34], [-0.34, 0.62, -0.08, 0.3]]) {
    const g = new IcosahedronGeometry(1, 3), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 1 + 0.1 * sin(v.x * 5 + x * 9) * cos(v.y * 6 + y * 7) + 0.06 * sin(v.z * 11 + v.x * 7 + r * 20);
      p.setXYZ(i, x + v.x * r * k, max(-0.05, y + v.y * r * k * 0.92), z + v.z * r * k);
    }
    parts.push(g);
  }
  return mergeGeometries(parts);
}
export const foamMat = (o = {}) =>
  stdMat({ roughness: 1, ...o }, {
    key: 'foam',
    uniforms: { tB: { value: foamMat.t || (foamMat.t = bubbles()) }, uSelf, uPale },
    vPars: 'varying vec3 vWN;',
    vEnd: 'vec3 wn=normal;\n#ifdef USE_INSTANCING\n wn=mat3(instanceMatrix)*wn;\n#endif\n vWN=normalize(mat3(modelMatrix)*wn);',
    fPars: 'varying vec3 vWN; uniform sampler2D tB; uniform float uSelf,uPale; vec3 gN; float gH; vec4 tri(vec3 p,vec3 w,out vec3 n){ vec4 x=texture2D(tB,p.zy),y=texture2D(tB,p.xz),z=texture2D(tB,p.xy); n=vec3(0.,(x.y*2.-1.),(x.x*2.-1.))*w.x+vec3((y.x*2.-1.),0.,(y.y*2.-1.))*w.y+vec3((z.x*2.-1.),(z.y*2.-1.),0.)*w.z; return x*w.x+y*w.y+z*w.z; }',
    map: '{ vec3 N=normalize(vWN),w=pow(abs(N),vec3(5.)); w/=w.x+w.y+w.z; vec3 n1,n2; vec4 a=tri(vWP*.62,w,n1),b=tri(vWP*1.9+.37,w,n2); float far=smoothstep(4.,16.,distance(vWP,cameraPosition)); gH=mix(a.b*.6+b.b*.4,.72,far*.7); gN=normalize(N+(n1*.75+n2*.55)*(1.-far*.6)); diffuseColor.rgb=vec3(.70,.80,.765)*uPale*mix(.42,1.08,gH)*(.93+.14*a.a); diffuseColor.rgb*=mix(.55,1.,smoothstep(-.05,.45,N.y*.5+.5)); }\n#ifdef USE_INSTANCING_COLOR\n diffuseColor.rgb*=vColor;\n#endif\n',
    normal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
    rough: 'float roughnessFactor=mix(.78,.34,gH);',
    // light goes into it and comes out again a little further on
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.55,1.,.85)*uSelf*(.35+.65*gH);',
    out: '{ float f=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.5); outgoingLight+=diffuseColor.rgb*uFogA*f*1.4; }',
  });
export function bootFoam() {
  mesh = new InstancedMesh(heap(), foamMat(), 240);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.setColorAt(0, new Color(1, 1, 1));
  // the tint is multiplied in by the map stage above
  mesh.material.vertexColors = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
}
/** how much it shines by itself, and how white it is (under one's own lamp it would burn out) */
export const foamGlow = (k, pale = 1) => ((uSelf.value = k), (uPale.value = pale));
export function clearFoam() {
  for (const c of list) drop(c);
  cells.clear();
  list = [];
}
const circle = (c) => {
  const r = 0.34 + 0.34 * min(1.3, c.v), want = c.v > 0.32;
  if (want && !c.c) world.circles.push((c.c = [c.x, c.z, r, 1]));
  if (!want && c.c) drop(c);
  if (c.c) { c.c[2] = r; c.c[3] = c.v < 0.75 ? 1 : 0; }
};
function drop(c) {
  const i = world && c.c ? world.circles.indexOf(c.c) : -1;
  if (i >= 0) world.circles.splice(i, 1);
  c.c = null;
}
/** foam put down at a place: a cell takes what it can and the rest runs on to the next */
export function lay(x, z, v, o = {}) {
  if (hypot(x - player.p.x, z - player.p.z) < 1.15) {
    // never round one's own feet
    const a = -player.yaw - PI / 2, d = 1.5;
    x = player.p.x + cos(a) * d;
    z = player.p.z + sin(a) * d;
  }
  const k = key(x, z);
  let c = cells.get(k);
  if (!c) {
    if (list.length >= MOST) burst(list[0], 1);
    c = { x: (floor(x / CELL) + 0.5) * CELL + range(-0.2, 0.2), z: (floor(z / CELL) + 0.5) * CELL + range(-0.2, 0.2), v: 0, s: 0, age: 0, hp: 0, a: range(0, 6.28), w: range(0.9, 1.12), kind: 'foam', lure: 1, down: 0, r: 0.5, chew, keep: o.keep };
    c.y = world.ground(c.x, c.z);
    cells.set(k, c);
    list.push(c);
  }
  const take = min(v, 1.55 - c.v);
  c.v += take;
  c.hp = min(170, c.hp + take * 130 * (player.up.cold ? 1.4 : 1));
  c.age = min(c.age, 4);
  if (o.keep) c.keep = 1;
  circle(c);
  if (v - take > 0.01 && !o.end) { const a = range(0, 6.28); lay(c.x + cos(a) * CELL, c.z + sin(a) * CELL, v - take, { ...o, end: 1 }); }
  return c;
}
function chew(n) {
  // a mouthful at a time
  this.hp -= n;
  this.fl = 1;
  flecks(this.x, this.y + 0.6, this.z, 5);
  const p = panOf(this.x, this.z);
  if (rand() < 0.5) snd.n({ type: 'bandpass', f: 900, f2: 300, d: 0.1, g: 0.16 * p.k, p: p.p });
  if (this.hp <= 0) burst(this);
}
export function burst(c, quiet) {
  const i = list.indexOf(c);
  if (i < 0) return;
  list.splice(i, 1);
  for (const [k, v] of cells) if (v === c) cells.delete(k);
  drop(c);
  c.down = 1;
  if (!quiet) flecks(c.x, c.y + 0.7, c.z, 16, 3);
}
export function flecks(x, y, z, n, v = 2) {
  for (let i = 0; i < n * quality.part + 1; i++) fx.p({ x: x + range(-0.3, 0.3), y: y + range(-0.3, 0.3), z: z + range(-0.3, 0.3), vx: range(-v, v), vy: range(0.3, v * 1.2), vz: range(-v, v), size: range(0.06, 0.2), grow: 0.5, life: range(0.4, 0.9), cell: (rand() * 4) | 0, col: [0.8, 0.95, 0.9], a: 0.7, g: 8, drag: 1 });
}
export const wallAt = (x, z, r) => list.some((c) => c.v > 0.4 && hypot(c.x - x, c.z - z) < r);
export const amount = (x, z, r) => list.reduce((n, c) => n + (hypot(c.x - x, c.z - z) < r ? min(1.2, c.v) : 0), 0);
export function stepFoam(dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const c = list[i];
    c.age += dt;
    c.fl = max(0, (c.fl || 0) - dt * 6);
    c.s += (c.v - c.s) * min(1, dt * 7);
    c.r = 0.3 + 0.3 * min(1.3, c.v);
    if (!c.keep && c.age > LAST) { c.v -= dt * 0.35; circle(c); if (c.v <= 0.02) burst(c, 1); }
  }
}
const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3(), C = new Color();
let n = 0;
/** a lump anywhere: on a wound, on one of them, over a hole */
export function lump(x, y, z, sx, sy, sz, a = 0, tint = 1, red = 0) {
  if (n >= 240) return;
  M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, a, 0)), S.set(sx, sy, sz));
  mesh.setMatrixAt(n, M);
  mesh.setColorAt(n++, C.setRGB(tint, tint * (1 - red * 0.55), tint * (1 - red * 0.6)));
}
export const lumpAt = (m, tint = 1) => { if (n < 240) { mesh.setMatrixAt(n, m); mesh.setColorAt(n++, C.setRGB(tint, tint, tint)); } };
export function beginFoam() {
  n = 0;
  for (const c of list) {
    const r = (0.42 + 0.36 * min(1.4, c.s)) * c.w, old = clamp((c.age - 20) / 26), j = c.fl * 0.04 * sin(c.age * 60);
    lump(c.x + j, c.y - 0.04, c.z, r, 0.3 + 0.95 * c.s, r, c.a, 1 - 0.16 * old - (c.hp < 50 ? 0.12 : 0));
  }
}
export function endFoam() {
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
}
