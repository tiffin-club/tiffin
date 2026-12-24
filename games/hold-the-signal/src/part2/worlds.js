import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, HemisphereLight, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, ShaderMaterial, SpotLight, SRGBColorSpace, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stdMat, U } from '../render.js';
import { loadBin } from '../crowd.js';
import { addSky, addSun, boneGeo, box, loadCN, loadCNO, ormMat, setFog, worldCity } from '../world.js';
import { quality } from '../game.js';
import { H } from './people.js';

/** The three places of Doha's part: the shelter in the ferry hall, the drains under it, the quay at first light. */
const { abs, cos, exp, max, min, PI, sin, random: rand } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x));
export const PROP = { cot: 0, rack: 1, lantern: 2, luggage: 3, slab: 4, door: 5, frame: 6, pipes: 7, cart: 8, shutter: 9, can: 10, monitor: 11, quill: 12, bench: 13 };
let bin, mat, geos = {}, group;
export async function loadWard() {
  bin = await loadBin('ward');
  mat = ormMat(await loadCNO('ward'), { metal: 0.3, glow: 2.6 });
}
export const propGeo = (k) => geos[k] || (geos[k] = boneGeo(bin, quality.lodBias ? 1 : 0, [PROP[k]]));
export function prop(k, x = 0, y = 0, z = 0, yaw = 0, into = group) {
  const m = new Mesh(propGeo(k), mat);
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  m.castShadow = m.receiveShadow = true;
  if (into) into.add(m);
  return m;
}
const paint = (c, n, noise, k, o = {}) =>
  stdMat({ roughness: 1, metalness: o.metal || 0, ...(o.side ? { side: o.side } : {}) }, {
    key: 'wall' + k,
    uniforms: { tc: { value: c }, tn: { value: n }, nz: { value: noise } },
    vPars: 'varying vec3 vWN;',
    vEnd: 'vWN=mat3(modelMatrix)*normal;',
    fPars: 'varying vec3 vWN; uniform sampler2D tc,tn,nz; vec3 gN; float gR;',
    map: `{ vec3 N=normalize(vWN),b=abs(N); vec2 u=b.y>.6?vWP.xz:(b.x>.6?vWP.zy:vWP.xy); vec3 a=texture2D(tc,u*.23).rgb,t=texture2D(tn,u*.23).rgb; vec4 n=texture2D(nz,u*.037),n2=texture2D(nz,u*.19); vec2 g=t.xy*2.-1.; gR=t.b; ${o.map || ''} gN=normalize(N+(b.y>.6?vec3(g.x,0.,-g.y):(b.x>.6?vec3(0.,g.y,g.x):vec3(g.x,g.y,0.)))*.8); diffuseColor.rgb=a; }`,
    normal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);' + (o.side === DoubleSide ? ' if(dot(normal,normalize(vViewPosition))<0.) normal=-normal;' : ''),
    rough: `float roughnessFactor=clamp(gR,${o.dull || '.08'},1.);`,
    // the lamps shine in the wet floor and stay under white
    out: o.dull ? 'outgoingLight/=1.+.6*max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));' : '',
  });
const point = (e, c, k, r, x, y, z) => { const l = new PointLight(new Color(...c), k, r, 1.7); l.position.set(x, y, z); e.group.add(l); return l; };
const cot = (e, x, z, a) => { prop('cot', x, 0, z, a); const c = { x, y: 0, z, yaw: a + PI, who: null }; H.cots.push(c); e.circles.push([x, z, 0.5]); return c; };
const rack = (e, x, z, a) => { prop('rack', x, 0, z, a); H.racks.push({ x, z }); e.circles.push([x, z, 0.5]); };
const glow = (e, list, c) => { const m = new Mesh(mergeGeometries(list), new MeshBasicMaterial({ color: new Color(...c), fog: false })); e.group.add(m); return m; };
function sign(e, words, x, y, z, w, h, yaw = 0) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0c2430';
  g.fillRect(0, 0, 1024, 128);
  g.fillStyle = '#dff1ee';
  g.font = '600 72px Pretendard, system-ui, sans-serif';
  g.textBaseline = 'middle';
  g.fillText(words[0], 40, 68);
  g.font = '500 44px Pretendard, system-ui, sans-serif';
  g.fillStyle = '#9fc4c4';
  g.fillText(words[1], 60 + 72 * words[0].length, 70);
  // the last letters have gone out
  g.fillStyle = 'rgba(8,20,26,.82)';
  g.fillRect(900, 0, 124, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: t, color: new Color(1.5, 1.5, 1.5), fog: false }));
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  e.group.add(m);
}
const reset = () => { H.cots = []; H.racks = []; H.exit = null; };

/* 1. the ferry hall of Dawn Harbour, open to the street */
export async function shelter(gfx, noise) {
  reset();
  const X = 13, Z = 7, B = 25, T = 5.2;
  const e = await worldCity(gfx, noise, 0, {
    matte: '.24',
    cars: [[-13, -24, 0.5], [12, -31, -0.7], [-9, -52, 1.2], [6, -66, 0.9], [18.5, 4, 1.4]],
    dry: { min: new Vector3(-X - 0.2, -1, Z - 0.6), max: new Vector3(X + 0.2, T + 0.2, B + 0.6) },
  });
  group = e.group;
  const [cc, cn] = await loadCN('conc');
  const conc = paint(cc, cn, noise, 'h', { map: 'a*=vec3(.52,.55,.56)*(.55+.7*n.r); if(b.y<.6){ float d=smoothstep(1.5,0.,vWP.y+n2.r*.8-.3); a*=1.-.55*d; float band=step(1.06,vWP.y)*step(vWP.y,1.32); a=mix(a,vec3(.05,.13,.15)*(.6+n2.g*.8),band*step(.32,n2.r)*.9); a*=1.-.5*smoothstep(.62,.75,texture2D(nz,u*vec2(.4,.03)).g); }' });
  const tile = paint(cc, cn, noise, 'f', { dull: '.2', map: 'a*=vec3(.42,.42,.40)*(.5+.8*n.r); vec2 q=abs(fract(u/1.2)-.5); float ln=smoothstep(.485,.497,max(q.x,q.y)); a*=1.-.55*ln; float wet=smoothstep(.50,.64,n.g+.35*smoothstep(11.,7.,vWP.z)); a*=1.-.45*wet; gR=mix(.55+.3*t.b,.10,wet*(1.-ln)); g*=1.-wet*.8; float ye=step(abs(vWP.z-8.4),.10); a=mix(a,vec3(.42,.27,.04)*(.5+n2.r),ye*step(.3,n2.g));' });
  const f = new Mesh(new PlaneGeometry(X * 2, B - Z).rotateX(-PI / 2), tile);
  f.position.set(0, 0.018, (Z + B) / 2);
  f.receiveShadow = true;
  const w = [], zc = (Z + B) / 2, D = B - Z;
  // roof, its beams, and the lip over the street
  w.push(box(0, T + 0.25, zc - 0.6, X * 2 + 1.2, 0.5, D + 2.2), box(0, T - 0.5, Z - 1.4, X * 2 + 1.2, 1.1, 0.35));
  for (let i = 0; i < 5; i++) w.push(box(0, T - 0.22, Z + 1 + i * 4, X * 2, 0.45, 0.4));
  w.push(box(0, T / 2, B + 0.2, X * 2 + 0.8, T, 0.4));
  // the shutter's opening is in the wall on the left
  w.push(box(X + 0.2, T / 2, zc, 0.4, T, D), box(-X - 0.2, T / 2, 9.7, 0.4, T, 5.4), box(-X - 0.2, T / 2, 21.2, 0.4, T, 7.6), box(-X - 0.2, 4.15, 14.9, 0.4, 2.1, 5));
  for (const x of [-6.6, 6.6]) for (const z of [8.2, 16.4]) { w.push(box(x, T / 2, z, 0.62, T, 0.62), box(x, 0.35, z, 0.86, 0.7, 0.86)); e.circles.push([x, z, 0.55]); }
  const m = new Mesh(mergeGeometries(w), conc);
  m.castShadow = m.receiveShadow = true;
  group.add(f, m);
  for (let z = Z + 0.8; z < B; z += 1.5) { e.circles.push([X + 0.7, z, 0.95]); if (z < 12.2 || z > 17.6) e.circles.push([-X - 0.7, z, 0.95]); }
  for (let x = -X + 0.6; x < X; x += 1.5) e.circles.push([x, B + 0.6, 0.95]);
  e.gap = [[-X - 0.4, 13.1, 0.9], [-X - 0.4, 14.9, 0.9], [-X - 0.4, 16.7, 0.9]];
  e.circles.push(...e.gap);
  e.shutter = prop('shutter', -X - 0.12, 0, 14.9, PI / 2);
  const strips = [];
  for (const x of [-9, -3, 3, 9]) for (const z of [11, 19]) strips.push(box(x, T - 0.5, z, 0.1, 0.06, 2.2));
  e.tubes = glow(e, strips, [2.6, 1.75, 0.95]);
  e.lamps = [point(e, [1, 0.80, 0.58], 80, 21, -7, 4.2, 13.5), point(e, [1, 0.80, 0.58], 80, 21, 7, 4.2, 13.5), point(e, [1, 0.74, 0.48], 64, 19, 0, 4.2, 20.5)];
  sign(e, ['새벽항 여객터미널', 'DAWN HARBOUR'], -4.4, T - 0.5, Z - 1.6, 9, 1.05, PI);
  for (const z of [10.6, 13.6, 19, 22]) cot(e, -10.9, z, PI / 2);
  for (const z of [11, 14, 17, 20]) cot(e, 10.9, z, -PI / 2);
  rack(e, 3.9, 14.2, -0.5);
  rack(e, 7.4, 22.6, 0.4);
  prop('cart', 4.3, 0, 9.6, 2.7);
  e.circles.push([4.3, 9.6, 1]);
  for (const [x, z, a] of [[-3, 18, 0.05], [3.2, 18.2, PI], [-3.1, 21.2, PI], [3, 21.6, 0.04]]) { prop('bench', x, 0, z, a); e.circles.push([x, z, 0.5]); }
  for (const [x, z, a] of [[-5.6, 20.4, 0.4], [5.4, 19.6, 2], [-8.2, 24, 1], [9.6, 23.8, 3], [-1, 23.8, 0.2]]) prop('luggage', x, 0, z, a);
  for (const [x, z] of [[-8.9, 12], [8.8, 12.6], [-2.2, 10.4], [1.4, 23.4]]) prop('lantern', x, 0, z, x);
  prop('monitor', -9.3, 0, 19.9, 0.8);
  prop('monitor', 9.3, 0, 13, -0.8);
  prop('frame', 0, 0, B - 0.12, PI);
  prop('door', 0, 0, B - 0.12, PI);
  e.start = [0, 0, 16];
  e.lit = [0.5, 0.5, 0.52];
  e.gunK = 1.4;
  const clampCity = e.clamp;
  e.clamp = (p) => { clampCity(p); if (abs(p.x) < X + 0.4 && p.z > B - 0.8) p.z = B - 0.8; };
  e.inside = (p) => abs(p.x) < X && p.z > Z - 1 && p.z < B;
  e.power = 1;
  e.update = () => {
    // the lamps hold as long as the harbour's own current does
    const t = U.uTime.value, k = e.power * (0.93 + 0.07 * sin(t * 13)) * (H.shell > 0 && sin(t * 37) > 0.2 ? 0.35 : 1);
    e.lamps[0].intensity = e.lamps[1].intensity = 170 * k;
    e.lamps[2].intensity = 130 * k;
    e.tubes.material.color.setRGB(2.6 * k, 1.75 * k, 0.95 * k);
  };
  return e;
}

/* 2. the drains under the harbour: knee-deep, unlit */
export async function deep(gfx, noise) {
  reset();
  const e = { group: new Group(), circles: [], wet: 1, indoor: 1 };
  group = e.group;
  e.cx = (z) => 3.4 * sin(z * 0.062) + 1.6 * sin(z * 0.021 + 1);
  const room = (z, c, r) => exp(-(((z - c) / r) ** 4));
  e.half = (z) => 2.7 + 4 * room(z, -20, 6) + 4.6 * room(z, -62, 8) + 2.4 * room(z, -88, 6);
  e.ground = () => 0;
  e.end = -92;
  e.clamp = (p) => { p.z = clamp(p.z, e.end + 1.3, 2.2); const c = e.cx(p.z), h = e.half(p.z) - 0.75; p.x = clamp(p.x, c - h, c + h); };
  const pos = [], idx = [], S = 26, z0 = 6, z1 = e.end - 1, N = 150;
  for (let j = 0; j <= N; j++) {
    const z = z0 + ((z1 - z0) * j) / N, c = e.cx(z), h = e.half(z), t = 3.1 + (h - 2.7) * 0.3;
    for (let i = 0; i <= S; i++) {
      // straight sides, and a vault that springs at the shoulder
      const u = i / S, a = PI * u, x = -cos(a), y = sin(a), k = u < 0.08 ? u / 0.08 : u > 0.92 ? (1 - u) / 0.08 : 1;
      pos.push(c + h * (k < 1 ? (u < 0.5 ? -1 : 1) * 1 : x * (0.98 + 0.02 * y)), k < 1 ? k * t * 0.25 : t * (0.25 + 0.75 * y ** 0.8) - (j % 10 === 0 ? 0.12 : 0), z);
    }
    if (j) for (let i = 0; i < S; i++) { const p = j * (S + 1) + i, q = p - S - 1; idx.push(q, p, q + 1, p, p + 1, q + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const [cc, cn] = await loadCN('conc');
  const wall = paint(cc, cn, noise, 'd', { side: DoubleSide, map: 'a*=vec3(.40,.42,.40)*(.4+.95*n.r); vec2 br=vec2(u.x*1.1,vWP.y*2.4); br.x+=step(1.,mod(br.y,2.))*.5; vec2 q=abs(fract(br)-.5); float mo=smoothstep(.42,.49,max(q.x*.98,q.y)); a*=1.-.5*mo; g*=1.-mo*.6; float lo=smoothstep(1.5,.35,vWP.y+n2.g*.7); a=mix(a,vec3(.045,.060,.035)*(.6+n2.r),lo*.75); float run=smoothstep(.56,.7,texture2D(nz,u*vec2(.31,.05)).r); a=mix(a,vec3(.10,.055,.03),run*.5); gR=mix(.75,.16,max(lo*.8,run*.9));' });
  const shell = new Mesh(g, wall);
  shell.receiveShadow = true;
  group.add(shell);
  const cap = new Mesh(new PlaneGeometry(14, 6), wall);
  cap.position.set(e.cx(5.6), 2.5, 5.6);
  cap.rotation.y = PI;
  group.add(cap);
  // the water: black glass that takes the lamp, and rings where anything stands in it
  e.rings = Array.from({ length: 8 }, () => new Vector3(0, 0, -9));
  const water = new Mesh(new PlaneGeometry(26, 104, 1, 1).rotateX(-PI / 2), stdMat({ roughness: 0.08, metalness: 0, transparent: true, color: 0x0a1310 }, {
    key: 'drain', uniforms: { nz: { value: noise }, rg: { value: e.rings } },
    fPars: 'uniform sampler2D nz; uniform vec3 rg[8]; vec3 gN;',
    map: '{ vec2 u=vWP.xz; vec2 a=texture2D(nz,u*.21+vec2(uTime*.014,uTime*.032)).rg-.5,b=texture2D(nz,u*.63-vec2(uTime*.03,-uTime*.05)).gb-.5; vec2 s=(a*.55+b*.35)*.5; for(int i=0;i<8;i++){ vec2 d=u-rg[i].xy; float l=length(d),t=uTime-rg[i].z; float w=smoothstep(.35,0.,abs(l-t*1.5))*exp(-t*1.4)*step(0.,t); s+=d/max(l,.05)*sin((l-t*1.5)*16.)*w*.45; } gN=normalize(vec3(s.x,1.,s.y)); float sc=smoothstep(.60,.70,texture2D(nz,u*.09+uTime*.004).r); diffuseColor=vec4(mix(vec3(.010,.018,.015),vec3(.05,.055,.035),sc*.7),mix(.80,.95,sc)); }',
    normal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
  }));
  water.position.set(0, 0.42, -44);
  water.renderOrder = 3;
  group.add(water);
  e.water = 0.42;
  e.rise = (y) => { e.water += clamp(y - e.water, -0.01, 0.01); water.position.y = e.water; };
  e.splash = 0;
  for (const z of [-4, -10, -30, -36, -44, -50, -72, -78]) for (const s of [-1, 1]) if (sin(z * 7 + s) > -0.35) { const m = prop('pipes', e.cx(z) + s * (e.half(z) - 0.42), 0, z, s > 0 ? -PI / 2 : PI / 2); m.rotation.y -= Math.atan(e.cx(z + 0.5) - e.cx(z - 0.5)); }
  prop('frame', e.cx(-91), 0, -91, 0);
  e.door = prop('door', e.cx(-91), 0, -91, 0);
  rack(e, e.cx(-26) + 3.2, -25, -0.8);
  rack(e, e.cx(-66) - 5.6, -66, 1.2);
  // emergency lamps: one is still lit in each of the wide places
  const reds = [];
  for (const z of [-20, -44, -62, -88]) { reds.push(box(e.cx(z) - e.half(z) + 0.24, 2.3, z, 0.14, 0.2, 0.34)); }
  glow(e, reds, [3.4, 0.5, 0.16]);
  e.lamps = [point(e, [1, 0.24, 0.1], 26, 13, 0, 2.3, -20), point(e, [1, 0.24, 0.1], 26, 13, 0, 2.3, -62)];
  const spots = [-20, -44, -62, -88];
  const s = (e.sun = new SpotLight(new Color(1, 0.95, 0.86), 52, 60, 0.66, 0.8, 0.85));
  s.castShadow = true;
  s.shadow.mapSize.set(quality.shadow / 2, quality.shadow / 2);
  s.shadow.camera.near = 0.3;
  s.shadow.bias = -0.0015;
  s.shadow.normalBias = 0.03;
  group.add(s, s.target);
  e.hemi = new HemisphereLight(new Color(0.16, 0.24, 0.25), new Color(0.05, 0.07, 0.06), 0.55);
  group.add(e.hemi);
  setFog(0.034, 0.05, 0, 1, [0.012, 0.020, 0.021], [0.012, 0.020, 0.021]);
  U.uSunDir.value.set(0, -1, 0);
  addSky(e, gfx, { top: [0.01, 0.015, 0.016], hor: [0.02, 0.03, 0.03], sun: [0, 0, 0], cA: [0.02, 0.03, 0.03], cB: [0.01, 0.01, 0.01], am: 0.5 }, noise, 0.55);
  e.grade = { exp: 1.45, bloom: 0.8, vig: 0.72, sat: 0.94, con: 1.08, lift: [0.004, 0.014, 0.016], gain: [1, 1.01, 0.98] };
  e.gore = [0.13, 0.01, 0.012];
  e.start = [e.cx(0), 0, 0];
  e.dust = [0.05, 0.07, 0.07];
  e.lit = [0.24, 0.28, 0.28];
  e.amb = [0.05, 0.07, 0.07];
  e.gunK = 1.1;
  e.dark = 1;
  let ri = 0;
  e.ring = (x, z) => { const r = e.rings[(ri = (ri + 1) % 8)]; r.set(x, z, U.uTime.value); };
  e.update = (dt, p) => {
    const near = spots.slice().sort((a, b) => abs(a - p.z) - abs(b - p.z)), t = U.uTime.value;
    e.lamps.forEach((l, i) => { const z = near[i]; l.position.set(e.cx(z) - e.half(z) + 0.7, 2.3, z); l.intensity = 26 * (z === -44 ? (sin(t * 23) + sin(t * 7.1) > 0.3 ? 1 : 0.1) : 0.9 + 0.1 * sin(t * 9 + z)); });
  };
  return e;
}

/* 3. the quay, the last ship, and the sun not quite up */
export async function quay(gfx, noise) {
  reset();
  const e = await worldCity(gfx, noise, 0, {
    matte: '.24',
    cars: [[-13, -24, 0.5], [12, -31, -0.7], [-9, -52, 1.2], [15, 12, 2], [-15, 16, 0.2], [6, -66, 0.9]],
    light(w, g, n, q) {
      addSun(w, new Vector3(...(w.sunDir = [-0.55, 0.30, -0.78])), [1, 0.70, 0.46], 3.1, [0.40, 0.44, 0.56], [0.20, 0.15, 0.13], 1.35, q);
      setFog(0.0085, 0.026, 0, 0.96, [0.20, 0.185, 0.20], [0.72, 0.40, 0.22]);
      addSky(w, g, { top: [0.07, 0.10, 0.17], hor: [0.44, 0.30, 0.24], sun: [1.5, 0.72, 0.3], cA: [0.52, 0.34, 0.28], cB: [0.09, 0.09, 0.13], am: 0.62 }, n, 0.95);
      w.grade = { exp: 1.06, bloom: 0.72, vig: 0.55, sat: 0.96, con: 1.09, lift: [0.010, 0.010, 0.022], gain: [1.04, 1, 0.96] };
    },
  });
  group = e.group;
  e.rain.u.am.value = 0.25;
  e.wet = 0.8;
  e.storm = 0;
  rack(e, -4.6, 6.4, 0.3);
  for (const [x, z, a] of [[5.4, 7.4, 1.2], [6.6, 9, 2.2], [-6.4, 9.6, 0.2], [-7.8, 6, 2.8]]) prop('luggage', x, 0, z, a);
  for (const [x, z] of [[-3.6, 9], [3.6, 9.2]]) prop('lantern', x, 0, z, x);
  prop('cart', 9.5, 0, 5.4, 0.7);
  e.circles.push([9.5, 5.4, 1]);
  e.start = [0, 0, 5];
  e.dust = [0.26, 0.22, 0.20];
  e.lit = [0.95, 0.72, 0.55];
  e.amb = [0.30, 0.29, 0.33];
  e.gunK = 2.6;
  return e;
}
