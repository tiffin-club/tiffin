// The scope: how much it magnifies, and the marks it puts on what is worth hitting.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, Points, ShaderMaterial, Sphere, Vector3 } from 'three';

export const POWERS = [2.5, 4];
const RAD = Math.PI / 360;
/** Vertical field of view that magnifies `x` times against `base` degrees. */
export const zoomFov = (base, x) => Math.atan(Math.tan(base * RAD) / x) / RAD;
/** How far a picture at `fov` is magnified against `base`; aim speed is divided by it. */
export const power = (base, fov) => Math.tan(base * RAD) / Math.tan(fov * RAD);

const MAX = 48;
/** Rings on weak points, drawn in the world so terrain hides them. */
export class WeakMarks {
  constructor() {
    const g = new BufferGeometry();
    this.a = new Float32Array(MAX * 4);
    this.at = new BufferAttribute(this.a, 4).setUsage(DynamicDrawUsage);
    g.setAttribute('position', new BufferAttribute(new Float32Array(MAX * 3), 3));
    g.setAttribute('m', this.at);
    g.boundingSphere = new Sphere(new Vector3(), 1e6);
    this.u = { on: { value: 0 }, px: { value: 1 }, t: { value: 0 } };
    this.m = new Points(g, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: this.u,
      vertexShader: 'attribute vec4 m; uniform float px; varying float k; void main(){ vec4 v=viewMatrix*vec4(m.xyz,1.); gl_Position=projectionMatrix*v; k=m.w; gl_PointSize=clamp(projectionMatrix[1][1]*abs(m.w)/-v.z*px,px*.022,px*.13); if(abs(m.w)<.001) gl_Position=vec4(2.); }',
      fragmentShader: 'uniform float on; varying float k; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p),w=fwidth(r)*1.2; float ring=smoothstep(w*1.6,0.,abs(r-.82)); float a=abs(atan(p.y,p.x)); float gap=step(.42,abs(fract((atan(p.y,p.x)/1.5708)+.5)-.5)*2.); vec3 c=k<0.?vec3(.25,1.5,1.7):vec3(1.9,.62,.10); gl_FragColor=vec4(c*(ring*gap+smoothstep(.95,0.,r)*.10)*on,1.); }',
    }));
    this.m.frustumCulled = false;
    this.m.renderOrder = 30;
  }
  /** list: [x, y, z, radius]; a negative radius is the squad spotter's own mark. */
  set(list, on, px) {
    const n = Math.min(MAX, list.length);
    for (let i = 0; i < n; i++) this.a.set(list[i], i * 4);
    this.m.geometry.setDrawRange(0, n);
    this.m.visible = on > 0.02 && n > 0;
    this.u.on.value = on;
    this.u.px.value = px;
    this.at.needsUpdate = true;
  }
}
