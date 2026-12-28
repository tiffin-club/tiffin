// After Eteru ThreeJS VFX mcp/shader.mjs, Copyright 2026 SunneV, Apache-2.0.
// Changed: its ring, rays, lightning and ember equations are kept; drawn in plain WebGL2 with an age for each effect; mist is tiffin's.
const VFX = {
  blast: { life: 1.1, glsl: `float g=1.0-pow(1.0-k,3.0);
    ink+=warm*band(r-0.12-0.62*g,0.03+0.05*k)*(1.0-k);
    ink+=hot*(1.0-smoothstep(0.0,0.10+0.42*g,r+0.10*noise(p*5.0+t*2.0)))*pow(1.0-k,2.2)*2.2;
    ink+=warm*pow(max(0.0,cos(a*13.0)),8.0)*band(r-0.5*g,0.22)*(0.55+0.45*sin(floor(a*13.0/6.28318+0.5)*39.8))*(1.0-k);
    ink+=hot*band(r-0.75*g-0.09*sin(floor(a*31.0/6.28318)*7.71+seed),0.02)*pow(0.5+0.5*cos(a*31.0),12.0)*(1.0-k)*2.0;` },
  bolt: { life: 0.55, glsl: `float y=p.y,s=t*9.0+seed,free=min(1.0,(y+1.0)*1.6);
    float path=(0.62*noise(vec2(y*2.5,s*0.4))+0.2*noise(vec2(y*9.0,s))+0.07*noise(vec2(y*39.0,s*1.6)))*free;
    float on=max(step(k,0.3),step(0.0,sin(k*34.0)+0.55))*(1.0-k)*(1.0-smoothstep(0.7,1.0,y)),fork=step(y,0.1)*smoothstep(-0.75,-0.2,y);
    float foot=smoothstep(-1.0,-0.7,y);
    ink+=hot*band(p.x-path,0.006+0.022*foot)*on*(0.7+1.7*foot); ink+=cool*band(p.x-path,0.02+0.18*foot)*on*0.7*smoothstep(-1.0,-0.8,y);
    ink+=cool*band(p.x-path-0.9*(0.1-y)-0.2*noise(vec2(y*11.0,s+7.0)),0.026)*fork*on;` },
  hit: { life: 0.38, glsl: `float g=1.0-pow(1.0-k,4.0);
    ink+=hot*pow(max(0.0,cos(a*4.0+seed)),40.0*(0.4+r))*(1.0-smoothstep(0.1,0.25+0.6*g,r))*(1.0-k)*2.4;
    ink+=cool*band(r-0.1-0.5*g,0.022*(1.0-k)+0.004)*(1.0-k);` },
  mist: { life: 0, glsl: `vec2 q=p*1.6+vec2(t*0.05,0.0);q+=0.45*vec2(noise(q*0.9+3.1),noise(q*0.9+8.7)); float f=0.0,amp=0.5;
    for(int i=0;i<4;i++){f+=amp*(0.5+0.5*noise(q+vec2(0.0,t*0.03)));q=mat2(1.6,1.2,-1.2,1.6)*q+7.1;amp*=0.5;}
    ink+=cool*smoothstep(0.38,0.85,f)*0.5;` },
};
/** Draws with one draw call for each live effect. add() from a touch; draw(t) from ecoStage. In CSS pixels: a bolt lands at x, y and is size tall; the others are centred there. */
function createVfx(canvas, { most = 12, colors = {} } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null; // the page still has to be whole without it
  const tone = { hot: [1, 0.96, 0.86], warm: [1, 0.45, 0.14], cool: [0.42, 0.66, 1], ...colors }, programs = {}, live = [];
  const vertex = `#version 300 es
    uniform vec4 box; out vec2 vUv; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vUv=c; gl_Position=vec4(box.xy+(c*2.0-1.0)*box.zw,0,1); }`;
  const program = (kind) => programs[kind] ??= (() => {
    const fragment = `#version 300 es
      precision highp float; in vec2 vUv; out vec4 outColor; uniform float t,k,seed; uniform vec3 hot,warm,cool; uniform float edge;
      float hash(vec2 p){return fract(sin(dot(p,vec2(57.83,13.71)))*41731.57);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return 2.0*mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y)-1.0;}
      float band(float x,float w){float d=abs(x)/max(w,0.5*fwidth(x));return exp(-d*d)+0.28*exp(-abs(d)*0.45);}
      void main(){vec2 p=2.0*vUv-1.0;float r=length(p),a=atan(p.y,p.x+0.00001);vec3 ink=vec3(0.0);
      ${VFX[kind].glsl}
      vec3 c=(1.0-exp(-max(ink,0.0)))*mix(1.0,1.0-smoothstep(0.7,1.0,r),edge);outColor=vec4(c,max(max(c.r,c.g),c.b)*0.6);}`;
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); const u = Object.fromEntries(['box', 't', 'k', 'seed', 'hot', 'warm', 'cool', 'edge'].map((n) => [n, gl.getUniformLocation(p, n)]));
    return { p, u };
  })();
  gl.bindVertexArray(gl.createVertexArray()); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const paint = (kind, e, t, w, h) => {
    const { p, u } = program(kind), life = VFX[kind].life, k = life ? (t - e.at) / life : 0, bolt = kind === 'bolt', half = bolt ? e.size / 2 : e.size; gl.useProgram(p);
    gl.uniform4f(u.box, e.x / w * 2 - 1, 1 - (bolt ? e.y - half : e.y) / h * 2, (bolt ? half * 0.36 : half) * 2 / w, half * 2 / h);
    gl.uniform1f(u.t, t); gl.uniform1f(u.k, k); gl.uniform1f(u.seed, e.seed); gl.uniform1f(u.edge, kind === 'mist' || bolt ? 0 : 1);
    for (const n of ['hot', 'warm', 'cool']) gl.uniform3fv(u[n], tone[n]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  return {
    add(kind, x, y, size, t) { if (live.length >= most) live.shift(); live.push({ kind, x, y, size, at: t, seed: (live.length * 2.399 + t * 7.3) % 6.283 }); },
    draw(t, w, h, { mist = false } = {}) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (mist) paint('mist', { x: w / 2, y: h / 2, size: Math.max(w, h) / 2, at: 0, seed: 0 }, t, w, h);
      for (let i = live.length - 1; i >= 0; i--) { const e = live[i]; if (t - e.at > VFX[e.kind].life) live.splice(i, 1); else if (t >= e.at) paint(e.kind, e, t, w, h); }
      return live.length;
    },
  };
}
