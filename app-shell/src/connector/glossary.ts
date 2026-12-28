/*
 * The craft vocabulary an agent picks from when it lifts a plain page into a cinematic, tactile one (find_capabilities,
 * kind glossary, 2026-12-28; widened to every major creation domain 2026-12-29): 3D, WebGL, Canvas and post-processing;
 * product UI and editorial typography; kinetic web and AI motion; sound design and micro-acoustics; interactive 2D, SVG
 * and data craft; game feel. Grouped, each term with what it looks like when it works and one cue that makes it.
 * Optional, never a checklist: two or three terms that serve the subject read clean, all of them at once are restless,
 * and every extra shader, pass, canvas or audio node is paid on a phone. `about: "glossary: audio"` (or ui, motion)
 * narrows the answer to the matching domain groups.
 *
 * Plain data from a fixed list, like design.ts and scroll.ts: no model, no fetch. The 3D cues are the open three.js
 * build tiffin serves (src/play/three.ts) and standard GLSL; the other domains use standard CSS, Web APIs, SVG and Web
 * Audio. Nothing here was played on tiffin.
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
  {
    name: 'Product UI & Editorial Craft',
    terms: [
      { term: 'Optical sizing & negative tracking', shows: 'display type tightened at large sizes and loosened in small labels, so the letters look evenly spaced as the eye reads them rather than as a typesetter spaced them at 12 px', cue: 'CSS font-optical-sizing: auto with a variable font; tighten display headings with letter-spacing: -0.02em to -0.04em and open small labels to +0.02em; check the measure at 390 px' },
      { term: 'Tabular figures (tabular-nums)', shows: 'numbers that keep one column width while they tick — a counter, clock, price or live reading — so nothing beside them jitters as the digits change', cue: 'CSS font-variant-numeric: tabular-nums (or font-feature-settings: "tnum" 1) on the number element; use proportional figures for a static headline number, where a 1 may sit narrow' },
      { term: 'Baseline grid & vertical rhythm', shows: 'every line, heading, card and caption lands on one shared baseline, so the page reads as a single calibrated object with air between blocks instead of stacked gaps', cue: 'set a root line-height unit (8 px, or 1.5 times body size) and derive margin, gap and padding from it; keep a 4/8 px spacing scale and verify headings with a baseline overlay' },
      { term: 'Editorial asymmetry & negative space', shows: 'a large quiet field beside one heavy element — an off-centre headline, a figure pushed to the edge — so emptiness carries the composition and the eye lands on one thing', cue: 'CSS grid of 12 columns with 5–8 columns left empty (grid-column: 8 / span 5); cap the reading measure near 60–72 characters and let one element dominate instead of equal thirds' },
      { term: 'Hairline specular edge (inset 0 1px 0)', shows: 'a glass or dark panel whose top edge catches one bright line of light, so it reads as a raised physical surface rather than a flat rectangle', cue: 'box-shadow: inset 0 1px 0 rgba(255,255,255,.18) beside a 1 px border of lower alpha, and inset 0 -1 px 0 rgba(0,0,0,.25) for a bottom lip; keep the highlight to one pixel' },
      { term: 'Saturated backdrop blur (saturate(180%) blur)', shows: 'a translucent glass control over a picture: the colour behind it glows richer through the panel while the shapes dissolve into soft light', cue: 'backdrop-filter: blur(16px) saturate(180%) with background: rgba(255,255,255,.08) and -webkit-backdrop-filter for Safari; keep the panel to one or two controls and give a solid fallback tint' },
      { term: 'Dual-layer ambient + key shadow', shows: 'an object that feels lifted off the page: a wide soft shadow holds it in the air while a tight dark shadow pins its contact edge, never one muddy blur', cue: 'two box-shadows on one element: 0 24px 48px -12px rgba(0,0,0,.35) for ambient and 0 2px 6px rgba(0,0,0,.25) for the key; keep one light direction on every card' },
      { term: 'Subtle surface grain (1-2% SVG noise)', shows: 'a nearly invisible tooth over a flat gradient or dark panel that stops the fill from looking like plastic and hides banding, felt more than seen', cue: 'an inline SVG feTurbulence filter (baseFrequency .8–1.2, numOctaves 2) as a data-URI layer at opacity .01–.02 with mix-blend-mode: overlay, or a repeating noise tint; keep it under 2%' },
      { term: 'Squircle (continuous curvature)', shows: 'a rounded app icon or card whose corners curve into the straight edge without a visible seam, so it reads as a machined surface rather than a pasted rectangle', cue: 'for simple CSS use border-radius with a superellipse clip-path or an SVG rect with a squircle path; keep the radius near 22–24% of the side for an icon and match the inner highlight' },
      { term: 'Contextual gradient scrim', shows: 'a scrim that exists only behind words: the picture stays clear at the top while the bottom darkens just enough for a title to read, so the eye sees no grey box', cue: 'background: linear-gradient(to top, rgba(0,0,0,.72) 0%, rgba(0,0,0,.28) 32%, transparent 60%) over the image and under the type; size the stops to the text block and check contrast' },
      { term: 'Zero layout shift', shows: 'a page that stays perfectly still while fonts, pictures or data arrive: nothing jumps a line, a card never reflows, and the first frame holds the final shape', cue: 'reserve media with width/height or aspect-ratio, set font-display: optional or match a fallback metric, give live regions a min-height, and animate only transform and opacity' },
    ],
  },
  {
    name: 'Kinetic Web & AI Motion Sites',
    terms: [
      { term: 'Scrubbed timeline (scroll/drag-driven)', shows: 'a scene that seems to play because the finger drags or the page scrolls: the picture advances frame by frame with the input and runs backwards without a play button', cue: 'one normalised progress value p (0–1) from drag or scroll drives every property: CSS animation-timeline: scroll() / view(), or JS mapping p through piecewise keyframes to transforms; round p to frames for a sprite sequence' },
      { term: 'Kinetic variable typography', shows: 'letters that change weight, width or slant along a gesture or a word: a headline that swells as it enters, a label that sharpens under the finger, so type itself is the motion', cue: 'a variable font with font-variation-settings: "wght" 200–900, "wdth" 75–125, "slnt" 0 to -12; drive the axis from one pointer or progress value in rAF and keep the text legible at rest' },
      { term: 'GLSL fragment shader / liquid distortion', shows: 'a picture or type that ripples, melts or refracts like water, heat haze or liquid glass over a moving field, bending around the pointer or the beat', cue: 'a full-screen WebGL quad with one fragment shader sampling a texture: offset uv by a curl or simplex noise field and a smooth pointer falloff; clamp the displacement and fall back to the plain image without WebGL' },
      { term: 'Cinematic camera choreography (Dolly / Orbit damping)', shows: 'a camera that moves like a shot rather than a slider: a slow push-in on the subject, a drift to the side, then a settle that carries momentum after the finger stops', cue: 'in three.js interpolate camera position and an OrbitControls target with enableDamping and dampingFactor .05–.1; key a dolly along a CatmullRomCurve3 and lerp toward the focus with 1 - exp(-dt * k)' },
      { term: 'Clip-path mask reveal (editorial wipe)', shows: 'a title or picture uncovered along a clean diagonal, circle or letterform edge — a magazine wipe instead of a fade — so the new frame arrives as a cut', cue: 'CSS clip-path: inset() / circle() / polygon() animated from 0 to 100% with cubic-bezier(.77,0,.18,1); register the value with @property or animate transform so it stays on the compositor, with a small image scale for depth' },
      { term: 'Audio-reactive analyser sync', shows: 'light, scale or typography that breathes with the sound: a ring pulsing on the kick, bars that answer the voice, so the picture feels played rather than looped', cue: 'Web Audio AnalyserNode (fftSize 256–1024, getByteFrequencyData) read in rAF; split into 3–6 bands, smooth each with a fast attack and slow release, and drive CSS variables or shader uniforms; start the AudioContext only on the first tap' },
      { term: 'Magnetic pointer & 3D tilt parallax', shows: 'a control or card that leans toward the finger like it has a magnet inside: layers shift a few pixels by depth, and the whole surface tilts as the pointer crosses it', cue: 'pointermove gives offset from centre (-1..1); apply rotateX/rotateY of 4–8deg inside a perspective container and translateZ layers by depth; on touch use drag velocity or device tilt instead, and ease back with a spring to 0 on release' },
      { term: 'Velocity-driven motion trails', shows: 'a moving object drags a shadow, echo or streak behind it that grows with speed and dissolves when it rests, so the motion is legible even in a still frame', cue: 'sample the last 8–16 pointer or element positions, draw them as fading copies or one tapered SVG path, and scale length and opacity by smoothed velocity; on canvas clear with a low-alpha fill (globalAlpha .15) for a soft smear' },
      { term: 'Critically damped spring physics', shows: 'an element that arrives fast, shows no overshoot and settles exactly on its target with weight — a drawer, sheet or toggle that feels fitted rather than snapped', cue: 'a critically damped spring with zeta = 1: acceleration = -k * (x - target) - 2 * sqrt(k) * v; clamp dt under 32 ms, stop below 0.001, and carry the current velocity across interruptions instead of restarting' },
      { term: 'Shared element transition', shows: 'a card picture grows into the next screen hero without a blink: the same object keeps its place through the change, so the two views feel like one continuous place', cue: 'give the shared node the same view-transition-name in both states and call document.startViewTransition(update); CSS ::view-transition-old/new morphs it. A single-screen page can FLIP the element bounds in one tween instead' },
      { term: 'Staggered choreography', shows: 'a row of items that enters as one wave rather than a block: each starts a few frames after its neighbour, and the last lands just after the first has settled', cue: 'set animation-delay by index * 40–70 ms (cap the total near 400 ms) with one ease-out and only transform/opacity; for JS, offset each element by index * 0.05 s on a shared timeline and cancel cleanly on re-entry' },
      { term: 'Interruptible gesture velocity', shows: 'a flicked card or sheet that keeps the speed it was thrown with and can be caught mid-flight by a new touch, reversing without a glitch so the interface never fights the hand', cue: 'measure pointer velocity over the last ~80 ms and carry it into the spring or inertia target (target += v * 0.15 s); on pointerdown, take the current animated value and velocity as the new start so motion returns smoothly' },
    ],
  },
  {
    name: 'Sound Design & Micro-Acoustics',
    terms: [
      { term: 'Micro-acoustic sync (15ms damped Web Audio click)', shows: 'a tap that sounds the instant it lands: a tiny soft tick or thock on the same frame as the press, so the control feels physical and never late', cue: 'Web Audio: start a 4–15 ms filtered noise or sine burst at audioCtx.currentTime with a 5 ms attack and exponential decay; schedule on pointerdown rather than click, keep it at −18 to −24 dBFS, and resume the context on the first gesture' },
      { term: 'Harmonic chord progression / ambient drone', shows: 'a bed of tone that gives a scene its mood: a slowly shifting chord or a low drone that swells behind the picture and never demands attention', cue: 'Web Audio: 3–5 detuned OscillatorNodes through a low-pass and a ConvolverNode reverb, or a recorded CC0 pad; glide between two or three sections over 4–8 s with filter and gain ramps and keep the bed under −20 dBFS' },
      { term: 'ADSR envelope shaping', shows: 'a synthesized note with a real attack, body and tail: a soft swell that blooms and fades like struck glass, not a clipped beep that starts and stops abruptly', cue: 'GainNode.gain: setValueAtTime(0, t), linearRampToValueAtTime(peak, t + attack), exponentialRampToValueAtTime(sustain, t + a + decay), then exponentialRampToValueAtTime(0.0001, t + a + d + release); use 5–30 ms attack on taps' },
      { term: 'Low-pass / band-pass filter sweep', shows: 'a sound that opens as the finger moves: muffled behind a wall, then bright and clear as the filter sweeps, or narrowed to a thin radio band that travels with the gesture', cue: 'BiquadFilterNode type lowpass or bandpass with Q 1–8; ramp frequency exponentially with setTargetAtTime or exponentialRampToValueAtTime from ~200 Hz to 8 kHz over 200–600 ms and link cutoff to the same progress value that drives the picture' },
      { term: 'Spatial panning & stereo width', shows: 'sound that sits around you: a step at the left edge plays left, the moving object tracks its side, and the bed feels wide without becoming louder', cue: 'StereoPannerNode.pan (-1..1) or PannerNode with HRTF for 3D; widen the bed with two slightly detuned channels or a mid/side split, and keep everything below ~150 Hz centred so it stays solid on a phone speaker' },
      { term: 'Dynamic ducking (voice/TTS over BGM)', shows: 'the music steps back whenever a voice speaks and returns in the pause: the narration is always clear, yet the bed never feels switched off', cue: 'Web Audio: read an AnalyserNode or the voice element timestamps and automate a ducking GainNode on the BGM channel, dropping 6–12 dB over 80–150 ms and releasing in 300–600 ms; with <audio>, set volume from the voice level in rAF' },
    ],
  },
  {
    name: 'Interactive 2D, SVG & Data Craft',
    terms: [
      { term: 'Morphing SVG path / stroke-dashoffset draw', shows: 'a line that draws itself around a map, diagram or letter, or a shape that flows into the next while keeping its silhouette smooth — the mark looks written or poured', cue: 'set pathLength="1" on the SVG path, stroke-dasharray: 1, stroke-dashoffset from 1 to 0 with a 1–2 s ease; for morphing make both paths share the same number and order of points, then interpolate d in rAF' },
      { term: 'Bespoke micro-sparkline & small multiples', shows: 'a tiny line or a grid of small charts drawn to the page\'s own type and colour, where the shape of the data is read at a glance and the label is part of the picture', cue: 'inline SVG polyline with a 1.5–2 px stroke, a filled area at 8–12% alpha and no axes; scale to the data range and highlight one point; small multiples share one scale and a 4–8 px gap so they compare cleanly at 390 px' },
      { term: 'Voronoi / Delaunay / force-directed layout', shows: 'cells, meshes or constellations grown from the data itself: points that push apart like magnets, a neighbourhood map of cells, a network that finds its own calm shape', cue: 'compute with d3-delaunay or a small Delaunay/Voronoi pass (a neighbour graph for force layout) at build time or in a worker, draw once to SVG or canvas, and rest a force layout for 150–300 iterations with one or two anchors fixed' },
      { term: 'Halftone / risograph dither aesthetic', shows: 'a picture printed in two flat spot colours with dots, grain and small misregistration — a zine or Riso print instead of a clean screen, adding texture and handmade warmth', cue: 'canvas: threshold or ordered-dither (Bayer 4x4 or 8x8) the luminance into two spot inks, or sample a dot screen at 45deg; overlay 1–2% noise and offset the second ink layer by 1–2 px for misregistration; two inks plus paper' },
      { term: 'Editorial callout & comparative density', shows: 'one number pulled out large beside a dense row of small facts, or two charts set side by side so the comparison reads in one glance — designed like a magazine spread, not a dashboard', cue: 'CSS grid with one 2–3x display figure beside a 12–14 px note column; align a shared baseline, use one accent colour for the comparison and keep the density honest with the same units, same axes and sources linked beneath' },
    ],
  },
  {
    name: 'Game Feel & Toyetic Juice',
    terms: [
      { term: 'Hit-stop / impact freeze-frame', shows: 'the world stops for a breath at the instant of contact — a hit, a catch, a match — then resumes, so the blow carries weight and the moment reads without a sound effect', cue: 'on the collision frame hold the simulation clock for 40–100 ms (skip update while still rendering) then release with a small scale kick; in JS an impactTimer freezes physics while a flash or scale tween runs; scale it to the force' },
      { term: 'Squash & stretch', shows: 'a soft body that flattens on landing and stretches as it leaps, preserving volume — rubbery, alive and readable even in silhouette', cue: 'scaleX/scaleY inversely around the contact point: squash to 1.15 / 0.85 for 80 ms on land, stretch to 0.9 / 1.15 at launch, and restore with a spring; anchor transform-origin at the touching edge so it never floats' },
      { term: 'Anticipation & follow-through', shows: 'a move that winds up before it goes and keeps a little motion after it arrives — the arm pulls back, the cape settles — so every action feels intentional and physical', cue: 'key a short opposite pose before the main move (10–15% of duration) and let secondary parts (shadow, trail, label) finish 50–150 ms after the body; ease in for the wind-up and ease out with slight overshoot for the follow-through' },
      { term: 'Coyote time & input buffering', shows: 'a jump that still answers a fraction of a second after leaving the ledge, and a press made just before a landing that fires as the feet touch — controls that forgive human timing', cue: 'store lastGroundedTime and allow a jump if now - lastGroundedTime < 100–120 ms (coyote time); queue a press for 100–150 ms and consume it on the next actionable frame (input buffer); tick both on the physics clock' },
      { term: 'Screen-space recoil / micro-shake', shows: 'a tap or explosion kicks the whole frame a few pixels and tilts it back — the picture takes the blow without losing the layout, then settles like a camera with weight', cue: 'offset the scene wrapper by a decaying noise or spring (initial 4–10 px, rotation 0.4–1deg, 180–300 ms, halving each bounce); transform a full-bleed container with overflow: hidden and honour prefers-reduced-motion' },
      { term: 'Tactile drag-snap & magnetic detent', shows: 'a slider or card that resists slightly, then clicks into the next stop as if pulled by a magnet, so the finger feels the notches and the target is easy to hit', cue: 'during pointer drag pull position toward each detent with a stiffness that grows inside 8–12 px of it and add a tiny scale or opacity tick on arrival; project the target from release velocity and snap in 200–300 ms; keep a 44 px hit area' },
    ],
  },
];

/** Every term, flat, in the order it is told. */
export const GLOSSARY_TERMS: readonly GlossTerm[] = GLOSSARY_CATEGORIES.flatMap((c) => c.terms);

export const GLOSSARY = {
  how: 'An optional visual vocabulary across the domains a page can be made in: 3D, WebGL and post-processing; product UI and editorial typography; kinetic web and AI motion; sound design and micro-acoustics; interactive 2D, SVG and data craft; game feel. Pick the two or three terms that serve this subject and this page, not all of them on every page, and do not force an unrelated domain for its own sake. Each term says what it looks like when it works and one cue that makes it. Using any, or none, is as welcome; how the page is made stays the agent\'s own.',
  budget: 'Every shader, pass, texture, canvas, audio node or filter is paid on a phone: keep 60 fps (a frame under 16.7 ms), pixelRatio at 1.5 or less, 3D files 2 MB or less in total, pause a 3D scene and any Web Audio graph off screen, and drop a heavy pass (SSR, depth of field, bloom) when a frame runs long.',
  categories: GLOSSARY_CATEGORIES,
} as const;

/** The glossary, whole or narrowed to the domain groups a subject named. */
export type Glossary = typeof GLOSSARY & { readonly narrowed_to?: readonly string[] };

/**
 * Domain words an agent may ask with: about "glossary: audio", "glossary: ui", "glossary: motion" answers only the
 * matching groups, while a subject that names no domain ("glossary: a tide pool at dusk") gets the whole glossary.
 */
export interface GlossDomain { readonly name: string; readonly words: readonly string[]; readonly categories: readonly string[] }
const VISUAL_CRAFT = ['Surface & tactile detail', 'Lighting & atmosphere', 'Water, glass & reflections', 'Motion, particles & camera', 'Post-processing & color'] as const;
export const GLOSSARY_DOMAINS: readonly GlossDomain[] = [
  { name: '3D, WebGL & post-processing', words: ['3d', '3d visual', 'visual', 'visual craft', 'webgl', 'three', 'three js', 'post processing', 'post-processing', 'shader', 'glsl', 'scene', 'cinematic'], categories: VISUAL_CRAFT },
  { name: 'Product UI & Editorial Craft', words: ['ui', 'ui craft', 'product', 'product ui', 'editorial', 'editorial craft', 'typography', 'type', 'interface', 'layout'], categories: ['Product UI & Editorial Craft'] },
  { name: 'Kinetic Web & AI Motion Sites', words: ['kinetic', 'kinetic web', 'kinetic motion', 'web motion', 'ai motion', 'animation', 'animated'], categories: ['Kinetic Web & AI Motion Sites'] },
  { name: 'Motion, particles & camera + kinetic motion', words: ['motion'], categories: ['Motion, particles & camera', 'Kinetic Web & AI Motion Sites'] },
  { name: 'Sound Design & Micro-Acoustics', words: ['audio', 'sound', 'sound design', 'acoustics', 'micro acoustics', 'micro-acoustics', 'web audio', 'music'], categories: ['Sound Design & Micro-Acoustics'] },
  { name: 'Interactive 2D, SVG & Data Craft', words: ['2d', 'svg', 'data', 'data craft', 'vector', 'chart', 'charts', 'sparkline', 'graph'], categories: ['Interactive 2D, SVG & Data Craft'] },
  { name: 'Game Feel & Toyetic Juice', words: ['game', 'game feel', 'game-feel', 'juice', 'toyetic', 'playable'], categories: ['Game Feel & Toyetic Juice'] },
  { name: 'Surface & tactile detail', words: ['surface', 'tactile', 'texture', 'material', 'noise'], categories: ['Surface & tactile detail'] },
  { name: 'Lighting & atmosphere', words: ['lighting', 'atmosphere', 'light', 'shadow', 'fog', 'sky'], categories: ['Lighting & atmosphere'] },
  { name: 'Water, glass & reflections', words: ['water', 'glass', 'reflection', 'reflections', 'transmission'], categories: ['Water, glass & reflections'] },
  { name: 'Post-processing & color', words: ['color', 'color grading', 'grade', 'bloom'], categories: ['Post-processing & color'] },
  { name: 'Particles & camera', words: ['particles', 'particle', 'camera'], categories: ['Motion, particles & camera'] },
];

const flatWords = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');

/** The glossary, narrowed when the subject names a domain word (about "glossary: audio", "ui" or "motion"); whole otherwise. */
export function glossaryFor(subject: string): Glossary {
  const q = flatWords(String(subject ?? ''));
  if (!q) return GLOSSARY;
  const padded = ` ${q} `, picked = new Set<string>();
  for (const d of GLOSSARY_DOMAINS) if (d.words.some((w) => padded.includes(` ${flatWords(w)} `))) for (const c of d.categories) picked.add(c);
  if (!picked.size) return GLOSSARY;
  const categories = GLOSSARY_CATEGORIES.filter((c) => picked.has(c.name));
  return { ...GLOSSARY, categories, narrowed_to: categories.map((c) => c.name) };
}

/** The same in a line, where the whole answer was asked for: the core terms by name, and where the rest is. */
export const GLOSSARY_LINE = `Optional visual vocabulary across 3D/WebGL (Procedural noise, Normal map, Roughness map, Ambient occlusion (AO/SSAO), HDRI sky, Soft shadows, Planar reflection, Subsurface scattering (SSS), Particles, Volumetric light (God rays), Motion blur, Color grading, +26 more) plus product UI, motion, audio, 2D/SVG/data and game feel (${GLOSSARY_TERMS.length} terms, ${GLOSSARY_CATEGORIES.length} groups). Pick the two or three that serve the scene. kind glossary or about "glossary:" (e.g. "glossary: audio") gives each term's look and cue.`;

/** The glossary whole, as find_capabilities kind glossary answers it. */
export const GLOSSARY_CHAPTER = GLOSSARY;
