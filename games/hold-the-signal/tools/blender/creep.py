"""The floor the hive lays: one tile of wet flesh, 4 m a side, that repeats without a seam. Written from noise alone.
creep.py <dir>  ->  creep_c.webp (colour; alpha the veins that carry the beat), creep_n.webp (normal x, normal y, roughness)"""
import sys
import numpy as np
from PIL import Image

N = 1024
rng = np.random.default_rng(5)
yy, xx = np.mgrid[0:N, 0:N] / N


def fnoise(lo, hi, p):
    """noise with only the waves between lo and hi to a tile: it wraps by itself"""
    f = np.fft.fftfreq(N, 1 / N)
    r = np.hypot(*np.meshgrid(f, f))
    a = np.where((r >= lo) & (r <= hi), 1 / np.maximum(r, 1) ** p, 0)
    v = np.fft.ifft2(a * np.exp(2j * np.pi * rng.random((N, N)))).real
    return (v - v.mean()) / v.std()


def worley(n, wx=0, wy=0, jitter=.9):
    """distance to the nearest and the second nearest of n x n wandering points, wrapped"""
    P = (np.stack(np.meshgrid(np.arange(n), np.arange(n), indexing='ij'), -1) + .5 + (rng.random((n, n, 2)) - .5) * jitter)
    x, y = (xx * n + wx * n) % n, (yy * n + wy * n) % n
    ix, iy = x.astype(int), y.astype(int)
    a = np.full((N, N), 9.)
    b = a.copy()
    for dx in range(-2, 3):
        for dy in range(-2, 3):
            i, j = ix + dx, iy + dy
            q = P[i % n, j % n]
            d = np.hypot(q[..., 0] + (i // n) * n - x, q[..., 1] + (j // n) * n - y)
            b = np.minimum(b, np.maximum(a, d))
            a = np.minimum(a, d)
    return a, b


sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
wx, wy = fnoise(1, 9, 1.6) * .030, fnoise(1, 9, 1.6) * .030
fx, fy = fnoise(8, 60, 1.4) * .0045, fnoise(8, 60, 1.4) * .0045
a, b = worley(5, wx + fx, wy + fy)
lobe = sm(0, .55, b - a)                                  # pillows with creases between
a2, b2 = worley(13, wx * 1.4 + fx, wy * 1.4 + fy)
small = sm(0, .5, b2 - a2)
a3, b3 = worley(3, wx * 2.2 + fx * 1.6, wy * 2.2 + fy * 1.6)
cord = np.exp(-((b3 - a3) / (.050 + .030 * np.clip(fnoise(1, 5, 1.2), -1, 1))) ** 2)   # the few thick veins
a4, b4 = worley(9, wx * 2.4 + fx * 2, wy * 2.4 + fy * 2)
thin = np.exp(-((b4 - a4) / .055) ** 2) * sm(-.3, .9, fnoise(1, 6, 1.2))
a5, _ = worley(46, fx * 2, fy * 2)
pore = 1 - sm(.12, .30, a5)
pore *= sm(.2, 1.2, fnoise(2, 10, 1.3))
wr = fnoise(20, 200, 1.0)
h = lobe * .62 + small * .20 + cord * .62 + thin * .24 - pore * .16 + wr * .030 + fnoise(1, 6, 1.6) * .16
h = h - h.min()
S = 26
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * S
gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * S
gx, gy = (gx * .7 + (np.roll(gx, 1, 0) + np.roll(gx, -1, 0)) * .15), (gy * .7 + (np.roll(gy, 1, 1) + np.roll(gy, -1, 1)) * .15)
l = np.sqrt(gx * gx + gy * gy + 1)
crease = 1 - sm(.0, .42, lobe) * sm(-.1, .5, small)
mix = lambda p, q, t: p + (q - p) * t[..., None]
c = mix(np.array([.105, .036, .030]), np.array([.235, .088, .068]), np.clip(lobe * .55 + small * .25 + fnoise(1, 8, 1.3) * .12, 0, 1))
c = mix(c, np.array([.300, .120, .090]), np.clip(thin * .55, 0, 1))
c = mix(c, np.array([.150, .040, .052]), np.clip(cord * .75, 0, 1))
c = mix(c, np.array([.030, .010, .010]), np.clip(crease * .85 + pore * .7, 0, 1))
c *= (1 + .10 * wr)[..., None]
rough = np.clip(.40 - .10 * lobe + .20 * crease + .10 * fnoise(3, 30, 1.2) + .12 * pore, .16, .9)
srgb = np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - .055)
to8 = lambda v: np.clip(v * 255 + .5, 0, 255).astype(np.uint8)
d = sys.argv[1]
Image.fromarray(np.dstack([to8(srgb), to8(np.clip(cord + thin * .45, 0, 1))])).save(d + '/creep_c.webp', quality=84, method=6)
Image.fromarray(np.dstack([to8(gx / l * -.5 + .5), to8(gy / l * -.5 + .5), to8(rough)])).save(d + '/creep_n.webp', quality=88, method=6)
