/*
 * Open tools an agent can make a page with, as find_capabilities tells them (2026-12-22): plain facts from a fixed list,
 * no model, no fetch, and no advice on which to use. Two kinds, each with how it was checked, on 12-21:
 *
 * - LIBRARIES a page loads as it plays. Each line's module was run in Chromium under a page's own policy
 *   (src/play/serve.ts playHeaders), from that address, and did its work. A phone was not tried.
 * - SESSION tools run where the agent runs, never here: tiffin installs and runs none of them. Name, version and licence
 *   were read at the package's registry and its repository; `ran` says which of them a tiffin session has run.
 *
 * Left out: Theatre.js Studio (AGPL-3.0) and Motion Canvas (no release since 2025-02), Remotion (its licence asks
 * companies to pay), RaveAnima (too new to vouch for). The PyPI package named rea-video is another project than the
 * repository, so the repository is what is named.
 */
export interface Library { readonly name: string; readonly for: string; readonly module: string; readonly license: string; readonly note?: string }
export interface SessionTool { readonly name: string; readonly for: string; readonly repo: string; readonly version: string; readonly license: string; readonly get: string; readonly needs: string; readonly gives: string; readonly ran: boolean; readonly note?: string }

const J = 'https://cdn.jsdelivr.net/npm/';
export const LIBRARIES: readonly Library[] = [
  { name: 'Anime.js', for: 'timelines and motion of DOM, SVG and numbers', module: J + 'animejs@5.1.0/+esm', license: 'MIT' },
  { name: 'Motion', for: 'motion, springs and gestures', module: J + 'motion@15.0.3/+esm', license: 'MIT' },
  { name: 'GSAP', for: 'sequences and transitions', module: J + 'gsap@3.15.1/+esm', license: 'GSAP standard licence (not open source)', note: 'free to use, commercially too, except in a tool that builds animations without code and competes with Webflow: https://gsap.com/standard-license' },
  { name: 'Theatre.js core', for: 'keyframed sequences, 3D cameras among them', module: J + '@theatre/core@0.7.2/+esm', license: 'Apache-2.0', note: 'import it as a default (import t from ...); its Studio, a separate package, is AGPL-3.0' },
  { name: 'PixiJS', for: '2D drawn on the GPU', module: J + 'pixi.js@8.24.0/+esm', license: 'MIT' },
  { name: 'Rapier', for: '3D physics', module: J + '@dimforge/rapier3d-compat@0.21.0/+esm', license: 'Apache-2.0', note: 'the -compat build carries its WebAssembly inside; await init() first' },
  { name: 'Matter.js', for: '2D physics', module: J + 'matter-js@0.20.0/+esm', license: 'MIT' },
  { name: 'Rive', for: 'interactive vector animation with state machines (.riv)', module: J + '@rive-app/canvas@2.61.0/+esm', license: 'MIT', note: 'it fetches its rive.wasm from a CDN, which a page may not do: send rive.wasm as the page\'s own file and call RuntimeLoader.setWasmUrl with its path first; a .riv goes up named .bin' },
  { name: 'Lottie', for: 'vector animation from a Lottie .json', module: J + 'lottie-web@5.13.0/+esm', license: 'MIT', note: 'give the animation as animationData, or as the page\'s own .json' },
  { name: 'XState', for: 'state machines for an interaction with many states', module: J + 'xstate@5.33.5/+esm', license: 'MIT' },
  { name: 'Tone.js', for: 'sound made as the page plays', module: J + 'tone@15.1.22/+esm', license: 'MIT', note: 'sound starts from a tap' },
];

export const SESSION: readonly SessionTool[] = [
  { name: 'Playwright', for: 'playing the page in a browser of your own before it goes up', repo: 'https://github.com/microsoft/playwright', version: '1.66.1', license: 'Apache-2.0', get: 'npm i -D playwright && npx playwright install chromium', needs: 'Node 20', gives: 'screenshots of the page, for you to look at', ran: true },
  { name: 'glTF Transform', for: 'making a 3D model smaller', repo: 'https://github.com/donmccurdy/glTF-Transform', version: '4.5.1', license: 'MIT', get: 'npx @gltf-transform/cli@4.5.1 optimize in.glb out.glb --compress meshopt --texture-compress webp', needs: 'Node 20', gives: 'a .glb', ran: true, note: 'a 3.77 MB model came to 1.44 MB; GLTFLoader reads it after setMeshoptDecoder(MeshoptDecoder), from three/addons/libs/meshopt_decoder.module.js' },
  { name: 'ManimGX', for: 'films of mathematics, physics and 3D, from Python', repo: 'https://github.com/academa-labs/manimgx', version: '0.1.1', license: 'MIT source; the built package also holds GPL and LGPL parts', get: 'pip install manimgx', needs: 'Python 3.13', gives: 'an .mp4', ran: true, note: 'its primer for agents: https://manimgx.academa.ai/llms.txt' },
  { name: 'HyperFrames', for: 'motion graphics written as html', repo: 'https://github.com/heygen-com/hyperframes', version: '0.10.59', license: 'Apache-2.0', get: 'npx hyperframes init my-video', needs: 'Node 22.19 and FFmpeg', gives: 'an .mp4', ran: false },
  { name: 'rea-video', for: 'taking a reference video apart, shot by shot', repo: 'https://github.com/JuneYaooo/rea-video', version: '0.1.0', license: 'Apache-2.0', get: 'from the repository, as its README says; the PyPI package of this name is another project', needs: 'Python 3.10 and FFmpeg', gives: 'a VIDEO.md breakdown, for you to read', ran: false },
  { name: 'OpenRive', for: 'making .riv animations, by an editor, a CLI or its own MCP server', repo: 'https://github.com/UpstandPlatform/OpenRive', version: 'main', license: 'MIT', get: 'git clone https://github.com/UpstandPlatform/OpenRive.git && cd OpenRive && bun install', needs: 'Bun 1.4', gives: 'a .riv, played with Rive', ran: false },
  { name: 'Eteru ThreeJS VFX', for: 'real-time 3D effects (water, fire, lightning, smoke, ice, magic) found, edited and exported by its own MCP server', repo: 'https://github.com/SunneV/Eteru-ThreeJS-VFX', version: '2026.12.14', license: 'Apache-2.0; its music is not covered', get: 'git clone --depth 1 https://github.com/SunneV/Eteru-ThreeJS-VFX.git && cd Eteru-ThreeJS-VFX && npm ci, then node mcp/server.mjs as a stdio MCP server; vfx_search finds an effect, vfx_export with target threejs-module writes it', needs: 'Node 20; its previews need Node 22 and Chrome or Edge', gives: 'an .mjs a page imports, about 1 MB an effect (0.7 MB minified), its licence in its head', ran: true, note: 'it imports three by name and is written for r187; twelve of its effects drew the same on the three.js tiffin serves. createEffect() gives group and update(seconds); createFilm(renderer) draws its glow and grade' },
  { name: 'Poly Haven', for: '3D models, materials and light (HDRI)', repo: 'https://api.polyhaven.com', version: 'live', license: 'CC0 assets', get: 'https://api.polyhaven.com/assets?t=models (t: models, textures, hdris), then https://api.polyhaven.com/files/<id>', needs: 'the network; no key', gives: '.gltf, .hdr and pictures', ran: false, note: 'a product built on the live API is asked to say its assets come from Poly Haven' },
];

/** All of it, for a subject asked about by kind 3d or motion. */
export const OPEN_TOOLS = {
  how: 'Open tools other people make, as facts: which to use, or none, is yours. A page loads libraries as it plays, each from its module address. Session tools run in your own session, where it can run code; tiffin runs none of them, and what they give goes up as the page\'s own files. ran says whether tiffin has run it; the rest is as its own repository says. Versions as of 2026-12-21.',
  libraries: LIBRARIES,
  session: SESSION,
} as const;
/** The same in a line, where the whole answer was asked for. */
export const OPEN_TOOLS_LINE = `Ask again with kind motion or 3d, or with about opening "motion:", for the module address, licence and needs of each: libraries a page can load (${LIBRARIES.map((l) => l.name).join(', ')}) and tools for your own session (${SESSION.map((t) => t.name).join(', ')}).`;
