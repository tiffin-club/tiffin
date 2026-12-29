import { FLAT, NX, NZ, type Water } from './water.js';
/*
 * What draws the objets of the sign-in (objets.ts): geometry and light on WebGL 2, with no picture and no library. A shape is
 * a mesh of [place, normal, where on it]; the Studio draws each with its shadow, its floor and the line it starts from.
 */
export type V3 = [number, number, number];
export type V2 = [number, number];
/** Four by four, a column after another, as WebGL takes it. */
export type M4 = number[];
/** Eight numbers a corner; `lathe`, its corners are a profile the shader turns about the upright axis. */
export interface Mesh {
  v: number[];
  ix: number[];
  lathe: number;
}
export interface Poured {
  a: WebGLVertexArrayObject;
  n: number;
  lathe: number;
  b: WebGLBuffer;
  i: WebGLBuffer;
  /** Which pouring this is: no two are the same, so whoever drew from it can tell that it is another shape by now. */
  nth: number;
}
export interface Mat {
  c: V3;
  c2?: V3;
  metal?: number;
  rough: number;
  coat?: number;
  glow?: number;
  thin?: number;
  kind?: number;
  bow?: number;
  wob?: number;
}
export interface Part {
  m: Poured;
  O: M4;
  mat: Mat;
  turn?: number;
}
export interface Thing {
  M: M4;
  R: M4;
  parts: Part[];
  made: number;
  foot: number;
  fog: number;
  glow: number;
  lamp: [number, number, number, number] | null;
  warm?: V3;
  /** Its place among the shadows, the same from one picture to the next, so that a shadow that has not changed is not drawn again; without one, its place among the things. */
  at?: number;
}
export interface Line extends Mesh {
  w: number;
  c: V3;
  a: number;
}
export interface Scene {
  vp: M4;
  eye: V3;
  dark: number;
  floor: V3;
  things: Thing[];
  lines: Line[];
  /** Something of the page's own (a card under the canvas) that stands among them. */
  card?: Card;
  /** The water they stand in, while it moves. */
  water?: Water;
  /** How many looks at a shadow make its edge soft: 12, or fewer on a machine that cannot keep up. */
  taps?: number;
}
/** A board that stands on the floor at the middle of the room, leaning back by `lean` so that it faces the eye; `w` and `h` in the room's own size, `c` the light it gives back. */
export interface Card {
  w: number;
  h: number;
  lean: number;
  c: V3;
  shape: Mesh;
}

export const V = {
  id: (): M4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul: (a: M4, b: M4): M4 => {
    const o: M4 = new Array<number>(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!;
    return o;
  },
  at: (x: number, y: number, z: number): M4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  size: (x: number, y = x, z = x): M4 => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
  rx: (a: number): M4 => {
    const c = Math.cos(a),
      s = Math.sin(a);
    return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  },
  ry: (a: number): M4 => {
    const c = Math.cos(a),
      s = Math.sin(a);
    return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  },
  rz: (a: number): M4 => {
    const c = Math.cos(a),
      s = Math.sin(a);
    return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  },
  all: (...m: M4[]): M4 => m.reduce((a, b) => V.mul(a, b)),
  norm: (a: V3): V3 => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  cross: (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  sub: (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot: (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
};

export const ID = V.id();
/* ---------- shapes ---------- */
/** A line through points [x, y, fillet]: every corner is rounded, since a real edge always catches the light. */
export function path(pts: [number, number, number?][], close = false): V2[] {
  const o: V2[] = [],
    n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i]!,
      f = p[2] || 0,
      a = pts[(i + n - 1) % n]!,
      b = pts[(i + 1) % n]!;
    if (!f || (!close && (i === 0 || i === n - 1))) {
      o.push([p[0], p[1]]);
      continue;
    }
    const u = [a[0] - p[0], a[1] - p[1]],
      v = [b[0] - p[0], b[1] - p[1]],
      lu = Math.hypot(...u),
      lv = Math.hypot(...v),
      k = Math.min(f, lu * 0.49, lv * 0.49),
      q = [p[0] + (u[0]! / lu) * k, p[1] + (u[1]! / lu) * k],
      r = [p[0] + (v[0]! / lv) * k, p[1] + (v[1]! / lv) * k];
    const m = f < 0.015 ? 3 : 6;
    for (let j = 0; j <= m; j++) {
      const t = j / m,
        s = 1 - t;
      o.push([s * s * q[0]! + 2 * s * t * p[0] + t * t * r[0]!, s * s * q[1]! + 2 * s * t * p[1] + t * t * r[1]!]);
    }
  }
  return o;
}
export const arc = (cx: number, cy: number, r: number, a: number, b: number, n = 24, ry = r): V2[] =>
  Array.from({ length: n + 1 }, (_, i): V2 => {
    const t = a + ((b - a) * i) / n;
    return [cx + r * Math.cos(t), cy + ry * Math.sin(t)];
  });
/** A profile [r, y] turned about the upright axis, in two halves that can grow round from its two silhouettes. */
export function lathe(P: V2[], seg = 72): Mesh {
  const v: number[] = [],
    ix: number[] = [],
    N = P.map((_, i): V2 => {
      const a = P[Math.max(0, i - 1)]!,
        b = P[Math.min(P.length - 1, i + 1)]!,
        x = b[1] - a[1],
        y = a[0] - b[0],
        l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    });
  // Whichever way its profile is told, it looks outward.
  if (P.reduce((sum, p, i) => sum + (i ? p[0] * (N[i]![0] * p[0] + N[i]![1] * p[1]) * Math.hypot(p[0] - P[i - 1]![0], p[1] - P[i - 1]![1]) : 0), 0) < 0) for (const n of N) [n[0], n[1]] = [-n[0], -n[1]];
  const len = [0];
  for (let i = 1; i < P.length; i++) len.push(len[i - 1]! + Math.hypot(P[i]![0] - P[i - 1]![0], P[i]![1] - P[i - 1]![1]));
  for (let h = 0; h < 2; h++)
    for (let j = 0; j <= seg / 2; j++) for (let i = 0; i < P.length; i++) v.push(P[i]![0], P[i]![1], h * Math.PI, N[i]![0], N[i]![1], 0, j / (seg / 2), len[i]! / len[len.length - 1]!);
  const w = P.length,
    m = seg / 2 + 1;
  for (let h = 0; h < 2; h++)
    for (let j = 0; j < seg / 2; j++)
      for (let i = 0; i < w - 1; i++) {
        const a = (h * m + j) * w + i,
          b = a + w;
        ix.push(a, a + 1, b, b, a + 1, b + 1);
      }
  return { v, ix, lathe: 1 };
}
/** An outline drawn through depth, its rim bevelled. */
export function extrude(S: V2[], d: number, e = 0.02): Mesh {
  const v: number[] = [],
    ix: number[] = [],
    n = S.length,
    T = S.map((_, i): V2 => {
      const a = S[(i + n - 1) % n]!,
        b = S[(i + 1) % n]!,
        x = b[1] - a[1],
        y = a[0] - b[0],
        l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    });
  const ring = (z: number, k: number, nz: number, nr: number): number => {
      const at = v.length / 8;
      for (let i = 0; i <= n; i++) {
        const p = S[i % n]!,
          t = T[i % n]!;
        v.push(p[0] - t[0] * k, p[1] - t[1] * k, z, t[0] * nr, t[1] * nr, nz, i / n, z / d + 0.5);
      }
      return at;
    },
    R: number[] = [];
  for (let s = 0; s <= 5; s++) {
    const a = ((s / 5) * Math.PI) / 2;
    R.push(ring(d / 2 - e + e * Math.cos(a), e - e * Math.sin(a), Math.cos(a), Math.sin(a)));
  }
  for (let s = 0; s <= 5; s++) {
    const a = ((s / 5) * Math.PI) / 2;
    R.push(ring(-d / 2 + e - e * Math.sin(a), e - e * Math.cos(a), -Math.sin(a), Math.cos(a)));
  }
  for (let k = 0; k < R.length - 1; k++)
    for (let i = 0; i < n; i++) {
      const a = R[k]! + i,
        b = R[k + 1]! + i;
      ix.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const cx = S.reduce((s, p) => s + p[0], 0) / n,
    cy = S.reduce((s, p) => s + p[1], 0) / n;
  for (const [z, s] of [
    [d / 2, 1],
    [-d / 2, -1],
  ] as V2[]) {
    const c = v.length / 8;
    v.push(cx, cy, z, 0, 0, s, 0.5, 0.5);
    for (let i = 0; i <= n; i++) {
      const p = S[i % n]!,
        t = T[i % n]!;
      v.push(p[0] - t[0] * e, p[1] - t[1] * e, z, 0, 0, s, 0.5, 0.5);
    }
    for (let i = 0; i < n; i++) ix.push(...(s > 0 ? [c, c + 1 + i, c + 2 + i] : [c, c + 2 + i, c + 1 + i]));
  }
  return { v, ix, lathe: 0 };
}

/** Boxes and loose sheets, gathered into one mesh: quads of four corners, each with its own normal and place. */
export class Heap implements Mesh {
  v: number[] = [];
  ix: number[] = [];
  lathe = 0;
  quad(
    a: V3,
    b: V3,
    c: V3,
    d: V3,
    t: V2[] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  ): this {
    const i = this.v.length / 8,
      m = V.norm(V.cross(V.sub(b, a), V.sub(d, a)));
    [a, b, c, d].forEach((p, k) => this.v.push(...p, ...m, ...t[k]!));
    this.ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
    return this;
  }
  box(m: M4, x: V2, y: V2, z: V2): this {
    const P = (a: number, b: number, c: number): V3 => [m[0]! * a + m[4]! * b + m[8]! * c + m[12]!, m[1]! * a + m[5]! * b + m[9]! * c + m[13]!, m[2]! * a + m[6]! * b + m[10]! * c + m[14]!],
      [a, b] = x,
      [c, d] = y,
      [e, f] = z;
    this.quad(P(a, c, f), P(b, c, f), P(b, d, f), P(a, d, f));
    this.quad(P(b, c, e), P(a, c, e), P(a, d, e), P(b, d, e));
    this.quad(P(a, c, e), P(a, c, f), P(a, d, f), P(a, d, e));
    this.quad(P(b, c, f), P(b, c, e), P(b, d, e), P(b, d, f));
    this.quad(P(a, d, f), P(b, d, f), P(b, d, e), P(a, d, e));
    this.quad(P(a, c, e), P(b, c, e), P(b, c, f), P(a, c, f));
    return this;
  }
}

/** A round bar bent along a flat curve. */
export function tube(C: V2[], r: (t: number) => number, k = 14): Mesh {
  const v: number[] = [],
    ix: number[] = [],
    n = C.length;
  for (let i = 0; i < n; i++) {
    const a = C[Math.max(0, i - 1)]!,
      b = C[Math.min(n - 1, i + 1)]!,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      nx = -(b[1] - a[1]) / l,
      ny = (b[0] - a[0]) / l,
      q = r(i / (n - 1));
    for (let j = 0; j <= k; j++) {
      const t = (j / k) * 2 * Math.PI,
        c = Math.cos(t),
        s = Math.sin(t);
      v.push(C[i]![0] + nx * c * q, C[i]![1] + ny * c * q, s * q, nx * c, ny * c, s, j / k, i / (n - 1));
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < k; j++) {
      const a = i * (k + 1) + j,
        b = a + k + 1;
      ix.push(a, b, a + 1, a + 1, b, b + 1);
    }
  return { v, ix, lathe: 0 };
}

/* ---------- light ---------- */
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
`;
const LIGHT = `
uniform vec3 uL;uniform float uDark;uniform vec3 uFloor;
float box(vec3 d,vec3 z,vec3 x,vec2 h,float e){float k=dot(d,z);if(k<=.02)return 0.;vec3 y=cross(z,x);vec2 q=abs(vec2(dot(d,x),dot(d,y))/k)-h;vec2 s=smoothstep(vec2(e),vec2(-e),q);return s.x*s.y*smoothstep(.02,.2,k);}
/* The studio round the objets: a page-coloured floor, one wide soft light, one tall strip, and two black cards that give polished metal its edges. */
vec3 room(vec3 d,float r){
  float e=.05+r*1.1,up=smoothstep(-.06-r*.9,.06+r*.9,d.y);
  vec3 sky=mix(vec3(.46,.465,.47)+.42*smoothstep(-.1,1.,d.y),vec3(.045,.046,.05)+.075*smoothstep(-.1,1.,d.y),uDark);
  vec3 c=mix(uFloor*mix(.86,.8,uDark),sky,up);
  float card=box(d,normalize(vec3(.95,.12,.28)),normalize(vec3(-.28,0.,.95)),vec2(.3,.9),e)+box(d,normalize(vec3(-.98,.05,-.2)),normalize(vec3(.2,0.,-.98)),vec2(.34,.8),e)+.8*box(d,normalize(vec3(.1,.16,1.)),vec3(1.,0.,0.),vec2(1.5,.13),e);
  c*=1.-.93*min(1.,card)*(1.-.4*r);
  float soft=1./(1.+7.*r*r);
  c+=vec3(1.,.985,.96)*mix(1.9,3.4,uDark)*soft*box(d,normalize(vec3(-.52,.74,.5)),normalize(vec3(.70,0.,.72)),vec2(.62,.4),e);
  c+=vec3(.95,.975,1.)*mix(1.15,1.7,uDark)*soft*box(d,normalize(vec3(.80,.30,-.32)),normalize(vec3(.37,0.,.93)),vec2(.13,.95),e);
  c+=vec3(1.)*mix(.5,.5,uDark)*soft*box(d,normalize(vec3(.25,.5,.9)),normalize(vec3(-.9,0.,.25)),vec2(.1,.5),e);
  return c;}
/* The card: how much of a ray from p along d it stops, its edge the softer the further off it is; and what is seen or lit by it from there. */
uniform vec4 uCd;uniform vec3 uCc;
float stops(vec3 p,vec3 d,float e){if(uCd.x<=0.)return 0.;vec3 m=vec3(0.,uCd.z,uCd.w);float k=dot(d,m);if(abs(k)<1e-4)return 0.;float t=-dot(p,m)/k;if(t<=.001)return 0.;vec3 q=p+d*t;vec2 a=vec2(abs(q.x)-uCd.x,abs(dot(q,vec3(0.,uCd.w,-uCd.z))-uCd.y*.5)-uCd.y*.5);float s=.012+e*t;a=smoothstep(vec2(s),vec2(-s),a);return a.x*a.y;}
vec3 fall(vec3 n){float h=n.y*.5+.5;return mix(mix(uFloor*.50,vec3(.66,.665,.68),h),mix(uFloor*.9,vec3(.05,.052,.06),h),uDark);}
`;
/* How the water slopes at a place of the floor, to the right and to the front. `uWv`: the middle of the sheet and one over its size; none, all of it flat. */
const WAVE = `
uniform sampler2D uWa;uniform vec4 uWv;
vec2 wave(vec2 p){return uWv.z>0.?textureLod(uWa,(p-uWv.xy)*uWv.zw+.5,0.).xy:vec2(0.);}
`;
/* The first four looks at a shadow go to all sides of the place: where they agree, it is well inside the shadow or well outside, and the others, which only make its edge soft, are not taken. */
const SHADE = `
uniform sampler2DShadow uSh;uniform int uTaps;uniform vec4 uTile;uniform mat4 uLM;
const vec2 K[12]=vec2[](vec2(-.840,-.074),vec2(-.203,.621),vec2(.185,-.893),vec2(.896,.412),vec2(-.326,-.406),vec2(.962,-.195),vec2(-.696,.457),vec2(.507,.064),vec2(.473,-.480),vec2(.519,.767),vec2(-.322,-.933),vec2(-.792,-.598));
float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float look(vec3 s,mat2 m,float b,int i,int n){float t=0.;for(;i<n;i++)t+=textureLod(uSh,vec3(clamp(s.xy+m*K[i],.004,.996)*uTile.zw+uTile.xy,s.z-b),0.);return t;}
float lit(vec3 o,float w,float b){vec4 q=uLM*vec4(o,1.);vec3 s=q.xyz*.5+.5;if(max(abs(q.x),abs(q.y))>.985)return 1.;float a=hash(gl_FragCoord.xy)*6.283,c=cos(a),n=sin(a);mat2 m=mat2(c,n,-n,c)*w;float t=look(s,m,b,0,4);return t<.01||t>3.99?t*.25:(t+look(s,m,b,4,uTaps))/float(uTaps);}
`;
const VS =
  HEAD +
  `layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec2 t;
uniform mat4 uVP,uM,uO,uR;uniform float uLathe,uTurn,uWob;out vec3 W,N,O,P;out vec2 T;out float A;invariant gl_Position;
void main(){vec3 q=p,m=n;A=0.;if(uLathe>.5){float a=p.z+t.x*3.14159265*uTurn,r=p.x*(1.+uWob*(cos(a-.7)*sin(p.y*2.6)+.5*cos(2.*a+p.y*3.)));q=vec3(r*cos(a),p.y,-r*sin(a));m=vec3(n.x*cos(a),n.y,-n.x*sin(a));A=a;}
vec4 o=uO*vec4(q,1.);vec4 w=uM*uR*o;W=w.xyz;O=o.xyz;P=(uR*o).xyz;N=mat3(uR)*mat3(uO)*m;T=t;gl_Position=uVP*w;}`;
const FS =
  HEAD +
  LIGHT +
  SHADE +
  `in vec3 W,N,O,P;in vec2 T;in float A;uniform vec3 uEye,uC,uC2;uniform vec4 uLamp;uniform float uBow,uFog;uniform mat4 uR;uniform float uMetal,uRough,uCoat,uMade,uGlow,uThin;uniform int uKind;out vec4 F;
float line(float x,float w,float f){return (1.-smoothstep(w-f*.6,w+f*.6,abs(x)))*min(1.,w/f*1.6);}
float hump(float x,float m,float w){x=(x-m)/w;return exp(-x*x);}
/* The line of a mountain ridge: three sizes of crag, each with a sharp top. */
float vn(float x){float i=floor(x),k=x-i;return mix(fract(sin(i*127.1)*43758.55),fract(sin((i+1.)*127.1)*43758.55),k*k*(3.-2.*k));}
float crag(float x){return .56*(1.-abs(2.*vn(x)-1.))+.28*(1.-abs(2.*vn(x*2.3+7.)-1.))+.16*(1.-abs(2.*vn(x*5.1+3.)-1.));}
void main(){
  vec3 n=normalize(N),v=normalize(uEye-W);float face=1.;if(dot(n,v)<0.){n=-n;face=-1.;}
  vec3 c=uC;float r=uRough,metal=uMetal,coat=uCoat,glow=uGlow;
  if(uKind==1){ /* a dial: twelve marks, sixty finer ones, and a sunk middle */
    float d=length(O.xy-vec2(0.,uC2.x)),a=atan(O.x,O.y-uC2.x)/6.2831853;float h=fract(a*12.+.5)-.5,m=fract(a*60.+.5)-.5,k=d/uC2.y;
    float f=length(fwidth(O.xy))*.75;float q=line(k-.80,.10,f/uC2.y)*line(h*6.2831853/12.*d,.0085,f)+line(k-.945,.016,f/uC2.y)*line(m*6.2831853/60.*d,.0022,f)+line(k-.60,.0016,f/uC2.y)*.4;c=mix(c,vec3(.018,.017,.016),clamp(q,0.,1.));
  } else if(uKind==3){ /* glaze: breathes a little, pools where it gathers */
    float s=sin(O.y*7.+sin(A*2.)*.8)*.5+.5;c*=mix(vec3(1.),vec3(.965,.972,.955),s);
  } else if(uKind==4){ /* silk over ribs */
    c*=1.-.10*smoothstep(.0,.12,T.y)*step(.955,T.y);
  } else if(uKind==5){ /* a painted leaf. uC2.x 1: stripes of many colours, one to a fold; 0: hills behind hills in green and blue */
    float u=(T.x-.5)*2.,y=(T.y-.35)/.55,f=fwidth(y)*.7+.003;
    if(uC2.x>.5){float i=mod(floor(T.x*26.),13.);vec3 q=i<1.?vec3(.052,.115,.235):i<2.?c:i<3.?vec3(.31,.50,.42):i<4.?c:i<5.?vec3(.66,.42,.10):i<6.?c:i<7.?vec3(.55,.20,.17):i<8.?c:i<9.?vec3(.10,.27,.21):i<10.?c:i<11.?vec3(.40,.53,.60):i<12.?c:vec3(.74,.62,.36);c=mix(c,q,.86*smoothstep(.06,.06+f,y));}
    else{vec3 a=vec3(.36,.56,.51),b=vec3(.085,.29,.245),d=vec3(.030,.095,.20);
      float t=u*1.037,x=T.y*sin(t),z=T.y*cos(t),k=fwidth(z)+.002;
      float h=.40+.17*hump(x,-.34,.17)+.33*hump(x,.13,.15)+.14*hump(x,.52,.13)+.10*(crag(x*5.+4.1)-.4);c=mix(c,a,smoothstep(k,-k,z-h)*mix(.03,.80,exp(-max(0.,h-z)*9.)));
      h=.36+.22*hump(x,-.16,.13)+.11*hump(x,-.55,.16)+.17*hump(x,.36,.15)+.10*(crag(x*6.5+9.7)-.4);c=mix(c,uC,smoothstep(k,-k,z-h)*.75);c=mix(c,b,smoothstep(k,-k,z-h)*mix(.03,.92,exp(-max(0.,h-z)*11.)));
      h=.30+.12*hump(x,-.42,.15)+.13*hump(x,.18,.15)+.08*hump(x,.62,.14)+.08*(crag(x*8.+2.2)-.4);c=mix(c,uC,smoothstep(k,-k,z-h)*.7);c=mix(c,d,smoothstep(k,-k,z-h)*mix(.10,.92,exp(-max(0.,h-z)*12.)));}
    c*=.985+.03*sin(O.x*190.+3.*sin(O.y*61.))*sin(O.y*170.);
  } else if(uKind==6){ /* stone: veins and flecks */
    vec3 q=O*uC2.y;float w=sin(q.x*3.+2.*sin(q.y*2.3+q.z))*sin(q.y*3.7+1.7*sin(q.z*2.9))+.5*sin(q.z*7.+3.*sin(q.x*4.1));vec3 g=q*2.6,i=floor(g);float e=fract(sin(dot(i,vec3(12.9898,78.233,37.719)))*43758.5453);vec3 o=vec3(e,fract(e*57.3),fract(e*91.7))*.6+.2;float z=step(.45,e)*smoothstep(.17*e,.05*e,length(fract(g)-o));c*=.75+.35*w*.5+.25;c=mix(c,vec3(.83,.62,.32),z*uC2.x);metal=z*uC2.x;
  } else if(uKind==7){ /* a band with degrees cut into it */
    float a=fract(A/6.2831853*72.);float f=fwidth(A/6.2831853*72.),q=smoothstep(.10+f,.10-f,abs(a-.5))*step(fract(T.y*2.),.46);c*=1.-.8*q*min(1.,.14/max(f,.001));
  } else if(uKind==9){ /* white porcelain: the turning of the wheel, a breath of warmth where the fire touched it */
    c*=1.+.36*uDark;float b=sin(A+1.1)*sin(O.y*4.2+.4)+.42*sin(A*3.+O.y*8.)+.2*sin(A*7.-O.y*13.);c*=mix(vec3(1.),vec3(1.,.945,.885),smoothstep(.30,1.25,b)*.85);c*=mix(vec3(1.),vec3(.955,.985,1.),smoothstep(.55,.05,O.y)*.6);
    r+=.03*(sin(O.y*70.+sin(A*2.))*.5+.5);n=normalize(n+vec3(0.,.012*sin(O.y*62.+sin(A)*1.5),0.));
  } else if(uKind==8){ /* thin sticks, dark where one goes under the next */
    float f=fwidth(T.x),q=smoothstep(.22,.5,abs(T.x-.5));c*=1.-.62*q*clamp(1.4-f*2.2,.35,1.);
  }
  n=normalize(n+uBow*vec3(O.x-uC2.x*0.,O.y-.5,0.)*step(.9,abs(n.z)+0.)*1.);
  vec3 dn=dFdx(n),de=dFdy(n);r=sqrt(clamp(r*r+min(.18,.5*(dot(dn,dn)+dot(de,de))),.0016,1.));
  float nv=max(dot(n,v),.001);vec3 R=reflect(-v,n);
  float sh=lit(P+n*.019,.014,.004)*(1.-.92*stops(W,uL,.10)),low=1.-.45*exp(-max(O.y,0.)*7.)*(.5-.5*n.y);
  float nl=dot(n,uL),key=max(0.,nl)*sh;
  vec3 E=fall(n)*low*(.80+.20*sh)+vec3(1.,.985,.955)*key*mix(.70,1.2,uDark);
  if(uLamp.w>0.){vec3 l=uLamp.xyz-O;float dd=dot(l,l);E+=vec3(1.,.62,.30)*uLamp.w*max(0.,dot(normalize(mat3(transpose(uR))*n),l/sqrt(dd))*.8+.2)/(1.+9.*dd);}
  if(uCd.x>0.){vec3 m=vec3(0.,uCd.z,uCd.w),q=vec3(clamp(W.x,-uCd.x,uCd.x)*.7,vec2(uCd.w,-uCd.z)*uCd.y*.34),d=q-W;float dd=dot(d,d);d/=sqrt(dd);E+=uCc*max(0.,-dot(d,m))*max(0.,dot(n,d)*.85+.15)*(2.*uCd.x*uCd.y)/(3.14159*(dd+1.6));}
  vec3 dif=c*E*(1.-metal);
  if(uThin>0.){float back=max(0.,-nl);dif+=c*c*uThin*(back*mix(.8,1.2,uDark)+.25*fall(-n));}
  vec3 f0=mix(vec3(.04)*coat,c,metal);float fr=pow(1.-nv,5.);vec3 fs=f0+(max(vec3(1.-r),f0)-f0)*fr*mix(coat,1.,metal);fs*=1.-.42*(1.-uDark)*step(1.25,coat)*(1.-metal);
  float occ=mix(1.,sh,.35)*low;vec3 seen=room(R,r);if(uCd.x>0.&&dot(W,vec3(0.,uCd.z,uCd.w))>0.)seen=mix(seen,uCc*1.15,stops(W,R,.03+r*.55));vec3 spec=(seen+uDark*metal*vec3(.16,.155,.15)*(.55+.45*R.y))*fs*occ;
  if(metal>.5){vec3 h=normalize(uL+v);float a2=max(r*r*r*r,.0004),nh=max(dot(n,h),0.),dd=nh*nh*(a2-1.)+1.;spec+=c*key*min(6.,a2/(3.14*dd*dd))*.22;}
  spec=mix(spec,spec*(.30+.95*spec/max(fs,vec3(.02))),(1.-uDark)*max(metal*.7,step(1.2,coat)*.9));
  /* In the dark one more light, behind them to the right: it takes only the side the first one leaves, and is what parts them from the dark they stand in. At an edge the faces that just turn away are seen too: they look outward as they do, never further round than the edge, and only what is plainly seen from inside looks the other way. */
  if(uDark>0.){vec3 m=normalize(N);float q=dot(m,v);if(q<-.25){m=-m;q=-q;}m=normalize(m-v*min(q,0.));float e=1.-max(q,0.);
    spec+=uDark*smoothstep(-.05,.7,dot(m,vec3(.66,.36,-.66)))*mix(.6,1.,low)*mix(pow(e,4.5)*(vec3(.15)+c*3.6)+.10*c/(c+.2)+.004,(pow(e,5.)*1.6+.10)*c,metal);}
  vec3 col=dif*(1.-.45*min(1.,glow)*(1.-uDark))+spec+c*glow*mix(.62,1.,uDark)*mix(1.,.34,smoothstep(.62,1.02,O.y))*(.6+.4*nv)*vec3(1.,.90,.78);
    col=col*(1.+col*.05)/(1.+col*.18)*1.08;
  vec3 s=pow(clamp(col,0.,1.),vec3(1./2.2));s+=(hash(gl_FragCoord.xy+7.)-.5)/255.;
  s=mix(s,pow(uFloor,vec3(1./2.2)),uFog*mix(1.,.5,uDark));float g=uMade;F=vec4(s*g,g);}`;
/* The same places and nothing else: what is nearest is settled before anything is lit, so that no light is worked out for what cannot be seen. */
const DVS =
  HEAD +
  `layout(location=0)in vec3 p;layout(location=2)in vec2 t;uniform mat4 uVP,uM,uO,uR;uniform float uLathe,uTurn,uWob;invariant gl_Position;
void main(){vec3 q=p;if(uLathe>.5){float a=p.z+t.x*3.14159265*uTurn,r=p.x*(1.+uWob*(cos(a-.7)*sin(p.y*2.6)+.5*cos(2.*a+p.y*3.)));q=vec3(r*cos(a),p.y,-r*sin(a));}
vec4 o=uO*vec4(q,1.);vec4 w=uM*uR*o;gl_Position=uVP*w;}`;
const SVS =
  HEAD +
  `layout(location=0)in vec3 p;layout(location=2)in vec2 t;uniform mat4 uLM,uO,uR;uniform float uLathe,uTurn;void main(){vec3 q=p;if(uLathe>.5){float a=p.z+t.x*3.14159265*uTurn;q=vec3(p.x*cos(a),p.y,-p.x*sin(a));}gl_Position=uLM*uR*uO*vec4(q,1.);}`;
const SFS = HEAD + `out vec4 F;void main(){F=vec4(1.);}`;
/* The floor under an objet: its own soft shadow and, where it lights up, its light. */
const GVS = HEAD + `layout(location=0)in vec3 p;uniform mat4 uVP,uM;out vec3 W,Q;void main(){Q=vec3(p.x*2.2,0.,p.y*2.2);vec4 w=uM*vec4(Q,1.);W=w.xyz;gl_Position=uVP*w;}`;
const GFS =
  HEAD +
  LIGHT +
  SHADE +
  WAVE +
  `in vec3 W,Q;uniform float uFoot,uGlow,uMade;uniform vec3 uC;out vec4 F;
void main(){vec2 w=wave(W.xz);vec3 O=vec3(Q.x+w.x*.22,0.,Q.z+w.y*.22);float d=length(O.xz),edge=smoothstep(2.2,1.4,d);if(edge<=0.)discard;
  /* A shadow falls only where the way to the light goes by the objet, never wider than this nor taller. */
  vec2 to=uL.xz/uL.y*1.3;float by=length(O.xz+to*clamp(-dot(O.xz,to)/dot(to,to),0.,1.)),s=0.;if(by<.95)s=1.-lit(vec3(O.x,.002,O.z),.018+.05*clamp(d/1.4,0.,1.),.002);float near=exp(-pow(d/(uFoot*1.18),4.))*.55+.2*exp(-d*d/(uFoot*uFoot*3.));
  /* On the floor of a card the light is that floor's own. */
  float own=1.-step(1e-4,uCd.x);vec3 pool=own*uDark*vec3(.060,.0585,.057)*exp(-d*d*.85)*uMade*edge;
  float a=clamp(s*mix(.20,.62,uDark)+near*mix(.30,.62,uDark),0.,.85)*edge*uMade;vec3 g=uC*uGlow*exp(-d*d*1.1)*edge*uMade*mix(.10,.34,uDark);a+=(hash(gl_FragCoord.xy)-.5)/255.;F=vec4(max((uFloor*.12+pool)*a+(pool+g)*(1.-a)+max(1.-own,uDark)*edge*(hash(gl_FragCoord.xy+3.)-.5)/255.,0.),max(0.,a));}`;
/* The floor the card stands on: the pool of light it stands in, its shadow, the dark where it touches, and its light given back by the polish. */
const TVS = HEAD + `layout(location=0)in vec3 p;uniform mat4 uVP;out vec3 V;void main(){V=vec3(p.x*7.,0.,p.y*7.);gl_Position=uVP*vec4(V,1.);}`;
const TFS =
  HEAD +
  LIGHT +
  WAVE +
  `in vec3 V;uniform vec3 uEye;uniform float uMade;out vec4 F;
float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec2 w=wave(V.xz);vec3 W=vec3(V.x+w.x*.22,0.,V.z+w.y*.22);float d=length(W.xz*vec2(.86,1.)),edge=smoothstep(6.4,2.4,d);
  float s=stops(W+vec3(0.,.002,0.),uL,.16),q=length(vec2(max(abs(W.x)-uCd.x,0.),W.z*mix(1.,2.2,step(0.,W.z)))),near=exp(-q*7.)*.8+.3*exp(-q*1.9);
  vec3 v=normalize(V-uEye),R=reflect(v,normalize(vec3(-w.x,1.,-w.y)));R.y=max(R.y,.02);float f=.045+.5*pow(1.-R.y,4.),up=max(0.,-dot(W,vec3(0.,uCd.z,uCd.w))/dot(R,vec3(0.,uCd.z,uCd.w)));
  vec3 back=uDark*uCc*stops(W+vec3(0.,.001,0.),R,.20)*f*3.2*exp(-up*.7);
  vec3 pool=uDark*vec3(.085,.083,.080)*exp(-d*d*.17);
  float a=clamp(s*mix(.24,.70,uDark)+near*mix(.22,.55,uDark)*(1.-s*.4),0.,.9)*edge*uMade;vec3 l=(pool*(1.-a)+back)*edge*uMade+(hash(gl_FragCoord.xy)-.5)/255.;
  F=vec4(uFloor*.12*a+max(l,0.),a);}`;
/* The water itself, and only what its moving adds: a wave's side that leans to whoever looks shows them the light above the far end of the room, its other side the dark there. Flat, it adds nothing. */
const WVS = HEAD + `layout(location=0)in vec3 p;uniform mat4 uVP;uniform vec4 uWv;out vec3 W;void main(){W=vec3(uWv.x+p.x*.5/uWv.z,0.,uWv.y+p.y*.5/uWv.w);gl_Position=uVP*vec4(W,1.);}`;
const WFS =
  HEAD +
  LIGHT +
  WAVE +
  `in vec3 W;uniform vec3 uEye;out vec4 F;
float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec2 w=wave(W.xz);if(dot(w,w)<${(FLAT * FLAT).toExponential()})discard;
  vec2 e=abs((W.xz-uWv.xy)*uWv.zw)*2.;float edge=smoothstep(1.,.7,e.x)*smoothstep(1.,.7,e.y);
  vec3 v=normalize(W-uEye),n=normalize(vec3(-w.x,1.,-w.y)),R=reflect(v,n);float up=R.y/max(.05,length(R.xz))+v.y/max(.05,length(v.xz)),side=dot(w,vec2(.8,-.3)),fr=.10+.90*pow(1.-max(0.,dot(-v,n)),3.);
  float tip=up+side*.35,lit=max(0.,tip-.01),dim=max(0.,-tip-.01);lit=lit/(lit+.34);lit*=mix(1.,lit*3.6/(1.+lit*lit*1.6),uDark)*smoothstep(3.2,1.,up);dim/=dim+.5;
  vec3 l=mix(vec3(0.),vec3(1.,.985,.95)*1.55,uDark)*lit*fr*edge;float a=mix(.95*dim*(.5+.5*fr),.3*dim*fr,uDark)*edge;
  l+=(hash(gl_FragCoord.xy)-.5)/255.;F=vec4(max(uFloor*mix(.36,.1,uDark)*a+l,0.),clamp(a+(hash(gl_FragCoord.yx)-.5)/255.,0.,1.));}`;
/* The line everything starts from. */
const LVS =
  HEAD +
  `layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec2 t;uniform mat4 uVP;uniform vec2 uPx;uniform float uW;out float E;
void main(){vec4 a=uVP*vec4(p,1.),b=uVP*vec4(n,1.);vec2 d=(b.xy/b.w-a.xy/a.w)/uPx;d=length(d)>1e-5?normalize(d):vec2(1.,0.);a.xy+=vec2(-d.y,d.x)*t.x*(uW+1.)*uPx*a.w;E=t.x*(uW+1.);gl_Position=a;}`;
const LFS = HEAD + `in float E;uniform vec3 uC;uniform float uAlpha,uW;out vec4 F;void main(){float a=uAlpha*clamp(uW+.5-abs(E)+.5,0.,1.);F=vec4(uC*a,a);}`;

/* Something of the page's own that stands among them (a card under the canvas): nothing is painted there, and what is behind it is hidden by it. */
const HVS = HEAD + `layout(location=0)in vec3 p;void main(){gl_Position=vec4(p,1.);}`;
const HFS = HEAD + `out vec4 F;void main(){F=vec4(0.);}`;

interface Program {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}
type Uniform = number | number[];

/** The light, the camera's film and the floor. Throws where there is no WebGL 2. */
export class Studio {
  private g: WebGL2RenderingContext;
  private body: () => Program;
  private first: () => Program;
  private cast: () => Program;
  private ground: () => Program;
  private thread: () => Program;
  private hole: () => Program;
  private floor: () => Program;
  private water: () => Program;
  private waves: WebGLTexture;
  private quad: Poured;
  private dyn: Poured;
  private depth: WebGLTexture;
  private fb: WebGLFramebuffer;
  private S = 2048;
  /** What each shadow was last drawn from. */
  private drawn: number[][] = [];
  private poured = 0;
  private L: V3;
  private LM: M4;
  private sent: WebGLProgram[] = [];
  /** `few`: for what may not hold anything up. Only what things and their shadows need is compiled now, the rest when it is first asked for, and a machine that would draw without its graphics does not get one. */
  constructor(private cv: HTMLCanvasElement, few = false) {
    const g = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: few });
    if (few && g && /swiftshader|llvmpipe|softpipe|basic render/i.test(String(g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER)))) throw new Error('drawn without graphics');
    if (!g) throw new Error('no webgl2');
    this.g = g;
    // All are sent to be compiled before any is asked about, so that a phone may work on them side by side.
    const send = (a: string, b: string): WebGLProgram => {
      const p = g.createProgram();
      for (const [t, s] of [
        [g.VERTEX_SHADER, a],
        [g.FRAGMENT_SHADER, b],
      ] as [number, string][]) {
        const h = g.createShader(t)!;
        g.shaderSource(h, s);
        g.compileShader(h);
        g.attachShader(p, h);
      }
      g.linkProgram(p);
      this.sent.push(p);
      return p;
    };
    const mk = (a: string, b: string, now = !few): (() => Program) => {
      let p = now ? send(a, b) : null, known: Program | null = null;
      return () => {
        if (known) return known;
        p ??= send(a, b);
        if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) ?? 'not linked');
        const u: Program['u'] = {};
        for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) {
          const n = g.getActiveUniform(p, i)!.name;
          u[n] = g.getUniformLocation(p, n);
        }
        return known = { p, u };
      };
    };
    this.body = mk(VS, FS, true);
    this.first = mk(DVS, SFS, true);
    this.cast = mk(SVS, SFS, true);
    this.ground = mk(GVS, GFS, true);
    this.water = mk(WVS, WFS, true);
    this.thread = mk(LVS, LFS);
    this.hole = mk(HVS, HFS);
    this.floor = mk(TVS, TFS);
    // Where they do not come, there is no Studio: whoever asked for one stands without it.
    if (!few) for (const p of [this.body, this.first, this.cast, this.ground, this.thread, this.hole, this.floor, this.water]) p();
    this.quad = this.mesh({ v: [-1, -1, 0, 0, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, -1, 1, 0, 0, 0, 0, 0, 0], ix: [0, 1, 2, 0, 2, 3], lathe: 0 });
    this.dyn = this.mesh({ v: [0, 0, 0, 0, 0, 0, 0, 0], ix: [0], lathe: 0 }, true);
    const S = this.S;
    this.depth = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, this.depth);
    g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, S, S);
    for (const [k, v] of [
      [g.TEXTURE_MIN_FILTER, g.LINEAR],
      [g.TEXTURE_MAG_FILTER, g.LINEAR],
      [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE],
      [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE],
      [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE],
    ] as V2[])
      g.texParameteri(g.TEXTURE_2D, k, v);
    this.waves = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, this.waves);
    g.texStorage2D(g.TEXTURE_2D, 1, g.RG16F, NX, NZ);
    for (const [k, v] of [
      [g.TEXTURE_MIN_FILTER, g.LINEAR],
      [g.TEXTURE_MAG_FILTER, g.LINEAR],
      [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE],
      [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE],
    ] as V2[])
      g.texParameteri(g.TEXTURE_2D, k, v);
    this.fb = g.createFramebuffer();
    g.bindFramebuffer(g.FRAMEBUFFER, this.fb);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, this.depth, 0);
    g.drawBuffers([g.NONE]);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    this.L = V.norm([-0.5, 0.78, 0.48]);
    const z = this.L,
      x = V.norm(V.cross([0, 1, 0], z)),
      y = V.cross(z, x),
      h = 1 / 1.75,
      c: V3 = [0.12, 0.72, -0.12];
    this.LM = [x[0] * h, y[0] * h, -z[0] * 0.25, 0, x[1] * h, y[1] * h, -z[1] * 0.25, 0, x[2] * h, y[2] * h, -z[2] * 0.25, 0, -V.dot(x, c) * h, -V.dot(y, c) * h, V.dot(z, c) * 0.25, 1];
  }
  /** What was sent is compiled: drawing now holds nothing else up. Where that cannot be asked, it is said to be. */
  ready(): boolean {
    const g = this.g, x = g.getExtension('KHR_parallel_shader_compile');
    return !x || g.isContextLost() || this.sent.every((p) => g.getProgramParameter(p, x.COMPLETION_STATUS_KHR));
  }
  mesh(m: Mesh, dyn = false): Poured {
    const g = this.g,
      a = g.createVertexArray(),
      o: Poured = { a, n: m.ix.length, lathe: m.lathe, b: g.createBuffer(), i: g.createBuffer(), nth: ++this.poured };
    g.bindVertexArray(a);
    g.bindBuffer(g.ARRAY_BUFFER, o.b);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(m.v), dyn ? g.DYNAMIC_DRAW : g.STATIC_DRAW);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, o.i);
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.ix), dyn ? g.DYNAMIC_DRAW : g.STATIC_DRAW);
    for (const [l, n, f] of [
      [0, 3, 0],
      [1, 3, 12],
      [2, 2, 24],
    ] as V3[]) {
      g.enableVertexAttribArray(l);
      g.vertexAttribPointer(l, n, g.FLOAT, false, 32, f);
    }
    g.bindVertexArray(null);
    return o;
  }
  /** Another shape in the same place: what bends or opens is poured again as it moves. */
  pour(o: Poured, m: Mesh): void {
    const g = this.g;
    g.bindVertexArray(o.a);
    g.bindBuffer(g.ARRAY_BUFFER, o.b);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(m.v), g.DYNAMIC_DRAW);
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.ix), g.DYNAMIC_DRAW);
    o.n = m.ix.length;
    o.lathe = m.lathe;
    o.nth = ++this.poured;
  }
  private set(P: Program, o: Record<string, Uniform>): void {
    const g = this.g;
    for (const [k, v] of Object.entries(o)) {
      const l = P.u[k];
      if (!l) continue;
      if (typeof v === 'number') {
        if (k === 'uKind' || k === 'uSh' || k === 'uTaps' || k === 'uWa') g.uniform1i(l, v);
        else g.uniform1f(l, v);
      } else if (v.length === 2) g.uniform2fv(l, v);
      else if (v.length === 3) g.uniform3fv(l, v);
      else if (v.length === 4) g.uniform4fv(l, v);
      else g.uniformMatrix4fv(l, false, v);
    }
  }
  /** Only how near they are. */
  private near(T: Thing[], vp: M4): void {
    const g = this.g;
    g.useProgram(this.first().p);
    g.colorMask(false, false, false, false);
    g.depthFunc(g.LESS);
    this.set(this.first(), { uVP: vp });
    for (const t of T) {
      this.set(this.first(), { uM: t.M, uR: t.R });
      for (const p of t.parts) {
        this.set(this.first(), { uO: p.O, uLathe: p.m.lathe, uTurn: p.turn ?? 1, uWob: p.mat.wob || 0 });
        g.bindVertexArray(p.m.a);
        g.drawElements(g.TRIANGLES, p.m.n, g.UNSIGNED_INT, 0);
      }
    }
    g.colorMask(true, true, true, true);
    g.depthFunc(g.LEQUAL);
  }
  /** One of them, in its light. */
  private light(t: Thing & { tile: number[] }): void {
    const g = this.g;
    this.set(this.body(), { uM: t.M, uR: t.R, uLamp: t.lamp || [0, 0, 0, 0], uTile: t.tile, uFog: t.fog, uMade: t.made });
    for (const p of t.parts) {
      const m = p.mat;
      this.set(this.body(), {
        uO: p.O,
        uLathe: p.m.lathe,
        uTurn: p.turn ?? 1,
        uWob: m.wob || 0,
        uC: m.c,
        uC2: m.c2 || [0, 0, 0],
        uMetal: m.metal || 0,
        uRough: m.rough,
        uCoat: m.coat ?? 1,
        uGlow: m.glow || 0,
        uThin: m.thin || 0,
        uKind: m.kind || 0,
        uBow: m.bow || 0,
      });
      g.bindVertexArray(p.m.a);
      g.drawElements(g.TRIANGLES, p.m.n, g.UNSIGNED_INT, 0);
    }
  }
  /** The shadows, each in its own part of one map; one whose thing stands as it stood, to less than a point of the map, is still there from the last picture. */
  private shadows(T: (Thing & { at: number })[], n: number): void {
    const g = this.g, q = this.S / n, /** Each part of the map is 3.5 of the room's own size across. */ point = 3 / q;
    let on = false;
    for (const t of T) {
      const from = [n, ...t.R, ...t.parts.flatMap((p) => [p.m.nth, p.turn ?? 1, ...p.O])], was = this.drawn[t.at];
      if (was?.length === from.length && was.every((v, i) => Math.abs(v - from[i]!) < point)) continue;
      this.drawn[t.at] = from;
      if (!on) {
        on = true;
        g.bindFramebuffer(g.FRAMEBUFFER, this.fb);
        g.enable(g.SCISSOR_TEST);
        g.enable(g.POLYGON_OFFSET_FILL);
        g.polygonOffset(1.5, 2);
        g.clearDepth(1);
        g.useProgram(this.cast().p);
        this.set(this.cast(), { uLM: this.LM });
      }
      const x = (t.at % n) * q, y = Math.floor(t.at / n) * q;
      g.viewport(x, y, q, q);
      g.scissor(x, y, q, q);
      g.clear(g.DEPTH_BUFFER_BIT);
      this.set(this.cast(), { uR: t.R });
      for (const p of t.parts) {
        this.set(this.cast(), { uO: p.O, uLathe: p.m.lathe, uTurn: p.turn ?? 1 });
        g.bindVertexArray(p.m.a);
        g.drawElements(g.TRIANGLES, p.m.n, g.UNSIGNED_INT, 0);
      }
    }
    if (!on) return;
    g.disable(g.POLYGON_OFFSET_FILL);
    g.disable(g.SCISSOR_TEST);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
  }
  /** The whole picture: the shadows first, then the floor under each, each of them, and the lines over all. */
  draw(sc: Scene): void {
    const g = this.g,
      { cv } = this,
      most = Math.max(...sc.things.map((t, i) => t.at ?? i)),
      n = most > 3 ? 3 : most > 0 ? 2 : 1,
      T = sc.things.map((t, i) => {
        const at = t.at ?? i;
        return { ...t, at, tile: [(at % n) / n, Math.floor(at / n) / n, 1 / n, 1 / n] };
      });
    g.disable(g.BLEND);
    g.enable(g.DEPTH_TEST);
    g.depthMask(true);
    this.shadows(T, n);
    g.viewport(0, 0, cv.width, cv.height);
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    const wet = sc.water && !sc.water.still ? sc.water : null;
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_2D, this.waves);
    if (wet) g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, NX, NZ, g.RG, g.FLOAT, wet.slopes);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, this.depth);
    const all = { uVP: sc.vp, uEye: sc.eye, uDark: sc.dark, uFloor: sc.floor, uL: this.L, uSh: 0, uTaps: sc.taps ?? 12, uLM: this.LM, uCd: sc.card ? [sc.card.w / 2, sc.card.h, Math.sin(sc.card.lean), Math.cos(sc.card.lean)] : [0, 0, 0, 1], uCc: sc.card?.c ?? [0, 0, 0], uWa: 1, uWv: wet ? [wet.on.x, wet.on.z, 0.5 / wet.on.w, 0.5 / wet.on.d] : [0, 0, 0, 0] };
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.depthMask(false);
    g.disable(g.DEPTH_TEST);
    g.bindVertexArray(this.quad.a);
    if (sc.card) {
      g.useProgram(this.floor().p);
      this.set(this.floor(), { ...all, uMade: 1 });
      g.drawElements(g.TRIANGLES, 6, g.UNSIGNED_INT, 0);
    }
    g.useProgram(this.ground().p);
    this.set(this.ground(), all);
    for (const t of T)
      if (t.made > 0) {
        this.set(this.ground(), { uM: t.M, uTile: t.tile, uFoot: t.foot, uGlow: t.glow, uC: t.warm || [1, 0.72, 0.4], uMade: t.made });
        g.drawElements(g.TRIANGLES, 6, g.UNSIGNED_INT, 0);
      }
    if (wet) {
      g.useProgram(this.water().p);
      this.set(this.water(), all);
      g.drawElements(g.TRIANGLES, 6, g.UNSIGNED_INT, 0);
    }
    g.enable(g.DEPTH_TEST);
    g.depthMask(true);
    if (sc.card) {
      g.disable(g.BLEND);
      g.useProgram(this.hole().p);
      this.pour(this.dyn, sc.card.shape);
      g.bindVertexArray(this.dyn.a);
      g.drawElements(g.TRIANGLES, this.dyn.n, g.UNSIGNED_INT, 0);
      g.enable(g.BLEND);
    }
    /* Those that stand whole hide what is behind them, and only the nearest point of all is lit; those still half there are laid over them, the furthest first, each only its nearest side. */
    const whole = T.filter((t) => t.made >= 0.999),
      half = T.filter((t) => t.made > 0 && t.made < 0.999);
    this.near(whole, sc.vp);
    g.useProgram(this.body().p);
    this.set(this.body(), all);
    g.depthFunc(g.LEQUAL);
    for (const t of whole) this.light(t);
    for (const t of half) {
      this.near([t], sc.vp);
      g.useProgram(this.body().p);
      this.light(t);
    }
    g.depthFunc(g.LESS);
    if (sc.lines.length) {
      g.depthMask(false);
      if (!sc.card) g.disable(g.DEPTH_TEST);
      g.useProgram(this.thread().p);
      this.set(this.thread(), { uVP: sc.vp, uPx: [2 / cv.width, 2 / cv.height] });
      for (const l of sc.lines) {
        this.pour(this.dyn, l);
        g.bindVertexArray(this.dyn.a);
        this.set(this.thread(), { uC: l.c, uAlpha: l.a, uW: l.w });
        g.drawElements(g.TRIANGLES, this.dyn.n, g.UNSIGNED_INT, 0);
      }
    }
    g.bindVertexArray(null);
  }
  /** How long one picture takes (ms), to its last point. */
  time(draw: () => void): number {
    const g = this.g,
      t = performance.now();
    draw();
    g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4));
    return performance.now() - t;
  }
  /** Gives the graphics memory back at once, not when the page is swept. */
  end(): void {
    this.g.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
/** A colour as light: '#rrggbb', unbent. */
export const lin = (h: string): V3 => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)) as V3;
