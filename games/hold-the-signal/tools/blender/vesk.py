"""Two of the Vesk made from nothing. `vesk.py sac` the sac roller: seven plates that walk unrolled and roll shut round a live charge.
`vesk.py lurk` the lurker: a segmented throat that comes up through the ground."""
import random
from kit import *
from flesh import *

R = random.Random(9)
SEG = 7
STEP = .30   # length of a plate along the back
RADIUS = STEP / (2 * math.tan(math.pi / SEG))


def sac():
    """bones 0-6 the plates from the front, 7-13 each plate's legs, 14 the charge. Joints lie under the back, on the line the body bends along."""
    J = []
    for i in range(SEG):
        y = (SEG / 2 - i - .5) * STEP
        J.append((0, y + STEP / 2, .62))
        tp = 1 - .34 * (abs(i - 2.6) / 3.4) ** 2
        w = .52 * tp
        # the plate: an arch, lipped at the back over the next, ridged
        n = 20
        for k, (y0, y1, g, m) in enumerate(((-.21, .17, 1.0, chitin()),)):
            # the first and the last plate close over the ends, the rest lift their back lip over the next
            row = [(y1 + (y0 - y1) * t, .86 + .20 * t - (.05 if t == 1 else 0)) for t in (0, .12, .5, .85, 1)]
            if i == 0:
                row = [(.52, .10), (.48, .42), (.38, .68), (.24, .82)] + row[1:]
            if i == SEG - 1:
                row = row[:3] + [(-.12, .86), (-.26, .66), (-.38, .38), (-.43, .08)]
            secs = []
            for t, gg in row:
                yy, gg = y + t, gg * g
                arc = [(math.cos(a) * w * gg, .56 + math.sin(a) * .42 * tp * gg - .10 * gg * abs(math.cos(a)) ** 3) for a in np.linspace(-.42, math.pi + .42, n)]
                inn = [(x * .84, .54 + (z - .54) * .80) for x, z in arc[::-1]]
                secs.append((yy, arc + inn))
            o = loft(m, secs, i, bev=.008)
            o.data.transform(Matrix.Identity(4))
        # knobs along the plate and a keel
        for a in np.linspace(.35, math.pi - .35, 5):
            h = R.uniform(.05, .13)
            c, s = math.cos(a), math.sin(a)
            tube(chitin(), [(c * w * .97, y - .02, .56 + s * .40 * tp), (c * w * 1.05, y - .08, .56 + s * (.41 * tp + h * .6)), (c * w * 1.06, y - .17, .56 + s * (.41 * tp + h))], .042, i, 7, 1, lambda t: 1.25 - t)
        # the belly under it
        o = loft(meat(), [(y - .17, ring(14, w * .72, .15, 0, .54)), (y + .17, ring(14, w * .72, .15, 0, .54))], i, bev=.03)
        # blisters between the plates
        for s in (-1, 1):
            for z, r in ((.74, .075), (.60, .060)):
                o = cyl(yolk(), r * .5, r * 1.6, (s * w * .93, y + .155, z), Y, i, seg=12, bev=r * .45)
        # two legs, short and hooked
        for s in (-1, 1):
            P = [(s * w * .52, y, .50), (s * w * 1.12, y + .03, .42), (s * w * 1.22, y + .06, .18), (s * w * 1.10, y + .10, .0)]
            tube(chitin(), P, .042, 7 + i, 8, 2, lambda t: 1.35 - 1.05 * t)
    # the head end: feelers and jaws on the first plate
    y = (SEG / 2) * STEP + .10
    for s in (-1, 1):
        tube(tooth(), [(s * .16, y - .02, .52), (s * .24, y + .16, .44), (s * .10, y + .30, .38)], .045, 0, 8, 2, lambda t: 1.2 - t)
        tube(chitin(), [(s * .12, y, .62), (s * .30, y + .30, .74), (s * .42, y + .56, .60)], .018, 0, 6, 2, lambda t: 1.3 - t)
        for k in range(3):
            cyl(yolk(), .022, .05, (s * (.10 + k * .06), y + .10 - k * .05, .50 + k * .02), Y, 0, seg=8, bev=.014)
    c = [cyl(meat(), .15, .30, (0, 0, .80), Y, 14, seg=16, bev=.12)]
    for i in range(14):
        a, b = R.uniform(0, 6.28), R.uniform(-1.2, 1.2)
        c.append(cyl(yolk(), .05, .12, (math.cos(a) * math.cos(b) * .13, math.sin(b) * .17, .80 + math.sin(a) * math.cos(b) * .13), bone=14, seg=10, bev=.045))
    return dict(seg=[yup(p) for p in J], step=STEP, r=RADIUS, core=yup((0, 0, .80)))


def lurk():
    """bones 0-5 the throat from the ground up, 6-8 three jaws, 9 the collar of torn ground flesh"""
    H = .56
    prof = [.62, .60, .56, .50, .44, .40, .46]
    for i in range(6):
        z0 = -.45 + i * H
        r0, r1 = prof[i], prof[i + 1]
        o = loft(meat(), [(z0 - .05, ring(26, r0 * .86)), (z0 + H * .5, ring(26, (r0 + r1) * .47)), (z0 + H + .10, ring(26, r1 * .84))], i, axis='z', bev=.02)
        # three rows of overlapping shields, open over the belly side (+Y)
        for k in range(7):
            a = math.pi * 1.5 + (k - 3) * .62
            c, s = math.cos(a), math.sin(a)
            rr = (r0 + r1) / 2
            q = loft(chitin(), [(-.28, [(-.17, .0), (.17, .0), (.13, .055), (-.13, .055)]), (.05, [(-.20, .03), (.20, .03), (.14, .115), (-.14, .115)]), (.33, [(-.10, .10), (.10, .10), (.05, .15), (-.05, .15)])], i, axis='z', bev=.012)
            q.data.transform(Matrix.Translation((c * rr * .90, s * rr * .90, z0 + H * .5)) @ Matrix.Rotation(a - math.pi / 2, 4, 'Z'))
        for s in (-1, 1):
            P = [(s * r0 * .8, .22, z0 + .3), (s * (r0 + .34), .40, z0 + .42), (s * (r0 + .42), .66, z0 + .22)]
            tube(tooth(), P, .055, i, 8, 2, lambda t: 1.25 - 1.05 * t)
        for k in (-1, 0, 1):
            cyl(yolk(), .035, .07, (k * .16, prof[i] * .80 + .01, z0 + .30 + .05 * abs(k)), Y, i, seg=10, bev=.03)
    top = -.45 + 6 * H
    J = [(0, 0, -.45 + i * H) for i in range(6)]
    jaws = []
    for k in range(3):
        a = k * 2 * math.pi / 3 + math.pi / 2
        M = Matrix.Rotation(a - math.pi / 2, 4, 'Z')
        n0 = len(PARTS)
        P = [tube(meat(), [(x * .7, .30, top - .10), (x, .50, top + .28), (x * .75, .42, top + .72), (x * .1, .16, top + 1.02)], .13, 6 + k, 10, 2, lambda t: 1.25 - .8 * t) for x in (-.20, 0, .20)]
        e = fuse(P, .035, 4)
        rough(e, .03, 5, 3)
        apply(e, ('DECIMATE', dict(ratio=.35)))
        for t in np.linspace(0, 1, 6):
            z = top + .12 + .78 * t
            y = .40 + .10 * math.sin(t * 2.6) - .26 * t ** 2
            for x in (-.17 * (1 - t * .7), .17 * (1 - t * .7)):
                tube(tooth(), [(x, y, z), (x * .8, y - .14, z + .04), (x * .5, y - .27, z + .15)], .036, 6 + k, 6, 1, lambda u: 1.2 - u)
        loft(chitin(), [(top + .0, ring(12, .24, .06, 0, .56)), (top + .35, ring(12, .28, .07, 0, .66)), (top + .80, ring(12, .15, .05, 0, .54)), (top + 1.12, ring(12, .03, .03, 0, .30))], 6 + k, axis='z', bev=.01)
        for o in PARTS[n0:]:
            o.data.transform(M)
        v = M @ Vector((0, .36, top + .02))
        jaws.append(tuple(v))
    loft(yolk(.6), [(top - .02, ring(18, .30)), (top + .10, ring(18, .20)), (top + .12, ring(18, .02))], 5, axis='z')
    P = []
    for i in range(11):
        a = i * .571
        P.append(tube(meat(), [(math.cos(a) * .55, math.sin(a) * .55, -.25), (math.cos(a) * .80, math.sin(a) * .80, .18), (math.cos(a) * 1.15, math.sin(a) * 1.15, .10), (math.cos(a) * 1.5, math.sin(a) * 1.5, -.2)], .17, 9, 9, 2, lambda t: 1.2 - .7 * t))
    e = fuse(P, .06, 3)
    rough(e, .07, 3, 4)
    apply(e, ('DECIMATE', dict(ratio=.35)))
    return dict(seg=[yup(p) for p in J], jaw=[yup(p) for p in jaws], mouth=yup((0, 0, top + .5)), h=H)


if __name__ == '__main__':
    what = ARGS[0]
    reset()
    J = dict(sac=sac, lurk=lurk)[what]()
    if PREVIEW:
        d = ARGS[ARGS.index('preview') + 1]
        print(what, sum(len(p.vertices) - 2 for o in PARTS for p in o.data.polygons))
        z, dist = (.55, 6) if what == 'sac' else (1.6, 10)
        for i, yaw in enumerate((35, 150)):
            shot(f'{d}/vk_{what}{i}.png', (0, 0, z), dist, yaw, 14, (560, 520), 20)
        if what == 'sac':
            for o in PARTS:
                o.hide_render = o['bone'] != 14
            shot(f'{d}/vk_core.png', (0, 0, .8), 1.4, 35, 14, (360, 520), 16)
    else:
        ob = join_all()
        ob.data.calc_loop_triangles()
        n = len(ob.data.loop_triangles)
        print('TRIS', n)
        bake(ob, what, 1024, spp=(6, 20), quality=86, apart=(14,) if what == 'sac' else (9,))
        k = min(1, 8500 / n)
        write(ob, what, (k, k * .33, k * .1), J=J)
