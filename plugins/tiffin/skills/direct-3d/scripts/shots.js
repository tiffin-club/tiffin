// Shots, lenses and cuts for a 3D page that tells its story in time. It draws nothing: you build the scene in three.js,
// this says which shot a second falls in, puts the camera there, and runs the clock tiffin can hold, resume and seek.
//
//   const cut = film({ fps: 24, shots: [
//     { name: 'Wide',  frames: 72, camera: (u) => ({ from: [-3 + 2 * u, 1.2, 7], look: [0, 1, 0], mm: 34, fit: 4 }) },
//     { name: 'Close', frames: 48, camera: (u, s) => ({ from: [1, .5, 2.8], look: [s, 1, 0], mm: 50, roll: .03 }) },
//   ] });
//   const swing = hand(renderer.domElement);
//   play(cut.dur, (t) => { const b = cut.at(t); pose(t); aim(camera, b.shot.camera(b.u, b.s), swing()); renderer.render(scene, camera); });
//
// Metres, Y up, seconds. u goes 0 to 1 through a shot, s is the seconds since its cut. Pose everything from t alone (no
// `x += v`), so any second can be sought and looks the same each time.
// The way of directing (shots in whole frames, full-frame lenses) is after github.com/cth9191/cpp-motion-guide.

/** The film: its length in seconds, the shot at a second, and the seconds worth looking at. */
export function film({ fps = 24, shots }) {
  if (!shots?.length) throw new Error('a film needs a shot');
  let n = 0;
  const cuts = shots.map((shot) => {
    if (!Number.isInteger(shot.frames) || shot.frames < 1) throw new Error(`${shot.name}: frames must be a whole number, 1 or more`);
    const start = n; n += shot.frames; return start;
  });
  const at = (t) => {
    // The small part keeps a second written as frame / fps on its own frame.
    const f = Math.max(0, Math.min(t * fps, n - 1)), frame = Math.floor(f + 1e-6);
    let index = cuts.length - 1; while (cuts[index] > frame) index--;
    const shot = shots[index], local = Math.max(0, f - cuts[index]);
    return { shot, index, name: shot.name, frame, local: frame - cuts[index], s: local / fps, u: Math.min(1, local / Math.max(1, shot.frames - 1)) };
  };
  /** Each shot's first, middle and last frame, in seconds: both sides of every cut are among them. */
  const checks = () => [...new Set(shots.flatMap((s, i) => [cuts[i], cuts[i] + (s.frames >> 1), cuts[i] + s.frames - 1]))].map((f) => Math.ceil(f / fps * 1000) / 1000);
  return { dur: n / fps, at, checks };
}

/**
 * Puts a three.js PerspectiveCamera where a shot says: `from`, `look`, `mm` (a full-frame lens, 36 mm on the screen's long
 * side), `roll` (radians), and `fit`, the metres that must stay in view across the screen at `look`. An upright phone sees
 * about half as wide as a film frame, so a lens too long to hold `fit` is widened until it does. `swing` ([yaw, pitch]) turns the
 * camera round `look`. Set camera.aspect on resize; the lens follows at the next draw.
 */
export function aim(camera, { from, look, mm = 35, roll = 0, fit = 0 }, [yaw, pitch] = [0, 0]) {
  const [x, y, z] = from.map((v, i) => v - look[i]), far = Math.hypot(x, y, z);
  const a = Math.atan2(x, z) + yaw, e = Math.max(-1.5, Math.min(1.5, Math.asin(y / far) + pitch));
  camera.position.set(look[0] + far * Math.cos(e) * Math.sin(a), look[1] + far * Math.sin(e), look[2] + far * Math.cos(e) * Math.cos(a));
  const tall = Math.max(18 / mm / Math.max(camera.aspect, 1), fit / 2 / far / camera.aspect);
  camera.fov = Math.atan(tall) * 360 / Math.PI;
  camera.updateProjectionMatrix();
  camera.lookAt(...look);
  camera.rotateZ(roll);
}

/** A finger (or the arrow keys) swings the camera, and it eases back to the shot when let go. Call the result each draw. */
export function hand(el, { yaw = 0.9, pitch = 0.35 } = {}) {
  const want = [0, 0], now = [0, 0], most = [yaw, pitch];
  let from = null, last = performance.now();
  const to = (x, y) => { want[0] = Math.max(-1, Math.min(1, x)) * yaw; want[1] = Math.max(-1, Math.min(1, y)) * pitch; };
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (from) to((from[0] - e.clientX) / 160, (e.clientY - from[1]) / 160); });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { from = null; to(0, 0); });
  // Arrows with Ctrl or Cmd, and any arrow while the page is only looked at (data-tf-stage), are tiffin's: they turn the page.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.documentElement.hasAttribute('data-tf-stage')) return;
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k) { to(...k); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { if (e.key.startsWith('Arrow')) to(0, 0); });
  return () => {
    const t = performance.now(), k = 1 - Math.exp(-(t - last) / 110); last = t;
    for (const i of [0, 1]) { now[i] += (want[i] - now[i]) * k; if (Math.abs(now[i]) < 1e-4 * most[i]) now[i] = 0; }
    return now;
  };
}

/**
 * The clock: draws every frame, so a held film still answers the hand, and starts over at the end unless `loop` is false.
 * It tells the app the time and obeys its hold, resume and seek. Someone who asked for less motion gets the film held on `rest`.
 */
export function play(dur, draw, { loop = true, rest = 0 } = {}) {
  let t = 0, held = matchMedia('(prefers-reduced-motion: reduce)').matches, last = performance.now();
  if (held) t = rest;
  addEventListener('tiffinhold', () => { held = true; });
  addEventListener('tiffinresume', (e) => { held = false; t = e.detail?.t ?? t; });
  addEventListener('tiffinseek', (e) => { t = Math.min(e.detail.t, dur); });
  requestAnimationFrame(function frame(now) {
    if (!held) t += Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (t >= dur && !held) t = loop ? t % dur : dur;
    draw(t);
    window.tiffinTime?.(t, dur);
    requestAnimationFrame(frame);
  });
}
