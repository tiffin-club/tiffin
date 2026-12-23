import { Vector3 } from 'three';

/** A shot: the eye taken for a few seconds. Two bars, no marks on the glass, and nothing can hurt meanwhile. */
const A = new Vector3(), B = new Vector3();
export const cine = { on: 0, t: 0, list: [], fov: 40, eye: new Vector3(), at: new Vector3() };
const bars = () => document.querySelector('#bars');
/** shots: [{ d: seconds, f(k, t) → [[x,y,z],[x,y,z],fov] , end }] one after another */
export function film(shots, done) {
  cine.list = shots;
  cine.done = done;
  cine.on = 1;
  cine.t = 0;
  bars().className = 'on';
  document.body.classList.add('film');
}
export function cut() {
  if (!cine.on) return;
  cine.on = 0;
  cine.list = [];
  bars().className = '';
  document.body.classList.remove('film');
  const f = cine.done;
  cine.done = null;
  if (f) f();
}
export function stepCine(dt) {
  if (!cine.on) return;
  cine.t += dt;
  const s = cine.list[0];
  if (s && cine.t >= s.d) {
    cine.t = 0;
    cine.list.shift();
    if (s.end) s.end();
  }
  if (!cine.list.length) cut();
}
/** puts the camera where the shot has it; true while there is one */
export function frameCine(cam) {
  const s = cine.on && cine.list[0];
  if (!s) return false;
  const [p, q, fov, roll] = s.f(Math.min(1, cine.t / s.d), cine.t);
  A.set(...p);
  B.set(...q);
  cam.position.copy(A);
  cam.up.set(0, 1, 0);
  cam.lookAt(B);
  if (roll) cam.rotateZ(roll);
  // held upright a phone sees less to the sides: open the lens so the subject still fits
  const f = cam.aspect < 1 ? Math.min(82, fov * 1.55) : fov;
  if (cam.fov !== f) {
    cam.fov = f;
    cam.updateProjectionMatrix();
  }
  cam.updateMatrixWorld();
  return true;
}
