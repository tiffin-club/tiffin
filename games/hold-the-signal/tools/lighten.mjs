// node tools/lighten.mjs <in.bin> <out.bin> <triangles> <meshoptimizer dir> : fewer triangles in a model's first level, outline and seams kept.
import fs from 'fs';
import path from 'path';
const [from, to, tris, lib] = process.argv.slice(2);
const { MeshoptSimplifier: M } = await import(path.resolve(lib, 'meshopt_simplifier.js'));
await M.ready;
const b = fs.readFileSync(from), t = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), n = new DataView(t).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(t, 4, n))), s = 4 + n;
const l = h.lods[0], P = new Uint16Array(t, s + l.p, l.nv * 4), N = new Int8Array(t, s + l.n, l.nv * 4), U = new Uint16Array(t, s + l.u, l.nv * 2), S = new Uint8Array(t, s + l.s, l.nv * 4);
const idx = Uint32Array.from(new (l.i32 ? Uint32Array : Uint16Array)(t, s + l.i, l.ni)), pos = new Float32Array(l.nv * 3), at = new Float32Array(l.nv * 5);
for (let i = 0; i < l.nv; i++) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = (P[i * 4 + k] / 65535) * h.size[k]; at[i * 5 + k] = N[i * 4 + k] / 127; if (k < 2) at[i * 5 + 3 + k] = U[i * 2 + k] / 65535; }
const [out, err] = M.simplifyWithAttributes(idx, pos, 3, at, 5, [0.5, 0.5, 0.5, 1, 1], null, tris * 3, 0.01, []);
// only the corners still used, in the order the triangles ask for them
const map = new Map(), ix = Array.from(out, (v) => map.get(v) ?? (map.set(v, map.size), map.size - 1)), keep = [...map.keys()], nv = keep.length;
const pick = (A, c) => { const o = new A.constructor(nv * c); keep.forEach((v, i) => { for (let k = 0; k < c; k++) o[i * c + k] = A[v * c + k]; }); return o; };
const parts = [], put = (a) => { const o = parts.reduce((q, x) => q + x.length, 0), u = Buffer.from(a.buffer, a.byteOffset, a.byteLength); parts.push(u, Buffer.alloc((4 - (u.length % 4)) % 4)); return o; };
const lods = [{ ...l, nv, ni: ix.length, i32: nv > 65535 ? 1 : 0, p: put(pick(P, 4)), n: put(pick(N, 4)), u: put(pick(U, 2)), s: put(pick(S, 4)), i: put(nv > 65535 ? Uint32Array.from(ix) : Uint16Array.from(ix)) }];
for (const q of h.lods.slice(1)) lods.push({ ...q, p: put(new Uint8Array(t, s + q.p, q.nv * 8)), n: put(new Uint8Array(t, s + q.n, q.nv * 4)), u: put(new Uint8Array(t, s + q.u, q.nv * 4)), s: put(new Uint8Array(t, s + q.s, q.nv * 4)), i: put(new Uint8Array(t, s + q.i, q.ni * (q.i32 ? 4 : 2))) });
let head = JSON.stringify({ ...h, lods }); while ((4 + Buffer.byteLength(head)) % 4) head += ' ';
const len = Buffer.alloc(4); len.writeUInt32LE(Buffer.byteLength(head));
fs.writeFileSync(to, Buffer.concat([len, Buffer.from(head), ...parts]));
console.log(l.ni / 3, '->', ix.length / 3, 'triangles,', l.nv, '->', nv, 'corners, error', err.toFixed(5));
