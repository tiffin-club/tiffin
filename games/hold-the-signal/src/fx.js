import {
  AddEquation,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InstancedMesh,
  InterleavedBufferAttribute,
  Matrix4,
  Mesh,
  Object3D,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Sphere,
  Vector3,
  Vector4,
} from 'three';
import { U, FOG_GLSL, stdMat } from './render.js';

var rnd = Math.random,
  between = (i, t) => i + (t - i) * rnd(),
  TAU_F = Math.PI * 2;
var Fx = class {
    constructor(t, e, n, s) {
      this.t = n;
      this.ground = s;
      this.group = new Group();
      this.max = Math.round(1500 * n.part);
      let r = new PlaneGeometry(1, 1),
        o = (this.pg = new InstancedBufferGeometry());
      o.setAttribute('position', r.attributes.position);
      o.setAttribute('uv', r.attributes.uv);
      o.setIndex(r.index);
      this.pa = new Float32Array(this.max * 16);
      this.pb = new InstancedInterleavedBuffer(this.pa, 16, 1);
      this.pb.setUsage(DynamicDrawUsage);
      ['a0', 'a1', 'a2', 'a3'].forEach((l, c) => o.setAttribute(l, new InterleavedBufferAttribute(this.pb, 4, c * 4)));
      o.boundingSphere = new Sphere(new Vector3(), 1e6);
      this.lit = {
        value: new Color(1, 1, 1),
      };
      this.amb = {
        value: new Color(0.4, 0.4, 0.4),
      };
      let a = (this.pm = new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        blendEquation: AddEquation,
        uniforms: {
          ...U,
          tA: {
            value: t,
          },
          lit: this.lit,
          amb: this.amb,
        },
        vertexShader: `attribute vec4 a0,a1,a2,a3; varying vec2 vU; varying vec4 vC,vD; varying vec3 vW; void main(){ float cell=a2.y; vec2 c=vec2(mod(cell,4.),floor(cell*.25)); vU=(c+vec2(uv.x,1.-uv.y)*.98+.01)*.25; vC=a1; vD=vec4(a2.z,a2.w,a3.w,a0.y); 
        vec3 ctr=a0.xyz; vec4 mv=viewMatrix*vec4(ctr,1.); vec2 p=position.xy; float s=a0.w; 
        if(a3.w>.5&&a3.w<1.5){ vec3 vv=(viewMatrix*vec4(a3.xyz,0.)).xyz; vec2 d=vv.xy; float l=length(d); d=l>1e-4?d/l:vec2(0.,1.); float st=1.+min(l*.10,6.); p=vec2(d.y,-d.x)*p.x*s*.5+d*p.y*s*st; mv.xy+=p; }
        else { float a=a2.x; p=vec2(p.x*cos(a)-p.y*sin(a),p.x*sin(a)+p.y*cos(a))*s; mv.xy+=p; }
        vW=(cameraPosition+ (inverse(viewMatrix)*vec4(mv.xyz,0.)).xyz); vD.w=vW.y-(a3.w>1.5?a3.x:-1e3); gl_Position=projectionMatrix*mv; }`,
        fragmentShader: `uniform sampler2D tA; uniform vec3 lit,amb; varying vec2 vU; varying vec4 vC,vD; varying vec3 vW; ${FOG_GLSL}
        vec3 bb(float t){ return vec3(1.,.32,.06)*smoothstep(0.,.5,t)*2.2+vec3(1.,.72,.28)*smoothstep(.35,1.,t)*5.+vec3(1.)*smoothstep(.85,1.3,t)*5.; }
        void main(){ vec4 t=texture2D(tA,vU); float a=t.a*vC.a; a*=smoothstep(-.05,.55,vD.w); if(a<.004) discard; vec3 c=vC.rgb*(amb+lit*t.r+uFlashCol*uFlash*.5); vec3 e=vec3(0.);
         if(vD.y>0.){ float h=t.g*vD.y; e=bb(h); } c=mix(c,vC.rgb,vD.x); c=applyFog(c,vW,cameraPosition); gl_FragColor=vec4(c*a+e*a,a*(1.-vD.x)); }`,
      }));
      this.pmesh = new Mesh(o, a);
      this.pmesh.frustumCulled = false;
      this.pmesh.renderOrder = 20;
      this.group.add(this.pmesh);
      this.P = [];
      for (let l = 0; l < this.max; l++)
        this.P.push({
          on: 0,
        });
      this.n = 0;
      this.tracers();
      this.decals(t);
      this.shells();
      this.bolts();
      this.time = 0;
    }
    p(t) {
      if (this.n >= this.max) {
        if (rnd() > 0.5) return;
        let s = this.P[(rnd() * this.n) | 0];
        s.t = 1e9;
        return;
      }
      let e = this.P[this.n++];
      e.x = t.x;
      e.y = t.y;
      e.z = t.z;
      e.vx = t.vx || 0;
      e.vy = t.vy || 0;
      e.vz = t.vz || 0;
      e.s = t.size;
      e.gr = t.grow || 0;
      e.t = 0;
      e.l = t.life;
      e.dr = t.drag || 0;
      e.g = t.g || 0;
      let n = t.col;
      e.r = n[0];
      e.gg = n[1];
      e.b = n[2];
      e.a = t.a ?? 1;
      e.cell = t.cell;
      e.add = t.add || 0;
      e.heat = t.heat || 0;
      e.cool = t.cool ?? 1;
      e.rot = t.rot ?? rnd() * TAU_F;
      e.sp = t.spin || 0;
      e.st = t.stretch ? 1 : 0;
      e.in = t.fadeIn || 0;
      e.soft = t.soft ? 1 : 0;
      e.gy = e.soft ? (t.gy ?? this.ground(t.x, t.z)) : 0;
      e.bn = t.bounce || 0;
      e.on = 1;
    }
    tracers() {
      let e = (this.tg = new InstancedBufferGeometry()),
        n = new PlaneGeometry(1, 1);
      e.setAttribute('position', n.attributes.position);
      e.setIndex(n.index);
      this.ta = new Float32Array(1080);
      let s = (this.tb = new InstancedInterleavedBuffer(this.ta, 12, 1));
      s.setUsage(DynamicDrawUsage);
      e.setAttribute('a', new InterleavedBufferAttribute(s, 4, 0));
      e.setAttribute('b', new InterleavedBufferAttribute(s, 4, 4));
      e.setAttribute('c', new InterleavedBufferAttribute(s, 4, 8));
      e.boundingSphere = new Sphere(new Vector3(), 1e6);
      let r = new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        vertexShader:
          'attribute vec4 a,b,c; varying vec2 vU; varying vec4 vC; void main(){ vU=position.xy+.5; vC=c; vec3 A=a.xyz,B=b.xyz; vec3 p=mix(A,B,vU.y); vec3 d=normalize(B-A+1e-5); vec3 s=normalize(cross(d,cameraPosition-p)); float w=max(a.w,distance(p,cameraPosition)*.0011); p+=s*(vU.x-.5)*w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
        fragmentShader:
          'varying vec2 vU; varying vec4 vC; void main(){ float x=1.-abs(vU.x*2.-1.); float k=pow(x,1.6)*smoothstep(0.,.25,vU.y)*smoothstep(1.,.93,vU.y); gl_FragColor=vec4((vC.rgb+vec3(1.)*pow(x,6.)*vU.y*1.5)*k*vC.a,1.); }',
      });
      this.tm = new Mesh(e, r);
      this.tm.frustumCulled = false;
      this.tm.renderOrder = 22;
      this.group.add(this.tm);
      this.T = [];
      this.TN = 90;
    }
    tracer(t, e, n = [5, 2.6, 0.8], s = 0.045, r = 260, o = 9) {
      if (this.T.length >= this.TN) {
        this.T.shift();
      }
      let a = t.distanceTo(e);
      this.T.push({
        a: t.clone(),
        b: e.clone(),
        d: a,
        s: 0,
        sp: r,
        len: Math.min(o, a),
        col: n,
        w: s,
      });
    }
    beam(t, e, n, s, r) {
      if (this.T.length >= this.TN) {
        this.T.shift();
      }
      this.T.push({
        a: t.clone(),
        b: e.clone(),
        d: 1,
        s: 0,
        beam: r,
        l: r,
        col: n,
        w: s,
      });
    }
    decals(t) {
      let e = (this.DN = Math.round(260 * this.t.part)),
        n = new PlaneGeometry(1, 1);
      n.rotateX(-Math.PI / 2);
      this.di = 0;
      let s = new InstancedBufferAttribute(new Float32Array(e * 4), 4);
      n.setAttribute('aC', s);
      this.dc = s;
      let r = stdMat(
        {
          color: 16777215,
          roughness: 0.28,
          metalness: 0,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
          envMapIntensity: 0.8,
        },
        {
          key: 'dec',
          uniforms: {
            tA: {
              value: t,
            },
          },
          vPars: 'attribute vec4 aC; varying vec4 vC2; varying vec2 vU2;',
          begin:
            'vec3 transformed=position; vC2=aC; { vec2 c=vec2(mod(aC.x,4.),floor(aC.x*.25)); vU2=(c+vec2(uv.x,1.-uv.y)*.98+.01)*.25; }',
          fPars: 'varying vec4 vC2; varying vec2 vU2; uniform sampler2D tA;',
          map: 'vec4 dt=texture2D(tA,vU2); diffuseColor=vec4(vC2.yzw*(.35+.9*dt.r),dt.a*.92); if(dt.a<.02) discard;',
          rough: 'float roughnessFactor=mix(.75,.22,dt.g);',
        },
      );
      this.dm = new InstancedMesh(n, r, e);
      this.dm.count = 0;
      this.dm.frustumCulled = false;
      this.dm.receiveShadow = true;
      this.dm.renderOrder = 2;
      this.group.add(this.dm);
      this.dq = new Object3D();
    }
    decal(t, e, n, s, r, o, a, l, c) {
      let h = this.di++ % this.DN,
        f = this.dq;
      f.position.set(t, (o ?? this.ground(t, e)) + 0.02 + (h % 7) * 0.0016, e);
      if (a !== void 0) f.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(a, l, c));
      else {
        let d = this.ground(t + 0.6, e) - this.ground(t - 0.6, e),
          m = this.ground(t, e + 0.6) - this.ground(t, e - 0.6);
        f.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(-d, 2 * 0.6, -m).normalize());
      }
      f.rotateY(rnd() * TAU_F);
      f.scale.setScalar(n);
      f.updateMatrix();
      this.dm.setMatrixAt(h, f.matrix);
      this.dc.setXYZW(h, s, ...r);
      this.dc.needsUpdate = true;
      this.dm.instanceMatrix.needsUpdate = true;
      this.dm.count = Math.min(this.DN, this.di);
    }
    clearDecals() {
      this.di = 0;
      this.dm.count = 0;
    }
    kind(t, e, n, s, r) {
      let o = new InstancedMesh(e, n, s);
      o.count = 0;
      o.frustumCulled = false;
      o.castShadow = true;
      o.receiveShadow = true;
      this.group.add(o);
      (this.K || (this.K = {}))[t] = {
        m: o,
        max: s,
        r,
        L: [],
        i: 0,
      };
    }
    gib(t, e, n, s, r, o, a, l = 1, c, h = 14) {
      let f = this.K?.[t];
      if (!f) return;
      let u = {
        x: e,
        y: n,
        z: s,
        vx: r,
        vy: o,
        vz: a,
        s: l,
        q: c ? c.clone() : new Quaternion().setFromEuler(new Euler(rnd() * 6, rnd() * 6, rnd() * 6)),
        ax: between(-1, 1),
        ay: between(-1, 1),
        az: between(-1, 1),
        w: between(6, 17),
        t: 0,
        l: h,
        rest: 0,
        tr: 0,
      };
      if (f.L.length >= f.max) {
        f.L[f.i++ % f.max] = u;
      } else {
        f.L.push(u);
      }
      return u;
    }
    shells() {
      let t = new CylinderGeometry(0.013, 0.013, 0.075, 7);
      this.kind(
        'shell',
        t,
        stdMat({
          color: 12618302,
          metalness: 0.9,
          roughness: 0.32,
        }),
        Math.round(70 * this.t.part),
        0.02,
      );
    }
    bolts() {
      let t = (this.BN = 900),
        e = (this.bg = new BufferGeometry());
      this.bp = new Float32Array(t * 6 * 3);
      this.bu = new Float32Array(t * 6 * 4);
      e.setAttribute('position', new BufferAttribute(this.bp, 3).setUsage(DynamicDrawUsage));
      e.setAttribute('c', new BufferAttribute(this.bu, 4).setUsage(DynamicDrawUsage));
      e.boundingSphere = new Sphere(new Vector3(), 1e6);
      this.bm = new Mesh(
        e,
        new ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          blending: AdditiveBlending,
          vertexShader: 'attribute vec4 c; varying vec4 v; void main(){ v=c; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
          fragmentShader: 'varying vec4 v; void main(){ float x=1.-abs(v.a); gl_FragColor=vec4(v.rgb*(pow(x,2.)*.6+pow(x,10.)*5.),1.); }',
        }),
      );
      this.bm.frustumCulled = false;
      this.bm.renderOrder = 23;
      this.group.add(this.bm);
      this.B = [];
    }
    bolt(t, e, n = {}) {
      this.B.push({
        a: t.clone(),
        b: e.clone(),
        t: 0,
        l: n.life || 0.25,
        w: n.w || 0.12,
        j: n.jag || 0.12,
        col: n.col || [1.6, 0.8, 4],
        br: n.br ?? 2,
        seg: n.seg || 14,
        re: 0,
        pts: null,
      });
    }
    _path(t, e, n, s) {
      let r = t.distanceTo(e),
        o = e.clone().sub(t),
        a = new Vector3(o.y, -o.x, 0.3 * o.z).normalize(),
        l = a.clone().cross(o).normalize(),
        c = [t.clone()],
        h = 0,
        f = 0;
      for (let u = 1; u < n; u++) {
        let d = u / n,
          m = Math.sin(d * Math.PI);
        h += between(-1, 1) * r * s * 0.5;
        f += between(-1, 1) * r * s * 0.5;
        h *= 0.72;
        f *= 0.72;
        c.push(
          t
            .clone()
            .addScaledVector(o, d)
            .addScaledVector(a, h * (m * 0.7 + 0.3))
            .addScaledVector(l, f * (m * 0.7 + 0.3)),
        );
      }
      c.push(e.clone());
      return c;
    }
    update(t, e) {
      this.time += t;
      let n = this.pa,
        s = 0;
      for (let c = 0; c < this.n; ) {
        let h = this.P[c];
        h.t += t;
        if (h.t >= h.l) {
          let x = this.P[--this.n];
          this.P[this.n] = h;
          this.P[c] = x;
          continue;
        }
        let f = Math.exp(-h.dr * t);
        h.vx *= f;
        h.vy = h.vy * f - h.g * t;
        h.vz *= f;
        h.x += h.vx * t;
        h.y += h.vy * t;
        h.z += h.vz * t;
        if (h.bn && h.y < this.ground(h.x, h.z) + 0.03) {
          h.y = this.ground(h.x, h.z) + 0.03;
          h.vy = Math.abs(h.vy) * h.bn;
          h.vx *= 0.6;
          h.vz *= 0.6;
        }
        h.s += h.gr * t * (1 - (h.t / h.l) * 0.6);
        h.rot += h.sp * t;
        let u = h.t / h.l,
          d = h.a * (h.in ? Math.min(1, u / h.in) : 1) * (1 - u * u),
          m = c * 16;
        n[m] = h.x;
        n[m + 1] = h.y;
        n[m + 2] = h.z;
        n[m + 3] = h.s;
        n[m + 4] = h.r;
        n[m + 5] = h.gg;
        n[m + 6] = h.b;
        n[m + 7] = d;
        n[m + 8] = h.rot;
        n[m + 9] = h.cell;
        n[m + 10] = h.add;
        n[m + 11] = h.heat * Math.pow(Math.max(0, 1 - u * h.cool), 1.4);
        if (h.st) {
          n[m + 12] = h.vx;
          n[m + 13] = h.vy;
          n[m + 14] = h.vz;
          n[m + 15] = 1;
        } else {
          n[m + 12] = h.gy;
          n[m + 13] = n[m + 14] = 0;
          n[m + 15] = h.soft ? 2 : 0;
        }
        c++;
      }
      this.pg.instanceCount = this.n;
      this.pmesh.visible = this.n > 0;
      if (this.n) {
        this.pb.clearUpdateRanges();
        this.pb.addUpdateRange(0, this.n * 16);
        this.pb.needsUpdate = true;
      }
      let r = this.ta;
      s = 0;
      this.T = this.T.filter((c) => {
        let h = 1,
          f,
          u;
        if (c.beam) {
          c.l -= t;
          if (c.l <= 0) return false;
          h = c.l / c.beam;
          f = c.a;
          u = c.b;
        } else {
          c.s += c.sp * t;
          if (c.s - c.len > c.d) return false;
          let m = Math.max(0, c.s - c.len) / c.d,
            x = Math.min(1, c.s / c.d);
          f = fa.lerpVectors(c.a, c.b, m);
          u = fb.lerpVectors(c.a, c.b, x);
          if (c.s < c.sp * t * 1.01) {
            u = fb.lerpVectors(c.a, c.b, Math.min(1, (c.len * 1.2) / c.d));
          }
        }
        let d = s++ * 12;
        r[d] = f.x;
        r[d + 1] = f.y;
        r[d + 2] = f.z;
        r[d + 3] = c.w;
        r[d + 4] = u.x;
        r[d + 5] = u.y;
        r[d + 6] = u.z;
        r[d + 8] = c.col[0];
        r[d + 9] = c.col[1];
        r[d + 10] = c.col[2];
        r[d + 11] = h;
        return true;
      });
      this.tg.instanceCount = s;
      this.tm.visible = s > 0;
      this.tb.needsUpdate = true;
      for (let c in this.K) {
        let h = this.K[c],
          f = h.m,
          u = 0;
        for (let d = h.L.length - 1; d >= 0; d--) {
          let m = h.L[d];
          m.t += t;
          if (m.t > m.l + 2) {
            h.L.splice(d, 1);
            continue;
          }
          if (!m.rest) {
            m.vy -= 19 * t;
            m.x += m.vx * t;
            m.y += m.vy * t;
            m.z += m.vz * t;
            let g = this.ground(m.x, m.z) + h.r * m.s;
            if (m.y < g) {
              m.y = g;
              if (m.vy < -3 && this.onLand) {
                this.onLand(c, m);
              }
              m.vy = -m.vy * 0.32;
              m.vx *= 0.58;
              m.vz *= 0.58;
              m.w *= 0.55;
              if (Math.abs(m.vy) < 0.7 && m.vx * m.vx + m.vz * m.vz < 0.25) {
                m.rest = 1;
              }
            }
            fq.setFromAxisAngle(fa.set(m.ax, m.ay, m.az).normalize(), m.w * t);
            m.q.premultiply(fq);
            if (c !== 'shell' && (m.tr -= t) < 0 && !m.rest) {
              m.tr = 0.05;
              this.p({
                x: m.x,
                y: m.y,
                z: m.z,
                vx: m.vx * 0.2,
                vy: 0.3,
                vz: m.vz * 0.2,
                size: 0.16 * m.s + 0.08,
                grow: 0.5,
                life: 0.42,
                cell: (rnd() * 3) | 0,
                col: this.gore || [0.16, 0.012, 0.01],
                a: 0.55,
                g: 5,
              });
            }
          }
          let x = m.t > m.l ? (m.t - m.l) * 0.35 : 0;
          fm.compose(fa.set(m.x, m.y - x, m.z), m.q, fb.setScalar(m.s));
          f.setMatrixAt(u++, fm);
        }
        f.count = u;
        f.visible = u > 0;
        if (u) {
          f.instanceMatrix.needsUpdate = true;
        }
      }
      let o = 0,
        a = this.bp,
        l = this.bu;
      this.B = this.B.filter((c) => {
        c.t += t;
        if (c.t > c.l) return false;
        if (!c.pts || (c.re += t) > 0.045) {
          c.re = 0;
          c.pts = [this._path(c.a, c.b, c.seg, c.j)];
          for (let f = 0; f < c.br; f++) {
            let u = c.pts[0],
              d = u[(u.length * between(0.2, 0.75)) | 0],
              m = c.a.distanceTo(c.b) * between(0.15, 0.35),
              x = d.clone().add(new Vector3(between(-1, 1), between(-1, 0.2), between(-1, 1)).normalize().multiplyScalar(m));
            c.pts.push(this._path(d, x, 7, c.j * 1.2));
          }
        }
        let h = (1 - c.t / c.l) * (0.55 + 0.45 * rnd());
        c.pts.forEach((f, u) => {
          let d = c.w * (u ? 0.45 : 1);
          for (let m = 0; m < f.length - 1 && o < this.BN; m++) {
            let x = f[m],
              g = f[m + 1];
            fc.subVectors(g, x);
            fd.subVectors(e, x).cross(fc).normalize().multiplyScalar(d);
            let p = (y, _, M) => {
              let C = o * 6 + y;
              a[C * 3] = _.x + fd.x * M;
              a[C * 3 + 1] = _.y + fd.y * M;
              a[C * 3 + 2] = _.z + fd.z * M;
              l[C * 4] = c.col[0] * h;
              l[C * 4 + 1] = c.col[1] * h;
              l[C * 4 + 2] = c.col[2] * h;
              l[C * 4 + 3] = M;
            };
            p(0, x, -1);
            p(1, x, 1);
            p(2, g, 1);
            p(3, x, -1);
            p(4, g, 1);
            p(5, g, -1);
            o++;
          }
        });
        return true;
      });
      this.bg.setDrawRange(0, o * 6);
      this.bm.visible = o > 0;
      if (o) {
        this.bg.attributes.position.needsUpdate = true;
        this.bg.attributes.c.needsUpdate = true;
      }
    }
    muzzle(t, e, n = 1, s = false) {
      let r = s ? 0.42 : 0.8;
      this.p({
        x: t.x + e.x * 0.12,
        y: t.y + e.y * 0.12,
        z: t.z + e.z * 0.12,
        size: r * n * between(0.8, 1.2),
        life: 0.045,
        cell: 7,
        col: [5, 2.6, 0.9],
        a: 1,
        add: 1,
      });
      this.p({
        x: t.x + e.x * 0.3,
        y: t.y + e.y * 0.3,
        z: t.z + e.z * 0.3,
        size: r * n * 0.75,
        life: 0.05,
        cell: 8,
        col: [3, 1.5, 0.5],
        a: 0.9,
        add: 1,
      });
      if (rnd() < 0.4) {
        this.p({
          x: t.x,
          y: t.y,
          z: t.z,
          vx: e.x * 2,
          vy: 0.5,
          vz: e.z * 2,
          size: 0.16,
          grow: 1,
          life: 0.5,
          cell: (rnd() * 4) | 0,
          col: [0.5, 0.5, 0.5],
          a: 0.1,
        });
      }
    }
    blood(t, e, n, s, r, o, a = 1, l = this.gore || [0.16, 0.012, 0.01]) {
      let c = Math.ceil(5 * a * this.t.part);
      for (let h = 0; h < c; h++)
        this.p({
          x: t,
          y: e,
          z: n,
          vx: s * between(1, 7) + between(-2, 2),
          vy: r * 3 + between(-0.5, 3.4),
          vz: o * between(1, 7) + between(-2, 2),
          size: between(0.05, 0.14),
          life: between(0.3, 0.7),
          cell: 15,
          col: [l[0] * 1.5, l[1] * 1.5, l[2] * 1.5],
          a: 1,
          g: 14,
          stretch: 1,
        });
      for (let h = 0; h < Math.ceil(2 * a); h++)
        this.p({
          x: t,
          y: e,
          z: n,
          vx: s * between(0.5, 2.4),
          vy: between(0.1, 1),
          vz: o * between(0.5, 2.4),
          size: between(0.25, 0.5) * a ** 0.4,
          grow: 2.2,
          life: between(0.22, 0.45),
          cell: (rnd() * 4) | 0,
          col: l,
          a: 0.75,
          drag: 2,
        });
      if (rnd() < 0.3 * a) {
        this.gib(
          'meat',
          t,
          e,
          n,
          s * between(1, 5) + between(-2, 2),
          between(1.5, 5),
          o * between(1, 5) + between(-2, 2),
          between(0.5, 1.2),
          null,
          9,
        );
      }
    }
    sparks(t, e, n, s, r, o, a = 6, l = [6, 3, 1]) {
      for (let c = 0; c < a * this.t.part; c++)
        this.p({
          x: t,
          y: e,
          z: n,
          vx: s * between(1, 6) + between(-3, 3),
          vy: r * between(1, 6) + between(-1, 4),
          vz: o * between(1, 6) + between(-3, 3),
          size: between(0.05, 0.11),
          life: between(0.15, 0.5),
          cell: 9,
          col: l,
          a: 1,
          add: 1,
          g: 12,
          stretch: 1,
          bounce: 0.4,
        });
    }
    dust(t, e, n, s = 1, r = [0.42, 0.27, 0.19]) {
      for (let o = 0; o < Math.ceil(2 * s); o++)
        this.p({
          x: t + between(-0.2, 0.2) * s,
          y: e + 0.1,
          z: n + between(-0.2, 0.2) * s,
          vx: between(-1, 1),
          vy: between(0.4, 1.8),
          vz: between(-1, 1),
          size: between(0.25, 0.5) * s ** 0.6,
          grow: 1.6,
          life: between(0.5, 1.1),
          cell: (rnd() * 4) | 0,
          col: r,
          a: 0.42,
          drag: 2,
          soft: 1,
        });
    }
    explode(t, e, n, s = 1, r = {}) {
      let o = this.ground(t, n),
        a = r.smoke || [0.1, 0.09, 0.085],
        l = this.t.part;
      this.p({
        x: t,
        y: e + 0.5,
        z: n,
        size: 9 * s,
        life: 0.12,
        cell: 8,
        col: [7, 4, 1.6],
        a: 1,
        add: 1,
      });
      for (let c = 0; c < 9 * l; c++) {
        let h = rnd() * TAU_F,
          f = between(0, 1.2),
          u = between(2, 8) * s;
        this.p({
          x: t + between(-0.3, 0.3),
          y: e + 0.3,
          z: n + between(-0.3, 0.3),
          vx: Math.cos(h) * u * Math.cos(f),
          vy: Math.sin(f) * u + 1,
          vz: Math.sin(h) * u * Math.cos(f),
          size: between(1.1, 2.2) * s,
          grow: 3.4 * s,
          life: between(0.5, 0.95),
          cell: 4 + ((rnd() * 3) | 0),
          col: a,
          a: 0.95,
          heat: 1.5,
          cool: 1.5,
          drag: 3.2,
          spin: between(-1, 1),
          soft: 1,
          gy: o,
        });
      }
      for (let c = 0; c < 6 * l; c++)
        this.p({
          x: t + between(-1, 1) * s,
          y: e + 0.6,
          z: n + between(-1, 1) * s,
          vx: between(-1.5, 1.5) * s,
          vy: between(1.4, 4) * s,
          vz: between(-1.5, 1.5) * s,
          size: between(1.5, 2.6) * s,
          grow: 2.6 * s,
          life: between(1.6, 3.2),
          cell: (rnd() * 4) | 0,
          col: a,
          a: 0.62,
          drag: 1.4,
          spin: between(-0.4, 0.4),
          fadeIn: 0.12,
          soft: 1,
          gy: o,
        });
      this.sparks(t, e + 0.3, n, 0, 1.2, 0, 16 * s);
      for (let c = 0; c < 7 * l; c++) {
        let h = rnd() * TAU_F;
        this.p({
          x: t,
          y: o + 0.3,
          z: n,
          vx: Math.cos(h) * 12 * s,
          vy: 0.6,
          vz: Math.sin(h) * 12 * s,
          size: 1.2 * s,
          grow: 3 * s,
          life: 0.8,
          cell: (rnd() * 4) | 0,
          col: r.dust || [0.36, 0.25, 0.18],
          a: 0.4,
          drag: 4,
          soft: 1,
          gy: o,
        });
      }
      this.decal(t, n, 5 * s, 14, [0.012, 0.01, 0.01]);
      if (this.K?.rock)
        for (let c = 0; c < 6 * s * l; c++)
          this.gib('rock', t, e + 0.3, n, between(-7, 7), between(4, 11), between(-7, 7), between(0.5, 1.3), null, 7);
    }
    acid(t, e, n, s = 1) {
      for (let r = 0; r < 9 * this.t.part; r++) {
        let o = rnd() * TAU_F;
        this.p({
          x: t,
          y: e + 0.2,
          z: n,
          vx: Math.cos(o) * between(1, 4) * s,
          vy: between(1, 5),
          vz: Math.sin(o) * between(1, 4) * s,
          size: between(0.5, 1) * s,
          grow: 2,
          life: between(0.4, 0.8),
          cell: (rnd() * 4) | 0,
          col: [0.45, 1, 0.1],
          a: 0.6,
          add: 0.35,
          drag: 2.5,
          soft: 1,
        });
      }
      for (let r = 0; r < 10 * this.t.part; r++)
        this.p({
          x: t,
          y: e + 0.2,
          z: n,
          vx: between(-5, 5),
          vy: between(2, 7),
          vz: between(-5, 5),
          size: between(0.08, 0.18),
          life: between(0.4, 0.8),
          cell: 15,
          col: [1.2, 2.6, 0.25],
          a: 1,
          g: 14,
          stretch: 1,
          add: 0.5,
        });
      this.decal(t, n, 2.6 * s, 11 + ((rnd() * 3) | 0), [0.3, 0.62, 0.05]);
    }
  },
  fa = new Vector3(),
  fb = new Vector3(),
  fc = new Vector3(),
  fd = new Vector3(),
  fq = new Quaternion(),
  fm = new Matrix4(),
  Rain = class {
    constructor(t, e = {}) {
      let n = new InstancedBufferGeometry(),
        s = new PlaneGeometry(1, 1);
      n.setAttribute('position', s.attributes.position);
      n.setIndex(s.index);
      let r = new Float32Array(t * 4);
      for (let o = 0; o < t * 4; o++) r[o] = rnd();
      n.setAttribute('s', new InstancedBufferAttribute(r, 4));
      n.instanceCount = t;
      n.boundingSphere = new Sphere(new Vector3(), 1e6);
      this.u = {
        ...U,
        wind: {
          value: new Vector3(-3.2, -26, 1.5),
        },
        rmin: {
          value: e.min || new Vector3(1e6, 1e6, 1e6),
        },
        rmax: {
          value: e.max || new Vector3(-1e6, -1e6, -1e6),
        },
        hole: {
          value: Array.from(
            {
              length: 4,
            },
            () => new Vector4(0, 0, 0, 0),
          ),
        },
        col: {
          value: new Color(0.55, 0.62, 0.75),
        },
        am: {
          value: 1,
        },
      };
      this.m = new Mesh(
        n,
        new ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          blending: AdditiveBlending,
          uniforms: this.u,
          vertexShader: `attribute vec4 s; uniform float uTime; uniform vec3 wind,rmin,rmax; uniform vec4 hole[4]; varying float vA; varying vec2 vU; void main(){ vec3 B=vec3(34.,22.,34.); vec3 w=wind*(.85+.3*s.w); vec3 p=s.xyz*B+w*uTime; vec3 c=cameraPosition-B*vec3(.5,.42,.5); p=mod(p-c,B)+c; vU=position.xy+.5; vec3 d=normalize(w); vec3 e=normalize(cross(d,cameraPosition-p)); float L=.55+.75*s.w; float far=distance(p,cameraPosition); 
      vA=smoothstep(17.,9.,far)*smoothstep(.6,2.,far); bool inside=all(greaterThan(p,rmin))&&all(lessThan(p,rmax)); if(inside){ float k=0.; for(int i=0;i<4;i++){ vec4 h=hole[i]; if(h.w>0.) k=max(k,step(distance(p.xz,h.xz),h.w)*step(p.y,h.y)); } vA*=k; }
      p+=d*(vU.y-.5)*L+e*(vU.x-.5)*(.012+.0009*far); gl_Position=vA>.01?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.); }`,
          fragmentShader:
            'uniform vec3 col,uFlashCol; uniform float uFlash,am; varying float vA; varying vec2 vU; void main(){ float x=1.-abs(vU.x*2.-1.); gl_FragColor=vec4((col+uFlashCol*uFlash*3.)*x*vA*am*.42*smoothstep(0.,.3,vU.y)*smoothstep(1.,.7,vU.y),1.); }',
        }),
      );
      this.m.frustumCulled = false;
      this.m.renderOrder = 24;
    }
  };
function fires(i, t) {
  let e = new InstancedBufferGeometry(),
    n = new PlaneGeometry(1, 1, 1, 6);
  e.setAttribute('position', n.attributes.position);
  e.setAttribute('uv', n.attributes.uv);
  e.setIndex(n.index);
  let s = new Float32Array(i.length * 4),
    r = new Float32Array(i.length * 4);
  i.forEach((a, l) => {
    s.set([a.x, a.y, a.z, a.seed ?? rnd()], l * 4);
    r.set([a.w, a.h, a.k ?? 1, a.smoke ? 1 : 0], l * 4);
  });
  e.setAttribute('a', new InstancedBufferAttribute(s, 4));
  e.setAttribute('b', new InstancedBufferAttribute(r, 4));
  e.instanceCount = i.length;
  e.boundingSphere = new Sphere(new Vector3(), 1e6);
  let o = new Mesh(
    e,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      uniforms: {
        ...U,
        tN: {
          value: t,
        },
        sm: {
          value: new Color(0.05, 0.05, 0.06),
        },
        glow: {
          value: new Color(1.2, 0.35, 0.1),
        },
      },
      vertexShader:
        'attribute vec4 a,b; varying vec2 vU; varying vec4 vB; varying float vS; varying vec3 vW; void main(){ vU=uv; vB=b; vS=a.w; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec3 p=a.xyz+r*position.x*b.x+vec3(0.,(position.y+.5)*b.y,0.); if(b.w>.5) p.x+=pow(uv.y,1.5)*b.y*.25; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: `uniform sampler2D tN; uniform float uTime; uniform vec3 sm,glow; varying vec2 vU; varying vec4 vB; varying float vS; varying vec3 vW; ${FOG_GLSL} void main(){ vec2 u=vU; float asp=vB.y/vB.x; 
      if(vB.w>.5){ vec2 p=vec2(u.x*.7+vS*7.,u.y*asp*.42-uTime*.035); float n=texture2D(tN,p).r*.6+texture2D(tN,p*2.3+vec2(.1,-uTime*.02)).g*.4; float w=mix(.16,.46,pow(u.y,.7)); float x=abs(u.x-.5+(n-.5)*.35); float d=smoothstep(w,w*.35,x)*smoothstep(0.,.05,u.y)*smoothstep(1.,.45,u.y); d*=smoothstep(.22,.62,n+.18); vec3 c=mix(sm,sm*2.6+uFlashCol*uFlash*.3,n*n*1.6); c+=glow*exp(-u.y*7.)*(.5+n); c=applyFog(c,vW,cameraPosition); float a=d*.9*vB.z; gl_FragColor=vec4(c*a,a); return; }
      vec2 p=vec2(u.x*.55+vS*5.,u.y*asp*.45-uTime*.75); float n=texture2D(tN,p).g*.55+texture2D(tN,p*2.1+vec2(.3,-uTime*.5)).b*.45; float x=abs(u.x-.5)*2.; x+= (texture2D(tN,vec2(vS,u.y*.6-uTime*.4)).r-.5)*.5*u.y; float f=(1.-u.y)*1.25-x*x*1.1+(n-.55)*1.5; f*=smoothstep(0.,.06,u.y); float h=clamp(f,0.,1.); vec3 c=vec3(1.,.26,.045)*smoothstep(.05,.45,h)*1.25+vec3(1.,.60,.18)*smoothstep(.45,.95,h)*1.5; gl_FragColor=vec4(c*vB.z,smoothstep(.05,.4,h)*.35); }`,
    }),
  );
  o.frustumCulled = false;
  o.renderOrder = 12;
  return o;
}

export { fires, Rain, Fx };
