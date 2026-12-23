"""apart.py <file.bin> <bone> [bone ...]: no triangle shared between these bones and the rest.
Thinning a mesh welds a part that can be hidden to the body beside it, and hiding it then drags a sliver
of the body along. Each shared triangle goes whole to the side that owns most of it, with vertices of its own."""
import json, struct, sys
import numpy as np

path, kit = sys.argv[1], [int(x) for x in sys.argv[2:]]
raw = open(path, 'rb').read()
n = struct.unpack('<I', raw[:4])[0]
head, blob = json.loads(raw[4:4 + n]), raw[4 + n:]
out, cut = b'', []
for lod in head['lods']:
    nv, ni = lod['nv'], lod['ni']
    uv = 'f4' if lod.get('uf') else 'u2'
    get = lambda k, t, w, c: np.frombuffer(blob, t, c * w, lod[k]).reshape(c, w)
    P, N, U, S = get('p', 'u2', 4, nv), get('n', 'i1', 4, nv), get('u', uv, 2, nv), get('s', 'u1', 4, nv)
    I = np.frombuffer(blob, 'u4' if lod['i32'] else 'u2', ni, lod['i']).reshape(-1, 3).astype(np.int64).copy()
    group = np.where(np.isin(S[:, 0], kit), S[:, 0].astype(int), -1)
    g = group[I]
    mixed = np.flatnonzero((g[:, 0] != g[:, 1]) | (g[:, 1] != g[:, 2]))
    made, keep = {}, list(range(nv))
    skin = list(S)
    for t in mixed:
        a = list(g[t])
        own = max(a, key=a.count)
        donor = I[t][a.index(own)]
        for k in range(3):
            if a[k] == own: continue
            key = (int(I[t][k]), own)
            if key not in made:
                made[key] = len(keep)
                keep.append(int(I[t][k]))
                skin.append(S[donor])
            I[t][k] = made[key]
    P, N, U, S = P[keep], N[keep], U[keep], np.array(skin, 'u1')
    cut.append(len(mixed))
    lod['nv'], lod['i32'] = len(keep), int(len(keep) > 65535)
    for k, v in (('p', P), ('n', N), ('u', U), ('s', S), ('i', I.reshape(-1).astype('u4' if lod['i32'] else 'u2'))):
        out += b'\0' * (-len(out) % 4)
        lod[k] = len(out)
        out += v.tobytes()
h = json.dumps(head, separators=(',', ':')).encode()
h += b' ' * (-(4 + len(h)) % 4)
open(path, 'wb').write(struct.pack('<I', len(h)) + h + out)
print('APART', path, cut)
