// Chapter 1's ground: a valley that is being eaten. Nothing in it is laid out by a sine or a fixed step,
// so no two stretches of ridge read as the same one; the flesh on the floor beats, gives under a boot and lights up.
import {
  BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, LinearFilter, Mesh, Object3D,
  Points, RGBAFormat, RepeatWrapping, ShaderMaterial, UnsignedByteType, Vector3, Vector4, AdditiveBlending,
} from 'three';
import { stdMat, U, FOG_GLSL } from './render.js';
import { loadBin, plainGeo } from './crowd.js';
import { addSky, addSun, boneGeo, loadCN, loadCNO, setFog } from './world.js';

const { sin, cos, abs, min, max, PI, exp, floor, hypot, sqrt } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// value noise over a hashed lattice: no period inside the valley
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const vn = (x, y = 0) => {
  const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
const fbm = (x, y, o = 4) => { let a = 0.5, s = 0, n = 0; for (let k = 0; k < o; k++) { s += a * vn(x + k * 17.3, y - k * 9.1); n += a; a *= 0.5; x *= 2.03; y *= 2.03; } return s / n; };
const ridged = (x, y, o = 4) => { let a = 0.5, s = 0, n = 0; for (let k = 0; k < o; k++) { const v = 1 - abs(vn(x + k * 11.7, y + k * 5.3) * 2 - 1); s += a * v * v; n += a; a *= 0.5; x *= 2.1; y *= 2.1; } return s / n; };

// how far the open floor reaches to either side, by z
const WIDE = [[90, 44], [0, 42], [-60, 38], [-108, 40], [-140, 44], [-184, 26], [-197, 10], [-210, 21], [-315, 21], [-350, 40], [-440, 36], [-490, 62], [-700, 66]];
const half = (z) => { for (let e = 1; e < WIDE.length; e++) if (z >= WIDE[e][0]) { const [a, s] = WIDE[e - 1], [r, o] = WIDE[e]; return mix(o, s, smooth(r, a, min(a, z))); } return 66; };
const cx = (z) => sin(z * 0.013) * 9 + sin(z * 0.031 + 1) * 4;

export const GATE = -197;
// acid stands in these: x off the middle of the valley, z, radius
const POOLS = [[-17, -52, 3.4], [21, -98, 4.6], [-25, -116, 3.8], [9, -148, 3.2], [-9, -236, 3.6], [11, -282, 4.2], [-22, -366, 5], [26, -412, 4.4], [-30, -520, 7], [24, -575, 6]];

function wall(side, z) {
  const k = side > 0 ? 40 : 0;
  const gully = smooth(0.66, 0.8, vn(z / 31 + k * 3, 7));
  return {
    at: half(z) + (vn(z / 19 + k, 1) - 0.5) * 9 + (vn(z / 6.3 + k, 2) - 0.5) * 3.6,
    h: (13 + 46 * vn(z / 63 + k, 3) ** 1.6 + 13 * vn(z / 21 + k, 4)) * (1 - 0.72 * gully) * (1 - 0.45 * smooth(-440, -500, z)),
    w: 6 + 17 * vn(z / 37 + k, 5) + 16 * gully,
  };
}

function height(x, z) {
  const c = cx(z), side = x > c ? 1 : -1, d = abs(x - c), W = wall(side, z);
  // the floor rolls: crests the first of them can stand on, dips the rest come up out of
  let floorH = (fbm(x / 36, z / 36, 3) - 0.5) * 5.2 + (fbm(x / 9, z / 9, 3) - 0.5) * 1.2;
  floorH += 7.5 * exp(-(((z + 132) / 23) ** 2)) + 3.2 * exp(-(((z + 58) / 15) ** 2)) + 6 * exp(-(((z + 385) / 24) ** 2)) - 7 * smooth(-455, -515, z);
  floorH += 4.6 * smooth(0.45, 1, d / W.at) * vn(z / 27 + side * 9, x / 40);
  // where the ship sets down it is flat
  const pad = smooth(30, 14, abs(z - 44)) * smooth(40, 24, d);
  floorH = mix(floorH, 0, pad);
  for (const [px, pz, r] of POOLS) { const q = hypot(x - cx(pz) - px, z - pz) / r; if (q < 1.8) floorH -= 0.75 * smooth(1.8, 0.7, q); }
  let t = clamp((d - W.at) / W.w);
  if (t <= 0) return floorH;
  // shelves: rock breaks in steps, not in one slope
  const n = 2 + floor(vn(z / 44 + side * 5, 8) * 3), f = t * n + (vn(x / 13, z / 13) - 0.5) * 0.7, step = clamp((floor(f) + smooth(0.05, 0.42, f - floor(f))) / n);
  t = mix(smooth(0, 1, t), step, 0.62);
  const crag = (fbm(x / 7.5, z / 7.5, 3) - 0.5) * 6.5 * smooth(0, 0.3, t);
  const back = smooth(W.at + W.w * 0.7, W.at + W.w + 46, d) * ridged(x / 52, z / 52, 4) * 34;
  return floorH + W.h * t + crag + back;
}

/** Where the flesh has spread: 0 clean ash, 1 flesh. */
function creepAt(x, z) {
  const c = cx(z);
  let k = 0.62 * smooth(-18, -120, z) - 0.34 * smooth(-322, -345, z) + 0.36 * smooth(-392, -470, z);
  if (z > -40) k -= 0.2;
  let v = k + (fbm(x / 21, z / 21, 3) - 0.5) * 1.5 + (vn(x / 6, z / 6) - 0.5) * 0.3 + 0.12;
  for (const [ex, ez, r] of SPOTS) { const d = hypot(x - ex, z - ez) / r; if (d < 1.6) v = max(v, 1.25 * smooth(1.6, 0.35, d) + (vn(x / 2.3, z / 2.3) - 0.5) * 0.35); }
  return v * smooth(34, 10, z) * mix(1, 0.4, smooth(half(z) + 6, half(z) + 26, abs(x - c)));
}
// eggs, chimneys and nests stand on flesh they brought with them: x, z, reach
const SPOTS = [];

const TERR_PARS = `varying vec3 vWN; varying float vC; uniform sampler2D sc,sn,cc,cn,tc,tn,fc,fn,nz,tM; uniform vec4 uFoot[6]; vec3 gN; float gS=.6,gR,gC,gP,gV,gB;
float beat(vec2 u){ float d=length(u-vec2(-6.,-300.)); float p=fract(uTime*.42-d*.0115); return exp(-p*7.)+.55*exp(-fract(p-.17)*9.)*step(.17,p); }`;
const TERR_MAP = `{ vec3 N=normalize(vWN); vec2 u=vWP.xz; vec4 nn=texture2D(nz,u*.013),n3=texture2D(nz,u*.071),n5=texture2D(nz,u*.37);
 float sl=smoothstep(.84,.62,N.y+(n3.r-.5)*.16), cr=smoothstep(.40,.64,nn.g+(n3.b-.5)*.35);
 vec3 s1=texture2D(sc,u*.21).rgb,s2=texture2D(cc,u*.13).rgb; vec3 a=mix(s1,s2,cr); vec3 t=mix(texture2D(sn,u*.21).rgb,texture2D(cn,u*.13).rgb,cr);
 vec3 b=pow(abs(N),vec3(3.)); float bx=b.x/(b.x+b.z+1e-4); vec2 w1=vWP.xy*.047+n3.rg*.05,w2=vWP.zy*.047+n3.gb*.05;
 vec3 ra=mix(texture2D(tc,w1).rgb,texture2D(tc,w2).rgb,bx),rt=mix(texture2D(tn,w1).rgb,texture2D(tn,w2).rgb,bx);
 // ash and slate: the colour of the scans is let through only a little
 a=mix(vec3(dot(a,vec3(.33))),a,.22)*vec3(.80,.78,.76); ra=mix(vec3(dot(ra,vec3(.33))),ra,.20)*vec3(.62,.62,.64); ra*=.55+.75*smoothstep(.25,.75,nn.b);
 a=mix(a*.62,ra,sl); t=mix(t,rt,sl); a*=.55+.75*nn.b; float damp=smoothstep(.50,.72,nn.r+(t.z-.5)*.2)*(1.-sl); a*=1.-.45*damp;
 vec4 m=texture2D(tM,vec2((vWP.x+150.)/300.,(vWP.z+700.)/800.)); gC=smoothstep(.47,.57,m.r+(nn.b-.5)*.34+(n3.g-.5)*.20)*(1.-.94*smoothstep(.74,.52,N.y)); gP=smoothstep(.42,.55,m.g+(n3.r-.5)*.12);
 vec2 g=(t.xy*2.-1.)*mix(1.15,1.6,sl); gR=mix(mix(.97,t.b,.45),.55,damp*.8); gV=0.; gB=0.;
 if(gC>.01){ // flesh: the same tile at two sizes and turned, so its repeat is not found
  vec2 q=u*.23+vec2(n3.r,n3.b)*.02,w=vec2(u.x*.6-u.y*.8,u.x*.8+u.y*.6)*.083; float k=smoothstep(.40,.62,nn.b); vec4 c1=texture2D(fc,q),c2=texture2D(fc,w); vec3 m1=texture2D(fn,q).rgb,m2=texture2D(fn,w).rgb;
  gB=beat(u); gV=mix(c1.a,c2.a,.35+.4*k); vec3 f=mix(c1.rgb,c2.rgb,.35+.4*k); gS=mix(1.,.10+.45*smoothstep(.55,.85,n3.r),gC); f*=(.50+.55*nn.r)*mix(vec3(.80,.86,.88),vec3(.58,.76,.86),k*.7); vec2 fg=(m1.xy*2.-1.)*.52+(vec2(m2.x*.6+m2.y*.8,-m2.x*.8+m2.y*.6)*2.-vec2(1.4,-.2))*.50;
  a=mix(a,f,gC); g=mix(g,fg*(1.+.35*gB),gC); gR=mix(gR,clamp(mix(m1.b,m2.b,.4)*1.15+.06,.34,1.),gC); float lip=gC*(1.-gC)*4.; a*=1.-.45*lip; }
 if(gP>.01){ float w=uTime*.35; vec2 q=u*.33; float r0=texture2D(nz,q+w*.03).r,r1=texture2D(nz,q+vec2(.02,0.)+w*.03).r,r2=texture2D(nz,q+vec2(0.,.02)+w*.03).r; a=mix(a,vec3(.085,.100,.020)*(.5+r0),gP); g=mix(g,vec2(r1-r0,r2-r0)*2.2,gP); gR=mix(gR,.10,gP); }
 for(int i=0;i<6;i++){ vec2 d=u-uFoot[i].xy; float l=length(d*vec2(1.,1.)); float k=uFoot[i].w*(.35+.65*gC); g+=normalize(d+1e-4)*k*1.9*smoothstep(.34,.20,abs(l-.20)+.12); a*=1.-.38*k*smoothstep(.30,.10,l); }
 vec3 X=normalize(cross(vec3(0.,0.,1.),N)*-1.+1e-5),Z=normalize(cross(N,X)); gN=normalize(N+X*g.x+Z*g.y); diffuseColor.rgb=a; }`;
// what a map stretched over ten metres has lost, put back from noise laid in the world: grain, stains, and a bump of its own
const GRAIN_PARS = `uniform sampler2D nz; float gH; vec3 grainN(vec3 N,float h,float k){ vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition),r1=cross(sy,N),r2=cross(N,sx); float d=dot(sx,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*N-g*k); }
float grain(vec3 p){ vec3 b=abs(normalize(cross(dFdx(p),dFdy(p)))); b*=b; b/=b.x+b.y+b.z; return texture2D(nz,p.zy).g*b.x+texture2D(nz,p.xz).g*b.y+texture2D(nz,p.xy).g*b.z; }`;
// a wet floor lit from ahead throws the sun straight back: it may shine, it may not burn out
const TERR_OUT = `{ vec3 li=max(vec3(0.),outgoingLight-totalEmissiveRadiance); float Lm=max(li.r,max(li.g,li.b)); outgoingLight=totalEmissiveRadiance+li/(1.+max(0.,Lm-.22)*2.6); }`;

const FAR = `varying vec3 w; varying float k; ${FOG_GLSL} uniform float uTime; uniform vec3 tint;
void main(){ vec3 d=normalize(w-cameraPosition); float s=pow(max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSunDir.x,0.,uSunDir.z))),0.),5.); vec3 haze=mix(uFogA,uFogB*.62,s); float up=smoothstep(-.02,.30,d.y); gl_FragColor=vec4(mix(haze,haze*tint,k*(.35+.65*up))+uFlashCol*uFlash*.2,1.); }`;

function farRidge(r, base, amp, k, seedK, ground) {
  const n = 900, P = [], K = [], I = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * PI * 2, x = sin(a) * r, z = -300 - cos(a) * r * 1.15;
    const h = base + amp * (1.25 * ridged(sin(a) * r / 210 + seedK, cos(a) * r / 210, 2) * smooth(0.2, 0.75, vn(sin(a) * r / 260 + seedK * 2, cos(a) * r / 260)) + 0.42 * ridged(sin(a) * r / 60 + seedK, cos(a) * r / 60, 5));
    P.push(x, ground, z, x, h, z);
    K.push(k * 0.5, k);
    if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(P, 3));
  g.setAttribute('k', new Float32BufferAttribute(K, 1));
  g.setIndex(I);
  const m = new Mesh(g, new ShaderMaterial({ side: DoubleSide, uniforms: { ...U, tint: { value: new Color(0.42, 0.44, 0.47) } }, vertexShader: 'attribute float k; varying vec3 w; varying float kk; varying vec3 q;' .replace(' varying float kk; varying vec3 q;', '') + ' varying float vk; void main(){ w=position; vk=k; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: FAR.replace('varying float k;', 'varying float vk;').replace('void main(){', 'void main(){ float k=vk;') }));
  m.frustumCulled = false;
  m.renderOrder = -5;
  return m;
}

/** Spores and ash adrift, wrapped round the eye so a few hundred fill the whole valley. */
function motes(n) {
  const p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = hash(i, 1); p[i * 3 + 1] = hash(i, 2); p[i * 3 + 2] = hash(i, 3); s[i] = hash(i, 4); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setAttribute('s', new BufferAttribute(s, 1));
  const m = new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...U, storm: { value: 0 }, glow: { value: 0 } },
    vertexShader: `attribute float s; varying float a,v; uniform float uTime,storm; uniform vec2 uRes; void main(){ vec3 B=vec3(38.,15.,38.); vec3 d=vec3(1.1+storm*9.,-.22-.3*s,.9+storm*4.)*uTime*(.5+s)+vec3(sin(uTime*.7+s*40.),sin(uTime*.9+s*70.)*.5,cos(uTime*.6+s*55.))*.8; vec3 q=mod(position*B+d-cameraPosition,B)-B*.5; vec4 e=viewMatrix*vec4(cameraPosition+q,1.); gl_Position=projectionMatrix*e; float z=max(.3,-e.z); gl_PointSize=clamp(uRes.y*(.016+.030*s*s)/z,1.,uRes.y*.022); a=smoothstep(.4,2.,z)*smoothstep(19.,9.,z)*(.35+.65*s); v=s; }`,
    fragmentShader: 'varying float a,v; uniform float glow,storm; uniform vec3 uFogB,uFogA; void main(){ vec2 c=gl_PointCoord-.5; float f=smoothstep(.5,.08,length(c)); vec3 k=mix(uFogA*.9+uFogB*.16,vec3(.22,.95,.80)*1.1,glow*step(.72,v)); gl_FragColor=vec4(k*f*a*(.5+.6*storm),1.); }',
  }));
  m.frustumCulled = false;
  m.renderOrder = 8;
  return m;
}

const O = new Object3D();
const put = (m, i, x, y, z, s, ry = 0, rx = 0, rz = 0, sy = s) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.scale.set(s, sy, s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); };
function field(geo, mat, list, shadow = true) {
  const m = new InstancedMesh(geo, mat, list.length);
  list.forEach((o, i) => put(m, i, o.x, o.y, o.z, o.s, o.ry || 0, o.rx || 0, o.rz || 0, o.sy ?? o.s));
  m.castShadow = m.receiveShadow = shadow;
  m.computeBoundingSphere();
  return m;
}
/** the same thing in stretches along the valley, so what is behind is not drawn */
function stretches(e, geo, mat, list, shadow) {
  const by = new Map();
  for (const o of list) { const k = floor(o.z / 170); if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
  for (const l of by.values()) e.group.add(field(geo, mat, l, shadow));
}

export async function worldCanyon(gfx, noise) {
  let sd = 4177;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, between = (a, b) => a + (b - a) * rnd();
  const tier = gfx.t, lod = tier.lodBias > 1 ? 1 : 0;
  const e = { group: new Group(), circles: [], cx, half, eggs: [], vents: [], pools: [], gate: GATE };

  // what grows, decided before the ground is made because the ground is flesh round it
  const at = (off, z) => cx(z) + off;
  const EGGS = [[-10, -12], [-12.5, -14], [-8.6, -15.4], [-9, -40], [-11.5, -42.5], [-7, -44], [12, -66], [14.5, -68], [11, -70.5], [-15, -92], [-12.5, -95], [-17, -96.5], [-13, -99], [6, -104], [9, -106.5], [19, -128], [22, -131], [-20, -152], [-17, -155], [-22, -157], [14, -163], [17, -166], [-10, -178], [-13, -181], [10, -222], [-11, -247], [-13, -250], [12, -296], [-9, -326], [-20, -360], [-23, -363], [22, -398], [25, -401], [-28, -452], [-24, -456], [30, -500], [-34, -548], [-30, -552], [28, -600]];
  const VENTS = [[17, -8, 1.05], [-24, -34, 1.35], [27, -78, 1.35], [-30, -104, 1.6], [24, -142, 1.25], [-31, -168, 1.5], [17, -240, 1.1], [-17, -300, 1.25], [31, -372, 1.7], [-33, -430, 1.9], [36, -520, 2.1], [-40, -590, 2.3]];
  e.nestAt = [[6, -212 - 12], [-8, -262], [5, -308]];
  SPOTS.length = 0;
  for (const [x, z] of EGGS) SPOTS.push([at(x, z), z, 4.2]);
  for (const [x, z, s] of VENTS) SPOTS.push([at(x, z), z, 7 * s]);
  for (const [x, z] of e.nestAt) SPOTS.push([at(x, z), z, 13]);
  SPOTS.push([at(0, GATE), GATE, 17]);

  // the ground
  const X0 = -150, Z0 = -700, F = 2, NX = 151, NZ = 401, H = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = height(X0 + i * F, Z0 + j * F);
  e.ground = (x, z) => {
    const a = clamp((x - X0) / F, 0, NX - 1.001), b = clamp((z - Z0) / F, 0, NZ - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * NX + i;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + NX] * (1 - u) + H[k + NX + 1] * u) * v;
  };
  e.back = 70;
  e.clamp = (p) => { p.z = clamp(p.z, -640, e.back); const c = cx(p.z), h = half(p.z) - 2; p.x = clamp(p.x, c - h, c + h); };
  const G = e.ground;

  const MW = 256, MH = 512, M = new Uint8Array(MW * MH * 4);
  for (const [x, z, r] of POOLS) e.pools.push([at(x, z), z, r]);
  for (let j = 0; j < MH; j++)
    for (let i = 0; i < MW; i++) {
      const x = -150 + ((i + 0.5) / MW) * 300, z = -700 + ((j + 0.5) / MH) * 800, k = (j * MW + i) * 4;
      let p = 0;
      for (const [a, b, r] of e.pools) p = max(p, smooth(1.5, 0.5, hypot(x - a, z - b) / r));
      M[k] = clamp(creepAt(x, z)) * 255;
      M[k + 1] = p * 255;
      M[k + 3] = 255;
    }
  const mask = new DataTexture(M, MW, MH, RGBAFormat, UnsignedByteType);
  mask.minFilter = mask.magFilter = LinearFilter;
  mask.needsUpdate = true;
  e.creep = (x, z) => { const i = clamp(((x + 150) / 300) * MW, 0, MW - 1) | 0, j = clamp(((z + 700) / 800) * MH, 0, MH - 1) | 0; return M[(j * MW + i) * 4] / 255; };

  const [[fcT, fnT], [sc, sn], [cc, cn], [tc, tn], [aC, aN], [bC, bN], [cC, cN], A, B, C, rA, rB, rC, tA, tB, tC, life, lifeT] = await Promise.all([
    loadCN('creep'), loadCN('sand'), loadCN('crack'), loadCN('strata'), loadCN('cliffA', false), loadCN('cliffB', false), loadCN('cliffC', false), loadBin('cliffA'), loadBin('cliffB'), loadBin('cliffC'),
    loadBin('rockA'), loadBin('rockB'), loadBin('rockC'), loadCN('rockA', false), loadCN('rockB', false), loadCN('rockC', false), loadBin('life'), loadCNO('life'),
  ]);
  const foot = Array.from({ length: 6 }, () => new Vector4(0, 9999, 0, 0)), bulge = Array.from({ length: 4 }, () => new Vector4(0, 9999, 0, 1));
  e.bulge = bulge;
  const V = (value) => ({ value });
  const ground = stdMat({ roughness: 1 }, {
    key: 'terr2',
    uniforms: { sc: V(sc), sn: V(sn), cc: V(cc), cn: V(cn), tc: V(tc), tn: V(tn), fc: V(fcT), fn: V(fnT), nz: V(noise), tM: V(mask), uFoot: V(foot), uBulge: V(bulge) },
    vPars: 'varying vec3 vWN; varying float vC; attribute float aC; uniform float uTime; uniform vec4 uBulge[4];',
    // the skin lifts as the beat runs through it, and swells over whatever is coming up
    begin: `vec3 transformed=position; { float d=length(position.xz-vec2(-6.,-300.)); float p=fract(uTime*.42-d*.0115); transformed.y+=aC*(.16*exp(-p*6.)+.06*sin(uTime*1.3+position.x*.7+position.z*.5));
      for(int i=0;i<4;i++){ vec2 q=position.xz-uBulge[i].xy; transformed.y+=uBulge[i].z*exp(-dot(q,q)/(uBulge[i].w*uBulge[i].w)); } } vC=aC;`,
    vEnd: 'vWN=normal;',
    fPars: TERR_PARS, map: TERR_MAP,
    normal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
    rough: 'float roughnessFactor=gR;',
    emissive: 'totalEmissiveRadiance+=gC*gV*vec3(.62,.115,.045)*(.012+.16*gB)+gP*vec3(.34,.42,.05)*(.10+.35*smoothstep(.62,.80,texture2D(nz,vWP.xz*.21-uTime*.02).r));',
    out: TERR_OUT,
    after: (n) => { n.fragmentShader = n.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=gS; material.specularF90=gS;'); },
  });
  const nrm = new Vector3();
  for (let j0 = 0; j0 < NZ - 1; j0 += 40) {
    const P = [], N = [], K = [], I = [], n = min(40, NZ - 1 - j0);
    for (let j = 0; j <= n; j++)
      for (let i = 0; i < NX; i++) {
        const x = X0 + i * F, z = Z0 + (j0 + j) * F;
        nrm.set(G(x - 1, z) - G(x + 1, z), 2, G(x, z - 1) - G(x, z + 1)).normalize();
        P.push(x, H[(j0 + j) * NX + i], z);
        N.push(nrm.x, nrm.y, nrm.z);
        K.push(smooth(0.42, 0.75, creepAt(x, z)));
      }
    for (let j = 0; j < n; j++) for (let i = 0; i < NX - 1; i++) { const k = j * NX + i; I.push(k, k + NX, k + 1, k + 1, k + NX, k + NX + 1); }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new Float32BufferAttribute(N, 3));
    g.setAttribute('aC', new Float32BufferAttribute(K, 1));
    g.setIndex(I);
    const m = new Mesh(g, ground);
    m.receiveShadow = true;
    e.group.add(m);
  }

  // rock faces, scanned: laid against the walls at every size and never at a step
  const slate = (map, normalMap, k) => stdMat({ map, normalMap, roughness: 1 }, {
    key: 'slate', uniforms: { nz: V(noise) }, fPars: GRAIN_PARS,
    map: '#include <map_fragment>\n diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.20)*vec3(.50,.50,.52); diffuseColor.rgb*=mix(.45,1.,smoothstep(-2.,7.,vWP.y+sin(vWP.x*.7)*.8)); float g1=grain(vWP*.11),g2=grain(vWP*.52); gH=g1*.5+g2*.22; diffuseColor.rgb*=(.45+1.1*g1)*(.65+.7*g2);',
    rough: 'float roughnessFactor=clamp(texture2D(normalMap,vNormalMapUv).b*.9,.35,1.);',
    normal: 'vec3 mapN=vec3(texture2D(normalMap,vNormalMapUv).xy*2.-1.,0.); mapN.z=sqrt(max(0.,1.-dot(mapN.xy,mapN.xy))); mat3 tb=getTangentFrame(-vViewPosition,normal,vNormalMapUv); normal=grainN(normalize(tb*mapN),gH,.55);',
  });
  const faces = [[], [], []];
  for (const side of [-1, 1]) {
    let z = between(58, 70);
    while (z > -676) {
      const k = [0, 2, 2, 1, 0][(rnd() * 5) | 0], W = wall(side, z), w = [between(1.1, 2.5), between(2.8, 6), between(1.5, 3.9)][k];
      const deep = between(0.08, 0.5) * W.w, x = cx(z) + side * (W.at + deep);
      const sy = w * between(0.8, 1.7), tall = [7.2, 3.6, 10.5][k] * sy, behind = max(G(x + side * 9, z), G(x + side * 9, z - 6), G(x + side * 9, z + 6));
      // a scan is a face with nothing behind it: its top stays under the rock at its back
      faces[k].push({ x, y: min(G(x, z) - between(1.5, 4.5), behind + 1 - tall) - (k === 2 ? 0.16 * tall : 0), z, s: w, sy, ry: -side * PI / 2 + between(-0.55, 0.55), rx: between(-0.2, 0.04), rz: between(-0.14, 0.14) });
      z -= between(5, 34);
    }
  }
  [[A, aC, aN], [B, bC, bN], [C, cC, cN]].forEach(([b, c, n], i) => stretches(e, plainGeo(b, lod), slate(c, n), faces[i], true));
  const rocks = [[], [], []], size = [rA, rB, rC].map((b) => max(...b.size));
  const stone = (x, z, s, solid) => {
    const k = (rnd() * 3) | 0;
    rocks[k].push({ x, y: G(x, z) - s * 0.17, z, s: s / size[k], sy: (s / size[k]) * between(0.8, 1.5), ry: between(0, 6.28), rx: between(-0.3, 0.3), rz: between(-0.3, 0.3) });
    if (solid) e.circles.push([x, z, s * 0.42]);
  };
  const clear = (x, z) => !(z > 18 && abs(x) < 17) && !SPOTS.some(([a, b]) => hypot(a - x, b - z) < 3.4);
  for (let i = 0; i < 240; i++) {
    const z = between(60, -660), side = rnd() < 0.5 ? -1 : 1, W = wall(side, z), r = rnd();
    if (r < 0.42) stone(cx(z) + side * (W.at + between(0, W.w)), z, between(2.5, 11), false); // the wall's own debris
    else {
      const x = cx(z) + side * half(z) * between(0.12, 0.98), big = r > 0.9 && abs(x - cx(z)) > 8;
      if (clear(x, z)) stone(x, z, big ? between(2.2, 4.4) : between(0.25, 1.15), big);
    }
  }
  [[rA, tA], [rB, tB], [rC, tC]].forEach(([b, [c, n]], i) => stretches(e, plainGeo(b, 0), slate(c, n), rocks[i], true));

  // the living
  const alive = (key, o, tint, foot, bump) => stdMat({ map: lifeT.c, normalMap: lifeT.n, roughness: 1, ...o }, {
    key, uniforms: { tO: V(lifeT.o), nz: V(noise) }, fPars: GRAIN_PARS + 'uniform sampler2D tO; vec3 gO;',
    map: `vec4 sdc=texture2D(map,vMapUv); gO=texture2D(tO,vMapUv).rgb; float g1=grain(vWP*.16),g2=grain(vWP*.75); gH=g1*.35+g2*.13; diffuseColor*=sdc; diffuseColor.rgb*=gO.r*${tint}; ${foot}`,
    rough: 'float roughnessFactor=clamp(.22+.72*gO.g+(g2-.5)*.3,.18,1.);'.replace('g2', 'gH*2.'),
    normal: `#include <normal_fragment_maps>\n normal=grainN(normal,gH,${bump});`,
    // the light inside it follows the same beat as the floor
    emissive: 'float bt=fract(uTime*.42-length(vWP.xz-vec2(-6.,-300.))*.0115); totalEmissiveRadiance+=sdc.rgb*gO.b*(.75+1.5*exp(-bt*5.));',
    out: '{ vec3 li=max(vec3(0.),outgoingLight-totalEmissiveRadiance); float Lm=max(li.r,max(li.g,li.b)); outgoingLight=totalEmissiveRadiance+li/(1.+max(0.,Lm-.45)*1.3); }',
  });
  const flesh = alive('alive', {}, '(.55+.9*g1)', '', '.35');
  const bones = alive('dead', { side: DoubleSide }, 'mix(vec3(.30,.27,.235),vec3(.95,.92,.88),smoothstep(.30,.72,g1*.65+g2*.35))', 'float low=smoothstep(3.6,.3,vWP.y-1.+(g1-.5)*5.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.018,.016),low*.8);', '.6');
  const L = (b) => boneGeo(life, lod, [b]);
  // the carcass: something died here long before anyone came, and the way in goes through it
  const ribs = [], spine = [], rz0 = -54;
  for (let i = 0; i < 9; i++) {
    const z = rz0 - i * 6.4, c = cx(z) + 3 + i * 0.35, s = 15 + 6.5 * sin((i / 8) * PI * 0.86 + 0.35);
    for (const side of [-1, 1]) {
      const broken = (i === 2 && side > 0) || (i === 6 && side < 0);
      ribs.push({ x: c + side * s * 0.66, y: G(c + side * s * 0.66, z) - s * 0.05, z: z + between(-0.8, 0.8), s: s * (broken ? 0.42 : between(0.94, 1.06)), ry: (side > 0 ? PI : 0) + between(-0.13, 0.13), rz: side * between(-0.05, 0.07), rx: between(-0.07, 0.07) });
      e.circles.push([c + side * s * 0.68, z, 1.1]);
    }
    if (i % 3 !== 1) spine.push({ x: c + between(-1, 1), y: G(c, z - 3) - 0.35, z: z - 3, s: between(1.5, 2.1), ry: between(-0.5, 0.5), rx: between(-0.4, 0.4), rz: between(-0.6, 0.6) });
  }
  for (const [x, z, s, n] of [[-24, -352, 12, 5], [30, -486, 17, 6]]) for (let i = 0; i < n; i++) for (const side of [-1, 1]) { const q = z - i * s * 0.36, c = at(x, z) + side * s * 0.6; ribs.push({ x: c, y: G(c, q) - s * 0.06, z: q, s: s * between(0.7, 1.05), ry: (side > 0 ? PI : 0) + between(-0.2, 0.2), rx: between(-0.12, 0.12) }); }
  stretches(e, L(4), bones, ribs, true);
  stretches(e, L(5), bones, spine, true);
  VENTS.forEach(([x, z, s]) => { const X = at(x, z); e.vents.push({ x: X, z, y: G(X, z) + 3.1 * s, s, t: rnd() * 4 }); e.circles.push([X, z, 1.25 * s]); });
  stretches(e, L(2), flesh, e.vents.map((v) => ({ x: v.x, y: v.y - 3.15 * v.s, z: v.z, s: v.s, ry: between(0, 6) })), true);
  const roots = [], lamps = [];
  for (let i = 0; i < 150 && roots.length < 64; i++) { const z = between(-28, -640), x = cx(z) + between(-1, 1) * half(z), c = e.creep(x, z); if (c > 0.35 && c < 0.8) roots.push({ x, y: G(x, z) - 0.02, z, s: between(0.6, 1.7), ry: between(0, 6.28), rx: 0 }); }
  for (let i = 0; i < 260 && lamps.length < 74; i++) { const z = between(-30, -640), side = rnd() < 0.5 ? -1 : 1, x = cx(z) + side * half(z) * between(0.72, 1.04); if (e.creep(x, z) > 0.42) lamps.push({ x, y: G(x, z) - 0.05, z, s: between(0.6, 1.7), ry: between(0, 6.28) }); }
  stretches(e, L(8), flesh, roots, true);
  stretches(e, L(7), flesh, lamps, false);
  const towers = field(L(9), flesh, [{ x: at(0, -650), y: G(at(0, -650), -654) - 1, z: -654, s: 1.7 }, { x: at(-62, -610), y: G(at(-62, -610), -610) - 2, z: -610, s: 1.05, ry: 1 }, { x: at(66, -600), y: G(at(66, -600), -600) - 2, z: -600, s: 1.2, ry: 2 }], true);
  towers.visible = false;
  e.group.add(towers);

  // eggs: one mesh for the shut, one for the burst; the game says which is which
  const shut = new InstancedMesh(L(0), flesh, EGGS.length), open = new InstancedMesh(L(1), flesh, EGGS.length);
  EGGS.forEach(([x, z], i) => { const X = at(x, z), s = between(0.85, 1.35); e.eggs.push({ i, x: X, z, y: G(X, z) - 0.06, s, ry: between(0, 6), hp: 26, t: 0 }); });
  e.setEgg = (g, wob = 0) => {
    put(shut, g.i, g.x, g.y, g.z, g.burst ? 0 : g.s * (1 + wob * 0.10), g.ry, wob * 0.09, wob * 0.07, g.burst ? 0 : g.s * (1 - wob * 0.08));
    put(open, g.i, g.x, g.y, g.z, g.burst ? g.s * 1.05 : 0, g.ry);
    shut.instanceMatrix.needsUpdate = open.instanceMatrix.needsUpdate = true;
  };
  for (const m of [shut, open]) { m.instanceMatrix.setUsage(DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; e.group.add(m); }
  e.eggs.forEach((g) => e.setEgg(g));

  // the gate: four lobes that lean out, and fall shut behind
  e.lobes = [];
  const lobeGeo = L(6);
  for (const side of [-1, 1]) for (const k of [0, 1]) {
    const m = new Mesh(lobeGeo, flesh), z = GATE + (k ? -2.6 : 1.6), x = at(side * (k ? 6.6 : 8.4), GATE);
    m.position.set(x, G(x, z) - 0.6, z);
    m.scale.setScalar(k ? 2.0 : 2.5);
    m.castShadow = m.receiveShadow = true;
    m.userData = { side, k, x };
    e.group.add(m);
    e.lobes.push(m);
  }
  e.shut = 0;
  e.setGate = (t) => {
    e.shut = t;
    for (const m of e.lobes) {
      const { side, k, x } = m.userData, q = clamp(t * 1.25 - k * 0.25), s = q * q * (3 - 2 * q);
      m.position.x = x - side * s * (k ? 1.7 : 2.6);
      m.rotation.set(0, side > 0 ? PI : 0, 0);
      m.rotateZ(mix(0.52, -0.05, s));
    }
  };
  e.setGate(0);
  e.nestGeo = L(3);
  e.nestMat = flesh;

  // one light: a white sun low at the far end, everything between it and the eye a shape
  addSun(e, new Vector3(-0.34, 0.33, -0.88), [1, 0.92, 0.80], 6.2, [0.50, 0.56, 0.62], [0.20, 0.17, 0.15], 1.9, tier);
  e.sunDir = [-0.34, 0.33, -0.88];
  setFog(0.0092, 0.030, -3, 0.965, [0.150, 0.158, 0.163], [0.98, 0.90, 0.77]);
  addSky(e, gfx, { top: [0.030, 0.034, 0.041], hor: [0.185, 0.190, 0.192], sun: [1.05, 0.93, 0.76], cA: [0.34, 0.335, 0.33], cB: [0.045, 0.048, 0.055], am: 0.72 }, noise, 0.62);
  e.group.add(farRidge(760, 70, 190, 0.20, 3.1, -60), farRidge(520, 40, 150, 0.34, 9.7, -60), farRidge(330, 22, 92, 0.50, 21.3, -60));
  const dust = motes(Math.round(620 * tier.part));
  e.group.add(dust);
  e.spores = 0;

  const day = { exp: 1.12, bloom: 0.55, vig: 0.62, sat: 0.94, con: 1.13, lift: [0.004, 0.008, 0.013], gain: [1.02, 1, 0.965] };
  const dusk = { exp: 1.3, bloom: 0.8, vig: 0.72, sat: 1.02, con: 1.14, lift: [0.002, 0.012, 0.018], gain: [0.97, 1, 1.02] };
  e.grade = day;
  e.night = 0;
  const cA = new Color(0.150, 0.158, 0.163), nA = new Color(0.030, 0.042, 0.050), cB = new Color(0.98, 0.90, 0.77), nB = new Color(0.20, 0.30, 0.34), sA = new Color(1, 0.92, 0.80), sB = new Color(0.50, 0.72, 0.88), hA = new Color(0.50, 0.56, 0.62), hB = new Color(0.22, 0.33, 0.38);
  let step = 0, k = 0, last = null;
  e.update = (dt, p) => {
    // boots leave a print that fills back in
    if (last) {
      step += hypot(p.x - last.x, p.z - last.z);
      if (step > 0.95) { step = 0; k = (k + 1) % 6; const a = Math.atan2(p.x - last.x, p.z - last.z) + PI / 2, s = k % 2 ? 0.16 : -0.16; foot[k].set(p.x + sin(a) * s, p.z + cos(a) * s, 0, 1); }
    } else last = { x: 0, z: 0 };
    last.x = p.x; last.z = p.z;
    for (const f of foot) f.w = max(0, f.w - dt * 0.34);
    dust.material.uniforms.storm.value += (e.spores - dust.material.uniforms.storm.value) * min(1, dt * 0.7);
    const X = smooth(-425, -490, p.z), S = dust.material.uniforms.storm.value;
    dust.material.uniforms.glow.value = 0.25 + 0.75 * X;
    U.uFog.value.x = 0.0092 + 0.012 * S;
    if (abs(X - e.night) > 0.002 || !e._i) {
      e._i = 1;
      e.night = X;
      U.uFogA.value.lerpColors(cA, nA, X);
      U.uFogB.value.lerpColors(cB, nB, X);
      e.sun.color.lerpColors(sA, sB, X);
      e.sun.intensity = 6.2 - 3.4 * X;
      e.hemi.color.lerpColors(hA, hB, X);
      const u = e.sky.material.uniforms;
      u.hor.value.setRGB(mix(0.185, 0.035, X), mix(0.19, 0.05, X), mix(0.192, 0.06, X));
      u.top.value.setRGB(mix(0.03, 0.008, X), mix(0.034, 0.012, X), mix(0.041, 0.018, X));
      u.cA.value.setRGB(mix(0.34, 0.07, X), mix(0.335, 0.10, X), mix(0.33, 0.12, X));
      u.cB.value.setRGB(mix(0.045, 0.01, X), mix(0.048, 0.014, X), mix(0.055, 0.018, X));
      u.sunC.value.setRGB(mix(1.05, 0.16, X), mix(0.93, 0.26, X), mix(0.76, 0.32, X));
      e.envK = 0.85 - 0.4 * X;
      towers.visible = p.z < -300; // from further off their tips stand clear of the haze, darker than the hills before them
      const g = {};
      for (const n in day) g[n] = Array.isArray(day[n]) ? day[n].map((a, i) => mix(a, dusk[n][i], X)) : mix(day[n], dusk[n], X);
      e.grade = g;
      gfx.grade(g);
    }
  };
  e.gore = [0.17, 0.016, 0.012];
  e.start = [0, 46, 0];
  e.wet = 0;
  return e;
}
