"""rake.py in.bin out.bin: the small runner gives up its two sickles and its stub wings for a rake of three tines on each arm.
Works on the written mesh: the sickle is copied three times, thinned and fanned out from the wrist."""
import json, struct, sys
import numpy as np

raw = open(sys.argv[1], 'rb').read()
n = struct.unpack('<I', raw[:4])[0]
head, blob = json.loads(raw[4:4 + n]), raw[4 + n:]
size, mn, J = np.array(head['size']), np.array(head['min']), head['J']
unit = lambda v: v / np.linalg.norm(v)


def turn(axis, a):
    x, y, z = unit(axis)
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


sets = []
for lod in head['lods']:
    nv, ni = lod['nv'], lod['ni']
    get = lambda k, t, w, c: np.frombuffer(blob, t, c * w, lod[k]).reshape(c, w)
    P = get('p', 'u2', 4, nv)[:, :3] / 65535 * size + mn
    N, U, S = get('n', 'i1', 4, nv), get('u', 'f4' if lod.get('uf') else 'u2', 2, nv), get('s', 'u1', 4, nv)
    I = np.frombuffer(blob, 'u4' if lod['i32'] else 'u2', ni, lod['i']).reshape(-1, 3).astype(np.int64)
    b = S[I[:, 0], 0]
    parts = [(P, N, U, S, I[~np.isin(b, (13, 16, 17, 18))])]
    for bone, arm in ((13, 'SL'), (16, 'SR')):
        t = I[b == bone]
        v, inv = np.unique(t, return_inverse=True)
        t = inv.reshape(-1, 3)
        root, tip = np.array(J[arm][2]), np.array(J[arm][3])
        d = unit(tip - root)
        fan = np.cross(d, [1, 0, 0])
        for a, long, thin in ((-.46, .74, .50), (0, .98, .58), (.46, .74, .50)):
            R = turn(fan, a)
            r = P[v] - root
            along = (r @ d)[:, None] * d
            q = (along * long + (r - along) * thin) @ R.T + root
            m = np.zeros((len(v), 4), 'i1')
            m[:, :3] = np.clip(np.round(N[v][:, :3].astype(float) @ R.T), -127, 127)
            parts.append((q, m, U[v], S[v], t))
    at, idx = 0, []
    for p in parts:
        idx.append(p[4] + at)
        at += len(p[0])
    P, N, U, S = (np.concatenate([p[k] for p in parts]) for k in range(4))
    I = np.concatenate(idx)
    used, inv = np.unique(I, return_inverse=True)
    sets.append((P[used], N[used], U[used], S[used], inv.reshape(-1, 3), lod.get('uf', 0)))
mn = sets[0][0].min(0) - .002
size = sets[0][0].max(0) + .002 - mn
out, lods = b'', []
for P, N, U, S, I, uf in sets:
    p = np.full((len(P), 4), 65535, 'u2')
    p[:, :3] = np.clip((P - mn) / size * 65535 + .5, 0, 65535)
    l = dict(nv=len(P), ni=int(I.size), i32=int(len(P) > 65535), uf=uf)
    for k, a in (('p', p), ('n', N), ('u', U), ('s', S), ('i', I.reshape(-1).astype('u4' if l['i32'] else 'u2'))):
        out += b'\0' * (-len(out) % 4)
        l[k] = len(out)
        out += a.tobytes()
    lods.append(l)
head.update(size=[round(float(x), 5) for x in size], min=[round(float(x), 5) for x in mn], lods=lods)
h = json.dumps(head, separators=(',', ':')).encode()
h += b' ' * (-(4 + len(h)) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<I', len(h)) + h + out)
print('RAKE', [l['ni'] // 3 for l in lods], len(h) + len(out))
