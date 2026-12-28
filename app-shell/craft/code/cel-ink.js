// After anime-train src/finish.py, Copyright (c) 2026 noircpu, MIT.
// Changed: its finish (a two-tone light, ink where a 3x3 neighbourhood changes) moved from Blender and numpy to a three.js shader.
/** Give it three itself: import * as THREE from 'three'. material() is flat light and one shadow tone; render() adds the ink. */
function createCelInk(THREE, renderer, { ink = '#0e1831', width = 1.2, edge = 0.12 } = {}) {
  const target = new THREE.WebGLRenderTarget(1, 1, { samples: 0, type: THREE.HalfFloatType }), size = new THREE.Vector2(), sun = new THREE.Vector3(0.5, 0.9, 0.6).normalize();
  const post = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true,
    uniforms: { map: { value: target.texture }, px: { value: new THREE.Vector2() }, ink: { value: new THREE.Color(ink) }, edge: { value: edge } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // The picture holds colour in rgb and a matte in a: each material writes its own number there.
    fragmentShader: `varying vec2 v; uniform sampler2D map; uniform vec2 px; uniform vec3 ink; uniform float edge;
      void main(){ vec4 c = texture2D(map, v); float lo = 9.0, hi = 0.0, ma = 9.0, mb = 0.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec4 s = texture2D(map, v + vec2(x, y) * px); float l = dot(s.rgb, vec3(0.299, 0.587, 0.114)); lo = min(lo, l); hi = max(hi, l); ma = min(ma, s.a); mb = max(mb, s.a); }
        float line = max(smoothstep(0.004, 0.02, mb - ma), 0.35 * smoothstep(edge, edge * 2.5, hi - lo));
        gl_FragColor = vec4(mix(c.rgb, ink, line), max(step(0.001, c.a), line)); 
        #include <colorspace_fragment>
      }` });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post), flat = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); screen.frustumCulled = false; flat.add(screen);
  let count = 0;
  return { sun,
    material(lit, shade, { at = 0.08, soft = 0.02 } = {}) {
      return new THREE.ShaderMaterial({ uniforms: { lit: { value: new THREE.Color(lit) }, shade: { value: new THREE.Color(shade) }, sun: { value: sun }, at: { value: at }, soft: { value: soft }, id: { value: 0.05 + (count++ % 18) * 0.05 } },
        vertexShader: 'varying vec3 n; void main(){ n = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 n; uniform vec3 lit, shade, sun; uniform float at, soft, id; void main(){ gl_FragColor = vec4(mix(shade, lit, smoothstep(at - soft, at + soft, dot(normalize(n), sun))), id); }' });
    },
    render(scene, camera) {
      renderer.getDrawingBufferSize(size); if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
      const by = width * renderer.getPixelRatio() / 2; post.uniforms.px.value.set(by / size.x, by / size.y);
      renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(flat, eye);
    },
    dispose() { target.dispose(); post.dispose(); screen.geometry.dispose(); } };
}
