import { Matrix4, Quaternion, Vector3 } from 'three';

const V = (a) => new Vector3(...a), A = new Vector3(), B = new Vector3(), K = new Vector3(), D = new Vector3(), P = new Vector3(), Q = new Quaternion(), M = new Matrix4();
/** the matrix that lays a part made from `a` to `b` along `x` to `y` */
export function lay(out, a, b, x, y) {
  Q.setFromUnitVectors(D.subVectors(b, a).normalize(), P.subVectors(y, x).normalize());
  return out.makeRotationFromQuaternion(Q).setPosition(x).multiply(M.makeTranslation(-a.x, -a.y, -a.z));
}
/** where the knee goes: `h` to `f`, thigh and shin of given length, bent toward `pole` */
export function knee(out, h, f, l1, l2, pole) {
  D.subVectors(f, h);
  let d = Math.min(D.length(), (l1 + l2) * 0.998);
  d = Math.max(d, Math.abs(l1 - l2) + 0.02);
  D.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  P.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
  return out.copy(h).addScaledVector(D, x).addScaledVector(P, y);
}
/**
 * Feet that stay where they are put. Each has a place under the body it wants to be; when the body has left it
 * behind it is lifted, carried ahead and set down, and the one across from it waits its turn.
 */
export class Gait {
  constructor(rest, { stride = 0.9, lift = 0.5, time = 0.24, land = null } = {}) {
    this.rest = rest.map(V);
    Object.assign(this, { stride, lift, time, land });
    this.f = rest.map(() => ({ p: new Vector3(), a: new Vector3(), b: new Vector3(), t: -1 }));
    this.set = false;
  }
  want(out, i, b, g, lead = 0) {
    const r = this.rest[i], s = Math.sin(b.yaw), c = Math.cos(b.yaw);
    out.set(b.x + r.x * c + r.z * s + b.vx * lead, 0, b.z - r.x * s + r.z * c + b.vz * lead);
    out.y = g(out.x, out.z) + r.y;
    return out;
  }
  /** b: {x, z, yaw, vx, vz}; g: ground height */
  update(dt, b, g) {
    const n = this.f.length;
    if (!this.set) {
      this.set = true;
      this.f.forEach((f, i) => this.want(f.p, i, b, g));
    }
    const sp = Math.hypot(b.vx, b.vz), T = this.time / (1 + sp * 0.07);
    for (let i = 0; i < n; i++) {
      const f = this.f[i];
      if (f.t >= 0) {
        f.t += dt / T;
        this.want(f.b, i, b, g, T * 1.1);
        const t = Math.min(1, f.t), s = t * t * (3 - 2 * t);
        f.p.lerpVectors(f.a, f.b, s);
        f.p.y += Math.sin(t * Math.PI) * this.lift;
        if (f.t >= 1) {
          f.t = -1;
          if (this.land) this.land(f.p, i);
        }
        continue;
      }
      this.want(A, i, b, g);
      const d = Math.hypot(A.x - f.p.x, A.z - f.p.z), mate = this.f[(i ^ 1) % n], over = this.f[i ^ 2];
      if (d > this.stride * 3.2) f.p.copy(A);
      else if (d > (sp < 0.4 ? this.stride * 0.45 : this.stride) && mate.t < 0 && !(over && over.t >= 0 && over.t < 0.35)) {
        f.a.copy(f.p);
        f.t = 0;
      }
    }
  }
}
/** thigh, shin and foot matrices, in the space `inv` takes the world to */
export class Leg {
  constructor(h, k, f, toe) {
    [this.h, this.k, this.f, this.toe] = [h, k, f, toe].map(V);
    this.l1 = this.h.distanceTo(this.k);
    this.l2 = this.k.distanceTo(this.f);
    this.pole = new Vector3().subVectors(this.k, this.h).addScaledVector(new Vector3().subVectors(this.f, this.h).normalize(), -0.3);
    this.off = new Vector3().subVectors(this.f, this.toe);
  }
  solve(out, i, hipM, inv, foot, flat = 1) {
    A.copy(this.h).applyMatrix4(hipM);
    B.copy(foot).applyMatrix4(inv);
    knee(K, A, B, this.l1, this.l2, this.pole);
    const k = K.clone(), a = A.clone(), b = B.clone();
    lay(out[i], this.h, this.k, a, k);
    lay(out[i + 1], this.k, this.f, k, b);
    if (flat) out[i + 2].makeTranslation(b.x - this.f.x, b.y - this.f.y, b.z - this.f.z);
    return k;
  }
}
