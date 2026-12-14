/*
 * Working code for the pages a model writes, in place of rules about motion (told in words, the model
 * wrote only the obvious fake motion). Each one runs as it is: a page that keeps its own time, answers hold, resume
 * and seek, draws every value from t, and tells the app where it is (src/play/bridge.ts). The numbers in them are the
 * ones src/make/motion.ts is built on: elements start 50 ms apart, a hit backs off for .083 s, falls for .2 s speeding
 * up, holds .05 s on impact and then overshoots and dies out. The model copies the nearest one and changes the subject.
 * They carry no word about where they came from: they travel in every make call.
 */
const CLOCK = `var D = 8, t = 0, held = false, last = 0;
function render(t) { draw(t); if (window.tiffinTime) window.tiffinTime(t, D); document.body.classList.toggle('turned', t >= D); }
function frame(ms) { if (last && !held && t < D) { t = Math.min(D, t + Math.min(.1, (ms - last) / 1000)); render(t); } last = ms; requestAnimationFrame(frame); }
addEventListener('tiffinhold', function () { held = true; });
addEventListener('tiffinresume', function () { held = false; });
addEventListener('tiffinseek', function (e) { t = Math.max(0, Math.min(D, e.detail.t)); render(t); });
render(0); requestAnimationFrame(frame);`;

const EASE = `function span(t, s, d) { return Math.max(0, Math.min(1, (t - s) / d)); }
function out(p) { return 1 - Math.pow(1 - p, 4); }
function inn(p) { return p * p * p; }
function hit(t) {
  if (t < 0) return { v: 0, sq: 0 };
  if (t < .083) return { v: -.08 * out(t / .083), sq: 0 };
  if (t < .283) return { v: -.08 + 1.08 * inn((t - .083) / .2), sq: 0 };
  if (t < .333) return { v: 1, sq: 1 };
  var p = span(t, .333, .6);
  return { v: 1 + .12 * Math.exp(-5 * p) * Math.sin(p * 12.566), sq: Math.exp(-8 * p) };
}`;

export const REFERENCES: { name: string; code: string }[] = [
  {
    name: 'canvas-pulse',
    code: `// <canvas id="c" style="position:fixed;inset:0;width:100%;height:100%"></canvas>
var c = document.getElementById('c'), g = c.getContext('2d'), R = window.devicePixelRatio || 1, W, H, N = 12;
function fit() { var b = c.getBoundingClientRect(); W = b.width; H = b.height; c.width = W * R; c.height = H * R; }
${EASE}
function draw(t) {
  g.setTransform(R, 0, 0, R, 0, 0); g.clearRect(0, 0, W, H);
  var cx = W / 2, cy = H * .42, h = hit(t - 1.2), rad = Math.min(W, H) * .22 * (1 + .25 * h.v);
  g.lineWidth = 2; g.strokeStyle = '#16140F'; g.beginPath(); g.arc(cx, cy, rad, -1.5708, -1.5708 + 6.2832 * out(span(t, 0, 1.2))); g.stroke();
  for (var i = 0; i < N; i++) {
    var p = out(span(t, 1.2 + i * .05, .5)), a = i / N * 6.2832 - 1.5708;
    g.fillStyle = '#A3341D'; g.beginPath(); g.arc(cx + Math.cos(a) * rad * p, cy + Math.sin(a) * rad * p, 4 + 6 * h.sq, 0, 6.2832); g.fill();
  }
}
fit(); addEventListener('resize', fit);
${CLOCK}`,
  },
  {
    name: 'three-touch',
    code: `import * as THREE from 'https://esm.sh/three@0.170.0';
// The scene's numbers come from the work order: camera fov 35 at [0, 1.6, 8], key light #fff4e0 2.2, body #a3341d roughness .45.
var cv = document.getElementById('scene'); cv.style.touchAction = 'none'; // a drag turns the object, not the page
var r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.shadowMap.enabled = true;
r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 1, .1, 50);
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2));
var key = new THREE.DirectionalLight(0xfff4e0, 2.2); key.position.set(3, 5, 4); key.castShadow = true; scene.add(key);
var box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xa3341d, roughness: .45, metalness: 0 })); box.castShadow = true; scene.add(box);
var floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: .25 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.5; floor.receiveShadow = true; scene.add(floor);
function fit() { var b = cv.getBoundingClientRect(); r.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); }
fit(); addEventListener('resize', fit);
${EASE}
// The finger: one pointer turns it and lets go with its speed (inertia), two pointers pinch the camera in and out.
var yaw = 0, pitch = 0, vy = 0, vx = 0, zoom = 8, pointers = {}, pinch = 0, touched = false;
cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); pointers[e.pointerId] = { x: e.clientX, y: e.clientY }; touched = true; });
cv.addEventListener('pointermove', function (e) {
  var p = pointers[e.pointerId]; if (!p) return;
  var ids = Object.keys(pointers);
  if (ids.length === 2) {
    var a = pointers[ids[0]], b = pointers[ids[1]], d0 = Math.hypot(a.x - b.x, a.y - b.y);
    p.x = e.clientX; p.y = e.clientY;
    var d1 = Math.hypot(a.x - b.x, a.y - b.y); zoom = Math.max(4, Math.min(12, zoom * d0 / Math.max(1, d1))); return;
  }
  vy = (e.clientX - p.x) * .01; vx = (e.clientY - p.y) * .01; p.x = e.clientX; p.y = e.clientY;
});
function lift(e) { delete pointers[e.pointerId]; }
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
function draw(t) {
  var h = hit(t - 1.2), s = 1 - .18 * h.sq;
  box.position.y = (1 - out(span(t, 0, 1.2))) * 4 - .5 + .5 * Math.max(0, h.v);
  box.scale.set(1 + (1 - s), s, 1 + (1 - s));
  yaw += vy; pitch = Math.max(-1.2, Math.min(1.2, pitch + vx)); vy *= .92; vx *= .92; // inertia: it slows and comes to rest
  box.rotation.set(pitch, (touched ? 0 : Math.PI * 1.5 * out(span(t, 0, 3))) + yaw, 0);
  cam.position.set(0, 1.6, zoom - (touched ? 0 : 2.2 * out(span(t, 3, 4)))); cam.lookAt(0, 0, 0);
  r.render(scene, cam);
}
${CLOCK}
// The clock stops while a finger holds the page and once it ends; the scene keeps drawing so it answers the finger.
(function live() { if (held || t >= D) draw(t); requestAnimationFrame(live); })();`,
  },
  {
    name: 'css-timeline',
    code: `// Elements marked data-in rise in one after another; data-pop ones spring in after them.
var els = Array.prototype.slice.call(document.querySelectorAll('[data-in], [data-pop]')), anims = [];
els.forEach(function (el, i) {
  var pop = el.hasAttribute('data-pop');
  var a = el.animate(pop
    ? [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }]
    : [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }],
    { duration: pop ? 500 : 600, delay: (pop ? 800 : 0) + i * 50, easing: pop ? 'cubic-bezier(.34, 1.56, .64, 1)' : 'cubic-bezier(.16, 1, .3, 1)', fill: 'both' });
  a.pause(); anims.push(a);
});
function draw(t) { anims.forEach(function (a) { a.currentTime = t * 1000; }); }
${CLOCK}`,
  },
  {
    name: 'anime-timeline',
    code: `// Loaded by a script tag with src https://cdn.jsdelivr.net/npm/animejs@5.0.1/dist/bundles/anime.umd.min.js
// One paused timeline, moved to t by the clock: a hold, a resume and a seek all show the same frame. [data-in] rise in turn, [data-pop] spring in after.
var A = window.anime, tl = A.createTimeline({ autoplay: false })
  .add('[data-in]', { opacity: [0, 1], translateY: [24, 0], duration: 700, ease: 'outExpo' }, A.stagger(60))
  .add('[data-pop]', { opacity: [0, 1], scale: [.6, 1], duration: 600, ease: 'outBack' }, 900);
function draw(t) { tl.seek(t * 1000); }
${CLOCK}`,
  },
  {
    name: 'back-spring',
    code: `// The back face, in a module script: a tap gives under the finger and springs back past rest. It has no clock; a touch starts it and it comes to rest.
import { animate } from 'https://esm.sh/motion@15.0.2';
document.querySelectorAll('[data-card]').forEach(function (card) {
  var on = false, rest = { type: 'spring', stiffness: 260, damping: 18 };
  card.addEventListener('pointerdown', function () { animate(card, { scale: .96 }, { type: 'spring', stiffness: 700, damping: 40 }); });
  card.addEventListener('pointerup', function () { on = !on; animate(card, { scale: on ? 1.04 : 1, y: on ? -8 : 0 }, rest); card.setAttribute('aria-pressed', String(on)); });
  card.addEventListener('pointercancel', function () { animate(card, { scale: 1 }, rest); });
});`,
  },
];

/** The block both ways a model writes a page carry (src/make/maker.ts MAKE, src/page/make.ts PLAYBOOK). */
export const REFERENCE = [
  'Working reference code follows: the front faces, then the back face. Each one runs as it is. Copy the nearest to the subject and change the subject, the shapes and the numbers; a front keeps its clock. Move a front\'s motion only from t (a paused timeline moved by seek, never a library\'s own clock); the touch of the back face may use a spring.',
  ...REFERENCES.map((r, i) => `Reference ${i + 1}, ${r.name}:\n${r.code}`),
].join('\n\n');
