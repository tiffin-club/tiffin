// What Nera's kind grows wherever it settles: the same flesh in the valley, up the streets of the harbour and over the walls of the last hall.
import { CatmullRomCurve3, Color, DoubleSide, InstancedMesh, Mesh, Object3D, PointLight, TubeGeometry, Vector3 } from 'three';
import { stdMat, U } from './render.js';
import { loadBin } from './crowd.js';
import { boneGeo, loadCNO } from './world.js';

const { abs, cos, max, min, PI, sin } = Math, V = (value) => ({ value }), O = new Object3D();
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const GRAIN_PARS = `uniform sampler2D nz; float gH; vec3 grainN(vec3 N,float h,float k){ vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition),r1=cross(sy,N),r2=cross(N,sx); float d=dot(sx,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*N-g*k); }
float grain(vec3 p){ vec3 b=abs(normalize(cross(dFdx(p),dFdy(p)))); b*=b; b/=b.x+b.y+b.z; return texture2D(nz,p.zy).g*b.x+texture2D(nz,p.xz).g*b.y+texture2D(nz,p.xy).g*b.z; }`;

/** the wet kind and the dead kind, from the same sheet */
export function living(lifeT, noise) {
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
  return { flesh, bones };
}
const field = (geo, mat, list, shadow = true) => {
  const m = new InstancedMesh(geo, mat, list.length);
  list.forEach((o, i) => { O.position.set(o.x, o.y || 0, o.z); O.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); O.scale.set(o.s, o.sy ?? o.s, o.s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); });
  m.castShadow = m.receiveShadow = shadow;
  m.computeBoundingSphere();
  return m;
};
const dice = (n) => { let s = n; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return [r, (a, b) => a + (b - a) * r()]; };
const kit = async (gfx, noise) => {
  const [life, T] = await Promise.all([loadBin('life'), loadCNO('life')]), lod = gfx.t.lodBias > 1 ? 1 : 0;
  return { ...living(T, noise), L: (b) => boneGeo(life, lod, [b]) };
};

/** the harbour after she has been through it: ribs over the street, roots out of the drains, and the nest at the end of it */
export async function overgrow(e, gfx, noise) {
  const { flesh, bones, L } = await kit(gfx, noise), [rnd, between] = dice(911), ribs = [], roots = [], lamps = [], towers = [];
  for (let i = 0; i < 9; i++) {
    const z = -16 - i * 15.5 + between(-3, 3), s = between(16, 22) + i * 0.7;
    for (const side of [-1, 1]) if (rnd() < 0.84) { ribs.push({ x: side * s * 0.98, y: -s * 0.05, z: z + between(-1.4, 1.4), s: s * between(0.8, 1.1), ry: (side > 0 ? PI : 0) + between(-0.2, 0.2), rx: between(-0.1, 0.1) }); }
  }
  for (let i = 0; i < 70; i++) { const z = between(14, -165), side = rnd() < 0.5 ? -1 : 1; roots.push({ x: side * between(8, 23), z, s: between(0.8, 2.6) * (1 + smooth(-40, -150, z)), ry: between(0, 6.3) }); }
  for (let i = 0; i < 60; i++) { const z = between(4, -165), side = rnd() < 0.5 ? -1 : 1; lamps.push({ x: side * between(16, 25), z, s: between(0.8, 2.2), ry: between(0, 6.3) }); }
  // the terminal is under there somewhere
  for (const [x, z, s] of [[0, -186, 1.9], [-26, -176, 1.25], [27, -178, 1.35], [-13, -200, 2.2], [14, -204, 2]]) towers.push({ x, y: -2, z, s, ry: x });
  e.group.add(field(L(4), bones, ribs), field(L(8), flesh, roots), field(L(7), flesh, lamps, false), field(L(9), flesh, towers));
  for (const side of [-1, 1]) { const m = new Mesh(L(6), flesh); m.position.set(side * 13, -1, -158); m.scale.setScalar(4); m.rotation.y = side > 0 ? PI : 0; m.rotateZ(0.35); m.castShadow = true; e.group.add(m); }
  e.nestGeo = L(3);
  e.nestMat = flesh;
}

/** the hall: the walls taken, and at the south end what she keeps there */
export async function lair(e, gfx, noise) {
  const { flesh, bones, L } = await kit(gfx, noise), [rnd, between] = dice(77), ribs = [], roots = [], lamps = [], J = (e.jun = { x: 0, z: 14.4, y: 1.55 });
  for (let i = 0; i < 6; i++) for (const side of [-1, 1]) if (side > 0 || i % 2) ribs.push({ x: side * 18.6, y: -0.8, z: -26 + i * 7.6 + between(-1, 1), s: between(12.4, 14), ry: (side > 0 ? PI : 0) + between(-0.12, 0.12), rx: between(-0.08, 0.08) });
  for (let i = 0; i < 46; i++) { const a = between(0, 6.3), wall = rnd() < 0.65, x = wall ? (rnd() < 0.5 ? -1 : 1) * between(14.6, 19) : J.x + sin(a) * between(2.4, 6), z = wall ? between(-28, 16) : J.z + 1 - abs(cos(a)) * between(1, 4); roots.push({ x, z, s: between(0.5, 1.7), ry: between(0, 6.3) }); }
  for (let i = 0; i < 20; i++) lamps.push({ x: (rnd() < 0.5 ? -1 : 1) * between(16.5, 19), z: between(-28, 16), s: between(0.6, 1.3), ry: between(0, 6.3) });
  e.group.add(field(L(4), bones, ribs), field(L(8), flesh, roots), field(L(7), flesh, lamps, false));
  for (const side of [-1, 1]) { const m = new Mesh(L(6), flesh); m.position.set(side * 8.2, -0.6, -29.2); m.scale.setScalar(2.3); m.rotation.y = side > 0 ? PI : 0; m.rotateZ(0.2); m.castShadow = true; e.group.add(m); }
  // the lines that run from him to everything
  const cable = (a, b, sag, r) => { const m = a.clone().lerp(b, 0.5); m.y -= sag; const c = new CatmullRomCurve3([a, a.clone().lerp(m, 0.55), m, b]), g = new TubeGeometry(c, 40, r, 7), p = g.attributes.position, q = new Vector3();
    // thin where they go into him, and swollen here and there on the way out
    for (let i = 0; i < p.count; i++) { const t = ((i / 8) | 0) / 40, k = (0.2 + 0.8 * smooth(0.02, 0.5, t)) * (1 + 0.22 * sin(t * 31 + r * 90)); c.getPointAt(t, q); p.setXYZ(i, q.x + (p.getX(i) - q.x) * k, q.y + (p.getY(i) - q.y) * k, q.z + (p.getZ(i) - q.z) * k); }
    g.computeVertexNormals();
    return g; };
  const cord = stdMat({ color: 0x1c100e, roughness: 0.42 }, { key: 'cord', uniforms: { nz: V(noise), uSay: (J.say = V(0.4)) }, fPars: GRAIN_PARS + 'uniform float uSay;', normal: '#include <normal_fragment_maps>\n normal=grainN(normal,grain(vWP*.9)*.16,.5);',
    // what he sends goes out along them
    emissive: 'float pl=fract(length(vWP-vec3(0.,2.8,14.5))*.11-uTime*.55); totalEmissiveRadiance+=vec3(.05,.30,.36)*pow(1.-pl,14.)*uSay;' });
  const chest = new Vector3(J.x, J.y + 1.25, J.z + 0.1);
  for (const [x, y, z, s, r] of [[-19, 11, 6, 1.4, 0.1], [19, 11.5, 4, 1.6, 0.12], [-7, 12.8, 10, 0.4, 0.09], [7, 12.8, 9, 0.5, 0.08], [-3, 12.9, 17, 0.1, 0.12], [3.4, 12.9, 17, 0.1, 0.1], [-13, 0.1, 12, 0.9, 0.11], [13, 0.1, 11, 0.8, 0.1], [-6, 0, 9.4, 0.5, 0.07], [6, 0, 9.8, 0.5, 0.07]]) {
    const m = new Mesh(cable(chest.clone().add(new Vector3(Math.sign(x) * 0.24, between(-0.5, 0.35), 0.1)), new Vector3(x, y, z), s, r), cord);
    m.castShadow = true;
    e.group.add(m);
  }
  J.light = new PointLight(new Color(0.35, 0.85, 1), 6, 24, 1.6);
  J.light.position.set(J.x, J.y + 1.5, J.z - 1);
  e.group.add(J.light);
  J.k = 0.25;
}
