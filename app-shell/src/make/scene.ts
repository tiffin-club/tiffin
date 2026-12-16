/*
 * The scene contract: what a page whose heart is a 3D scene, a game or a toy the hands play keeps, apart from the
 * playbook's faces for an editorial page (staging 2026-12-16: the 3D pages were made to a guide written for still
 * cards, with the back and the scene's loop pushed into it, and came out tangled). It travels only where it applies:
 * in the material of a page built with the three.js or canvas stack (src/make/stacks.ts stackPart), and as its own
 * paragraph of Hermes's guide, opened by the case it is for. The look holds its last rule by machine: a front canvas
 * still drawn while the back shows (src/make/critic.ts FRONT_IDLE, 'front-loop'). A constant of this repository.
 */
export const SCENE = [
  'Scene contract, only for a page whose heart is a 3D scene, a game or a toy the hands play (it says <meta name="tiffin-mode" content="play">). It keeps the two faces, each with one job.',
  'Front (.face.front): the scene\'s canvas fills the whole face (position absolute, inset 0, width and height 100%), and over it only a minimal HUD: the title and at most two live readouts, in one row at the top inside the safe box, no paragraph and no panel.',
  'Back (.face.back): the scene\'s panel, where the person sets it: presets (each a button that puts the scene in a named state), the stats the scene works out, live, and its controls (sliders, toggles). A change on the back changes the scene at once; the back is never a text summary.',
  'The turn works both ways, always: at the front\'s end (t at d), or a tap on a control named for the panel, the back shows and the front hides; a control named for the scene, or tiffinseek to 0, brings the front back.',
  'One loop, on the face that shows: the scene\'s requestAnimationFrame loop runs only while the front shows. It is cancelled (cancelAnimationFrame) when the front hides (the turn, tiffinhold) and started again when it shows (tiffinresume, the way back), so the canvas is not drawn behind the back. The back runs a loop only while something on it moves.',
  'The renderer, the scene and everything in it are made once, before the first frame; a frame only moves them.',
].join('\n');
