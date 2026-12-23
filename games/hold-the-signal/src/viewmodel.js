// What the first person sees in their own hands besides the gun: the flash at the muzzle and the assault injector.
import {
  AdditiveBlending, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, TorusGeometry, Vector2,
} from 'three';

const NOISE = `float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;

/** The flash is a child of the gun, so it can never leave the muzzle: a star that faces the eye and three tongues along the bore. */
export class MuzzleFlash {
  constructor(at) {
    this.g = new Group();
    this.g.position.set(...at);
    this.t = 1;
    const mat = (star) =>
      new ShaderMaterial({
        transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
        uniforms: { k: { value: 0 }, s: { value: 0 }, hot: { value: 0 } },
        vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 u; uniform float k,s,hot; ${NOISE}
        void main(){ float f;
        ${star
            ? 'vec2 p=(u-.5)*2.; float r=length(p),a=atan(p.y,p.x); float ray=pow(abs(sin(a*2.5+s*6.)),6.)*.55+pow(abs(sin(a*1.5+s*9.)),10.)*.35; float n=vn(vec2(a*3.+s*20.,r*4.-s*9.)); f=smoothstep(.30+ray*.75*n+.12,0.,r)*1.25+smoothstep(.16,0.,r)*2.;'
            : 'float x=abs(u.x-.5)*2.; float n=vn(vec2(u.x*5.+s*31.,u.y*4.-s*17.)); float w=mix(.30,.75,sin(min(1.,u.y*1.5)*3.14159))*(1.-u.y*.7); f=smoothstep(w,w*.2,x+n*.28)*smoothstep(1.,.35,u.y+n*.35)*1.5;'}
        f*=k; vec3 c=mix(vec3(1.,.24,.05),vec3(1.,.80,.46),clamp(f*.8,0.,1.))*f*7.; gl_FragColor=vec4(mix(c,c*vec3(1.1,.7,.6),hot),1.); }`,
      });
    this.star = new Mesh(new PlaneGeometry(0.34, 0.34), mat(true));
    this.star.position.z = -0.01;
    this.g.add(this.star);
    this.tongues = [];
    const geo = new PlaneGeometry(0.13, 0.36).translate(0, 0.18, 0).rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const m = new Mesh(geo, mat(false));
      m.rotation.z = (i * Math.PI) / 3;
      this.g.add(m);
      this.tongues.push(m);
    }
    this.g.renderOrder = 5;
    this.g.visible = false;
  }
  fire(hot) {
    this.t = 0;
    const s = Math.random();
    this.g.rotation.z = s * 6.28;
    this.star.scale.setScalar(0.75 + Math.random() * 0.5);
    this.tongues.forEach((m) => m.scale.set(1, 1, 0.65 + Math.random() * 0.7));
    for (const m of [this.star, ...this.tongues]) { m.material.uniforms.s.value = s; m.material.uniforms.hot.value = hot ? 1 : 0; }
  }
  update(dt) {
    this.t += dt;
    const k = this.t < 0.012 ? 1 : Math.max(0, 1 - (this.t - 0.012) / 0.034);
    this.g.visible = k > 0.02;
    for (const m of [this.star, ...this.tongues]) m.material.uniforms.k.value = k;
  }
}

/** The assault injector: a pressed-steel sleeve, a glass vial that empties, a sprung needle shroud. */
export function makeInjector() {
  const g = new Group();
  const steel = new MeshStandardMaterial({ color: 0x3b3f43, metalness: 0.85, roughness: 0.42 });
  const worn = new MeshStandardMaterial({ color: 0x8a8d8c, metalness: 0.9, roughness: 0.3 });
  const grip = new MeshStandardMaterial({ color: 0x15171a, metalness: 0.1, roughness: 0.82 });
  const warn = new MeshStandardMaterial({ color: 0x9c2a14, metalness: 0.2, roughness: 0.55 });
  const glass = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, transparent: true, opacity: 0.22, clearcoat: 1 });
  const fluid = new MeshStandardMaterial({ color: 0x40060a, emissive: 0xff2408, emissiveIntensity: 1.7, roughness: 0.2 });
  const lathe = (pts, mat, n = 28) => { const m = new Mesh(new LatheGeometry(pts.map((p) => new Vector2(p[0], p[1])), n), mat); g.add(m); return m; };
  // along +y: butt, grip, cage around the vial, shroud, needle
  lathe([[0, -0.102], [0.012, -0.102], [0.0165, -0.098], [0.0165, -0.088], [0.013, -0.085], [0.013, -0.078]], warn);
  lathe([[0.0155, -0.08], [0.0185, -0.076], [0.0185, -0.066], [0.0172, -0.064], [0.0172, -0.06], [0.0185, -0.058], [0.0185, -0.048], [0.0172, -0.046], [0.0172, -0.042], [0.0185, -0.04], [0.0185, -0.03], [0.0172, -0.028], [0.0172, -0.024], [0.0185, -0.022], [0.0185, -0.008], [0.016, -0.004]], grip);
  lathe([[0.0165, -0.006], [0.0195, -0.003], [0.0195, 0.003], [0.0165, 0.006]], worn);
  lathe([[0.0125, 0.004], [0.0125, 0.058]], glass);
  const f = lathe([[0, 0], [0.0108, 0], [0.0108, 0.052], [0, 0.052]], fluid, 20);
  f.position.y = 0.005;
  for (let i = 0; i < 4; i++) {
    const rail = new Mesh(new CylinderGeometry(0.0021, 0.0021, 0.06, 8), worn);
    rail.position.set(Math.cos((i * Math.PI) / 2 + 0.4) * 0.0155, 0.031, Math.sin((i * Math.PI) / 2 + 0.4) * 0.0155);
    g.add(rail);
  }
  lathe([[0.0165, 0.056], [0.0195, 0.059], [0.0195, 0.066], [0.017, 0.07], [0.012, 0.084], [0.0105, 0.096], [0.0085, 0.098], [0, 0.098]], steel);
  const ring = new Mesh(new TorusGeometry(0.0195, 0.0016, 8, 28), warn);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.0625;
  g.add(ring);
  const needle = new Mesh(new CylinderGeometry(0.0009, 0.0006, 0.034, 8), worn);
  needle.position.y = 0.112;
  g.add(needle);
  return { g, set: (left) => { f.scale.y = Math.max(0.02, left); fluid.emissiveIntensity = 0.3 + 1.6 * left; } };
}
