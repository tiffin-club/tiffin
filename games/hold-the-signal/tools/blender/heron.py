"""The dropship "Heron": a long-necked hull hung between four ducted fans, wading on stilt legs.
Bones: 0 hull and cabin, 1 ramp, 2 fan blades (one rotor, placed four times by the game), 3 door gun, 4 a fan duct (placed four times).
The cabin keeps the measures the game walks in: floor at 1.36, 3.8 wide, from y -5.2 (bulkhead) to y 5.0 (ramp hinge)."""
from kit import *
from paints import *

FANS = [(-4.1, 3.6, 3.7), (4.1, 3.6, 3.7), (-4.4, -4.6, 3.9), (4.4, -4.6, 3.9)]


def sec(w, z0, z1, ch=.42, top=.6, n=0):
    """hull cross-section: flat floor, chamfered sides, a narrower back"""
    c = ch
    return [(-w * .72, z0), (w * .72, z0), (w, z0 + c), (w, z1 - c * 1.3), (w * top, z1), (-w * top, z1), (-w, z1 - c * 1.3), (-w, z0 + c)]


def ship():
    hu, po, st, oc, ru, wh = hull(), poly(), steel(), ochre(), rubber(), bone_white()
    inner = mat('inner', (0.055, 0.058, 0.06), .7, wear=(.3, .3, .3), worn=.4, dirt=.6, bump=.15, grain=40, edge=.01, panels=1.1)
    # cabin shell as separate slabs, so its inside is a room and its side doors are open
    for s in (-1, 1):
        for y0, y1 in ((-5.4, -1.25), (1.35, 5.0)):
            loft(hu, [(y0, [(s * 1.95, 1.05), (s * 2.35, 1.45), (s * 2.35, 3.25), (s * 1.75, 3.95), (s * 1.62, 3.82), (s * 2.10, 3.15), (s * 2.10, 1.50), (s * 1.90, 1.25)]), (y1, [(s * 1.95, 1.05), (s * 2.35, 1.45), (s * 2.35, 3.25), (s * 1.75, 3.95), (s * 1.62, 3.82), (s * 2.10, 3.15), (s * 2.10, 1.50), (s * 1.90, 1.25)])], bev=.05)
        # over and under the door, its frame and the door slid back
        loft(hu, [(-1.3, [(s * 2.35, 3.05), (s * 2.35, 3.25), (s * 1.75, 3.95), (s * 1.62, 3.82), (s * 2.08, 3.15), (s * 2.08, 3.05)]), (1.4, [(s * 2.35, 3.05), (s * 2.35, 3.25), (s * 1.75, 3.95), (s * 1.62, 3.82), (s * 2.08, 3.15), (s * 2.08, 3.05)])], bev=.03)
        loft(hu, [(-1.3, [(s * 1.95, 1.05), (s * 2.35, 1.30), (s * 2.35, 1.42), (s * 2.0, 1.36)]), (1.4, [(s * 1.95, 1.05), (s * 2.35, 1.30), (s * 2.35, 1.42), (s * 2.0, 1.36)])], bev=.02)
        for y in (-1.27, 1.37):
            box(oc, (.30, .10, 1.72), (s * 2.24, y, 2.22), bev=.02)
        box(st, (.06, 5.2, .09), (s * 2.42, -1.2, 3.18), bev=.02)
        loft(hu, [(-3.95, [(s * 2.38, 1.36), (s * 2.50, 1.42), (s * 2.50, 3.05), (s * 2.40, 3.12)]), (-1.45, [(s * 2.38, 1.36), (s * 2.50, 1.42), (s * 2.50, 3.05), (s * 2.40, 3.12)])], bev=.03)
        prism(glass(), [(-2.3, 2.35), (-1.75, 2.35), (-1.75, 2.80), (-2.3, 2.80)], .03, 0, (s * 2.50, 0, 0), bev=.01)
        for i in range(3):
            prism(glass(), [(1.9 + i * 1.0, 2.45), (2.45 + i * 1.0, 2.45), (2.45 + i * 1.0, 2.85), (1.9 + i * 1.0, 2.85)], .06, 0, (s * 2.335, 0, 0), bev=.03)
        # benches, straps, ribs and lamps inside
        for y0, y1 in ((-4.9, -1.45), (1.5, 4.6)):
            box(ru, (.42, y1 - y0, .09), (s * 1.78, (y0 + y1) / 2, 1.80), bev=.03)
        for i in range(9):
            y = -4.8 + i * 1.12
            if abs(y + .27) < 1.75:
                continue
            box(inner, (.10, .10, 2.0), (s * 2.02, y, 2.35), bev=.02)
            box(st, (.05, .05, .42), (s * 1.62, y, 1.58), (0, 0, 0), bev=.01)
            for k in (-.17, .17):
                box(strap(), (.02, .05, .92), (s * (1.98 - .02), y + .55 + k, 2.35), (0, s * .10, 0), bev=.004)
            box(ru, (.10, .46, .62), (s * 1.98, y + .55, 2.28), bev=.05)
        tube(st, [(s * .72, -5.0, 3.62), (s * .72, 4.8, 3.62)], .022, 0, 10, 0)
        for i in range(7):
            tube(strap(), [(s * .72, -3.6 + i * 1.2, 3.60), (s * .74, -3.6 + i * 1.2 + .03, 3.32)], .016, 0, 6, 1)
        box(lamp((1.0, .30, .12), .75, 'red'), (.05, 8.8, .035), (s * 1.50, -.1, 3.74), bev=.01)
        for z in (3.42, 3.52):
            tube(ru if z > 3.5 else oc, [(s * 1.90, -5.1, z), (s * 1.92, 0, z + .02), (s * 1.90, 4.8, z)], .028, 0, 8, 2)
    # floor, roof, bulkhead
    box(inner, (3.96, 10.4, .14), (0, -.2, 1.29), bev=.02)
    for i in range(12):
        box(st, (2.0, .05, .015), (0, -4.6 + i * .8, 1.366), bev=.004)
    loft(hu, [(-5.4, [(-1.75, 3.95), (-1.2, 4.22), (1.2, 4.22), (1.75, 3.95), (1.62, 3.82), (-1.62, 3.82)]), (5.0, [(-1.75, 3.95), (-1.2, 4.18), (1.2, 4.18), (1.75, 3.95), (1.62, 3.82), (-1.62, 3.82)])], bev=.05)
    box(inner, (4.1, .16, 2.7), (0, 4.95 - 10.2, 2.55), bev=.03)
    box(po, (1.0, .10, 1.95), (0, -5.14, 2.32), bev=.06)
    box(oc, (.86, .03, .10), (0, -5.08, 2.95), bev=.01)
    # belly tanks and keel
    for s in (-1, 1):
        cyl(po, .42, 7.0, (s * 1.25, -.4, .82), Y, seg=28, bev=.14)
        for y in (-3.2, -.4, 2.4):
            cyl(st, .44, .12, (s * 1.25, y, .82), Y, seg=28, bev=.02)
    loft(hu, [(-5.6, [(-.55, .95), (.55, .95), (.75, 1.25), (-.75, 1.25)]), (4.6, [(-.45, .85), (.45, .85), (.75, 1.25), (-.75, 1.25)])], bev=.05)
    # the neck and beak: tail end of the file is the ship's front, which flies toward -y here (the ramp faces the enemy, +y)
    nk = [(-5.35, sec(2.35, 1.05, 4.1, .5, .62)), (-6.3, sec(2.0, 1.15, 4.15, .55, .6)), (-7.4, sec(1.45, 1.35, 3.95, .5, .55)), (-8.7, sec(.95, 1.5, 3.2, .35, .5)), (-9.9, sec(.42, 1.55, 2.35, .18, .5)), (-10.5, sec(.16, 1.62, 1.95, .08, .5))]
    loft(hu, nk, bev=.06)
    prism(oc, [(-9.9, 1.50), (-10.9, 1.62), (-10.95, 1.70), (-9.9, 2.05)], .16, bev=.03)
    # canopy: three dark panes up the neck
    for (y0, z0, w0), (y1, z1, w1) in (((-8.55, 3.26, .52), (-7.62, 3.86, .72)), ((-7.55, 3.90, .74), (-6.75, 4.13, .95))):
        loft(glass(), [(y0, [(-w0, z0 - .12), (w0, z0 - .12), (w0 * .9, z0 + .05), (-w0 * .9, z0 + .05)]), (y1, [(-w1, z1 - .12), (w1, z1 - .12), (w1 * .9, z1 + .05), (-w1 * .9, z1 + .05)])], bev=.02)
    for s in (-1, 1):
        prism(glass(), [(-.42, -.18), (.42, -.10), (.42, .24), (-.30, .12)], .05, 0, (s * 1.255, -7.9, 2.72), (0, 0, s * -.367), bev=.02)
        cyl(lamp(), .13, .06, (s * .55, -9.35, 1.95), (math.pi / 2 - .1, 0, s * .4), seg=20, bev=.01)
        cyl(po, .17, .12, (s * .54, -9.31, 1.95), (math.pi / 2 - .1, 0, s * .4), seg=20, bev=.02)
        box(po, (.18, .7, .16), (s * 1.62, -7.0, 1.75), (0, 0, s * .35), bev=.04)
    # tail: two canted fins and an intake hump
    loft(hu, [(-4.2, ring(24, 1.05, .30, 0, 4.25, 4)), (-1.0, ring(24, 1.15, .46, 0, 4.3, 4)), (2.6, ring(24, .95, .34, 0, 4.22, 4))], bev=.06)
    for i in range(7):
        box(po, (1.5, .07, .30), (0, -4.25 + i * .12, 4.42 + i * .035), (.5, 0, 0), bev=.015)
    for s in (-1, 1):
        prism(hu, [(3.2, 3.9), (5.2, 3.9), (6.1, 5.5), (5.3, 5.6)], .14, 0, (s * 1.25, 0, 0), (0, s * .32, 0), bev=.04)
        prism(oc, [(5.32, 5.30), (6.0, 5.22), (6.1, 5.5), (5.3, 5.6)], .15, 0, (s * 1.25, 0, 0), (0, s * .32, 0), bev=.03)
        prism(wh, [(-3.6, 1.75), (-2.1, 1.75), (-1.9, 2.05), (-3.4, 2.05)], .02, 0, (s * 2.512, 0, 0), bev=.005)
    # arms to the fans, stilts under them
    for x, y, z in FANS:
        s = 1 if x > 0 else -1
        loft(hu, [(s * 1.6, ring(16, .42, .20, y, z - .05, 3)), (s * (abs(x) - 1.42), ring(16, .30, .13, y, z, 3))], axis='x', bev=.02)
        tube(ru, [(s * 1.7, y - .3, z + .15), (s * 2.3, y - .32, z + .22), (x - s * 1.45, y - .25, z + .10)], .05, 0, 8, 2)
        tube(st, [(s * 1.9, y * .92, 1.6), (s * 2.5, y * .97, .95), (s * 2.55, y, .10)], .095, 0, 12, 0)
        cyl(po, .15, .75, (s * 2.52, y * .985, .72), (0, 0, 0), seg=16, bev=.03)
        cyl(st, .42, .09, (s * 2.55, y, .05), seg=20, bev=.02, r2=.30)
        for k in range(3):
            a = k * 2.1 + .5
            box(po, (.16, .55, .06), (s * 2.55 + math.sin(a) * .34, y + math.cos(a) * .34, .035), (0, 0, -a), bev=.02)
    # aerials, handholds
    tube(st, [(.5, 2.0, 4.5), (.52, 2.2, 5.9)], .012, 0, 6, 0)
    for i in range(6):
        box(st, (.30, .04, .04), (2.42, 4.3, 1.75 + i * .32), (0, 0, 1.57), bev=.01)


def ramp():
    """hinged at the origin, lying along +Y; the game turns it"""
    hu, po, st, oc = hull(), poly(), steel(), ochre()
    box(hu, (3.5, 3.5, .16), (0, 1.75, 0), bone=1, bev=.04, taper=(.98, .98))
    for i in range(11):
        box(po, (2.9, .07, .05), (0, .25 + i * .31, .095), bone=1, bev=.012)
    for s in (-1, 1):
        box(oc, (.14, 3.4, .06), (s * 1.62, 1.75, .09), bone=1, bev=.01)
        tube(st, [(s * 1.72, .1, .1), (s * 1.74, 1.6, .16)], .05, 1, 10, 0)
    box(po, (3.4, .22, .10), (0, 3.52, -.02), bone=1, bev=.03)


def rotor():
    po, st, oc = poly(), steel(), ochre()
    for i in range(7):
        a = i * 2 * math.pi / 7
        R = Euler((0, 0, a)).to_matrix().to_4x4()
        b = loft(po, [(.18, [(-.10, -.06), (.10, .05), (.10, .075), (-.10, -.035)]), (1.17, [(-.13, -.022), (.13, .010), (.13, .024), (-.13, -.008)])], 2)
        b.data.transform(R)
        t = loft(oc, [(1.08, [(-.128, -.024), (.128, .008), (.128, .027), (-.128, -.006)]), (1.175, [(-.131, -.024), (.131, .008), (.131, .027), (-.131, -.006)])], 2)
        t.data.transform(R)
    cyl(st, .20, .22, bone=2, seg=28, bev=.05)
    cyl(st, .11, .36, (0, 0, .08), bone=2, seg=20, bev=.05)


def duct():
    hu, po, st, oc = hull(), poly(), steel(), ochre()
    prof = [(1.22, -.42), (1.36, -.34), (1.45, -.05), (1.42, .26), (1.32, .38), (1.22, .30), (1.20, 0.0)]
    n = 44
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in [2 * math.pi * k / n for k in range(n)]] for r, z in prof]
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for k in range(n):
            j = (k + 1) % n
            bm.faces.new((a[k], a[j], b[j], b[k]))
    from_bm(bm, hu, 4)
    for k in range(4):
        a = k * math.pi / 2 + .78
        box(st, (1.14, .05, .16), (math.cos(a) * .66, math.sin(a) * .66, -.22), (0, 0, a), 4, .015)
        box(oc, (.30, .03, .10), (math.cos(a) * 1.44, math.sin(a) * 1.44, .02), (0, 0, a + math.pi / 2), 4, .01)
    cyl(po, .24, .30, (0, 0, -.24), bone=4, seg=24, bev=.06)
    cyl(lamp((1.0, .30, .12), .75, 'red'), .05, .08, (0, 1.46, .10), bone=4, seg=12, bev=.02)


def doorgun():
    """on a pintle at the origin, barrels along +Y"""
    pa, po, st, oc = paint(), poly(), steel(), ochre()
    tube(st, [(0, 0, -.95), (0, 0, -.12)], .05, 3, 14, 0)
    box(st, (.18, .20, .12), (0, 0, -.06), bone=3, bev=.02)
    loft(po, [(-.42, ring(20, .085, .10, 0, .08, 4)), (.35, ring(20, .095, .11, 0, .08, 4))], 3, bev=.02)
    loft(pa, [(.30, ring(20, .10, .10, 0, .08, 3)), (.62, ring(20, .09, .09, 0, .08, 3))], 3, bev=.02)
    for i in range(5):
        a = i * 2 * math.pi / 5
        cyl(st, .019, .95, (math.cos(a) * .055, 1.05, .08 + math.sin(a) * .055), Y, 3, seg=12, bev=.003)
    for y in (.75, 1.10, 1.48):
        cyl(st, .085, .035, (0, y, .08), Y, 3, seg=24, bev=.006)
    box(pa, (.26, .30, .28), (-.23, .05, .02), bone=3, bev=.03)
    for i in range(6):
        box(oc, (.05, .05, .11), (-.12 + i * .012, .05, .16 + math.sin(i * .6) * .03), (0, -.3 + i * .12, 0), 3, .01)
    for s in (-1, 1):
        tube(po, [(s * .06, -.42, .10), (s * .13, -.50, .12), (s * .13, -.52, -.02)], .020, 3, 10, 2)
    prism(pa, [(.0, -.16), (.03, -.16), (.03, .34), (.0, .34)], .68, 3, (0, .48, .06), bev=.008)
    box(po, (.10, .05, .16), (0, -.34, .26), bone=3, bev=.02)
    box(lamp((1.0, .55, .2), .35, 'round'), (.07, .006, .05), (0, -.368, .28), bone=3, bev=.004)


if __name__ == '__main__':
    reset()
    ship()
    if PREVIEW:
        n0 = len(PARTS)
        ramp()
        for o in PARTS[n0:]:
            o.data.transform(Matrix.Translation((0, 5.0, 1.3)) @ Matrix.Rotation(-.35, 4, 'X'))
        for f in FANS:
            for g in (rotor, duct):
                k = len(PARTS)
                g()
                for o in PARTS[k:]:
                    o.data.transform(Matrix.Translation(f))
        k = len(PARTS)
        doorgun()
        for o in PARTS[k:]:
            o.data.transform(Matrix.Translation((2.2, 0, 2.3)) @ Matrix.Rotation(-math.pi / 2, 4, 'Z'))
        d = ARGS[ARGS.index('preview') + 1]
        shot(d + '/he0.png', (0, -2, 2.4), 27, 145, 12, (800, 480), 20, 50)
        shot(d + '/he1.png', (0, -1, 2.4), 25, 40, 14, (800, 480), 20, 50)
        shot(d + '/he2.png', (0, 1, 2.6), 5.5, 178, 4, (640, 480), 24, 22)
        print('FACES', sum(len(o.data.polygons) for o in PARTS))
    else:
        ramp()
        rotor()
        duct()
        doorgun()
        ob = join_all()
        bake(ob, 'ship', 2048, spp=(6, 20), quality=84, apart=(1, 2, 3, 4))
        ob.data.calc_loop_triangles()
        n = len(ob.data.loop_triangles)
        k = min(1, 26000 / n)
        print('TRIS', n)
        write(ob, 'ship', (k, k * .3), J=dict(fans=[yup(f) for f in FANS], hinge=yup((0, 5.0, 1.3)), gunL=yup((-2.2, 0, 2.3)), gunR=yup((2.2, 0, 2.3))))
