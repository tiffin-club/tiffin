"""The carbine Rin carries, held by two gloved hands. Bones: 0 gun, 1 left hand on the handguard, 2 right hand on the grip, 3 left hand round the needle."""
from kit import *
from paints import *

MUZZLE = (0, 0.875, 0.045)


def carbine(bone=0, detail=True):
    st, po, pa, oc, ru = steel(), poly(), paint(), ochre(), rubber()
    b = bone
    first = len(PARTS)
    # receiver: upper and lower, slab sided with a waist
    loft(po, [(-0.13, ring(20, 0.019, 0.040, 0, 0.035, 5)), (-0.10, ring(20, 0.024, 0.047, 0, 0.034, 5)), (0.05, ring(20, 0.0255, 0.049, 0, 0.034, 5)), (0.20, ring(20, 0.0255, 0.047, 0, 0.036, 5)), (0.29, ring(20, 0.023, 0.040, 0, 0.042, 5))], b, bev=0.0025)
    box(st, (0.043, 0.36, 0.030), (0, 0.11, 0.079), bone=b, bev=0.007, taper=(0.72, 0.98))
    box(st, (0.012, 0.115, 0.026), (0.0235, 0.135, 0.052), bone=b, bev=0.003)  # port frame, right
    box(po, (0.004, 0.092, 0.015), (0.0295, 0.135, 0.053), bone=b, bev=0.001)
    # left side: bolt catch, selector, maker's plate, screws
    box(st, (0.006, 0.05, 0.012), (-0.027, 0.075, 0.050), bone=b, bev=0.002)
    cyl(st, 0.010, 0.010, (-0.027, -0.035, 0.020), X, b, bev=0.002)
    box(st, (0.005, 0.030, 0.007), (-0.032, -0.024, 0.020), (0.35, 0, 0), b, bev=0.0015)
    box(bone_white(), (0.0015, 0.052, 0.014), (-0.0258, 0.175, 0.022), bone=b, bev=0.0004)
    for y, z in ((-0.085, 0.055), (-0.085, 0.01), (0.255, 0.062), (0.255, 0.022), (0.12, 0.0)):
        cyl(st, 0.0045, 0.054, (0, y, z), X, b, seg=10, bev=0.001)
    box(po, (0.013, 0.31, 0.022), (0, 0.43, 0.086), bone=b, bev=0.003)
    # rail and its teeth
    box(st, (0.021, 0.60, 0.007), (0, 0.24, 0.0975), bone=b, bev=0.0015)
    for i in range(30 if detail else 12):
        box(st, (0.023, 0.0095, 0.0055), (0, -0.045 + i * 0.0195 * (1 if detail else 2.5), 0.1035), bone=b, bev=0.001, seg=1)
    # handguard, eight sided, slotted, open to the barrel
    for y0, y1 in ((0.295, 0.352), (0.366, 0.423), (0.437, 0.494), (0.508, 0.565)):
        loft(pa, [(y0, ring(16, 0.0275, 0.032, 0, 0.045, 3.2)), (y1, ring(16, 0.0265, 0.031, 0, 0.045, 3.2))], b, bev=0.003)
    loft(po, [(0.29, ring(16, 0.022, 0.026, 0, 0.045, 3)), (0.57, ring(16, 0.021, 0.025, 0, 0.045, 3))], b)
    loft(st, [(0.565, ring(16, 0.024, 0.028, 0, 0.045, 3)), (0.60, ring(16, 0.017, 0.019, 0, 0.045, 2.4))], b, bev=0.002)
    for s in (-1, 1):
        for i in range(4):
            box(po, (0.003, 0.034, 0.008), (s * 0.0278, 0.323 + i * 0.071, 0.045), bone=b, bev=0.001)
    # barrel, gas block, brake with three slots
    cyl(st, 0.0098, 0.22, (0, 0.69, 0.045), Y, b, seg=20, bev=0.001)
    box(st, (0.024, 0.032, 0.036), (0, 0.655, 0.055), bone=b, bev=0.004)
    cyl(st, 0.0055, 0.12, (0, 0.62, 0.072), Y, b, seg=12, bev=0.001)
    cyl(st, 0.0165, 0.018, (0, 0.785, 0.045), Y, b, seg=20, bev=0.002)
    for i in range(4):
        cyl(st, 0.0165, 0.0125, (0, 0.803 + i * 0.0205, 0.045), Y, b, seg=20, bev=0.002)
    cyl(st, 0.0115, 0.08, (0, 0.83, 0.045), Y, b, seg=16, bev=0.0)
    cyl(st, 0.0150, 0.007, (0, 0.8715, 0.045), Y, b, seg=20, bev=0.001, hollow=0.0065)
    # magazine, curved, with a window
    loft(po, [(-0.03, ring(16, 0.0165, 0.034, 0, 0.115, 6)), (-0.10, ring(16, 0.0165, 0.034, 0, 0.123, 6)), (-0.17, ring(16, 0.0165, 0.034, 0, 0.139, 6)), (-0.186, ring(16, 0.0185, 0.037, 0, 0.142, 6))], b, bev=0.002, axis='z')
    for s in (-1, 1):
        box(lamp((1.0, 0.55, 0.2), 0.35, 'round'), (0.002, 0.007, 0.075), (s * 0.0166, 0.135, -0.105), (0.18, 0, 0), b, bev=0.0005)
        for k in (-0.019, 0.017):
            box(po, (0.003, 0.006, 0.105), (s * 0.0168, 0.125 + k, -0.10), (0.16, 0, 0), b, bev=0.001)
    box(po, (0.040, 0.095, 0.034), (0, 0.115, -0.012), bone=b, bev=0.006)
    # grip and guard
    loft(ru, [(0.002, ring(16, 0.0155, 0.027, 0, -0.052, 3)), (-0.05, ring(16, 0.0165, 0.024, 0, -0.068, 3)), (-0.10, ring(16, 0.016, 0.025, 0, -0.086, 3)), (-0.112, ring(16, 0.0175, 0.028, 0, -0.09, 3))], b, bev=0.002, axis='z')
    tube(po, [(0, -0.026, -0.006), (0, -0.018, -0.044), (0, 0.03, -0.048), (0, 0.066, -0.030)], 0.0038, b)
    tube(st, [(0, 0.012, -0.006), (0, 0.016, -0.02), (0, 0.006, -0.036)], 0.0032, b)
    # stock: a tube, a cheek riser, a pad
    cyl(st, 0.0145, 0.17, (0, -0.19, 0.050), Y, b, bev=0.002)
    loft(pa, [(-0.19, ring(16, 0.018, 0.024, 0, 0.058, 4)), (-0.33, ring(16, 0.020, 0.030, 0, 0.056, 4))], b, bev=0.004)
    prism(po, [(-0.33, 0.082), (-0.375, 0.084), (-0.375, -0.062), (-0.345, -0.062), (-0.21, 0.018), (-0.21, 0.040)], 0.030, b, bev=0.005)
    box(ru, (0.036, 0.024, 0.155), (0, -0.387, 0.012), bone=b, bev=0.008)
    cyl(st, 0.007, 0.05, (0, -0.235, 0.002), X, b, seg=12, bev=0.001)
    # scope: a slim tube between two rings, turrets, a hood
    z = 0.150
    cyl(st, 0.0150, 0.21, (0, 0.085, z), Y, b, bev=0.001)
    loft(po, [(0.165, ring(24, 0.0155, None, 0, z)), (0.195, ring(24, 0.0245, None, 0, z)), (0.265, ring(24, 0.0255, None, 0, z))], b, bev=0.0015)
    cyl(po, 0.0265, 0.012, (0, 0.268, z), Y, b, seg=28, bev=0.002, hollow=0.003)
    cyl(glass(), 0.0225, 0.002, (0, 0.262, z), Y, b, seg=24, bev=0)
    loft(po, [(0.0, ring(24, 0.0155, None, 0, z)), (-0.02, ring(24, 0.0195, None, 0, z)), (-0.058, ring(24, 0.0205, None, 0, z))], b, bev=0.0015)
    cyl(ru, 0.0225, 0.014, (0, -0.058, z), Y, b, seg=28, bev=0.003, hollow=0.003)
    cyl(glass(), 0.0185, 0.002, (0, -0.0585, z), Y, b, seg=24, bev=0)
    box(st, (0.031, 0.040, 0.031), (0, 0.085, z), bone=b, bev=0.004)
    for loc, rot in (((0, 0.085, z + 0.021), (0, 0, 0)), ((0.021, 0.085, z), X), ((-0.021, 0.085, z), X)):
        cyl(po, 0.0112, 0.018, loc, rot, b, seg=22, bev=0.002)
        cyl(oc, 0.0116, 0.0025, loc, rot, b, seg=22, bev=0.0005)
    for y in (0.035, 0.145):
        loft(st, [(y - 0.009, ring(20, 0.0195, None, 0, z)), (y + 0.009, ring(20, 0.0195, None, 0, z))], b, bev=0.0015)
        box(st, (0.024, 0.018, 0.034), (0, y, 0.119), bone=b, bev=0.003)
        cyl(st, 0.0042, 0.048, (0, y, 0.112), X, b, seg=8, bev=0.001)
    # light and pointer box on the left, its cable
    box(po, (0.020, 0.062, 0.024), (-0.034, 0.445, 0.070), bone=b, bev=0.004)
    cyl(glass(), 0.0072, 0.003, (-0.034, 0.477, 0.070), Y, b, seg=14, bev=0)
    box(oc, (0.0012, 0.020, 0.006), (-0.0445, 0.440, 0.074), bone=b, bev=0.0003)
    tube(ru, [(-0.036, 0.414, 0.070), (-0.040, 0.36, 0.062), (-0.034, 0.30, 0.080), (-0.024, 0.24, 0.088)], 0.0026, b)
    # folded front sight, sling loop, angled foregrip stop
    box(st, (0.018, 0.034, 0.010), (0, 0.545, 0.111), bone=b, bev=0.002)
    tube(st, [(-0.022, -0.125, 0.045), (-0.036, -0.13, 0.045), (-0.036, -0.15, 0.045), (-0.022, -0.155, 0.045)], 0.0024, b)
    box(po, (0.024, 0.05, 0.022), (0, 0.41, 0.004), (0.35, 0, 0), b, bev=0.005)
    return PARTS[first:]


def hand(side, curl, wrist, palm, knuckles, thumb, bone, spread=0.021):
    """a glove grown round finger curves. knuckles: where the row starts and along which way it runs; curl: points one finger passes, relative to its knuckle"""
    gl = glove()
    V = Vector
    P = []
    k0, run = V(knuckles[0]), V(knuckles[1]).normalized()
    lens = (0.94, 1.0, 0.96, 0.80)
    for i in range(4):
        base = k0 + run * (i * spread)
        pts = [base + V(c) * lens[i] for c in curl]
        r = (0.0118, 0.0122, 0.0118, 0.0104)[i]
        P.append(tube(gl, [V(palm).lerp(base, 0.55), base, *pts], r, bone, 14, 2, lambda t: 1.12 - 0.3 * t))
        for a in pts:
            P.append(cyl(gl, r * 0.9, r, a, (0, 0, 0), bone, seg=10, bev=0.003))
    P.append(tube(gl, thumb, 0.0135, bone, 14, 2, lambda t: 1.2 - 0.32 * t))
    m, k = V(palm), k0 + run * (1.5 * spread)
    P.append(tube(gl, [V(wrist), V(wrist).lerp(m, 0.6), m, m.lerp(k, 0.8)], 0.030, bone, 16, 2, lambda t: 0.86 + 0.18 * math.sin(t * 3.1)))
    for f in (0.3, 0.7):
        a = k0 + run * (spread * 3 * f)
        P.append(tube(gl, [m, a], 0.0185, bone, 12, 0))
    h = fuse(P, 0.0026, 5)
    rough(h, 0.0011, 60, 3)
    h['bone'] = bone
    # a hard shell over the back of the hand and each knuckle
    pa, st = paint(), strap()
    back = (k0 + run * (1.5 * spread) - m).normalized()
    return h, m, back


def forearm(a, b, bone, twist=0.0):
    """sleeve and shell from the wrist a to the elbow b"""
    A, B = Vector(a), Vector(b)
    d = B - A
    L = d.length
    q = d.to_track_quat('Y', 'Z').to_euler()
    q.rotate_axis('Y', twist)
    cl, pa, po, st = cloth(), paint(), poly(), strap()
    n = 22
    secs = []
    for i in range(n):
        t = i / (n - 1)
        r = 0.031 + 0.021 * math.sin(min(1, t * 1.5) * 1.57) + 0.0022 * math.sin(i * 2.1) + 0.001 * math.sin(i * 5.3)
        secs.append((t * L, ring(24, r, r * 0.94)))
    s = loft(cl, secs, bone, A, q)
    apply(s, ('SUBSURF', dict(levels=1, render_levels=1)))
    rough(s, 0.0028, 26, 3)
    loft(po, [(-0.012, ring(20, 0.034, 0.032)), (0.028, ring(20, 0.037, 0.035))], bone, A, q, bev=0.004)
    # shell: a trough over the outer side
    pts = [(math.cos(x) * 0.056, math.sin(x) * 0.054 + 0.004) for x in np.linspace(-0.35, math.pi + 0.35, 12)]
    inn = [(x * 0.90, y * 0.90) for x, y in pts[::-1]]
    ringp = pts + inn
    loft(pa, [(0.055, [(x * 0.80, y * 0.80) for x, y in ringp]), (0.085, [(x * 0.90, y * 0.90) for x, y in ringp]), (L * 0.55, ringp), (L * 0.86, [(x * 1.06, y * 1.06) for x, y in ringp]), (L * 0.90, [(x * 1.02, y * 1.02) for x, y in ringp])], bone, A, q, bev=0.003)
    E = Euler(q).to_matrix()
    at = lambda x, y, z: A + E @ Vector((x, y, z))
    box(po, (0.040, 0.085, 0.010), at(0, L * 0.42, 0.058), q, bone, bev=0.003)
    box(lamp((0.35, 0.9, 1.0), 0.28, 'wrist'), (0.026, 0.040, 0.003), at(0, L * 0.42, 0.0635), q, bone, bev=0.001)
    box(ochre(), (0.012, 0.055, 0.003), at(0.030, L * 0.66, 0.049), (q[0], q[1] + 0.55, q[2]), bone, bev=0.0008)
    for y in (0.115, L * 0.74):
        loft(st, [(y - 0.011, ring(24, 0.0565, 0.0555)), (y + 0.011, ring(24, 0.0575, 0.0565))], bone, A, q, bev=0.002)


def hands():
    # left: palm under the handguard, fingers up the far side, thumb along the near side
    hand('L', [(0.012, 0.004, 0.016), (0.010, 0.006, 0.040), (-0.006, 0.006, 0.058)], (-0.050, 0.335, -0.080), (-0.012, 0.400, -0.030), ((0.026, 0.375, 0.004), (0, 1, 0)), [(-0.030, 0.380, -0.030), (-0.044, 0.420, 0.000), (-0.043, 0.462, 0.030), (-0.036, 0.492, 0.046)], 1)
    box(paint(), (0.050, 0.062, 0.010), (-0.014, 0.392, -0.0665), (0.05, 0.5, 0.1), 1, bev=0.004)
    forearm((-0.052, 0.328, -0.084), (-0.215, 0.020, -0.300), 1, 2.4)
    # right: round the grip, first finger along the guard
    hand('R', [(-0.022, 0.012, -0.004), (-0.042, 0.002, -0.006), (-0.046, -0.022, -0.008)], (0.032, -0.150, -0.070), (0.026, -0.098, -0.050), ((0.024, -0.040, -0.022), (0, -0.42, -0.9)), [(0.018, -0.100, -0.030), (-0.012, -0.090, -0.012), (-0.026, -0.052, -0.004), (-0.027, -0.022, -0.004)], 2, 0.0225)
    box(paint(), (0.010, 0.055, 0.052), (0.0575, -0.088, -0.052), (0.35, 0.1, -0.2), 2, bev=0.004)
    forearm((0.036, -0.158, -0.074), (0.130, -0.470, -0.230), 2, 1.1)
    # left again, round the injector: the needle runs up +Z through the fist at the origin
    o = Vector((0, 0, 0))
    hand('J', [(0.020, 0.022, 0.0), (0.040, 0.010, 0.002), (0.040, -0.016, 0.004)], (-0.052, -0.075, 0.0), (-0.036, -0.028, 0.0), ((-0.026, 0.020, 0.034), (0, 0, -1)), [(-0.032, -0.030, 0.026), (-0.014, -0.038, 0.050), (0.006, -0.026, 0.062), (0.012, -0.010, 0.070)], 3)
    box(paint(), (0.010, 0.052, 0.058), (-0.062, -0.012, 0.0), (0, 0, 0.35), 3, bev=0.004)
    forearm((-0.056, -0.083, 0.0), (-0.135, -0.400, -0.050), 3, 1.6)


if __name__ == '__main__':
    reset()
    carbine()
    hands()
    for o in PARTS:
        if o['bone'] == 3:
            o.data.transform(Matrix.Translation(o.location))
    if PREVIEW:
        d = ARGS[ARGS.index('preview') + 1]
        for o in PARTS:
            o.hide_render = o['bone'] == 3
        shot(d + '/rifle0.png', (0, 0.18, 0.03), 1.35, -115, 14, (900, 420), 32)
        shot(d + '/rifle1.png', (-0.02, 0.25, 0.02), 0.95, 200, 24, (640, 480), 32, 40)
        for o in PARTS:
            o.hide_render = o['bone'] != 3
        shot(d + '/rifle2.png', (-0.04, -0.08, 0), 0.7, 200, 24, (420, 420), 32)
    else:
        ob = join_all()
        bake(ob, 'gunfp', 2048, spp=(8, 24), apart=(3,))
        write(ob, 'gunfp', (.62, .28))
