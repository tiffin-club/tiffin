import {
  AdditiveBlending,
  Camera,
  Color,
  HalfFloatType,
  LinearFilter,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  NoToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';

var U = {
    uTime: {
      value: 0,
    },
    uFogA: {
      value: new Color(0.5, 0.4, 0.3),
    },
    uFogB: {
      value: new Color(1, 0.8, 0.5),
    },
    uSunDir: {
      value: new Vector3(0, 0.5, -1).normalize(),
    },
    uFog: {
      value: new Vector4(0.012, 0.06, 0, 1),
    },
    uFlash: {
      value: 0,
    },
    uFlashCol: {
      value: new Color(0.7, 0.8, 1),
    },
    uWet: {
      value: 0,
    },
    uRefl: {
      value: null,
    },
    uReflMat: {
      value: new Matrix4(),
    },
    uRes: {
      value: new Vector2(1, 1),
    },
    uNear: { value: 0 },
    uFill: {
      value: new Vector4(0, 0, 0, 0),
    },
    uFillC: {
      value: new Color(0, 0, 0),
    },
  },
  FOG_GLSL = `
uniform vec3 uFogA,uFogB,uSunDir; uniform vec4 uFog; uniform float uFlash; uniform vec3 uFlashCol;
vec3 applyFog(vec3 c, vec3 wp, vec3 cam){ vec3 d=wp-cam; float L=length(d); vec3 r=d/max(L,1e-4); float b=uFog.y; float ry=abs(r.y)<1e-3?1e-3:r.y;
 float h=exp(-clamp((cam.y-uFog.z)*b,-8.,8.))*(1.-exp(-clamp(ry*b*L,-20.,20.)))/(ry*b); float f=min(uFog.w,1.-exp(-uFog.x*max(h,0.)));
 float s=pow(max(dot(r,uSunDir),0.),6.); vec3 fc=mix(uFogA,uFogB,s)+uFlashCol*uFlash*.35; return mix(c,fc,f);} `,
  shareUniforms = (i) => {
    for (let t in U) i.uniforms[t] = U[t];
  };
function patchStd(i, t = {}) {
  i.fog = false;
  let e = t.key || 'std';
  i.onBeforeCompile = (n) => {
    shareUniforms(n);
    if (t.uniforms) {
      Object.assign(n.uniforms, t.uniforms);
    }
    let s = n.vertexShader,
      r = n.fragmentShader;
    s = s.replace(
      '#include <common>',
      `#include <common>
varying vec3 vWP;
` + (t.vPars || ''),
    );
    if (t.beginNormal) {
      s = s.replace('#include <beginnormal_vertex>', t.beginNormal);
    }
    if (t.begin) {
      s = s.replace('#include <begin_vertex>', t.begin);
    }
    s = s.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
 vec4 wpp=vec4(transformed,1.);
#ifdef USE_INSTANCING
 wpp=instanceMatrix*wpp;
#endif
 vWP=(modelMatrix*wpp).xyz;
` + (t.vEnd || ''),
    );
    r = r.replace(
      '#include <common>',
      `#include <common>
varying vec3 vWP; uniform float uTime,uWet,uNear; uniform vec4 uFill; uniform vec3 uFillC;
` +
        FOG_GLSL +
        (t.fPars || ''),
    );
    if (t.map) {
      r = r.replace('#include <map_fragment>', t.map);
    }
    // a sliver of a triangle has no tangent frame: its normal comes out NaN and bloom spreads it as a white flare
    r = r.replace(
      '#include <normal_fragment_maps>',
      (t.normal || '#include <normal_fragment_maps>') + '\n if(isnan(normal.x)||isnan(normal.y)||isnan(normal.z)||dot(normal,normal)<.25) normal=normalize(vViewPosition);',
    );
    if (t.rough) {
      r = r.replace('#include <roughnessmap_fragment>', t.rough);
    }
    if (t.metal) {
      r = r.replace('#include <metalnessmap_fragment>', t.metal);
    }
    if (t.ao) {
      r = r.replace('#include <aomap_fragment>', t.ao);
    }
    if (t.emissive) {
      r = r.replace('#include <emissivemap_fragment>', t.emissive);
    }
    r = r.replace(
      '#include <opaque_fragment>',
      `
      { vec3 fl=uFill.xyz-vWP; float fd2=dot(fl,fl); float fw=abs(uFill.w)/(1.+fd2*.35); if(uFill.w<0.) fw/=1.+fw*.8; outgoingLight+=diffuseColor.rgb*uFillC*fw*(.35+.65*max(dot(normalize((viewMatrix*vec4(fl,0.)).xyz),normal),0.)); }
      ${t.out || ''}
      if(any(isnan(outgoingLight))||any(isinf(outgoingLight))) outgoingLight=vec3(0.); outgoingLight=min(outgoingLight,vec3(40.));
      outgoingLight=applyFog(outgoingLight,vWP,cameraPosition);
      #include <opaque_fragment>`,
    );
    n.vertexShader = s;
    n.fragmentShader = r;
    if (t.after) {
      t.after(n);
    }
  };
  i.customProgramCacheKey = () => e;
  return i;
}
var stdMat = (i, t) => patchStd(new MeshStandardMaterial(i), t),
  QUALITY = {
    low: {
      name: 'low',
      scale: 0.72,
      maxPx: 1e6,
      msaa: 0,
      shadow: 1024,
      shR: 34,
      crowd: 0.55,
      lodBias: 2,
      bloom: 4,
      blur: 4,
      refl: 256,
      part: 0.55,
      rain: 700,
      corpses: 50,
    },
    mid: {
      name: 'mid',
      scale: 0.9,
      maxPx: 16e5,
      msaa: 0,
      shadow: 1536,
      shR: 40,
      crowd: 0.8,
      lodBias: 1,
      bloom: 5,
      blur: 6,
      refl: 384,
      part: 0.8,
      rain: 1200,
      corpses: 80,
    },
    high: {
      name: 'high',
      scale: 1,
      maxPx: 26e5,
      msaa: 4,
      shadow: 2048,
      shR: 48,
      crowd: 1,
      lodBias: 0,
      bloom: 6,
      blur: 8,
      refl: 640,
      part: 1,
      rain: 2200,
      corpses: 130,
    },
  },
  QUAD_VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  quadMat = (i, t) =>
    new ShaderMaterial({
      vertexShader: QUAD_VS,
      fragmentShader: i,
      uniforms: t,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  Gfx = class {
    constructor(t, e) {
      this.t = e;
      let n = (this.r = new WebGLRenderer({
        canvas: t,
        antialias: false,
        powerPreference: 'high-performance',
        stencil: false,
        depth: false,
      }));
      n.outputColorSpace = LinearSRGBColorSpace;
      n.toneMapping = NoToneMapping;
      n.autoClear = false;
      n.info.autoReset = false;
      n.shadowMap.enabled = true;
      n.shadowMap.type = PCFShadowMap;
      n.setPixelRatio(1);
      this.cam = new PerspectiveCamera(74, 1, 0.12, 1400);
      this.dyn = 1;
      this.ft = 16;
      this.q = new Mesh(new PlaneGeometry(2, 2));
      this.q.frustumCulled = false;
      this.qs = new Scene();
      this.qs.add(this.q);
      this.qc = new Camera();
      let s = HalfFloatType;
      this.hdr = new WebGLRenderTarget(4, 4, {
        type: s,
        samples: e.msaa,
        depthBuffer: true,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
      });
      this.hdr.texture.generateMipmaps = false;
      this.mips = Array.from(
        {
          length: e.bloom,
        },
        () =>
          new WebGLRenderTarget(4, 4, {
            type: s,
            depthBuffer: false,
          }),
      );
      this.down = quadMat(
        `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ return min(texture2D(t,vUv+o*px).rgb,vec3(60.)); }
      vec3 k(vec3 a){ return first>.5? a/(1.+max(a.r,max(a.g,a.b))):a; }
      void main(){ vec3 c=k(s(vec2(0)))*4.+k(s(vec2(-1,-1)))+k(s(vec2(1,-1)))+k(s(vec2(-1,1)))+k(s(vec2(1,1))); c/=8.; if(first>.5){ c=c/max(1.-max(c.r,max(c.g,c.b)),.02); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,2.4,l); } gl_FragColor=vec4(c,1.); }`,
        {
          t: {
            value: null,
          },
          px: {
            value: new Vector2(),
          },
          first: {
            value: 0,
          },
        },
      );
      this.up = quadMat(
        'varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; for(int i=0;i<4;i++){ float a=float(i)*1.5708; vec2 d=vec2(cos(a),sin(a)); c+=texture2D(t,vUv+d*px).rgb*2.; d=vec2(cos(a+.7854),sin(a+.7854))*1.414; c+=texture2D(t,vUv+d*px).rgb; } gl_FragColor=vec4(c/16.*k,1.); }',
        {
          t: {
            value: null,
          },
          px: {
            value: new Vector2(),
          },
          k: {
            value: 1,
          },
        },
      );
      this.up.blending = AdditiveBlending;
      this.up.transparent = true;
      this.fin = quadMat(
        `varying vec2 vUv; uniform sampler2D t,b; uniform vec2 px,mv; uniform vec4 lift,gain; uniform float exp_,bloom,time,vig,dmg,stim,pulse,tired,fade,ca,sat,scope,power,asp,hurtDir,hurtAmt,shock,contrast,visor,mist; uniform vec2 eye; uniform vec3 fadeC,after; uniform sampler2D burn;
      vec3 aces(vec3 x){ const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=A*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(B*x,0.,1.); }
      float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
      void main(){ vec2 uv=vUv,c=uv-.5; float r2=dot(c*vec2(asp,1.),c*vec2(asp,1.));
       if(shock>0.){ float R=(1.-shock)*1.3; float d=length(c*vec2(asp,1.)); float w=smoothstep(.16,0.,abs(d-R))*shock; uv-=normalize(c+1e-5)*w*.05; }
       vec2 vel=mv; float ml=length(vel); vec3 col=vec3(0.); float j=h(gl_FragCoord.xy+time*61.)-.5; 
       vec2 cad=c*(ca+stim*(.010+.016*pulse)+tired*.012)*r2;
       #define N ${e.blur}
       if(ml>.0015){ for(int i=0;i<N;i++){ float f=(float(i)+.5+j)/float(N)-.5; vec2 u=uv+vel*f; col+=vec3(texture2D(t,u+cad).r,texture2D(t,u).g,texture2D(t,u-cad).b); } col/=float(N); }
       else { col=vec3(texture2D(t,uv+cad).r,texture2D(t,uv).g,texture2D(t,uv-cad).b); vec3 n=texture2D(t,uv+vec2(0,px.y)).rgb+texture2D(t,uv-vec2(0,px.y)).rgb+texture2D(t,uv+vec2(px.x,0)).rgb+texture2D(t,uv-vec2(px.x,0)).rgb; vec3 sh=col-n*.25; col=max(col+clamp(sh,-.25*col,.25*col+.02)*.55,0.); }
       vec3 bl=texture2D(b,uv).rgb; col+=bl*bloom;
       // the visor: what burns outside comes back off the inside of the glass at its rim, and her own breath clouds the foot of it
       if(visor>0.){ float rim=smoothstep(.16,.62,r2); vec3 g=texture2D(b,vec2(.5-c.x*.62,.5+c.y*.62)).rgb+texture2D(b,vec2(.5-c.x*.8,.42+c.y*.5)).rgb*.5; col+=g*vec3(.55,.8,1.)*rim*.16*visor;
         float hz=.5+.5*sin(uv.x*9.+sin(uv.x*23.)*.6); float m=mist*visor*smoothstep(.34+.05*hz,.0,uv.y)*smoothstep(.62,.12,abs(c.x)); col=mix(col,bl*.5+vec3(.045,.05,.055),m*.62); }
       col*=exp_; 
       col=aces(col); col=pow(col,vec3(1./2.2));
       col=(col-.5)*contrast+.5; col=clamp(col,0.,1.);
       float l=dot(col,vec3(.299,.587,.114)); col=mix(vec3(l),col,sat); col=col*mix(vec3(1.),gain.rgb,l)+lift.rgb*(1.-l)*(1.-l);
       col*=1.-vig*smoothstep(.12,1.05,r2*1.5);
       float dm=dmg*smoothstep(.30,1.15,r2*1.35+.25*abs(c.y)); col=mix(col,vec3(l*.55+.05,l*.05,l*.05),dm*.62);
       if(hurtAmt>0.){ vec2 q=c*vec2(asp,1.); float a=atan(q.x,q.y); float da=abs(mod(a-hurtDir+3.14159,6.28318)-3.14159); float rr=length(q); float w=smoothstep(.55,.15,da)*smoothstep(.30,.335,rr)*smoothstep(.385,.35,rr); col=mix(col,vec3(1.,.09,.05),w*hurtAmt); }
       if(stim>0.){ float rim=smoothstep(.22,1.15,r2*1.5+.2*abs(c.y)); vec3 hot=vec3(l*.58+.03+.04*pulse,l*.12,l*.08); col=mix(col,hot,stim*rim*(.36+.30*pulse)); col=mix(col,clamp((col-.5)*1.10+.5,0.,1.)*vec3(1.08,.965,.92),stim*.8); }
       if(tired>0.){ col=mix(col,vec3(l)*vec3(.92,.96,1.),tired*.5); col*=1.-tired*.62*smoothstep(.05,.85,r2*1.7); }
       if(scope>0.){ vec2 q=c*vec2(asp,1.); float rr=length(q); float R=min(.43,.44*asp); float e=smoothstep(R,R-.006,rr); float w=max(px.y,.0010);
         vec3 sc=col; float lg=dot(sc,vec3(.299,.587,.114)); sc*=1.+1.5*(1.-smoothstep(0.,.34,lg)); sc=mix(sc,sc*vec3(1.03,1.,.94),.8);
         float ln=0.; float cross_=max(smoothstep(w*1.3,0.,abs(q.x))*step(.022,rr),smoothstep(w*1.3,0.,abs(q.y))*step(.022,rr)); ln=cross_*.62;
         ln=max(ln,smoothstep(w*3.,w*1.6,abs(q.y))*step(R*.62,abs(q.x))); ln=max(ln,smoothstep(w*3.,w*1.6,abs(q.x))*step(R*.62,-q.y));
         for(int i=1;i<6;i++){ float y=-float(i)*.018*power*.62; ln=max(ln,step(abs(q.x),i==2||i==4?.016:.009)*smoothstep(w*1.4,0.,abs(q.y-y))*step(rr,R*.62)*.85); }
         sc=mix(sc,vec3(.012),ln*.86); vec2 a=abs(q); float chev=smoothstep(w*1.8,0.,abs(q.y+a.x*1.15-.0012))*step(a.x,.0105)*step(q.y,.004); float dt=smoothstep(.0034,.0016,rr); sc=mix(sc,vec3(1.,.30,.08),max(chev,dt));
         float sh=smoothstep(R*.55,R*1.02,length(q-eye)); sc*=1.-sh*.82; sc+=vec3(.10,.16,.20)*pow(smoothstep(R*.80,R,rr),3.)*.22*max(0.,dot(normalize(q+1e-5),vec2(-.6,.8)));
         float rim=smoothstep(R+.030,R+.004,rr); vec3 tube=vec3(.010,.011,.012)+vec3(.060,.062,.066)*pow(smoothstep(R+.026,R+.002,rr),4.)*(.35+.65*max(0.,dot(normalize(q+1e-5),vec2(-.5,.86)))); vec3 outc=mix(col*.055,tube,rim); col=mix(col,mix(outc,sc,e),scope); }
       // what a flash leaves on the eye, fixed to the eye: it burns on, then stands there darker and in the opposite colour
       if(after.x+after.y+after.z>.002){ vec3 a=texture2D(burn,vUv).rgb; float al=smoothstep(.10,.72,dot(a,vec3(.34))); col=col*mix(vec3(1.),vec3(.26,.42,.46),al*after.y)+vec3(.012,.05,.085)*al*after.y+a*a*vec3(1.,.97,.84)*after.x; col=mix(col,vec3(.97,.99,1.),after.z); }
       col=mix(col,fadeC,fade); col+=(h(uv*917.+time)-.5)*.028; gl_FragColor=vec4(col,1.); }`,
        {
          t: {
            value: null,
          },
          b: {
            value: null,
          },
          px: {
            value: new Vector2(),
          },
          mv: {
            value: new Vector2(),
          },
          lift: {
            value: new Vector4(),
          },
          gain: {
            value: new Vector4(1, 1, 1, 1),
          },
          exp_: {
            value: 1,
          },
          bloom: {
            value: 0.6,
          },
          time: {
            value: 0,
          },
          vig: {
            value: 0.6,
          },
          dmg: {
            value: 0,
          },
          stim: { value: 0 },
          pulse: { value: 0 },
          tired: { value: 0 },
          visor: { value: 0 },
          mist: { value: 0 },
          power: { value: 2.5 },
          eye: { value: new Vector2() },
          fade: {
            value: 0,
          },
          fadeC: {
            value: new Color(0, 0, 0),
          },
          ca: {
            value: 0.006,
          },
          sat: {
            value: 1,
          },
          scope: {
            value: 0,
          },
          asp: {
            value: 1,
          },
          hurtDir: {
            value: 0,
          },
          hurtAmt: {
            value: 0,
          },
          shock: {
            value: 0,
          },
          contrast: {
            value: 1.06,
          },
          after: { value: new Vector3() },
          burn: { value: null },
        },
      );
      this.u = this.fin.uniforms;
      this.resize();
    }
    grade(t) {
      let e = this.u;
      e.exp_.value = t.exp ?? 1;
      e.bloom.value = t.bloom ?? 0.6;
      e.vig.value = t.vig ?? 0.6;
      e.sat.value = t.sat ?? 1;
      e.contrast.value = t.con ?? 1.06;
      if (t.lift) {
        e.lift.value.set(...t.lift, 0);
      }
      if (t.gain) {
        e.gain.value.set(...t.gain, 1);
      }
    }
    resize() {
      let t = innerWidth,
        e = innerHeight,
        n = Math.min(devicePixelRatio || 1, 2),
        s = this.t,
        r = n * s.scale,
        o = t * e * r * r;
      if (o > s.maxPx) {
        r *= Math.sqrt(s.maxPx / o);
      }
      this.outW = Math.max(2, Math.ceil(t * r));
      this.outH = Math.max(2, Math.ceil(e * r));
      this.r.setSize(this.outW, this.outH, false);
      let a = this.r.domElement;
      a.style.width = t + 'px';
      a.style.height = e + 'px';
      this.setDyn(this.dyn);
      this.cam.aspect = t / e;
      this.asp = t / e;
      this.u.asp.value = t / e;
    }
    /** a picture over the whole canvas, cut to fit: what stands there until the scene itself is ready */
    still(tex) {
      const m = (this.pic ||= quadMat('varying vec2 vUv; uniform sampler2D t; uniform vec2 k; void main(){ gl_FragColor=vec4(texture2D(t,(vUv-.5)*k+.5).rgb,1.); }', { t: { value: null }, k: { value: new Vector2() } })),
        a = tex.image.width / tex.image.height / this.asp;
      m.uniforms.t.value = tex;
      m.uniforms.k.value.set(Math.min(1, 1 / a), Math.min(1, a));
      this.q.material = m;
      this.r.setRenderTarget(null);
      this.r.render(this.qs, this.qc);
    }
    setDyn(t) {
      this.dyn = t;
      let e = Math.max(2, Math.round(this.outW * t)),
        n = Math.max(2, Math.round(this.outH * t));
      this.w = e;
      this.h = n;
      this.hdr.setSize(e, n);
      let s = e >> 1,
        r = n >> 1;
      for (let o of this.mips) {
        o.setSize(Math.max(1, s), Math.max(1, r));
        s >>= 1;
        r >>= 1;
      }
      U.uRes.value.set(e, n);
    }
    adapt(t) {
      this.ft += (t - this.ft) * 0.06;
      this.acc = (this.acc || 0) + 1;
      if (this.acc < 45) return;
      let e = this.ft;
      if (e > 19.5 && this.dyn > 0.5) {
        this.setDyn(Math.max(0.5, this.dyn - 0.08));
        this.acc = 0;
      } else {
        if (e < 14.2 && this.dyn < 1) {
          this.setDyn(Math.min(1, this.dyn + 0.04));
          this.acc = -60;
        }
      }
    }
    blit(t, e) {
      this.q.material = t;
      this.r.setRenderTarget(e);
      this.r.render(this.qs, this.qc);
    }
    /** the frame just drawn stays on the eye */
    keep() {
      if (!this.held) {
        this.held = new WebGLRenderTarget(4, 4, { depthBuffer: false });
        this.press = quadMat('varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float e; void main(){ vec3 c=vec3(0.); for(int i=0;i<9;i++){ vec2 o=vec2(float(i%3)-1.,float(i/3)-1.); c+=min(texture2D(t,vUv+o*px).rgb,vec3(6.)); } c*=e/9.; gl_FragColor=vec4(c/(1.+c),1.); }', { t: { value: null }, px: { value: new Vector2() }, e: { value: 1 } });
        this.u.burn.value = this.held.texture;
      }
      let w = Math.max(2, this.w >> 1), h = Math.max(2, this.h >> 1), u = this.press.uniforms;
      this.held.setSize(w, h);
      u.t.value = this.hdr.texture;
      u.px.value.set(0.7 / w, 0.7 / h);
      u.e.value = this.u.exp_.value;
      this.blit(this.press, this.held);
      this.r.setRenderTarget(null);
    }
    render(t, e, n) {
      let s = this.r;
      s.info.reset();
      s.setRenderTarget(this.hdr);
      s.clear(true, true, false);
      s.render(t, this.cam);
      if (e) {
        s.clearDepth();
        s.render(e, n);
      }
      this.post();
    }
    post() {
      let t = this.down.uniforms,
        e = this.up.uniforms,
        n = this.hdr.texture,
        s = this.w,
        r = this.h;
      this.mips.forEach((o, a) => {
        t.t.value = n;
        t.px.value.set(1 / s, 1 / r);
        t.first.value = a ? 0 : 1;
        this.blit(this.down, o);
        n = o.texture;
        s = o.width;
        r = o.height;
      });
      for (let o = this.mips.length - 1; o > 0; o--) {
        let a = this.mips[o];
        e.t.value = a.texture;
        e.px.value.set(1 / a.width, 1 / a.height);
        e.k.value = 1;
        this.blit(this.up, this.mips[o - 1]);
      }
      this.u.t.value = this.hdr.texture;
      this.u.b.value = this.mips[0].texture;
      this.u.px.value.set(1 / this.w, 1 / this.h);
      this.blit(this.fin, null);
    }
  };

export { patchStd, U, FOG_GLSL, stdMat, QUALITY, Gfx };
