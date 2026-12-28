/*
 * The visual vocabulary an agent picks from when it lifts a plain scene into a cinematic, tactile one (find_capabilities,
 * kind glossary, 2026-12-28): 3D, WebGL, Canvas and post-processing terms, grouped, each with what it looks like when it
 * works and one cue that makes it (three.js, WebGL or Canvas). Optional, never a checklist: two or three terms that serve
 * the scene read clean, all of them at once are restless, and every extra shader or pass is paid on a phone.
 *
 * Plain data from a fixed list, like design.ts and scroll.ts: no model, no fetch. The cues are the open three.js build
 * tiffin serves (src/play/three.ts) and standard GLSL; nothing here was played on tiffin.
 */
export interface GlossTerm { readonly term: string; readonly shows: string; readonly cue: string }
export interface GlossCategory { readonly name: string; readonly terms: readonly GlossTerm[] }

export const GLOSSARY_CATEGORIES: readonly GlossCategory[] = [
  {
    name: 'Surface & tactile detail',
    terms: [
      { term: 'Procedural noise (Perlin / Simplex / FBM)', shows: 'grain, clouds, rock, wood and worn edges made from math, never tiled or repeating: a surface that looks grown rather than printed', cue: 'a GLSL simplex or value noise function in the fragment shader, or three.js ImprovedNoise; layer octaves (FBM, 3–6) for detail and drift the third argument with time for smoke, water or breeze' },
      { term: 'Normal map', shows: 'bumps, grooves, weave and rivets catch light and cast small shadow while the surface stays a cheap flat mesh', cue: 'texture.colorSpace = NoColorSpace; material.normalMap with normalScale; a CanvasTexture drawn from a height draft, or a tangent-space normal perturbed in GLSL' },
      { term: 'Roughness map', shows: 'one object that is mirror-smooth, satin and chalky in different places: fingerprints on glass, wet footprints on dry stone, polished edges on worn metal', cue: 'material.roughnessMap (green channel) drives roughness per pixel; pack AO (R), roughness (G) and metalness (B) into one texture; lower roughness where light should pool' },
      { term: 'Ambient occlusion (AO/SSAO)', shows: 'soft dark contact where surfaces meet — corners, folds, under ledges — so objects sit in their space instead of floating', cue: 'a baked aoMap on a second UV set (uv1), or at run time SSAOPass / GTAOPass in EffectComposer: a small radius (0.05–0.4 scene units) reads as contact, a wide one as weight' },
      { term: 'Displacement / Bump map', shows: 'real silhouette change (displacement) or a shading-only illusion of height (bump): dunes, ripples, carved stone, cloth folds', cue: 'material.bumpMap is cheap and moves no vertices; displacementMap needs a segmented geometry; in GLSL displace position along the normal before projection' },
      { term: 'Anisotropic specular', shows: 'a highlight stretched into a streak instead of a dot: brushed metal, vinyl records, satin ribbon, hair, wet street reflections at night', cue: 'MeshPhysicalMaterial.anisotropy with anisotropyRotation, or stretch the half-vector along the tangent in GLSL; a tangent basis is needed (computeTangents or derivative tangents)' },
      { term: 'Subsurface scattering (SSS)', shows: 'light that enters a translucent thing and glows out elsewhere: lit skin, candle wax, alabaster, leaves and jade back-lit by a low sun', cue: 'MeshPhysicalMaterial.thickness + transmission + attenuationColor (a cheap approximation), or diffuse wrap in a shader: dot(N, L) * 0.5 + 0.5, plus a back-light term' },
      { term: 'InstancedMesh', shows: 'thousands of leaves, grains, bricks, fish or stars drawn as one object: a dense, detailed world at the cost of one draw call', cue: 'THREE.InstancedMesh with setMatrixAt and setColorAt per instance, instanceMatrix.needsUpdate = true; jitter position, rotation and scale from noise so it never reads as a grid' },
      { term: 'Signed distance fields (SDF)', shows: 'smooth organic blobs that melt together and split apart (metaballs), or shapes with perfect edges at any zoom: drops, liquid metal, marks drawn in a shader', cue: 'a GLSL sdSphere / sdBox joined with smooth-min and ray-marched; for flat marks an SDF texture sampled at any scale stays crisp; three.js MarchingCubes turns a field into a mesh' },
    ],
  },
  {
    name: 'Lighting & atmosphere',
    terms: [
      { term: 'HDRI sky', shows: 'a whole believable world in the reflections and the fill light: a real sky or studio softboxes wrap every metal and glass surface, so nothing looks lit by one lamp in a void', cue: 'scene.environment = an HDR texture (RGBELoader .hdr or EXRLoader) through PMREMGenerator.fromEquirectangular; scene.background = env for the sky; tune environmentIntensity per mood' },
      { term: 'Volumetric light (God rays)', shows: 'visible beams cutting through dust, mist or water: light shafts from a window, headlights in fog, sun rays under the sea surface', cue: 'a cone or plane with additive, soft-edged noise driven by a depth test, or a GodRays pass (postprocessing), or radial blur from the light\'s screen position in EffectComposer' },
      { term: 'Rim lighting / Backlight', shows: 'a thin bright edge that separates a dark subject from a dark ground and makes its silhouette read at a glance', cue: 'a second directional light behind the subject, or pow(1.0 - dot(N, V), 3.0) as a fresnel rim in the shader; keep the key soft and let the rim carry the shape' },
      { term: 'Exponential & height fog', shows: 'depth that fades into air: far hills pale out, a room gets dusty haze, low mist clings to the ground', cue: 'scene.fog = THREE.FogExp2(color, density) for even haze, or a height term exp(-height) in the shader for mist on the floor; match the fog colour to the sky at the horizon' },
      { term: 'Caustics', shows: 'a bright, dancing net of light thrown by water or glass onto a pool floor, a wall, a table: the moment a space feels liquid and alive', cue: 'a tiling caustic texture (or a procedural voronoi shader) added as an emissive or light map on the receiver, scrolling two layers in opposite directions; or a projected texture light' },
      { term: 'RectAreaLight', shows: 'soft rectangular studio light with a long clean reflection on card or screen: a window, a light panel, a phone screen itself lighting the scene', cue: 'THREE.RectAreaLight with RectAreaLightUniformsLib.init(): LTC lighting, no shadow map, one extra shader; ideal for a bending highlight along glass or metal' },
      { term: 'Soft shadows', shows: 'shadows whose penumbra widens with distance from the caster: afternoon sun through leaves, a lamp over a desk — never a hard black cut-out', cue: 'renderer.shadowMap.type = THREE.PCFSoftShadowMap (VSMShadowMap for blurrier) with light.shadow.radius; mapSize matched to how large the shadow reads; bias and normalBias remove acne' },
      { term: 'Contact shadows', shows: 'a tight dark line right where an object touches the floor: the one cue that stops a floating thing from looking pasted on', cue: 'a small plane under the object with a radial-gradient alpha texture (blob shadow), or baked into AO, or a shadow map with a very small frustum; far cheaper than a full shadow' },
      { term: 'Bounce / hemisphere fill light', shows: 'shadows that carry the colour of what they fall on — warm ground light on a face, green from grass, blue snow bounce — so the image reads as photographed', cue: 'HemisphereLight(skyColor, groundColor, intensity) for ambient fill, or a weak directional from the bounce side; an environment map with matching colours does it most naturally' },
    ],
  },
  {
    name: 'Water, glass & reflections',
    terms: [
      { term: 'Planar reflection', shows: 'a true mirror in a flat surface: a still lake reflecting mountains and sky, wet asphalt reflecting neon, polished marble reflecting the room', cue: 'render the scene mirrored across the plane into a WebGLRenderTarget and sample it by projective UV (three.js Reflector or Water addon); ripple its normal slightly to break the perfect mirror' },
      { term: 'CubeCamera / EnvMap reflection', shows: 'one object reflecting its surroundings from every angle: a chrome sphere, a glass lens, a brass ring turning and catching the room', cue: 'THREE.CubeCamera renders into a WebGLCubeRenderTarget once (again only when the world changes) and feeds material.envMap; for a static scene a PMREM of an HDRI is cheaper' },
      { term: 'Physical transmission & IOR', shows: 'real refraction through glass, water or crystal: the world behind bends, compresses and flips, with a thickness and weight you can feel', cue: 'MeshPhysicalMaterial with transmission: 1, ior: 1.33 water / 1.5 glass / 2.4 diamond, thickness, roughness: 0; the background behind it is what refracts' },
      { term: 'Fresnel effect', shows: 'glass and water turn more reflective at grazing angles: clear when looked into, mirror-like at the edge, so the surface reads as a solid thing', cue: 'pow(1.0 - max(dot(N, V), 0.0), 5.0) mixes base colour and reflection colour in the shader; MeshPhysicalMaterial has it built in' },
      { term: 'Iridescence / Thin-film', shows: 'colour that shifts with the viewing angle: soap bubbles, oil slick, beetle wings, pearl, titanium, a CD rainbow', cue: 'MeshPhysicalMaterial.iridescence with iridescenceIOR and iridescenceThicknessRange; in GLSL compute thin-film interference from view angle and thickness, or sample a holographic colour ramp' },
      { term: 'Screen-space reflections (SSR)', shows: 'dynamic reflections on curved or irregular surfaces — puddles, wet street, polished metal — that move with the camera in real time', cue: 'an SSR pass (SSRPass or postprocessing\'s SSR) over the depth and colour buffers, or a custom EffectComposer pass ray-marched in screen space with a thickness limit and fade at the edges' },
    ],
  },
  {
    name: 'Motion, particles & camera',
    terms: [
      { term: 'Particles (GPU Points / InstancedMesh)', shows: 'dust in a sunbeam, embers, snow, rain, sparks, fireflies, a school of fish: a thousand small things that give air and life to an empty frame', cue: 'THREE.Points with a BufferGeometry of positions and a point shader (InstancedMesh for textured sprites); move them in the vertex shader with time and noise so the CPU never touches them; additive blending' },
      { term: 'Trail / Ribbon geometry', shows: 'a line of light, smoke or paint left behind a moving point: a comet tail, a brush stroke, the trace of a swipe', cue: 'keep the last N positions and build a triangle strip (BufferGeometry) or use Line2 / MeshLine; fade alpha along its length and taper its width so it never kinks' },
      { term: 'Spring-damper physics', shows: 'motion with weight and follow-through: elements that overshoot a little and settle, a card that tilts behind the finger, a button that bounces back', cue: 'per property, v += (-k * (x - target) - c * v) * dt; x += v * dt each frame; tune k and c to settle in 300–500 ms' },
      { term: 'Motion blur', shows: 'speed you feel: a spinning wheel, a swinging bar or a camera whip smears along its travel while the rest stays sharp', cue: 'real accumulation (AfterimagePass or a velocity buffer with a directional blur pass); cheaper: stretch a fast object along its velocity, or blur only that layer with CSS filter: blur()' },
      { term: 'Depth of field (Bokeh)', shows: 'a subject in focus and the world melted into soft discs behind it, so the eye goes exactly where the maker wants', cue: 'BokehPass on the depth buffer (aperture, focus, maxblur), or a blurred far layer; on a phone keep the blur gentle and the radius small so it stays cheap' },
      { term: 'Handheld sway / Camera damping', shows: 'a camera with a pulse: slow drift and tiny noise, a delayed follow after the subject turns, so the view feels held by a person rather than a rail', cue: 'add low-frequency noise to the camera position and lookAt each frame; damp the follow with lerp(current, target, 1 - exp(-dt * k)) so it lags and never snaps' },
      { term: 'Parallax layering', shows: 'depth without a 3D engine: foreground, midground and background slide at different speeds under the pointer, the scroll or the phone\'s tilt', cue: 'CSS translateZ() layers inside a perspective container, or shift layers by pointer or tilt times a depth factor in JS; a 2–12 px range is enough' },
      { term: 'Stagger & follow-through', shows: 'a group that moves as one organism instead of a crowd: each element starts a few frames after the one before, and parts keep moving after the body stops', cue: 'delay each item by index * 30–80 ms (or a noise-jittered delay), ease with a slight overshoot, and let secondary parts settle last; AnimationMixer fadeIn / fadeOut staggers cleanly' },
    ],
  },
  {
    name: 'Post-processing & color',
    terms: [
      { term: 'ACES Filmic tone mapping', shows: 'highlights that roll off like film instead of clipping to flat white: a bright lamp keeps its colour, a sunset keeps its gradient, neon glows without blowing out', cue: 'renderer.toneMapping = THREE.ACESFilmicToneMapping with toneMappingExposure around 0.9–1.2, fed linear HDR values (colour management on)' },
      { term: 'Color grading / LUT', shows: 'one mood across the whole picture — cool teal shadows, warm skin, faded film, saturated night — applied after everything is drawn', cue: 'a 3D LUT texture sampled by a full-screen shader pass (LUTPass), or CSS filter: saturate() contrast() hue-rotate() sepia(); a subtle grade reads as intention, a heavy one as a sticker' },
      { term: 'Selective emissive bloom', shows: 'only what actually glows bleeds light — lamps, neon, sparks, screens — while the rest of the frame stays crisp, so a night scene feels luminous, not foggy', cue: 'a bloom pass (UnrealBloomPass or postprocessing BloomEffect) with a threshold above paper white, or render emissive objects to a second pass and blur only that; keep strength low' },
      { term: 'Film grain & dithering', shows: 'grain that gives texture and hides 8-bit banding in dark gradients: dithering breaks the visible rings in a smooth sky or shadow', cue: 'a per-pixel noise term (about ±1/255) in the last shader pass of EffectComposer, or a CSS repeating noise overlay; add a tiny hash dither to gradients in the shader' },
      { term: 'Vignette', shows: 'the corners darken and the eye is pulled to the centre; the frame reads as a lens, not a window', cue: 'a radial-gradient overlay (pointer-events: none) or a screen-space multiplier in the post pass: smoothstep from 1.0 at centre to 0.75–0.85 at the corners' },
      { term: 'Subtle chromatic aberration', shows: 'the faintest red and blue fringe toward the edges: a lens fingerprint that adds realism, or an analog unease when something hits', cue: 'in the final pass sample the colour buffer slightly offset per channel along the direction from centre (offset scales with radius squared); keep it under about 0.5% or it reads as a broken screen' },
    ],
  },
];

/** Every term, flat, in the order it is told. */
export const GLOSSARY_TERMS: readonly GlossTerm[] = GLOSSARY_CATEGORIES.flatMap((c) => c.terms);

export const GLOSSARY = {
  how: 'An optional visual vocabulary for 3D, WebGL, Canvas and post-processing craft: pick the two or three terms that serve this subject and this scene, not all of them on every page. Each term says what it looks like when it works and one cue that makes it (three.js, WebGL or Canvas). Using any, or none, is as welcome; how the page is made stays the agent\'s own.',
  budget: 'Every shader, pass or texture is paid on a phone: keep 60 fps (a frame under 16.7 ms), pixelRatio at 1.5 or less, 3D files 2 MB or less in total, pause a 3D scene off screen, and drop a heavy pass (SSR, depth of field, bloom) when a frame runs long.',
  categories: GLOSSARY_CATEGORIES,
} as const;

/** The same in a line, where the whole answer was asked for: the core terms by name, and where the rest is. */
export const GLOSSARY_LINE = `Optional visual vocabulary for 3D, WebGL and post-processing craft: Procedural noise, Normal map, Roughness map, Ambient occlusion (AO/SSAO), HDRI sky, Soft shadows, Planar reflection, Subsurface scattering (SSS), Particles, Volumetric light (God rays), Motion blur, Color grading, and 26 more in 5 groups. Pick the two or three that serve the scene, not all. Ask again with kind glossary (or about "glossary:") for what each looks like and the cue that makes it.`;

/** The glossary whole, as find_capabilities kind glossary answers it. */
export const GLOSSARY_CHAPTER = GLOSSARY;
