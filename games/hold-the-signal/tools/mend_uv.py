"""A triangle whose place in the texture is smaller than a texel or two reads whatever lies beside it, often black.
Such chips are laid onto the texture of the nearest well-mapped triangle; those that glow stay as they are. python tools/mend_uv.py [--dry] <name>..."""
import gzip, json, struct, sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

dry = '--dry' in sys.argv
LEAST = 40  # texels an island needs
for name in [a for a in sys.argv[1:] if a != '--dry']:
    path = f'assets/{name}.bin'
    raw = open(path, 'rb').read()
    zipped = raw[:2] == b'\x1f\x8b'
    raw = bytearray(gzip.decompress(raw) if zipped else raw)
    n = struct.unpack('<I', raw[:4])[0]
    head = json.loads(raw[4:4 + n].decode().rstrip('\0 '))
    s = 4 + n
    orm = np.asarray(Image.open(f'assets/{name}_o.webp').convert('RGB'))
    size = orm.shape[0]
    for r in head['lods']:
        nv = r['nv']
        P = np.frombuffer(raw, '<u2', nv * 4, s + r['p']).reshape(-1, 4)[:, :3].astype(float)
        N = np.frombuffer(raw, 'i1', nv * 4, s + r['n']).reshape(-1, 4)[:, :3].astype(float)
        kind = '<f4' if r.get('uf') else '<u2'
        UV = np.frombuffer(raw, kind, nv * 2, s + r['u']).reshape(-1, 2).astype(float)
        k = 1 if r.get('uf') else 65535
        uv = UV / k * size
        part = np.frombuffer(raw, 'u1', nv * 4, s + r['s']).reshape(-1, 4)[:, 0] if 's' in r else np.zeros(nv)
        T = np.frombuffer(raw, '<u4' if r.get('i32') else '<u2', r['ni'], s + r['i']).reshape(-1, 3).astype(int)
        a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
        area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
        e, f = uv[T[:, 1]] - uv[T[:, 0]], uv[T[:, 2]] - uv[T[:, 0]]
        tex = np.abs(e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]) / 2
        # islands: triangles that share vertices
        g = coo_matrix((np.ones(len(T) * 2), (np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]])), (nv, nv))
        isle = connected_components(g, False)[1][T[:, 0]]
        isleTex = np.bincount(isle, tex)[isle]
        at = np.clip(uv, 0, size - 1).astype(int)
        lit = orm[at[:, 1], at[:, 0], 2][T].max(1)
        glow = np.zeros(isle.max() + 1); np.maximum.at(glow, isle, lit)
        bad = (isleTex < LEAST) & (area > 0) & (glow[isle] < 24)
        good = ~bad & (tex > 4) & (lit < 24)
        if not bad.any() or not good.any():
            print(name, len(T), 'nothing'); continue
        fn = np.cross(b - a, c - a) / np.maximum(area, 1e-9)[:, None]
        mid = (a + b + c) / 3
        gi = np.flatnonzero(good)
        span = np.ptp(P, 0).max()
        key = lambda i: np.c_[mid[i], fn[i] * span * .03, part[T[i, 0]] * span * 4]
        tree = cKDTree(key(gi))
        out = UV.copy()
        for q in np.unique(isle[bad]):
            t = np.flatnonzero(isle == q)
            big = t[np.argmax(area[t])]
            h = gi[tree.query(key([big]))[1][0]]
            A, B, C = a[h], b[h], c[h]
            E, F = B - A, C - A
            M = np.array([[E @ E, E @ F], [E @ F, F @ F]])
            v = np.unique(T[t])
            d = P[v] - mid[big]                       # the chip's own spread, laid from the middle of its neighbour
            w = np.linalg.solve(M + np.eye(2) * 1e-9, np.stack([d @ E, d @ F]))
            m = np.clip(w, -1.5, 1.5)
            u0 = UV[T[h]].mean(0)
            out[v] = u0 + m[0][:, None] * (UV[T[h, 1]] - UV[T[h, 0]]) + m[1][:, None] * (UV[T[h, 2]] - UV[T[h, 0]])
        print(name, len(T), 'chips', bad.sum(), 'share of surface %.4f' % (area[bad].sum() / area.sum()))
        out = np.clip(out, 0, k)
        raw[s + r['u']:s + r['u'] + nv * 2 * (4 if k == 1 else 2)] = out.astype(kind).tobytes()
    if not dry:
        open(path, 'wb').write(gzip.compress(bytes(raw), 9, mtime=0) if zipped else raw)
