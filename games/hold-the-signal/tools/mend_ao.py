"""Where two moving plates touch in the bind pose the occlusion bakes to nothing, and shows as a black rag once they part.
On a surface that is mostly open such holes take the value around them. python tools/mend_ao.py <name>..."""
import json, struct, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

for name in sys.argv[1:]:
    raw = open(f'assets/{name}.bin', 'rb').read()
    n = struct.unpack('<I', raw[:4])[0]
    r = json.loads(raw[4:4 + n].decode().rstrip('\0 '))['lods'][0]
    s, nv = 4 + n, r['nv']
    path = f'assets/{name}_o.webp'
    o = np.asarray(Image.open(path).convert('RGB')).copy()
    z = o.shape[0]
    uv = np.frombuffer(raw, '<f4' if r.get('uf') else '<u2', nv * 2, s + r['u']).reshape(-1, 2) / (1 if r.get('uf') else 65535) * z
    T = np.frombuffer(raw, '<u4' if r.get('i32') else '<u2', r['ni'], s + r['i']).reshape(-1, 3).astype(int)
    isle = connected_components(coo_matrix((np.ones(len(T) * 2), (np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]])), (nv, nv)), False)[1][T[:, 0]]
    ao, got = o[..., 0].astype(float), 0
    for q in np.unique(isle):
        t = T[isle == q]
        a, b = np.floor(uv[t].reshape(-1, 2).min(0)).astype(int) - 2, np.ceil(uv[t].reshape(-1, 2).max(0)).astype(int) + 2
        a, b = a.clip(0, z), b.clip(0, z)
        w, h = b - a
        if w * h < 400:
            continue
        im = Image.new('L', (int(w), int(h)))
        d = ImageDraw.Draw(im)
        for k in t:
            d.polygon([tuple(x) for x in (uv[k] - a)], fill=1, outline=1)
        on = np.asarray(im) > 0
        A = ao[a[1]:b[1], a[0]:b[0]]
        dark = on & (A < 40)
        if not dark.any() or dark.sum() > on.sum() * .45:
            continue
        near = distance_transform_edt(~(on & (A > 90)), return_distances=False, return_indices=True)
        fill = gaussian_filter(A[near[0], near[1]], 3)
        soft = gaussian_filter(dark.astype(float), 1.5).clip(0, 1)
        soft[dark] = 1
        A[on] = (A * (1 - soft) + fill * soft)[on]
        got += int(dark.sum())
    o[..., 0] = ao.clip(0, 255)
    Image.fromarray(o).save(path, quality=88, method=6)
    print(name, 'filled %.4f of the texture' % (got / z / z))
