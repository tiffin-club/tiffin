import { Color, Mesh, PlaneGeometry, ShaderMaterial, AdditiveBlending, Vector3 } from 'three';
import { U } from './render.js';
import { explodeAt, fx, hurtPlayer, hurtMate, player, scene, snd, squad, world } from './game.js';

/**
 * What is about to hurt, drawn on the floor before it does.
 * kind 0 a circle, 1 a sector (`arc` half angle, `yaw`), 2 a lane (`r` long, `w` half wide, `yaw`), 3 a ring that spreads
 */
export let hazards = [];
const { abs, atan2, cos, hypot, max, min, sin, random: rand } = Math, range = (a, b) => a + (b - a) * rand(), v3 = (x, y, z) => new Vector3(x, y, z);
const HOT = [1.9, 0.42, 0.16], COLD = [0.35, 1.7, 2.1], meshes = [];
const mat = () =>
  new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { k: { value: 0 }, arc: { value: 1 }, w: { value: 1 }, a: { value: 1 }, kind: { value: 0 }, col: { value: new Color() }, uTime: U.uTime },
    vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 p; uniform float k,arc,w,a,kind,uTime; uniform vec3 col;
      void main(){ float l=length(p),f=fwidth(l)*1.5+.004,e=0.,s=0.;
       if(kind<.5){ e=smoothstep(f*2.,0.,abs(l-.985)); s=step(l,.985)*(.10+.32*step(l,k)); }
       else if(kind<1.5){ float t=abs(atan(p.x,-p.y)); float in_=step(t,arc)*step(l,.985); e=in_*max(smoothstep(f*2.,0.,abs(l-.985)),smoothstep(.03,0.,(arc-t)*l)); s=in_*(.08+.34*step(l,k))*(.75+.25*step(.5,fract(l*7.-uTime*2.))); }
       else if(kind<2.5){ float in_=step(abs(p.x),w)*step(p.y,0.)*step(-p.y,.99); e=in_*smoothstep(f*3.,0.,w-abs(p.x)); s=in_*(.08+.36*step(-p.y,k))*(.7+.3*step(.5,fract(-p.y*9.-uTime*3.))); }
       else { e=smoothstep(.07,0.,abs(l-.92)); }
       float v=max(e,s)*a; if(v<.004) discard; gl_FragColor=vec4(col*v,1.); }`,
  });
export function warn(x, z, r, t, o = {}) {
  const h = { x, z, r, t, T: t, kind: 0, yaw: 0, ...o };
  hazards.push(h);
  return h;
}
export const clearHazards = () => (hazards = []);
export const inside = (h, x, z, pad = 0) => {
  const dx = x - h.x, dz = z - h.z, d = hypot(dx, dz);
  if (h.kind === 1) return d < h.r + pad && abs(wrap(atan2(-dx, -dz) - h.yaw)) < h.arc + pad * 0.1;
  if (h.kind === 2) {
    const f = -dx * sin(h.yaw) - dz * cos(h.yaw), s = dx * cos(h.yaw) - dz * sin(h.yaw);
    return f > -pad && f < h.r + pad && abs(s) < h.w + pad;
  }
  return h.kind === 0 && d < h.r + pad;
};
const wrap = (a) => ((((a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
/** a stroke from above: hers hurts everyone below it */
function strike(h) {
  const y = world.ground(h.x, h.z);
  fx.bolt(v3(h.x + range(-2, 2), y + 12.6, h.z + range(-2, 2)), v3(h.x, y, h.z), { w: 0.22, life: 0.28, br: 4, col: [1.0, 3.0, 3.8] });
  fx.p({ x: h.x, y: y + 0.6, z: h.z, size: 7, life: 0.14, cell: 8, col: [1.2, 3.4, 4.2], add: 1 });
  fx.sparks(h.x, y + 0.1, h.z, 0, 2, 0, 8, [2, 5, 6]);
  fx.decal(h.x, h.z, 3, 14, [0.01, 0.01, 0.014]);
  snd.zap(0.7);
  U.uFlash.value = max(U.uFlash.value, 0.35);
  if (inside(h, player.p.x, player.p.z)) hurtPlayer(h.dmg || 36, h.x, h.z);
  for (const n of squad) if (n.hp > 0 && inside(h, n.x, n.z)) hurtMate(n, 46);
}
export function updateHazards(dt) {
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.t -= dt;
    if (h.follow) h.follow(h);
    if (h.kind === 3) {
      h.r += dt * (h.v || 15);
      const n = hypot(player.p.x - h.x, player.p.z - h.z);
      if (!h.done && abs(n - h.r) < 1 && player.p.y < world.ground(player.p.x, player.p.z) + 0.7) {
        h.done = 1;
        hurtPlayer(h.dmg || 38, h.x, h.z);
        player.dv.set(((player.p.x - h.x) / n) * 13, 0, ((player.p.z - h.z) / n) * 13);
      }
    }
    if (h.t <= 0) {
      hazards.splice(i, 1);
      if (h.bolt) strike(h);
      if (h.end) h.end(h);
    }
  }
  while (meshes.length < min(24, hazards.length)) {
    const m = new Mesh(new PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2), mat());
    m.frustumCulled = false;
    m.renderOrder = 6;
    scene.add(m);
    meshes.push(m);
  }
  meshes.forEach((m, i) => {
    const h = hazards[i], u = m.material.uniforms;
    m.visible = !!h && !h.hide;
    if (!h) return;
    m.position.set(h.x, world.ground(h.x, h.z) + 0.07, h.z);
    m.rotation.y = h.yaw;
    m.scale.setScalar(h.r);
    u.k.value = 1 - h.t / h.T;
    u.kind.value = h.kind;
    u.arc.value = h.arc || 3.2;
    u.w.value = (h.w || 1) / h.r;
    u.a.value = h.kind === 3 ? h.t / h.T : h.a || 1;
    u.col.value.setRGB(...(h.col || (h.kind === 3 || h.bolt ? COLD : HOT)));
  });
}
/** the carrier's gun: a mark, a breath, then a pillar of light that walks a little way */
export function orbital(x, z) {
  warn(x, z, 9, 1.7, {
    col: COLD,
    end() {
      let n = 0;
      const hit = () => {
        const X = x + sin(n * 2.1) * n * 1.7, Z = z + cos(n * 2.1) * n * 1.7, y = world.ground(X, Z);
        fx.beam(v3(X, y + 160, Z), v3(X, y, Z), [0.6, 2.6, 6], 3.4, 0.42);
        fx.beam(v3(X, y + 160, Z), v3(X, y, Z), [3, 5, 7], 1, 0.3);
        explodeAt(X, y, Z, 9, 420, { k: 1.5, pl: 1, safe: 1 });
        U.uFlash.value = max(U.uFlash.value, 0.4);
        if (n % 3 === 0) snd.tape.play('bombard', { g: 0.9, rate: 0.9 + n * 0.03 });
        if (++n < 7) warn(X, Z, 9, 0.24, { hide: 1, end: hit });
      };
      hit();
    },
  });
  snd.t({ f: 60, f2: 420, d: 1.6, g: 0.25, w: 'sawtooth' });
}
