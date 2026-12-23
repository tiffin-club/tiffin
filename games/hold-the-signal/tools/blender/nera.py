"""Nera, the hollow queen. No face and no body: a cage of ribs on four stilts, a horn that listens where a head would be, two masts that receive.
What she carries in the empty cage is a drop beacon, still lit: the signal that walks.
Bones: 0 pelvis, 1 spine, 2 cage, 3 neck, 4 horn; 5 6 the shells over the cage; 7 8 9 the horn's petals; 10 the beacon;
11-13 front leg L (thigh, shin, foot), 14-16 R; 17-19 mast L, 20-22 R; 23-25 scythe L, 26-28 R; 29-31 back leg L, 32-34 R."""
import random
from kit import *
from flesh import *
from paints import poly, steel, ochre, lamp
from mathutils import noise as N

R = random.Random(4)
J = dict(hips=(0, -.25, 2.75), spine=(0, -.34, 3.05), chest=(0, -.36, 3.55), neck=(0, -.10, 4.98), head=(0, .16, 5.22),
         th=(.36, .10, 2.80), sh=(1.22, .72, 3.62), fo=(1.52, 1.22, .42), toe=(1.60, 1.50, 0),
         m0=(.26, -.48, 4.80), m1=(.78, -1.15, 6.05), m2=(.92, -1.30, 7.05), m3=(.62, -1.00, 8.05),
         s0=(.60, .00, 4.72), s1=(1.62, -.55, 5.42), s2=(2.30, .55, 4.35), s3=(1.62, 2.35, 2.35),
         r0=(.36, -.55, 2.78), r1=(1.34, -1.35, 3.42), r2=(1.72, -2.05, .40), r3=(1.80, -2.40, 0),
         core=(0, .02, 4.16))


def limb(m, a, b, r0, r1, bone, bulge=1.25, seg=12, flat=1.0):
    """a tapered segment with a muscle's swell near its root"""
    a, b = Vector(a), Vector(b)
    pts = [a.lerp(b, t) for t in np.linspace(0, 1, 9)]
    o = tube(m, pts, 1, bone, seg, 0, lambda t: (r0 + (r1 - r0) * t) * (1 + (bulge - 1) * math.sin(min(1, t * 2.2) * math.pi)))
    return o


def plate(m, a, b, out, w0, w1, h, bone, lift=.04, n=7):
    """a keeled shield laid along a segment, facing `out`"""
    a, b, out = Vector(a), Vector(b), Vector(out)
    d = (b - a).normalized()
    out = (out - d * out.dot(d)).normalized()
    side = d.cross(out)
    bm = bmesh.new()
    rows = []
    for t in np.linspace(0, 1, n):
        w = (w0 + (w1 - w0) * t) * (math.sin(math.pi * min(1, .18 + t * 1.1)) ** .5 if t < .99 else .25)
        c = a.lerp(b, t) + out * (lift + h * .3 * math.sin(math.pi * t))
        rows.append([bm.verts.new(c + side * w * k + out * (h * (1 - abs(k) ** 1.6) - .5 * w * k * k)) for k in (-1, -.62, -.2, 0, .2, .62, 1)] +
                    [bm.verts.new(c + side * w * k * .9 + out * (h * .35 * (1 - abs(k) ** 1.6) - .5 * w * k * k - .02)) for k in (1, .5, 0, -.5, -1)])
    for p, q in zip(rows, rows[1:]):
        for i in range(len(p)):
            j = (i + 1) % len(p)
            bm.faces.new((p[i], p[j], q[j], q[i]))
    bm.faces.new(rows[0][::-1])
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(bm, m, bone, bev=.008)


def sx(p, s):
    return (p[0] * s, p[1], p[2])


def cage():
    ch, bo, me, ri, to, co = chitin(), bone(), meat(), rind(), tooth(), cold()
    # pelvis: a wrung knot the four legs grow from
    P = Vector(J['hips'])
    a = [cyl(me, .26, .50, P + Vector((0, 0, .02)), X, 0, seg=20, bev=.16), cyl(me, .24, .72, P + Vector((0, -.05, .02)), Y, 0, seg=20, bev=.14)]
    for s in (-1, 1):
        for q in ('th', 'r0'):
            a.append(cyl(me, .19, .26, sx(J[q], s), X, 0, seg=16, bev=.10))
    f = fuse(a, .035, 8)
    f['bone'] = 0
    rough(f, .05, 4.5)
    for s in (-1, 1):
        plate(ch, (s * .06, .20, 3.04), (s * .30, -.66, 2.98), (s * .5, 0, 1), .22, .16, .07, 0, .05)
        plate(ch, (s * .20, .28, 2.62), (s * .22, -.62, 2.58), (s * 1, 0, -.6), .20, .14, .05, 0, .10)
        for k in range(3):
            tube(to, [(s * (.10 + k * .10), .26 - k * .06, 2.60), (s * (.13 + k * .12), .34 - k * .05, 2.36), (s * (.10 + k * .10), .30 - k * .05, 2.10 + k * .06)], .035, 0, 7, 2, lambda t: 1.2 - 1.1 * t)
    # spine: knuckles in the open air, sinew between
    for i in range(6):
        t = i / 5
        z = 2.98 + i * .135
        y = -.32 - .05 * math.sin(t * math.pi)
        b = 1
        o = cyl(bo, .125 - .01 * i, .10, (0, y, z), bone=b, seg=14, bev=.035)
        rough(o, .02, 9)
        tube(ch, [(0, y - .06, z), (0, y - .24, z + .02), (0, y - .36, z - .10)], .040, b, 7, 2, lambda t: 1.3 - 1.1 * t)
        for s in (-1, 1):
            tube(bo, [(s * .06, y, z), (s * .20, y - .06, z + .03), (s * .28, y - .02, z - .05)], .030, b, 7, 2, lambda t: 1.2 - t)
    for s in (-1, 1):
        for k in range(3):
            tube(me, [(s * (.05 + .05 * k), -.22 + .05 * k, 2.92), (s * (.08 + .07 * k), -.20 + .08 * k, 3.25), (s * (.10 + .10 * k), -.24 + .06 * k, 3.62)], .022, 1, 7, 2)
    # the cage: ribs that never meet, an empty room inside
    for i in range(9):
        t = i / 8
        z = 3.52 + t * 1.26
        w = .40 + .32 * math.sin(math.pi * (.22 + t * .66))
        d = .34 + .24 * math.sin(math.pi * (.18 + t * .70))
        for s in (-1, 1):
            j = R.uniform(-.03, .03)
            pts = []
            end = R.uniform(2.35, 2.66) if i not in (2, 6) else (1.7 if s > 0 else 2.6)
            for q in np.linspace(0, end, 10):
                # from the back (q=0) round the side (pi/2) toward the front, sinking as it goes
                pts.append((s * math.sin(q) * w, -.02 - math.cos(q) * d, z + j - .10 * math.sin(q * .9) - .05 * q))
            o = tube(bo, pts, .046 - .010 * abs(t - .5), 2, 9, 1, lambda u: 1.25 - .78 * u ** 2)
            rough(o, .012, 14)
        # a column of vertebrae up its back, crested
        o = cyl(bo, .125, .13, (0, -.40 - .06 * math.sin(math.pi * t), z), bone=2, seg=14, bev=.04)
        rough(o, .02, 9)
        L = .30 + .30 * math.sin(math.pi * t)
        tube(ch, [(0, -.48, z), (0, -.62 - L * .4, z + .06), (0, -.72 - L, z - .02 + .10 * t)], .055, 2, 8, 2, lambda u: 1.3 - 1.15 * u)
    # skin stretched and rotted between a few ribs, strands hanging in the room
    for k in range(13):
        s = R.choice((-1, 1))
        q = R.uniform(.5, 1.9)
        z = R.uniform(3.6, 4.5)
        p0 = Vector((s * math.sin(q) * .60, -.02 - math.cos(q) * .48, z + .22))
        p1 = Vector((s * math.sin(q + .15) * .56, -.02 - math.cos(q + .15) * .45, z - .20))
        tube(me, [p0, p0.lerp(p1, .5) + Vector((-s * .05, 0, -.03)), p1], R.uniform(.010, .022), 2, 6, 2)
    # yoke: what the masts and the scythes hang from
    y = [cyl(me, .20, 1.10, (0, -.18, 4.80), X, 2, seg=18, bev=.12), cyl(me, .20, .60, (0, -.26, 4.84), Y, 2, seg=18, bev=.12)]
    for s in (-1, 1):
        y.append(cyl(me, .22, .30, sx(J['s0'], s), X, 2, seg=18, bev=.13))
        y.append(cyl(me, .13, .30, sx(J['m0'], s), (0, 0, 0), 2, seg=14, bev=.08))
    f = fuse(y, .035, 8)
    f['bone'] = 2
    rough(f, .05, 5)
    for s in (-1, 1):
        plate(ch, (s * .10, .06, 4.98), (s * .74, -.02, 4.92), (0, .1, 1), .30, .24, .11, 2, .06)
        plate(ch, (s * .16, -.42, 5.02), (s * .60, -.50, 4.70), (s * .3, -.6, 1), .26, .18, .08, 2, .05)
        for k in range(4):
            tube(to, [(s * (.42 + k * .10), .18, 4.86), (s * (.46 + k * .12), .34 + k * .02, 4.70), (s * (.44 + k * .12), .30, 4.48 + k * .02)], .030, 2, 7, 2, lambda t: 1.2 - 1.1 * t)
    # shells: she comes with the cage shut
    for s, b in ((-1, 5), (1, 6)):
        bm = bmesh.new()
        rows = []
        for t in np.linspace(0, 1, 12):
            z = 3.36 + t * 1.50
            w = (.44 + .36 * math.sin(math.pi * (.20 + t * .66)))
            d = (.40 + .27 * math.sin(math.pi * (.16 + t * .70)))
            row = []
            q1 = math.pi - .05 - .28 * abs(t - .45) ** 1.5 - (.12 if int(t * 11) % 3 == 0 else 0)
            for inn in (0, 1):
                qs = np.linspace(1.02, q1, 11)
                for q in (qs if not inn else qs[::-1]):
                    g = 1 + .035 * math.sin(t * 36) - inn * .075
                    row.append(bm.verts.new((s * math.sin(q) * w * g, -.02 - math.cos(q) * d * g + (.05 * (1 - inn) if q > 2.9 else 0), z - .10 * math.sin(q * .9))))
            rows.append(row)
        for p, q in zip(rows, rows[1:]):
            for i in range(len(p)):
                j = (i + 1) % len(p)
                bm.faces.new((p[i], p[j], q[j], q[i]))
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = from_bm(bm, ch, b, bev=.01)
        apply(o, ('SUBSURF', dict(levels=1)))
        rough(o, .018, 6)
        for k in range(5):
            z = 3.55 + k * .28
            tube(bo, [(s * .30, .52, z), (s * .22, .66, z - .02), (s * .10, .72, z - .10)], .026, b, 7, 2, lambda t: 1.2 - 1.1 * t)
    # the beacon on its strands
    x, yy, z = J['core']
    cyl(poly(), .105, .40, (x, yy, z), bone=10, seg=20, bev=.02)
    cyl(ochre(), .110, .06, (x, yy, z + .11), bone=10, seg=20, bev=.008)
    cyl(steel(), .070, .10, (x, yy, z - .24), bone=10, seg=16, bev=.01)
    cyl(lamp((.25, .85, 1.0), .95, 'signal'), .078, .10, (x, yy, z + .25), bone=10, seg=20, bev=.035)
    for k in range(9):
        a = k * .7 + .2
        e = Vector((math.sin(a) * .56, -.02 - math.cos(a) * .44, z + R.uniform(-.45, .55)))
        s0 = Vector((x + math.sin(a) * .10, yy - math.cos(a) * .10, z + R.uniform(-.16, .12)))
        tube(me, [s0, s0.lerp(e, .5) + Vector((0, 0, -.05)), e], .014, 10, 6, 2, lambda t: 1.5 - .6 * math.sin(t * math.pi))


def horn():
    ch, bo, me, to, co = chitin(), bone(), meat(), tooth(), cold()
    for i in range(5):
        t = i / 4
        o = cyl(bo, .105, .075, (0, -.12 + .24 * t, 4.96 + .24 * t), (-.8, 0, 0), 3, seg=14, bev=.03)
        rough(o, .015, 10)
        tube(ch, [(0, -.18 + .24 * t, 5.02 + .24 * t), (0, -.36 + .22 * t, 5.14 + .24 * t)], .035, 3, 7, 1, lambda t: 1.3 - 1.1 * t)
    for s in (-1, 1):
        tube(me, [(s * .10, -.10, 4.88), (s * .15, .04, 5.04), (s * .09, .16, 5.22)], .030, 3, 8, 2)
    # the bell: axis tilts forward and a little down; it narrows into a coil at the back
    M = Matrix.Translation(J['head']) @ Matrix.Rotation(-1.45, 4, 'X')
    prof = [(.0, .15), (.18, .17), (.40, .23), (.62, .33), (.82, .47), (.96, .62), (1.02, .70)]
    n0 = len(PARTS)
    for k, b in enumerate((7, 8, 9)):
        a0, a1 = [math.pi / 2 + (k * 2 + d) * math.pi / 3 + (0, 2.094, 4.189)[0] for d in (-1, 1)]
        a0 += .035
        a1 -= .035
        bm = bmesh.new()
        rows = []
        m = 17
        for z, r in prof[1:]:
            row = []
            for inn in (0, 1):
                an = np.linspace(a0, a1, m)
                for q in (an if not inn else an[::-1]):
                    e = abs((q - a0) / (a1 - a0) * 2 - 1)
                    flute = 1 + .05 * math.cos(q * 18) * (z - .1)
                    rr = r * flute * (1 - inn * .10) - inn * .012
                    zz = z + (.16 * (1 - e ** 2) + .05 * math.cos(q * 9)) * (z / 1.02) ** 3
                    row.append(bm.verts.new((math.cos(q) * rr, math.sin(q) * rr, zz)))
            rows.append(row)
        for p, q in zip(rows, rows[1:]):
            for i in range(len(p)):
                j = (i + 1) % len(p)
                bm.faces.new((p[i], p[j], q[j], q[i]))
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = from_bm(bm, bo, b, bev=.006)
        apply(o, ('SUBSURF', dict(levels=1)))
        rough(o, .012, 9)
        mid = (a0 + a1) / 2
        # a dark keel on its back, hooks along the lip
        c, s = math.cos(mid), math.sin(mid)
        tube(ch, [(c * .20, s * .20, .16), (c * .33, s * .33, .50), (c * .58, s * .58, .82), (c * .98, s * .98, 1.22)], .050, b, 8, 2, lambda t: 1.3 - 1.15 * t)
        for q in np.linspace(a0 + .12, a1 - .12, 6):
            c, s = math.cos(q), math.sin(q)
            tube(to, [(c * .62, s * .62, 1.0), (c * .66, s * .66, 1.12), (c * .56, s * .56, 1.24)], .020, b, 6, 2, lambda t: 1.2 - 1.1 * t)
    # throat: rings of light going down, hairs that hear
    o = cyl(me, .150, .30, (0, 0, .12), bone=4, seg=24, bev=.05, r2=.165)
    for z, r in ((.20, .150), (.30, .120)):
        bm = bmesh.new()
        pts = [(math.cos(a) * r, math.sin(a) * r, z) for a in np.linspace(0, 2 * math.pi, 25)]
        tube(co, pts, .016, 4, 7, 0)
    cyl(co, .085, .04, (0, 0, .275), bone=4, seg=20, bev=.015)
    for k in range(26):
        a = R.uniform(0, 6.28)
        r = R.uniform(.03, .13)
        c, s = math.cos(a), math.sin(a)
        L = R.uniform(.35, .85)
        tube(me if k % 3 else to, [(c * r, s * r, .24), (c * (r + .03), s * (r + .03), .24 + L * .6), (c * (r + .12 * L), s * (r + .12 * L), .24 + L)], .010, 4, 5, 2, lambda t: 1.4 - 1.1 * t)
    # behind it, wound like an ear
    pts = []
    for t in np.linspace(0, 1, 26):
        a = t * 8.5
        r = .20 * (1 - t * .72)
        pts.append((t * .10 * (1 if t < 2 else 0), -.02 + math.cos(a) * r - .16, -.10 + math.sin(a) * r))
    o = tube(ch, pts, .085, 4, 12, 0, lambda t: 1.15 - .8 * t)
    for o in PARTS[n0:]:
        o.data.transform(M)


def legs(q0, q1, q2, q3, bones, back):
    ch, bo, me, to, co = chitin(), bone(), meat(), tooth(), cold()
    for s in (-1, 1):
        b0, b1, b2 = [b + (0 if s < 0 else 3) for b in bones]
        A, B, C, D = (Vector(sx(J[q], s)) for q in (q0, q1, q2, q3))
        limb(me, A, B, .150, .090, b0, 1.35)
        d = (B - A)
        plate(ch, A + d * .05, B + d * .10, (s * .4, .2 if not back else -.2, 1), .19, .13, .09, b0, .10)
        plate(ch, A + d * .15, A + d * .80, (s * -.2, .2, -1), .12, .07, .05, b0, .10)
        # knee: a spur going up
        o = cyl(me, .115, .20, B, X, b1, seg=14, bev=.07)
        o = tube(bo, [B, B + Vector((s * .10, .05 if back else -.05, .32)), B + Vector((s * .10, .20 if back else -.20, .72))], .075, b1, 9, 2, lambda t: 1.25 - 1.18 * t)
        # shin: a long blade-backed stilt
        limb(me, B, C, .090, .045, b1, 1.25)
        e = C - B
        o_ = (s * 1, .55 if not back else -.55, .2)
        for k in range(4):
            t0 = .02 + k * .235
            plate(ch, B + e * t0, B + e * (t0 + .29), o_, .125 - k * .020, .095 - k * .018, .055, b1, .055 - k * .006)
        for k in range(7):
            t = .16 + k * .11
            p = B + e * t
            tube(to, [p, p + Vector((-s * .06, -.12 if not back else .12, -.04)), p + Vector((-s * .06, -.20 if not back else .20, -.16))], .026 - .002 * k, b1, 6, 2, lambda t: 1.2 - 1.1 * t)
        # foot: three long nails
        cyl(me, .062, .12, C, X, b2, seg=12, bev=.035)
        f = (D - C).normalized()
        g = Vector((f.x, f.y, 0)).normalized()
        w = Vector((-g.y, g.x, 0))
        for k in (-1, 0, 1):
            tip = C + g * (.42 - .06 * abs(k)) + w * k * .26
            tip.z = 0
            mid = C.lerp(tip, .45) + Vector((0, 0, .10))
            tube(bo, [C, mid, tip], .050, b2, 8, 2, lambda t: 1.25 - 1.1 * t)
        tip = C - g * .26
        tip.z = 0
        tube(bo, [C, C.lerp(tip, .5) + Vector((0, 0, .04)), tip], .038, b2, 7, 2, lambda t: 1.2 - 1.1 * t)


def scythes():
    ch, bo, me, to, co = chitin(), bone(), meat(), tooth(), cold()
    for s in (-1, 1):
        b0, b1, b2 = [b + (0 if s < 0 else 3) for b in (23, 24, 25)]
        A, B, C, D = (Vector(sx(J[q], s)) for q in ('s0', 's1', 's2', 's3'))
        limb(me, A, B, .135, .090, b0, 1.4)
        plate(ch, A, B + (B - A) * .06, (0, .2, 1), .20, .14, .10, b0, .09)
        cyl(me, .125, .20, B, X, b1, seg=14, bev=.07)
        cyl(co, .062, .235, B, X, b1, seg=16, bev=.03)
        limb(me, B, C, .110, .070, b1, 1.3)
        plate(ch, B, C + (C - B) * .05, (s * 1, .3, .7), .17, .11, .09, b1, .07)
        for k in range(5):
            p = B.lerp(C, .25 + k * .15)
            tube(to, [p, p + Vector((s * .02, .08, -.12)), p + Vector((0, .06, -.24))], .030, b1, 6, 2, lambda t: 1.2 - 1.1 * t)
        # the blade: long as she is broad, notched on its inner edge
        d = (D - C).normalized()
        side = Vector((s, 0, 0))
        side = (side - d * side.dot(d)).normalized()
        up = d.cross(side) * s
        L = (D - C).length
        bm = bmesh.new()
        rows = []
        K = 22
        for i in range(K):
            t = i / (K - 1)
            c = C + d * L * t + up * (.36 * math.sin(math.pi * t) ** 1.0)
            w = .17 * (1 - t) ** .55 * (1 + .25 * math.sin(math.pi * min(1, t * 1.6))) + .006
            nt = .045 * (i % 2) * (t > .12) * (1 - t)
            th = .042 * (1 - t) + .004
            rows.append([bm.verts.new(c + up * a * w + side * z * th) for a, z in ((1, 0), (.55, 1), (-.35, .75), (-1 + nt / w if w > .02 else -1, 0), (-.35, -.75), (.55, -1))])
        for p, q in zip(rows, rows[1:]):
            for i in range(6):
                j = (i + 1) % 6
                bm.faces.new((p[i], p[j], q[j], q[i]))
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        from_bm(bm, bo, b2, bev=.004, angle=.45)
        plate(ch, C - d * .12, C + d * L * .42 + up * .30, up, .10, .05, .07, b2, .12)
        cyl(me, .095, .16, C, X, b2, seg=14, bev=.05)


def masts():
    ch, bo, me, to, co = chitin(), bone(), meat(), tooth(), cold()
    for s in (-1, 1):
        bs = [b + (0 if s < 0 else 3) for b in (17, 18, 19)]
        P = [Vector(sx(J[q], s)) for q in ('m0', 'm1', 'm2', 'm3')]
        for i in range(3):
            a, b = P[i], P[i + 1]
            limb(ch, a, b, (.095, .066, .044)[i], (.066, .044, .008)[i], bs[i], 1.15)
            o = cyl(me, (.11, .085, .06)[i], .12, a, X, bs[i], seg=12, bev=.04)
            if i:
                cyl(co, (0, .060, .044)[i], (0, .19, .14)[i], a, X, bs[i], seg=14, bev=.02)
            # tines across it, long then short, as an aerial has; a wire strung through their ends
            d = (b - a).normalized()
            w = Vector((s * .55, .25, 0))
            w = (w - d * w.dot(d)).normalized()
            ends = {-1: [], 1: []}
            n = (6, 6, 6)[i]
            for k in range(n):
                t = .14 + .80 * k / (n - 1)
                L = ((.20, .62), (.62, .46), (.44, .10))[i]
                L = L[0] + (L[1] - L[0]) * k / (n - 1)
                p = a.lerp(b, t)
                for e in (-1, 1):
                    q = p + w * e * L + d * L * .16
                    tube(bo, [p, p.lerp(q, .5) - d * .03, q], .019, bs[i], 6, 1, lambda t: 1.35 - .95 * t)
                    ends[e].append(q)
            for e in (-1, 1):
                tube(me, ends[e], .007, bs[i], 5, 1)


if __name__ == '__main__':
    reset()
    cage()
    horn()
    legs('th', 'sh', 'fo', 'toe', (11, 12, 13), False)
    legs('r0', 'r1', 'r2', 'r3', (29, 30, 31), True)
    scythes()
    masts()
    if PREVIEW:
        d = ARGS[ARGS.index('preview') + 1]
        print('FACES', sum(len(o.data.polygons) for o in PARTS))
        shot(d + '/n0.png', (0, 0, 3.9), 17, 28, 4, (560, 720), 16, 50)
        for o in PARTS:
            if o['bone'] in (5, 6):
                o.hide_render = True
        shot(d + '/n1.png', (0, 0, 4.5), 7.5, 16, 2, (560, 720), 16, 50)
        shot(d + '/n2.png', (0, 0, 3.9), 17, 125, 8, (560, 720), 16, 50)
    else:
        ob = join_all()
        bake(ob, 'nera', 2048, spp=(6, 20), quality=82, apart=((5, 6),))
        ob.data.calc_loop_triangles()
        n = len(ob.data.loop_triangles)
        print('TRIS', n)
        k = min(1, 38000 / n)
        g = {}
        for q, b in (('w0', ('m0', 'm1', 'm2', 'm3')), ('w1', ('s0', 's1', 's2', 's3')), ('w2', ('r0', 'r1', 'r2', 'r3'))):
            for s, S in ((-1, 'L'), (1, 'R')):
                g[q + S] = [yup(sx(J[x], s)) for x in b]
        for s, S in ((-1, 'L'), (1, 'R')):
            for a in ('th', 'sh', 'fo', 'toe'):
                g[a + S] = yup(sx(J[a], s))
        write(ob, 'nera', (k, k * .4), J=dict(**{a: yup(J[a]) for a in ('hips', 'spine', 'chest', 'neck', 'head', 'core')}, **g))
