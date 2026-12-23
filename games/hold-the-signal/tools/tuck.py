"""Draws the suit in under its plates and ties it to the bone of the plate above, so that a raised arm does not push cloth through.
The suit is the one welded surface that runs over most bones; what no light reached in the bake lies under a plate.
python tools/tuck.py <name> <occlusion as baked.webp> [metres]"""
import json, struct, sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

name, occ = sys.argv[1:3]
deep = float(sys.argv[3]) if len(sys.argv) > 3 else 0.03
raw = bytearray(open(f'assets/{name}.bin', 'rb').read())
n = struct.unpack('<I', raw[:4])[0]
H = json.loads(raw[4:4 + n].decode().rstrip('\0 '))
s, size = 4 + n, np.array(H['size'])
ao = np.asarray(Image.open(occ).convert('RGB'))[..., 0].astype(float)
for r in H['lods']:
    nv = r['nv']
    P = np.frombuffer(raw, '<u2', nv * 4, s + r['p']).reshape(-1, 4).copy()
    N = np.frombuffer(raw, 'i1', nv * 4, s + r['n']).reshape(-1, 4)[:, :3] / 127
    uv = np.frombuffer(raw, '<u2', nv * 2, s + r['u']).reshape(-1, 2) / 65535 * (ao.shape[0] - 1)
    skin = np.frombuffer(raw, 'u1', nv * 4, s + r['s']).reshape(-1, 4).copy()
    bone = skin[:, 0].copy()
    T = np.frombuffer(raw, '<u4' if r.get('i32') else '<u2', r['ni'], s + r['i']).reshape(-1, 3).astype(int)
    _, w = np.unique(P[:, :3], axis=0, return_inverse=True)
    w = w.ravel()
    k = w.max() + 1
    t = w[T]
    comp = connected_components(coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (k, k)), False)[1][w]
    suit = [c for c in np.unique(comp) if len(np.unique(bone[(comp == c) & (bone < 13)])) >= 5]
    own = np.isin(comp, suit)
    lit = np.bincount(w, ao[uv[:, 1].astype(int), uv[:, 0].astype(int)], k) / np.bincount(w, minlength=k)
    m = np.stack([np.bincount(w, N[:, i], k) for i in range(3)], 1)
    m /= np.maximum(np.linalg.norm(m, axis=1), 1e-6)[:, None]
    at = np.zeros((k, 3))
    at[w] = P[:, :3] / 65535 * size + np.array(H['min'])
    near = np.min([np.linalg.norm(at - np.array((x, 1.74, 0)), axis=1) for x in (-.235, .235)], 0)
    # a shoulder swings furthest under its cap
    q = (np.clip((40 - lit) / 30, 0, 1) * (deep + .05 * np.clip((.26 - near) / .12, 0, 1)))[:, None]
    d = (-m * q)[w] * own[:, None]
    plate = np.flatnonzero(~own & (bone < 13))
    under = np.flatnonzero(own & (lit[w] < 24))
    x = P[:, :3] / 65535 * size
    b = bone[plate[cKDTree(x[plate]).query(x[under])[1]]]
    skin[under, 0], skin[under, 1], skin[under, 2] = b, b, 0
    raw[s + r['s']:s + r['s'] + nv * 4] = skin.tobytes()
    P[:, :3] = np.clip(P[:, :3] + d / size * 65535 + .5, 0, 65535).astype(np.uint16)
    # the breastplate runs on under the shoulder caps: it ends where they begin
    x = P[:, 0] / 65535 * size[0] + H['min'][0]
    y = P[:, 1] / 65535 * size[1] + H['min'][1]
    m = ~own & (bone == 1) & (y > 1.38) & (y < 1.92) & (np.abs(x) > .205)
    P[m, 0] = np.round((np.sign(x[m]) * .205 - H['min'][0]) / size[0] * 65535).astype(np.uint16)
    raw[s + r['p']:s + r['p'] + nv * 8] = P.tobytes()
    print(name, 'suit', len(suit), own.sum(), 'of', nv, 'drawn in', int((np.linalg.norm(d, axis=1) > .005).sum()))
open(f'assets/{name}.bin', 'wb').write(raw)
