import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  FrontSide,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PMREMGenerator,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stdMat, U } from './render.js';
import { loadTex, plainGeo, loadBin } from './crowd.js';
import { fires, Rain } from './fx.js';

var { sin: sinW, cos: cosW, abs: absW, min: minW, max: maxW, PI: PI_W, exp: expW } = Math,
  clampW = (i, t = 0, e = 1) => minW(e, maxW(t, i)),
  smoothW = (i, t, e) => {
    let n = clampW((e - i) / (t - i));
    return n * n * (3 - 2 * n);
  },
  v3w = (i, t, e) => new Vector3(i, t, e),
  col3 = (...i) => new Color(...i),
  pathWidth = (i, t) => {
    for (let e = 1; e < t.length; e++)
      if (i >= t[e][0]) {
        let [n, s] = t[e - 1],
          [r, o] = t[e];
        return o + (s - o) * clampW((i - r) / (n - r));
      }
    return t[t.length - 1][1];
  },
  seed = 1,
  srand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  sbetween = (i, t) => i + (t - i) * srand(),
  ormMat = (i, t = {}) =>
    stdMat(
      {
        map: i.c,
        normalMap: i.n,
        roughness: 1,
        metalness: t.metal ?? 0,
        side: t.side ?? FrontSide,
      },
      {
        key: 'orm' + (t.metal ? 1 : 0) + (t.heat ? 'h' : ''),
        uniforms: {
          tO: {
            value: i.o,
          },
          ...(t.heat ? { uHeat: t.heat } : {}),
          uGl: {
            value: t.glow ?? 3,
          },
        },
        // heat: the barrel glows as it is fired, and is cold steel before the first shot
        vPars: t.heat ? 'varying float vBore;' : '',
        vEnd: t.heat ? 'vBore=position.z;' : '',
        fPars: 'uniform sampler2D tO; uniform float uGl; vec3 gO;' + (t.heat ? 'uniform float uHeat; varying float vBore;' : ''),
        map: 'vec4 sdc=texture2D(map,vMapUv); gO=texture2D(tO,vMapUv).rgb; diffuseColor*=sdc; diffuseColor.rgb*=gO.r*(1.-.3*uWet);' + (t.heat ? 'if(vBore<-.46) diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.4)))*vec3(.34,.33,.33)+.012;' : ''),
        rough: 'float roughnessFactor=clamp(.28+.72*gO.g-uWet*.2,.15,1.);',
        emissive: t.heat
          ? 'totalEmissiveRadiance+=vBore<-.46 ? vec3(1.,.22,.04)*(gO.b*.9+.10*smoothstep(-.55,-.85,vBore))*uHeat*uHeat*2.2 : sdc.rgb*gO.b*uGl*.35;'
          : 'totalEmissiveRadiance+=sdc.rgb*gO.b*uGl;',
        out: '{ vec3 li=max(vec3(0.),outgoingLight-totalEmissiveRadiance); float Lm=max(li.r,max(li.g,li.b)); outgoingLight=totalEmissiveRadiance+li/(1.+max(0.,Lm-.6)*.8); }',
      },
    ),
  scanMat = (i, t) =>
    stdMat(
      {
        map: i,
        roughness: 1,
        normalMap: t,
      },
      {
        key: 'scan',
        rough: 'float roughnessFactor=clamp(texture2D(normalMap,vNormalMapUv).b-uWet*.35,.12,1.);',
        normal:
          'vec3 mapN=vec3(texture2D(normalMap,vNormalMapUv).xy*2.-1.,0.); mapN.z=sqrt(max(0.,1.-dot(mapN.xy,mapN.xy))); mat3 tb=getTangentFrame(-vViewPosition,normal,vNormalMapUv); normal=normalize(tb*mapN);',
      },
    );
async function loadCNO(i) {
  return {
    c: await loadTex(i + '_c', {
      srgb: true,
    }),
    n: await loadTex(i + '_n'),
    o: await loadTex(i + '_o'),
  };
}
var loadCN = async (i, t = true) => [
  await loadTex(i + '_c', {
    srgb: true,
    rep: t,
  }),
  await loadTex(i + '_n', {
    rep: t,
  }),
];
function boneGeo(i, t, e, n) {
  let s = plainGeo(i, t),
    r = s.attributes.aSkin,
    o = s.index.array,
    a = new Set(e),
    l = [];
  for (let h = 0; h < o.length; h += 3)
    if (a.has(r.array[o[h] * 4])) {
      l.push(o[h], o[h + 1], o[h + 2]);
    }
  s.setIndex(l);
  let c = s.toNonIndexed();
  c.deleteAttribute('aSkin');
  if (n) {
    c.translate(-n[0], -n[1], -n[2]);
  }
  c.computeBoundingBox();
  c.computeBoundingSphere();
  return c;
}
function skyDome(i, t) {
  return new Mesh(
    new SphereGeometry(1e3, 32, 20),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: {
        ...U,
        tN: {
          value: t,
        },
        top: {
          value: col3(...i.top),
        },
        hor: {
          value: col3(...i.hor),
        },
        sunC: {
          value: col3(...i.sun),
        },
        cA: {
          value: col3(...i.cA),
        },
        cB: {
          value: col3(...i.cB),
        },
        am: {
          value: i.am ?? 0.5,
        },
        moon: {
          value: new Vector4(...(i.moon || [0, 0, 0, 0])),
        },
      },
      vertexShader:
        'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform sampler2D tN; uniform float uTime,am,uFlash; uniform vec3 top,hor,sunC,cA,cB,uSunDir,uFlashCol; uniform vec4 moon; void main(){ vec3 r=normalize(d); float h=max(r.y,0.); vec3 c=mix(hor,top,pow(h,.45)); float s=max(dot(r,uSunDir),0.); c+=sunC*(pow(s,6.)*.35+pow(s,60.)*.8+smoothstep(.9994,.9998,s)*9.);
      if(moon.w>0.){ vec3 m=normalize(moon.xyz); float a=dot(r,m); float q=acos(clamp(a,-1.,1.))/moon.w; if(q<1.){ vec3 e=normalize(cross(m,vec3(0,1,0))),f=cross(e,m); vec2 p=vec2(dot(r,e),dot(r,f))/moon.w; vec3 n=vec3(p,sqrt(max(0.,1.-dot(p,p)))); float l=max(dot(n,normalize(vec3(-.6,.35,.5))),0.); float t=texture2D(tN,p*.35+.4).r; c+=sunC*l*(.25+.5*t)*smoothstep(1.,.96,q)*.55; } }
      vec2 u=r.xz/(h+.16); float n=texture2D(tN,u*.05+uTime*.0012).r*.55+texture2D(tN,u*.13-uTime*.002).g*.3+texture2D(tN,u*.31).b*.15; float k=smoothstep(1.-am,1.35-am,n+.12); float l2=texture2D(tN,u*.05+uSunDir.xz*.02+uTime*.0012).r; vec3 cc=mix(cB,cA,clamp((n-l2)*2.5+.5,0.,1.)); cc+=sunC*pow(s,5.)*.5; float fl=uFlash*smoothstep(.35,.8,texture2D(tN,u*.03+.37).r); cc+=uFlashCol*fl*2.2; c=mix(c,cc,k*smoothstep(-.02,.2,r.y)*.93); c=mix(c,hor,smoothstep(.08,-.03,r.y)); gl_FragColor=vec4(c,1.); }`,
    }),
  );
}
function addSun(i, t, e, n, s, r, o, a) {
  U.uSunDir.value.copy(t).normalize();
  let l = (i.sun = new DirectionalLight(col3(...e), n));
  l.castShadow = true;
  l.shadow.mapSize.set(a.shadow, a.shadow);
  let c = a.shR;
  Object.assign(l.shadow.camera, {
    left: -c,
    right: c,
    top: c,
    bottom: -c,
    near: 1,
    far: 190,
  });
  l.shadow.bias = -6e-4;
  l.shadow.normalBias = 0.05;
  i.group.add(l, l.target);
  i.hemi = new HemisphereLight(col3(...s), col3(...r), o);
  i.group.add(i.hemi);
}
function addSky(i, t, e, n, s) {
  i.sky = skyDome(e, n);
  i.sky.renderOrder = -10;
  i.sky.frustumCulled = false;
  let r = new Scene(),
    o = i.sky.clone();
  r.add(o);
  let a = new PMREMGenerator(t.r);
  i.env = a.fromScene(r, 0.02, 1, 2e3).texture;
  i.envK = s;
  i.group.add(i.sky);
  a.dispose();
}
var setFog = (i, t, e, n, s, r) => {
    U.uFog.value.set(i, t, e, n);
    U.uFogA.value.setRGB(...s);
    U.uFogB.value.setRGB(...r);
  },
  instances = (i, t, e, n = true) => {
    let s = new InstancedMesh(i, t, e.length),
      r = new Object3D();
    e.forEach((o, a) => {
      r.position.set(o.x, o.y, o.z);
      r.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
      r.scale.set(o.s, o.sy ?? o.s, o.sz ?? o.s);
      r.updateMatrix();
      s.setMatrixAt(a, r.matrix);
    });
    s.castShadow = s.receiveShadow = n;
    s.computeBoundingSphere();
    return s;
  },
  box = (i, t, e, n, s, r, o = 0) => {
    let a = new BoxGeometry(n, s, r);
    if (o) {
      a.rotateY(o);
    }
    a.translate(i, t, e);
    return a;
  };
async function worldCanyon(i, t) {
  seed = 11;
  let e = {
      group: new Group(),
      circles: [],
    },
    n = i.t,
    s = (e.cx = (F) => sinW(F * 0.013) * 9 + sinW(F * 0.031 + 1) * 4),
    r = [
      [90, 46],
      [0, 44],
      [-130, 42],
      [-195, 21],
      [-315, 20],
      [-350, 40],
      [-440, 36],
      [-490, 62],
      [-700, 66],
    ],
    o = (e.half = (F) => pathWidth(F, r)),
    a = (F, Q) => sinW(F * 0.21 + Q * 0.13) * 0.5 + sinW(F * 0.37 - Q * 0.29 + 2) * 0.3 + sinW(F * 0.09 + Q * 0.07 + 4) * 0.8,
    l = (F, Q) => {
      let X = absW(F - s(Q)),
        st = o(Q),
        Et = a(F, Q);
      return (
        8 * expW(-(((Q + 135) / 26) ** 2)) +
        6 * expW(-(((Q + 385) / 24) ** 2)) -
        7 * smoothW(-455, -515, Q) +
        Et * 0.42 +
        smoothW(st - 3, st + 17, X) * (24 + Et * 5) +
        smoothW(st + 15, st + 60, X) * 12
      );
    },
    c = -120,
    h = -700,
    f = 2,
    u = 121,
    d = 401,
    m = new Float32Array(u * d);
  for (let F = 0; F < d; F++) for (let Q = 0; Q < u; Q++) m[F * u + Q] = l(c + Q * f, h + F * f);
  e.ground = (F, Q) => {
    let X = clampW((F - c) / f, 0, u - 1.001),
      st = clampW((Q - h) / f, 0, d - 1.001),
      Et = X | 0,
      Ut = st | 0,
      Y = X - Et,
      J = st - Ut,
      ct = Ut * u + Et;
    return (m[ct] * (1 - Y) + m[ct + 1] * Y) * (1 - J) + (m[ct + u] * (1 - Y) + m[ct + u + 1] * Y) * J;
  };
  e.clamp = (F) => {
    let Q = s(F.z),
      X = o(F.z) - 2;
    F.x = clampW(F.x, Q - X, Q + X);
    F.z = clampW(F.z, -640, 70);
  };
  let [x, g] = await loadCN('sand'),
    [p, y] = await loadCN('crack'),
    [_, M] = await loadCN('strata'),
    C = stdMat(
      {
        roughness: 1,
      },
      {
        key: 'terr',
        uniforms: {
          sc: {
            value: x,
          },
          sn: {
            value: g,
          },
          cc: {
            value: p,
          },
          cn: {
            value: y,
          },
          tc: {
            value: _,
          },
          tn: {
            value: M,
          },
          nz: {
            value: t,
          },
        },
        vPars: 'varying vec3 vWN;',
        vEnd: 'vWN=normal;',
        fPars: 'varying vec3 vWN; uniform sampler2D sc,sn,cc,cn,tc,tn,nz; vec3 gN; float gR,gC; vec3 L3(vec3 c){ return pow(c,vec3(1.)); }',
        map: `{ vec3 N=normalize(vWN); vec2 u=vWP.xz; vec4 nn=texture2D(nz,u*.013); vec4 n3=texture2D(nz,u*.071); float sl=smoothstep(.80,.60,N.y+(n3.r-.5)*.12); float cr=smoothstep(.42,.62,nn.g+(n3.b-.5)*.3); vec3 a=mix(texture2D(sc,u*.21).rgb*vec3(.92,.66,.50),texture2D(cc,u*.13).rgb*vec3(1.,.72,.58),cr); vec3 t=mix(texture2D(sn,u*.21).rgb,texture2D(cn,u*.13).rgb,cr);
      vec3 b=abs(N); float bx=b.x/(b.x+b.z+1e-4); vec3 ra=mix(texture2D(tc,vWP.xy*.055).rgb,texture2D(tc,vWP.zy*.055).rgb,bx), rt=mix(texture2D(tn,vWP.xy*.055).rgb,texture2D(tn,vWP.zy*.055).rgb,bx); a=mix(a*.9,ra*vec3(1.05,.72,.58),sl); t=mix(t,rt,sl);
      float cp=smoothstep(-70.,-190.,vWP.z)*.55+smoothstep(-440.,-500.,vWP.z)*.5; gC=smoothstep(1.02-cp,1.12-cp,nn.r*.7+n3.g*.42)*step(.01,cp)*(1.-sl*.5); float ve=smoothstep(.80,.95,texture2D(nz,u*.09).a); a=mix(a,mix(vec3(.050,.018,.036),vec3(.17,.05,.085),n3.r)+ve*vec3(.12,.03,.05),gC); 
      a*=.72+.5*nn.b; vec2 g=(t.xy*2.-1.)*1.25; g+=gC*vec2(texture2D(nz,u*.071+vec2(.012,0.)).r-n3.r,texture2D(nz,u*.071+vec2(0.,.012)).r-n3.r)*3.5; vec3 X=normalize(cross(vec3(0.,0.,1.),N)*-1.+1e-5),Z=normalize(cross(N,X)); gN=normalize(N+X*g.x+Z*g.y); gR=mix(mix(.96,t.b,.5),.22+.25*n3.b,gC); diffuseColor.rgb=a; }`,
        normal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
        rough: 'float roughnessFactor=gR;',
      },
    ),
    A = (F, Q) => v3w(e.ground(F - 1, Q) - e.ground(F + 1, Q), 2, e.ground(F, Q - 1) - e.ground(F, Q + 1)).normalize();
  for (let F = 0; F < d - 1; F += 40) {
    let Q = [],
      X = [],
      st = [],
      Et = minW(40, d - 1 - F);
    for (let J = 0; J <= Et; J++)
      for (let ct = 0; ct < u; ct++) {
        let it = c + ct * f,
          Mt = h + (F + J) * f,
          Tt = A(it, Mt);
        Q.push(it, m[(F + J) * u + ct], Mt);
        X.push(Tt.x, Tt.y, Tt.z);
      }
    for (let J = 0; J < Et; J++)
      for (let ct = 0; ct < u - 1; ct++) {
        let it = J * u + ct;
        st.push(it, it + u, it + 1, it + 1, it + u, it + u + 1);
      }
    let Ut = new BufferGeometry();
    Ut.setAttribute('position', new Float32BufferAttribute(Q, 3));
    Ut.setAttribute('normal', new Float32BufferAttribute(X, 3));
    Ut.setIndex(st);
    let Y = new Mesh(Ut, C);
    Y.receiveShadow = true;
    e.group.add(Y);
  }
  for (let [F, Q] of [
    ['cliffA', 0],
    ['cliffB', 1],
    ['cliffC', 2],
  ]) {
    let X = await loadBin(F),
      st = plainGeo(X, n.lodBias > 1 ? 1 : 0),
      Et = scanMat(...(await loadCN(F, false))),
      Ut = Math.max(...X.size),
      Y = [[], []];
    for (let J = 60 - Q * 13; J > -680; J -= 39)
      for (let ct of [-1, 1]) {
        let it = sbetween(26, 40) / Ut,
          Mt = s(J) + ct * (o(J) + sbetween(9, 14));
        Y[J > -320 ? 0 : 1].push({
          x: Mt,
          y: e.ground(s(J) + ct * o(J), J) - sbetween(2, 6),
          z: J + sbetween(-6, 6),
          s: it,
          sy: it * sbetween(0.9, 1.5),
          ry: (ct * PI_W) / 2 + sbetween(-0.6, 0.6) + Q,
        });
      }
    Y.forEach((J) => e.group.add(instances(st, Et, J, true)));
  }
  for (let F of ['rockA', 'rockB', 'rockC']) {
    let Q = await loadBin(F),
      X = plainGeo(Q, 0),
      st = scanMat(...(await loadCN(F, false))),
      Et = Math.max(...Q.size),
      Ut = [];
    for (let Y = 0; Y < 26; Y++) {
      let J = sbetween(20, -640),
        ct = o(J),
        it = srand() < 0.5 ? -1 : 1,
        Mt = srand() < 0.35,
        Tt = Mt ? sbetween(0.6, 0.85) : sbetween(0.2, 0.95),
        Lt = s(J) + it * ct * Tt,
        pe = (Mt ? sbetween(2.2, 4.2) : sbetween(0.4, 1.1)) / Et;
      if (!(J > 30 && absW(Lt) < 14)) {
        Ut.push({
          x: Lt,
          y: e.ground(Lt, J) - 0.15,
          z: J,
          s: pe,
          ry: sbetween(0, 6),
        });
        if (Mt) {
          e.circles.push([Lt, J, pe * Et * 0.42]);
        }
      }
    }
    e.group.add(instances(X, st, Ut));
  }
  let R = await loadBin('props1').catch(() => null);
  if (R) {
    let F = await loadCNO('props1'),
      Q = ormMat(F, {
        glow: 2.6,
      }),
      X = (ct, it, Mt) => e.group.add(instances(boneGeo(R, n.lodBias > 1 ? 1 : 0, [ct]), Q, it, Mt)),
      st = (ct, it, Mt = 0) => e.ground(ct, it) - Mt,
      Et = [],
      Ut = [];
    for (let [ct, it, Mt, Tt, Lt] of [
      [s(-40) - 20, -40, 9, 7, 0.5],
      [s(-165) + 16, -160, 11, 10, -0.35],
      [s(-360) - 18, -350, 9, 8, 0.8],
      [s(-500) + 24, -505, 12, 13, -0.6],
    ])
      for (let pe = 0; pe < Mt; pe++) {
        let ee = ct + sinW(Lt) * pe * Tt * 0.3,
          we = it - cosW(Lt) * pe * Tt * 0.3,
          U = Tt * (1 - absW(pe / Mt - 0.4) * 0.7);
        Et.push(
          {
            x: ee - cosW(Lt) * U * 0.5,
            y: st(ee, we, U * 0.1),
            z: we - sinW(Lt) * U * 0.5,
            s: U,
            ry: -Lt,
          },
          {
            x: ee + cosW(Lt) * U * 0.5,
            y: st(ee, we, U * 0.1),
            z: we + sinW(Lt) * U * 0.5,
            s: U,
            ry: -Lt + PI_W,
          },
        );
        Ut.push({
          x: ee,
          y: st(ee, we, 0.2),
          z: we,
          s: Tt * 0.16,
          ry: -Lt,
        });
      }
    X(1, Et);
    X(2, Ut);
    X(
      0,
      [
        [s(-30) - 14, -28, 4.5, 2],
        [s(-150) + 12, -148, 6, -0.8],
        [s(-345) + 14, -340, 5, 0.5],
        [s(-480) - 20, -486, 8, 1.1],
      ].map(([ct, it, Mt, Tt]) => ({
        x: ct,
        y: st(ct, it, 0.3),
        z: it,
        s: Mt,
        ry: Tt,
      })),
    );
    let Y = [],
      J = [];
    for (let ct = 0; ct < 46; ct++) {
      let it = sbetween(-90, -640),
        Mt = s(it) + sbetween(-1, 1) * o(it);
      Y.push({
        x: Mt,
        y: st(Mt, it, 0.12),
        z: it,
        s: sbetween(0.5, 1.3),
        ry: sbetween(0, 6),
      });
      if (ct % 2) {
        let Tt = srand() < 0.5 ? -1 : 1,
          Lt = s(it) + Tt * o(it) * sbetween(0.86, 1.02);
        J.push({
          x: Lt,
          y: st(Lt, it),
          z: it,
          s: sbetween(0.4, 1.1),
          ry: (Tt * -PI_W) / 2 + sbetween(-0.5, 0.5),
        });
      }
    }
    X(4, Y);
    X(6, J);
    X(5, [
      {
        x: s(-650),
        y: -10,
        z: -655,
        s: 1.9,
      },
      {
        x: s(-620) - 62,
        y: 0,
        z: -600,
        s: 1.1,
        ry: 1,
      },
      {
        x: s(-600) + 64,
        y: 0,
        z: -590,
        s: 1.2,
        ry: 2,
      },
      {
        x: s(-560) - 66,
        y: 2,
        z: -530,
        s: 0.8,
        ry: 3,
      },
    ]);
    e.nestGeo = boneGeo(R, 0, [3]);
    e.nestMat = Q;
  }
  addSun(e, v3w(-0.55, 0.42, -0.72), [1, 0.8, 0.58], 4.4, [0.62, 0.5, 0.5], [0.42, 0.22, 0.15], 1.15, n);
  setFog(0.0052, 0.035, -2, 0.97, [0.52, 0.33, 0.25], [1.25, 0.82, 0.5]);
  addSky(
    e,
    i,
    {
      top: [0.16, 0.18, 0.26],
      hor: [0.62, 0.4, 0.29],
      sun: [1.5, 1, 0.6],
      cA: [0.85, 0.62, 0.48],
      cB: [0.24, 0.17, 0.18],
      am: 0.52,
      moon: [0.7, 0.42, -0.9, 0.17],
    },
    t,
    0.55,
  );
  let T = {
      exp: 1,
      bloom: 0.5,
      vig: 0.55,
      sat: 1,
      con: 1.08,
      lift: [0.01, 0.006, 0.014],
      gain: [1.03, 1, 0.95],
    },
    S = {
      exp: 1.15,
      bloom: 0.75,
      vig: 0.7,
      sat: 1.05,
      con: 1.1,
      lift: [0.02, 0.006, 0.032],
      gain: [0.98, 0.95, 1.06],
    };
  e.grade = T;
  e.night = 0;
  let b = col3(0.52, 0.33, 0.25),
    P = col3(0.115, 0.055, 0.135),
    B = col3(1.25, 0.82, 0.5),
    O = col3(0.62, 0.2, 0.12),
    W = col3(1, 0.8, 0.58),
    j = col3(0.55, 0.45, 0.95),
    q = col3(0.62, 0.5, 0.5),
    ot = col3(0.34, 0.22, 0.46);
  e.update = (F, Q) => {
    let X = smoothW(-425, -490, Q.z);
    if (absW(X - e.night) > 0.002 || !e._i) {
      e._i = 1;
      e.night = X;
      U.uFogA.value.lerpColors(b, P, X);
      U.uFogB.value.lerpColors(B, O, X);
      e.sun.color.lerpColors(W, j, X);
      e.sun.intensity = 4.4 - 2.6 * X;
      e.hemi.color.lerpColors(q, ot, X);
      let st = e.sky.material.uniforms;
      st.hor.value.setRGB(0.62 - 0.47 * X, 0.4 - 0.33 * X, 0.29 - 0.12 * X);
      st.top.value.setRGB(0.16 - 0.13 * X, 0.18 - 0.15 * X, 0.26 - 0.16 * X);
      st.cA.value.setRGB(0.85 - 0.55 * X, 0.62 - 0.47 * X, 0.48 - 0.16 * X);
      st.cB.value.setRGB(0.24 - 0.19 * X, 0.17 - 0.15 * X, 0.18 - 0.1 * X);
      st.sunC.value.setRGB(1.5 - 0.9 * X, 1 - 0.7 * X, 0.6 - 0.35 * X);
      e.envK = 0.55 - 0.33 * X;
      let Et = {};
      for (let Ut in T) Et[Ut] = Array.isArray(T[Ut]) ? T[Ut].map((Y, J) => Y + (S[Ut][J] - Y) * X) : T[Ut] + (S[Ut] - T[Ut]) * X;
      e.grade = Et;
      i.grade(Et);
    }
  };
  e.gore = [0.17, 0.016, 0.012];
  e.start = [0, 46, 0];
  e.wet = 0;
  return e;
}
var facadeMat = (i) => ({
  key: 'fac',
  uniforms: {
    nz: {
      value: i,
    },
  },
  vPars: 'varying vec3 vWN;',
  vEnd: 'vWN=normal;',
  fPars:
    'varying vec3 vWN; uniform sampler2D nz; float gW; vec2 gI2; float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }',
  map: '{ vec3 N=abs(vWN); vec2 u=N.x>.5?vWP.zy:vWP.xy; vec4 n=texture2D(nz,u*.05); vec4 m=texture2D(nz,u*.013); vec3 a=vec3(.105,.115,.13)*(.55+.9*n.r); a*=1.-.5*smoothstep(.5,.8,m.g); gW=0.; if(N.y<.5){ vec2 g=vec2(u.x/2.6,u.y/3.4); gI2=floor(g); vec2 f=fract(g); gW=step(.16,f.x)*step(f.x,.84)*step(.22,f.y)*step(f.y,.80); a=mix(a,vec3(.018,.022,.03),gW); a*=.7+.3*step(.06,f.y); } diffuseColor.rgb=a; }',
  rough: 'float roughnessFactor=mix(.62,.12,gW);',
  emissive:
    'float lk=h1(gI2+7.); totalEmissiveRadiance+=gW*step(.91,lk)*mix(vec3(1.,.62,.28),vec3(.5,.7,1.),step(.965,lk))*.75*(.4+.6*step(.03,fract(uTime*.7+lk*31.)));',
});
async function worldCity(i, t) {
  seed = 23;
  let e = {
      group: new Group(),
      circles: [],
      wet: 1,
    },
    n = i.t;
  e.ground = () => 0;
  e.clamp = (y) => {
    y.x = clampW(y.x, -21, 21);
    y.z = clampW(y.z, -34, 26);
  };
  let [s, r] = await loadCN('asph'),
    [o, a] = await loadCN('rubb'),
    l = [
      [-27, 5, -34, 12],
      [28, 6, -40, 13],
      [-30, 12, -66, 13],
      [31, 3, -78, 9],
      [-24, 0.5, 14, 5],
      [25, 0.5, 6, 5],
    ],
    c = stdMat(
      {
        roughness: 1,
      },
      {
        key: 'road',
        uniforms: {
          ac: {
            value: s,
          },
          an: {
            value: r,
          },
          uc: {
            value: o,
          },
          un: {
            value: a,
          },
          nz: {
            value: t,
          },
          fp: {
            value: l.map((y) => new Vector4(...y)),
          },
        },
        fPars:
          'uniform sampler2D ac,an,uc,un,nz; uniform vec4 fp[6]; vec3 gN; float gR,gP; vec2 rip(vec2 u,float t){ vec2 o=vec2(0.); for(int i=0;i<2;i++){ vec2 q=u*(1.+float(i)*.7)+float(i)*3.7; vec2 c=floor(q); vec2 f=fract(q)-.5; float h=fract(sin(dot(c,vec2(12.98,78.2)))*43758.5); float a=fract(t*1.3+h); vec2 d=f-(vec2(h,fract(h*7.3))-.5)*.5; float l=length(d); o+=d/max(l,.01)*sin((l-a*.45)*60.)*smoothstep(.06,0.,abs(l-a*.45))*(1.-a); } return o; }',
        map: '{ vec2 u=vWP.xz; vec4 n=texture2D(nz,u*.021),n3=texture2D(nz,u*.11); float rb=smoothstep(.60,.72,n.g*.8+n3.r*.3)*.9; vec3 a=mix(texture2D(ac,u*.17).rgb,texture2D(uc,u*.22).rgb,rb)*.62; vec3 t=mix(texture2D(an,u*.17).rgb,texture2D(un,u*.22).rgb,rb); gP=smoothstep(.46,.58,n.r+(t.b-.5)*.1)*(1.-rb); float ln=step(abs(abs(u.x)-7.),.12)*step(.4,fract(u.y*.12))*step(.45,n3.g); a=mix(a,vec3(.55,.5,.42),ln*.5*(1.-gP)); a*=mix(.55,.22,gP); vec2 g=(t.xy*2.-1.)*mix(.9,.05,gP)+rip(u*1.6,uTime)*mix(.12,.30,gP); gN=normalize(vec3(g.x,1.,-g.y)); gR=mix(.34+.2*t.b,.05,gP); diffuseColor.rgb=a; }',
        normal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
        rough: 'float roughnessFactor=gR;',
        out: '{ vec3 v=normalize(vWP-cameraPosition); vec3 r=reflect(v,normalize(vec3(gN.x*.35,1.,gN.z*.35))); float fr=.05+.95*pow(1.-max(-v.y,0.),4.); vec3 s=vec3(0.); for(int i=0;i<6;i++){ vec3 d=fp[i].xyz+vec3(0.,fp[i].w*.45,0.)-vWP; float k=max(dot(d,r),0.); vec3 q=d-r*k; float e=length(q*vec3(1.,.42,1.))/(fp[i].w*.42); s+=vec3(1.9,.62,.14)*exp(-e*e*2.2)*(.8+.2*sin(uTime*11.+float(i)*4.)); } outgoingLight+=s*fr*mix(.35,1.5,gP); }',
      },
    ),
    h = new Mesh(new PlaneGeometry(260, 260, 1, 1).rotateX(-PI_W / 2), c);
  h.position.z = -40;
  h.receiveShadow = true;
  e.group.add(h);
  let f = [];
  for (let y of [-1, 1])
    for (let _ = 40; _ > -190; _ -= 24) {
      if (y < 0 ? _ < -28 && _ > -80 : _ < -30 && _ > -90) continue;
      let M = sbetween(22, 58),
        C = y * sbetween(38, 44);
      if (!(absW(_ + 8) < 13)) {
        f.push(box(C, M / 2, _, 22, M, 21));
      }
    }
  for (let y = 0; y < 46; y++) {
    let _ = sbetween(-2.6, -0.5),
      M = sbetween(120, 330),
      C = sbetween(50, 190);
    f.push(box(cosW(_) * M, C / 2, sinW(_) * M - 20, sbetween(16, 34), C, sbetween(16, 34)));
  }
  for (let y = 0; y < 8; y++) f.push(box(sbetween(-70, 70), 20, 62 + y, 26, sbetween(30, 70), 20));
  let u = new Mesh(
    mergeGeometries(f),
    stdMat(
      {
        roughness: 1,
      },
      facadeMat(t),
    ),
  );
  u.receiveShadow = true;
  e.group.add(u);
  let d = [];
  for (let [y, _, M] of [
    [-31, -52, 7],
    [32, -58, 8],
  ])
    for (let C = 0; C < M; C++) {
      let A = C > M - 3 ? 0.6 : 1;
      d.push(box(y + sbetween(-0.4, 0.4), C * 3.6 + 3.5, _, 17 * A, 0.45, 40 * A));
      for (let R = 0; R < 6; R++)
        for (let T of [-1, 0, 1])
          if (srand() < 0.9 - C * 0.05) {
            d.push(box(y + T * 7.6 * A, C * 3.6 + 1.7, _ + (-17.5 + R * 7) * A, 0.7, 3.4, 0.7, sbetween(-0.05, 0.05)));
          }
      if (srand() < 0.8) {
        d.push(box(y + sbetween(-5, 5), C * 3.6 + 1.6, _ + sbetween(-15, 15), sbetween(4, 8), 3, 0.3));
      }
    }
  for (let y = 0; y < 60; y++) {
    let _ = srand() < 0.5 ? -1 : 1,
      M = sbetween(-95, 20),
      C = box(0, 0, 0, sbetween(0.6, 3), sbetween(0.3, 1.4), sbetween(0.6, 3));
    C.rotateX(sbetween(-0.5, 0.5));
    C.rotateZ(sbetween(-0.5, 0.5));
    C.translate(_ * sbetween(19.5, 25), sbetween(0, 0.7), M);
    d.push(C);
  }
  let [m, x] = await loadCN('conc'),
    g = new Mesh(
      mergeGeometries(d),
      stdMat(
        {
          roughness: 0.8,
          color: 3816512,
        },
        {
          key: 'skel',
          emissive:
            'totalEmissiveRadiance+=vec3(1.,.28,.06)*.16*smoothstep(26.,4.,abs(abs(vWP.x)-31.))*smoothstep(30.,0.,vWP.y)*(.8+.2*sin(uTime*9.+vWP.z));',
        },
      ),
    );
  g.castShadow = g.receiveShadow = true;
  e.group.add(g);
  {
    let y = await loadBin('barrier'),
      _ = [],
      M = maxW(...y.size),
      C = 3 / M;
    for (let A = -6; A <= 6; A++)
      if (A % 3) {
        _.push({
          x: A * 3.1,
          y: 0,
          z: -9 + absW(A) * 0.3 + sbetween(-0.3, 0.3),
          s: C,
          ry: sbetween(-0.15, 0.15) + (y.size[0] < y.size[2] ? PI_W / 2 : 0),
        });
      }
    for (let A of [-2, 6])
      for (let R of [-1, 1])
        _.push({
          x: R * 17,
          y: 0,
          z: A,
          s: C,
          ry: PI_W / 2 + (y.size[0] < y.size[2] ? PI_W / 2 : 0),
        });
    _.forEach((A) => e.circles.push([A.x, A.z, 1.15]));
    e.group.add(instances(plainGeo(y, 0), scanMat(...(await loadCN('barrier', false))), _));
  }
  {
    let y = await loadBin('car'),
      _ = 4.6 / maxW(...y.size),
      M = [
        [-13, -24, 0.5],
        [12, -31, -0.7],
        [-9, -52, 1.2],
        [15, 12, 2],
        [-15, 16, 0.2],
        [6, -66, 0.9],
      ].map(([C, A, R]) => ({
        x: C,
        y: 0,
        z: A,
        s: _,
        ry: R,
      }));
    M.forEach((C) => e.circles.push([C.x, C.z, 2]));
    e.group.add(instances(plainGeo(y, 0), scanMat(...(await loadCN('car', false))), M));
  }
  let p = [];
  l.forEach(([y, _, M, C]) => {
    for (let A = 0; A < 3; A++)
      p.push({
        x: y + sbetween(-3, 3),
        y: _ - 1 + sbetween(-1, 1),
        z: M + sbetween(-6, 6),
        w: C * 0.7,
        h: C * sbetween(0.8, 1.2),
      });
    p.push({
      x: y,
      y: _ + C * 0.4,
      z: M,
      w: C * 1.6,
      h: C * 4.5,
      smoke: 1,
      k: 0.85,
    });
  });
  for (let y = 0; y < 5; y++)
    p.push({
      x: sbetween(-120, 120),
      y: 10,
      z: sbetween(-160, -260),
      w: 40,
      h: 120,
      smoke: 1,
      k: 0.7,
    });
  e.group.add(fires(p, t));
  e.rain = new Rain(n.rain);
  e.group.add(e.rain.m);
  addSun(e, v3w(0.35, 0.75, 0.45), [0.62, 0.72, 0.95], 1.35, [0.3, 0.36, 0.46], [0.16, 0.13, 0.12], 1.5, n);
  U.uSunDir.value.set(0, 0.12, -1).normalize();
  setFog(0.0075, 0.02, 0, 0.97, [0.085, 0.1, 0.125], [0.3, 0.19, 0.13]);
  addSky(
    e,
    i,
    {
      top: [0.028, 0.036, 0.05],
      hor: [0.105, 0.115, 0.135],
      sun: [0.3, 0.14, 0.05],
      cA: [0.17, 0.19, 0.23],
      cB: [0.035, 0.042, 0.055],
      am: 0.86,
    },
    t,
    0.9,
  );
  e.grade = {
    exp: 1.18,
    bloom: 0.7,
    vig: 0.62,
    sat: 0.92,
    con: 1.1,
    lift: [0.004, 0.012, 0.024],
    gain: [1.02, 1, 1],
  };
  e.gore = [0.13, 0.01, 0.012];
  e.start = [0, 4, 0];
  e.storm = 1;
  e.update = () => {};
  return e;
}
async function worldHall(i, t) {
  seed = 31;
  let e = {
      group: new Group(),
      circles: [],
      wet: 0,
      indoor: 1,
    },
    n = i.t,
    s = 20,
    r = -30,
    o = 18,
    a = 13;
  e.ground = () => 0;
  e.clamp = (R) => {
    R.x = clampW(R.x, -s + 1.2, s - 1.2);
    R.z = clampW(R.z, r + 1.4, o - 1.2);
  };
  let [l, c] = await loadCN('floor'),
    [h, f] = await loadCN('plate'),
    u = (R, T, S, b, P, B = {}) =>
      stdMat(
        {
          roughness: 1,
          metalness: S,
        },
        {
          key: 'tri' + P,
          uniforms: {
            tc: {
              value: R,
            },
            tn: {
              value: T,
            },
            nz: {
              value: t,
            },
          },
          vPars: 'varying vec3 vWN;',
          vEnd: 'vWN=normal;',
          fPars: 'varying vec3 vWN; uniform sampler2D tc,tn,nz; vec3 gN; float gR,gE;',
          map: `{ vec3 N=vWN,b=abs(N); vec2 u=b.y>.6?vWP.xz:(b.x>.6?vWP.zy:vWP.xy); vec3 a=texture2D(tc,u*${b}).rgb,t=texture2D(tn,u*${b}).rgb; float n=texture2D(nz,u*.045).r; gE=0.; a*=.55+.7*n; vec2 g=t.xy*2.-1.; gN=normalize(N+(b.y>.6?vec3(g.x,0.,-g.y):(b.x>.6?vec3(0.,g.y,g.x):vec3(g.x,g.y,0.)))*.7); gR=t.b; ${B.map || ''} diffuseColor.rgb=a; }`,
          normal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
          rough: 'float roughnessFactor=clamp(gR,.1,1.);',
          emissive: B.em || '',
        },
      ),
    d = new Mesh(
      new PlaneGeometry(s * 2, o - r).rotateX(-PI_W / 2),
      u(l, c, 0.1, '.16', 'fl', {
        map: 'a*=vec3(.30,.34,.40); vec2 q=vWP.xz-vec2(0.,-7.); float l=length(q),an=atan(q.x,q.y); float e=smoothstep(.10,.03,abs(l-8.5))+smoothstep(.06,.02,abs(l-7.7))+smoothstep(.05,.015,abs(l-3.2))+step(l,8.5)*step(3.2,l)*smoothstep(.02,.006,abs(fract(an*1.9099)-.5)*l*.08); vec2 gd=abs(fract(vWP.xz/4.)-.5)*4.; a*=1.-.6*smoothstep(.05,.0,min(2.-gd.x,2.-gd.y)); gE=clamp(e,0.,1.); gR=mix(.10,.34,n)+t.b*.12;',
        em: 'totalEmissiveRadiance+=vec3(.95,.08,.04)*gE*.55;',
      }),
    );
  d.position.z = (r + o) / 2;
  d.receiveShadow = true;
  e.group.add(d);
  let m = [],
    x = [],
    g = (r + o) / 2,
    p = o - r;
  m.push(
    box(s + 0.5, a / 2, g, 1, a, p),
    box(0, a / 2, o + 0.5, s * 2, a, 1),
    box(0, a + 0.5, g, s * 2 + 2, 1, p + 2),
    box(-13, a / 2, r - 0.5, 14, a, 1),
    box(13, a / 2, r - 0.5, 14, a, 1),
    box(0, 10.6, r - 0.5, 12, 5, 1),
    box(-s - 0.5, 0.7, g, 1, 1.4, p),
    box(-s - 0.5, 11.8, g, 1, 2.6, p),
  );
  for (let R = 0; R <= 6; R++) {
    let T = r + (R * p) / 6;
    m.push(box(-s - 0.3, a / 2, T, 1.5, a, 0.9));
    m.push(box(s - 0.3, a / 2, T, 1.6, a, 1.1));
    x.push(box(s - 1.14, 5, T, 0.06, 7, 0.14));
    m.push(box(0, a - 0.5, T, s * 2, 1, 0.8));
    x.push(box(0, a - 1.02, T, 22, 0.05, 0.12));
  }
  for (let R of [-1, 1])
    for (let T of [-20, -7, 6]) {
      m.push(box(R * 12.5, a / 2, T, 1.5, a, 1.5), box(R * 12.5, 0.45, T, 2.2, 0.9, 2.2), box(R * 12.5, a - 1.2, T, 2.4, 1.2, 2.4));
      x.push(box(R * (12.5 - 0.77), 4.6, T, 0.06, 6, 0.22), box(R * 12.5, 1, T, 2.24, 0.06, 2.24));
      e.circles.push([R * 12.5, T, 1.35]);
    }
  for (let R = 0; R < 5; R++) {
    let T = 12 - R * 9;
    m.push(box(s - 3, 0.55, T, 2.2, 1.1, 4));
    let S = box(0, 0, 0, 0.1, 1.1, 3.4);
    S.rotateZ(-0.5);
    S.translate(s - 2.4, 1.55, T);
    x.push(S);
  }
  let y = new Mesh(
    mergeGeometries(m),
    u(h, f, 0.35, '.24', 'wl', {
      map: 'a*=vec3(.24,.27,.32); vec2 pn2=abs(fract(u/vec2(3.,2.4))-.5); a*=1.-.65*smoothstep(.488,.497,max(pn2.x,pn2.y)); gR=clamp(gR*.8,.25,.8);',
    }),
  );
  y.castShadow = y.receiveShadow = true;
  e.group.add(y);
  e.red = new MeshBasicMaterial({
    color: col3(3.2, 0.3, 0.14),
    fog: false,
  });
  e.group.add(new Mesh(mergeGeometries(x), e.red));
  e.gate = [-1, 1].map((R) => {
    let T = new Mesh(
      mergeGeometries([box(R * 3, 4, r - 0.3, 6, 8.2, 0.7), box(R * 0.7, 4, r + 0.1, 0.5, 8, 0.3), box(R * 3.4, 4, r + 0.1, 3.4, 1, 0.3)]),
      y.material,
    );
    T.castShadow = true;
    e.group.add(T);
    return T;
  });
  {
    let R = new Mesh(
      new PlaneGeometry(40, 20),
      new MeshBasicMaterial({
        color: col3(0.3, 0.05, 0.06),
        fog: false,
      }),
    );
    R.position.set(0, 6, r - 14);
    e.group.add(R);
  }
  let _ = new Mesh(
    new PlaneGeometry(p, 9.2),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        ...U,
        nz: {
          value: t,
        },
      },
      vertexShader:
        'varying vec2 u; void main(){ u=(modelMatrix*vec4(position,1.)).zy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec2 u; uniform sampler2D nz; uniform float uTime,uFlash; void main(){ float a=0.; for(int i=0;i<3;i++){ float s=1.6+float(i)*1.9; vec2 c=vec2(u.x*s,u.y*.35); float id=floor(c.x); float h=fract(sin(id*91.7+float(i)*17.)*4375.5); float y=c.y+uTime*(.16+.34*h)+h*7.; float wob=(texture2D(nz,vec2(h,y*.4)).r-.5)*.8; float x=abs(fract(c.x)-.5-wob*.4); float f=fract(y); a+=smoothstep(.055,.0,x)*smoothstep(0.,.75,f)*smoothstep(1.,.96,f)*(.5+.5*h); a+=smoothstep(.10,.02,length(vec2(x,(f-.955)*1.7)))*.9; } a+=smoothstep(.72,.85,texture2D(nz,u*.9).b)*.10; vec3 c=vec3(.30,.42,.62)*(.10+a*.75)+vec3(.8,.9,1.)*uFlash*(.35+a); gl_FragColor=vec4(c,.16+a*.45); }',
    }),
  );
  _.rotation.y = PI_W / 2;
  _.position.set(-s - 0.1, 6, g);
  e.group.add(_);
  let M = [];
  for (let R = 0; R < 6; R++) {
    let T = r + ((R + 0.5) * p) / 6,
      S = new PlaneGeometry(1, 1),
      b = v3w(-s + 0.2, 10, T - 3),
      P = v3w(-s + 0.2, 10, T + 3),
      B = v3w(-s + 19, 0, T - 6),
      O = v3w(-s + 19, 0, T + 0.5);
    S.attributes.position.copyArray([b.x, b.y, b.z, P.x, P.y, P.z, B.x, B.y, B.z, O.x, O.y, O.z]);
    M.push(S);
  }
  let C = new Mesh(
    mergeGeometries(M),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: {
        ...U,
        nz: {
          value: t,
        },
      },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec2 u; uniform sampler2D nz; uniform float uTime,uFlash; void main(){ float n=texture2D(nz,vec2(u.x*.6+uTime*.01,u.y*.3)).r; float k=smoothstep(0.,.25,u.x)*smoothstep(1.,.75,u.x)*pow(u.y,1.3); gl_FragColor=vec4(vec3(.34,.46,.70)*k*n*(.20+uFlash*1.6),1.); }',
    }),
  );
  C.renderOrder = 15;
  e.group.add(C);
  let A = (e.holo = new Mesh(
    new IcosahedronGeometry(2.6, 3),
    new MeshBasicMaterial({
      wireframe: true,
      color: col3(0.25, 1.1, 1.5),
      transparent: true,
      opacity: 0.3,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  ));
  A.position.set(0, 7.4, 13.4);
  e.group.add(A);
  e.rain = new Rain(n.rain, {
    min: v3w(-s, -1, r - 20),
    max: v3w(s + 60, 30, o + 40),
  });
  e.group.add(e.rain.m);
  addSun(e, v3w(-0.82, 0.58, 0.12), [0.58, 0.72, 1], 5.2, [0.2, 0.24, 0.33], [0.13, 0.05, 0.05], 1, n);
  setFog(0.01, 0.03, 0, 0.9, [0.05, 0.062, 0.085], [0.1, 0.11, 0.14]);
  U.uSunDir.value.set(-1, 0.3, 0).normalize();
  for (let R of [-18, 2]) {
    let T = new PointLight(col3(1, 0.13, 0.07), 90, 26, 1.8);
    T.position.set(9, 5, R);
    e.group.add(T);
  }
  e.key = new PointLight(col3(0.6, 0.75, 1), 0, 30, 1.6);
  e.key.position.set(0, 9, -8);
  e.group.add(e.key);
  addSky(
    e,
    i,
    {
      top: [0.03, 0.04, 0.06],
      hor: [0.13, 0.16, 0.21],
      sun: [0.1, 0.1, 0.12],
      cA: [0.22, 0.26, 0.33],
      cB: [0.05, 0.06, 0.08],
      am: 0.8,
    },
    t,
    0.8,
  );
  e.grade = {
    exp: 1.25,
    bloom: 0.75,
    vig: 0.7,
    sat: 0.95,
    con: 1.12,
    lift: [0.006, 0.01, 0.024],
    gain: [1.02, 0.99, 1.02],
  };
  e.gore = [0.13, 0.01, 0.012];
  e.start = [0, 10, 0];
  e.storm = 1;
  e.open = 0;
  e.update = (R) => {
    A.rotation.y += R * 0.3;
    e.gate.forEach((T, S) => (T.position.x = (S ? 1 : -1) * e.open * 5.6));
  };
  return e;
}

export { worldCanyon, worldCity, worldHall, loadCNO, ormMat, boneGeo };
