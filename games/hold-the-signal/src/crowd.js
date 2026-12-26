import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  ImageBitmapLoader,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  RGBADepthPacking,
  RepeatWrapping,
  SRGBColorSpace,
  Sphere,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
} from 'three';
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { patchStd } from './render.js';
import { bakeClips } from './anim.js';

var store = {
  base: 'assets/',
  cache: {},
  prog: 0,
  total: 0,
};
/** a file as built, or packed with gzip (tools/build.mjs packs every .bin) */
async function unpacked(url) {
  let raw = await (await fetch(url)).arrayBuffer(),
    head = new Uint8Array(raw, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return raw;
  if (!window.DecompressionStream) return gunzipSync(new Uint8Array(raw)).buffer; // Safari before 16.4
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
async function loadBin(i) {
  let t = await unpacked(store.base + i + '.bin'),
    e = new DataView(t).getUint32(0, true),
    n = JSON.parse(new TextDecoder().decode(new Uint8Array(t, 4, e))),
    s = 4 + e;
  n.geo = n.lods.map((r) => {
    let o = new BufferGeometry();
    o.setAttribute('position', new BufferAttribute(new Uint16Array(t, s + r.p, r.nv * 4), 4, true));
    o.setAttribute('normal', new BufferAttribute(new Int8Array(t, s + r.n, r.nv * 4), 4, true));
    o.setAttribute(
      'uv',
      r.uf
        ? new BufferAttribute(new Float32Array(t, s + r.u, r.nv * 2), 2)
        : new BufferAttribute(new Uint16Array(t, s + r.u, r.nv * 2), 2, true),
    );
    if (r.u2 !== void 0) {
      o.setAttribute('uv1', new BufferAttribute(new Uint16Array(t, s + r.u2, r.nv * 2), 2, true));
    }
    if (r.c !== void 0) {
      o.setAttribute('color', new BufferAttribute(new Uint8Array(t, s + r.c, r.nv * 4), 4, true));
    }
    if (r.s !== void 0) {
      o.setAttribute('aSkin', new BufferAttribute(new Uint8Array(t, s + r.s, r.nv * 4), 4, false));
    }
    o.setIndex(new BufferAttribute(r.i32 ? new Uint32Array(t, s + r.i, r.ni) : new Uint16Array(t, s + r.i, r.ni), 1));
    return o;
  });
  n.sz = new Vector3(...n.size);
  n.mn = new Vector3(...n.min);
  return n;
}
// hips 0, chest 1, head 2, arms 3 4 and 5 6, legs 7 8 9 and 10 11 12
const JOINTS = ['0-1', '1-2', '1-3', '1-5', '3-4', '5-6', '0-7', '7-8', '8-9', '0-10', '10-11', '11-12'];
/** thinning the mesh left a few faces between parts that do not meet, an arm and a thigh: in any pose but the first
 *  they stretch into splinters. A face that joins no real joint is taken out. */
function whole(T) {
  for (const g of T.geo) {
    const I = g.index.array, s = g.attributes.aSkin, keep = [], ok = (a, b) => a === b || JOINTS.includes(Math.min(a, b) + '-' + Math.max(a, b));
    for (let i = 0; i < I.length; i += 3) {
      const a = s.getX(I[i]), b = s.getX(I[i + 1]), c = s.getX(I[i + 2]);
      if (ok(a, b) && ok(b, c) && ok(a, c)) keep.push(I[i], I[i + 1], I[i + 2]);
    }
    g.setIndex(new BufferAttribute(new I.constructor(keep), 1));
  }
}
function plainGeo(i, t = 0) {
  let e = i.geo[t].clone(),
    n = i.geo[t].attributes.position,
    s = n.count,
    r = new Float32Array(s * 3);
  for (let o = 0; o < s; o++) {
    r[o * 3] = (n.array[o * 4] / 65535) * i.size[0] + i.min[0];
    r[o * 3 + 1] = (n.array[o * 4 + 1] / 65535) * i.size[1] + i.min[1];
    r[o * 3 + 2] = (n.array[o * 4 + 2] / 65535) * i.size[2] + i.min[2];
  }
  e.setAttribute('position', new BufferAttribute(r, 3));
  e.computeBoundingSphere();
  e.computeBoundingBox();
  return e;
}
var bitmapLoader = () =>
    store.tl ||
    (store.tl = new ImageBitmapLoader().setOptions({
      imageOrientation: 'none',
      premultiplyAlpha: 'none',
    })),
  aniso = 4,
  // a phone holds each map at half the size a desk does: three maps of 2048 would cost it 67 MB a model
  texMax = 4096,
  setAniso = (i, max = 4096) => ((aniso = i), (texMax = max));
function loadTex(i, { srgb: t = false, rep: e = false, flip: n = false } = {}) {
  let s = i + t;
  return store.cache[s]
    ? store.cache[s]
    : (store.cache[s] = (async () => {
        let r;
        try {
          let o = await new Promise((a, l) => bitmapLoader().load(store.base + i + '.webp', a, void 0, l));
          if (o.width > texMax) {
            let k = texMax / o.width,
              a = await createImageBitmap(o, { resizeWidth: texMax, resizeHeight: Math.round(o.height * k), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
            o.close();
            o = a;
          }
          r = new Texture(o);
        } catch {
          r = await new TextureLoader().loadAsync(store.base + i + '.webp');
        }
        r.flipY = n;
        r.colorSpace = t ? SRGBColorSpace : NoColorSpace;
        if (e) {
          r.wrapS = r.wrapT = RepeatWrapping;
        }
        r.anisotropy = aniso;
        r.needsUpdate = true;
        return r;
      })());
}
var crowdVS = (
  i,
) => `attribute vec4 aSkin,i0,i1,i2,i3,i4; uniform highp sampler2D tBone; uniform vec2 sBone; uniform vec3 uSz,uMn,uPiv[${i}]; varying vec4 vI; mat4 gM; mat3 gI; float gH;
mat4 bM(float b,float row){ float x=(b*3.+.5)/sBone.x,y=(row+.5)/sBone.y,d=1./sBone.x; vec4 a=texture2D(tBone,vec2(x,y)),c=texture2D(tBone,vec2(x+d,y)),e=texture2D(tBone,vec2(x+2.*d,y)); return mat4(a.x,c.x,e.x,0.,a.y,c.y,e.y,0.,a.z,c.z,e.z,0.,a.w,c.w,e.w,1.); }
void rig(){ float b=aSkin.x; gM=bM(b,i0.w);
#ifndef FAST
 if(i2.w>.001) gM=gM*(1.-i2.w)+bM(b,i1.w)*i2.w;
#endif
#ifdef SKIN2
 float w=aSkin.z/255.; if(w>.004){ mat4 gB=bM(aSkin.y,i0.w);
#ifndef FAST
 if(i2.w>.001) gB=gB*(1.-i2.w)+bM(aSkin.y,i1.w)*i2.w;
#endif
 gM=gM*(1.-w)+gB*w; }
#endif
 gI=mat3(i0.xyz,i1.xyz,i2.xyz); gH=mod(floor(i4.x/exp2(b)+.001),2.); }
vec3 place(vec3 q){ vec3 p=q*uSz+uMn; float b=aSkin.x; vec3 pv=uPiv[int(b+.5)]; if(gH>.5) p=pv; else if(abs(i4.y-b)<.5){ float a=i4.z; vec3 d=p-pv; p=pv+vec3(d.x*cos(a*.6)+d.z*sin(a*.6),d.y*cos(a)-d.z*sin(a),d.z*cos(a)+d.y*sin(a)-d.x*sin(a*.6)); } return gI*(gM*vec4(p,1.)).xyz+i3.xyz; }`;
// through the scope, one of us standing close is seen through (a fine dither, so nothing has to be sorted)
const NEAR =
  'if(uNear>0.){ float nk=mix(1.,smoothstep(5.,8.+uNear*3.4,distance(vWP,cameraPosition)),min(1.,uNear)); if(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>nk*.95+.05) discard; }';
function crowdMat(i, t, e = {}) {
  let n = e.nb,
    s = {
      tBone: {
        value: e.bone,
      },
      sBone: {
        value: new Vector2(e.bone.image.width, e.bone.image.height),
      },
      uSz: {
        value: i.sz,
      },
      uMn: {
        value: i.mn,
      },
      uPiv: {
        value: e.piv,
      },
      tO: {
        value: t.o,
      },
      uGlow: {
        value: e.glow ?? 3,
      },
    },
    r = new MeshStandardMaterial({
      map: t.c,
      normalMap: t.n,
      roughness: 1,
      metalness: e.metal ?? 0,
      envMapIntensity: e.env ?? 1,
    });
  if (e.fast) {
    r.defines = {
      ...r.defines,
      FAST: 1,
    };
  }
  if (e.skin2) {
    r.defines = {
      ...r.defines,
      SKIN2: 1,
    };
  }
  patchStd(r, {
    key: 'crowd' + (e.fast ? 'f' : '') + (e.skin2 ? 's' : '') + n + (e.metal ? 'm' : '') + (e.key || ''),
    uniforms: s,
    vPars: crowdVS(n),
    beginNormal: 'rig(); vec3 objectNormal=normalize(gI*mat3(gM)*normal);',
    begin: 'vec3 transformed=place(position); vI=vec4(i3.w,i4.w,i0.w,gH);',
    fPars: 'varying vec4 vI; uniform sampler2D tO; uniform float uGlow; vec3 gO;',
    map: `${e.near ? NEAR : ''} vec4 sdc=texture2D(map,vMapUv); gO=texture2D(tO,vMapUv).rgb; float tv=fract(vI.y*7.13); diffuseColor*=sdc; diffuseColor.rgb*=gO.r*(${e.metal ? '.9+.2*tv' : '.72+.5*tv'}); ${e.near ? 'if(vI.y>.94) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.53,.52)*(.35+3.*dot(diffuseColor.rgb,vec3(.33))),.86);' : ''} ${e.metal ? '' : 'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.86,1.12),step(.72,tv));'} ${e.tint || ''} diffuseColor.rgb*=1.-.35*uWet;`,
    rough: 'float roughnessFactor=clamp(.42+.58*gO.g-uWet*.22+min(.4,length(fwidth(vNormal))*.55),.24,1.);',
    emissive: 'totalEmissiveRadiance+=sdc.rgb*gO.b*uGlow; totalEmissiveRadiance+=vec3(1.,.42,.22)*vI.x*(.10+.9*sdc.r);',
    out:
      `{ vec3 li=max(vec3(0.),outgoingLight-totalEmissiveRadiance); float Lm=max(li.r,max(li.g,li.b)); outgoingLight=totalEmissiveRadiance+li/(1.+max(0.,Lm-.5)*1.25); float rf=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.); outgoingLight+=rf*uFogA*${e.rim ?? 0.22}; }` +
      (e.out || ''),
  });
  let o = new MeshDepthMaterial({
    depthPacking: RGBADepthPacking,
  });
  o.defines = {
    ...o.defines,
    FAST: 1,
  };
  if (e.skin2) {
    o.defines.SKIN2 = 1;
  }
  o.onBeforeCompile = (a) => {
    Object.assign(a.uniforms, s);
    a.vertexShader = a.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
` + crowdVS(n),
      )
      .replace('#include <begin_vertex>', 'rig(); vec3 transformed=place(position); vI=vec4(0.);');
  };
  o.customProgramCacheKey = () => 'cd' + n + (e.skin2 ? 's' : '');
  r.userData.depth = o;
  r.userData.u = s;
  return r;
}
var Batch = class {
    constructor(t, e, n, s) {
      this.max = n;
      this.n = 0;
      let r = (this.g = new InstancedBufferGeometry());
      for (let o in t.attributes) r.setAttribute(o, t.attributes[o]);
      r.setIndex(t.index);
      this.a = new Float32Array(n * 20);
      this.ib = new InstancedInterleavedBuffer(this.a, 20, 1);
      this.ib.setUsage(DynamicDrawUsage);
      for (let o = 0; o < 5; o++) r.setAttribute('i' + o, new InterleavedBufferAttribute(this.ib, 4, o * 4));
      r.instanceCount = 0;
      r.boundingSphere = new Sphere(new Vector3(), 1e6);
      this.m = new Mesh(r, e);
      this.m.frustumCulled = false;
      this.m.matrixAutoUpdate = false;
      this.m.customDepthMaterial = e.userData.depth;
      this.m.castShadow = s;
      this.m.receiveShadow = !s;
    }
    flush() {
      this.g.instanceCount = this.n;
      this.m.visible = this.n > 0;
      if (this.n) {
        this.ib.clearUpdateRanges();
        this.ib.addUpdateRange(0, this.n * 20);
        this.ib.needsUpdate = true;
      }
    }
  },
  cullSphere = new Sphere(),
  Crowd = class {
    constructor(t, e, n, s) {
      this.o = s;
      let r = (this.nb = s.nb);
      this.b = bakeClips(n, r, s.attach);
      this.clips = this.b.clips;
      let o = (this.piv = s.piv),
        a = {
          ...s,
          bone: this.b.tex,
          piv: o,
        },
        l = crowdMat(t, e, a),
        c = crowdMat(t, e, {
          ...a,
          fast: 1,
        });
      c.userData.depth = l.userData.depth;
      this.mat = l;
      this.h = t;
      this.L = t.geo.map((h, f) => new Batch(h, f ? c : l, s.max, false));
      this.S = s.shadow === false ? null : new Batch(t.geo[Math.min(t.geo.length - 1, s.shLod ?? 2)], c, s.max, true);
      this.group = new Group();
      this.L.forEach((h) => this.group.add(h.m));
      if (this.S) {
        this.group.add(this.S.m);
      }
      this.d = s.dist || [11, 30];
      this.r = s.r || 1.4;
      this.cy = s.cy || 0.9;
    }
    begin(t, e, n, s) {
      this.cam = t;
      this.fr = e;
      this.shC = n;
      this.shR2 = s * s;
      for (let r of this.L) r.n = 0;
      if (this.S) {
        this.S.n = 0;
      }
    }
    add(t, e, n, s, r, o, a, l, c, h, f, u, d, m, x, g = 420) {
      let p = this.cam,
        y = t - p.x,
        _ = e + this.cy * a - p.y,
        M = n - p.z,
        C = y * y + _ * _ + M * M;
      if (C > g * g) return 0;
      cullSphere.center.set(t, e + this.cy * a, n);
      cullSphere.radius = this.r * a;
      let A = this.fr.intersectsSphere(cullSphere),
        R = t - this.shC.x,
        T = n - this.shC.z,
        S = this.S && R * R + T * T < this.shR2;
      if (!A && !S) return 0;
      let b = Math.cos(s),
        P = Math.sin(s),
        B = Math.cos(r),
        O = Math.sin(r),
        W = Math.cos(o),
        j = Math.sin(o),
        q = (Q) => {
          if (Q.n >= Q.max) return;
          let X = Q.a,
            st = Q.n++ * 20;
          X[st] = (b * W + P * O * j) * a;
          X[st + 1] = B * j * a;
          X[st + 2] = (-P * W + b * O * j) * a;
          X[st + 3] = l;
          X[st + 4] = (-b * j + P * O * W) * a;
          X[st + 5] = B * W * a;
          X[st + 6] = (P * j + b * O * W) * a;
          X[st + 7] = c;
          X[st + 8] = P * B * a;
          X[st + 9] = -O * a;
          X[st + 10] = b * B * a;
          X[st + 11] = h;
          X[st + 12] = t;
          X[st + 13] = e;
          X[st + 14] = n;
          X[st + 15] = f;
          X[st + 16] = u;
          X[st + 17] = d;
          X[st + 18] = m;
          X[st + 19] = x;
        };
      if (S) {
        q(this.S);
      }
      if (!A) return 0;
      let ot = Math.sqrt(C) / (this.zoom || 1) / a,
        F = Math.min(this.L.length - 1, ot < this.d[0] ? 0 : ot < this.d[1] ? 1 : 2);
      q(this.L[F]);
      return 3 - F;
    }
    end() {
      for (let t of this.L) t.flush();
      if (this.S) {
        this.S.flush();
      }
    }
    row(t, e) {
      let n = this.clips[t],
        s = n.loop ? e - Math.floor(e) : e > 1 ? 1 : e < 0 ? 0 : e;
      return n.row + s * (n.loop ? n.n : n.n - 0.001);
    }
    point(t, e, n, s, r, o, a) {
      let l = this.b.attach.p[t],
        c = Math.floor(e),
        h = c * 3,
        f = l[h],
        u = l[h + 1],
        d = l[h + 2],
        m = Math.cos(o),
        x = Math.sin(o);
      return a.set(n + f * m + d * x, s + u, r - f * x + d * m);
    }
  };

export { loadTex, whole, plainGeo, loadBin, setAniso, Crowd };
