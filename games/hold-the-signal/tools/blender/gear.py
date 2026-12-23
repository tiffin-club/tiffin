"""What the drop force brings with it. Every thing is a "bone" of one file, standing at its own origin; the game takes them apart.
0 walker body, 1 thigh, 2 shin, 3 foot, 4 its gun; 5 howitzer carriage, 6 its barrel; 7 engineer bot, 8 its arm;
9 barricade, 10 the same broken; 11 flak base, 12 flak head; 13 beacon mast; 14 drop pod; 15 injector rack; 16 ammunition;
17 generator; 18 fuel drum; 19 mine; 20 torn flag; 21 a grave: rifle, helmet, tags."""
from kit import *
from paints import *

THIGH, SHIN = 1.75, 2.15
HIPS = [(-1.05, 1.15, -.10), (1.05, 1.15, -.10), (-1.10, -1.25, -.05), (1.10, -1.25, -.05)]
GUNS = [(-1.42, .75, .62), (1.42, .75, .62)]


def bolts(m, pts, r=.018, axis=(0, 0, 0), bone=0):
    for p in pts:
        cyl(m, r, .02, p, axis, bone, seg=8, bev=.004)


def walker():
    hu, pa, po, st, oc, ru, wh = hull(), paint(), poly(), steel(), ochre(), rubber(), bone_white()
    b = 0
    # a boat of a hull: deep keel, open top; the pilot sits with the shoulders out behind the shield
    def sec(w, z0, z1, t=.86):
        return [(-w * .55, z0), (w * .55, z0), (w, z0 + .38), (w * t, z1), (w * t - .09, z1), (w - .13, z0 + .42), (-(w - .13), z0 + .42), (-(w * t - .09), z1), (-w * t, z1), (-w, z0 + .38)]
    loft(hu, [(-1.75, sec(.62, -.12, .55)), (-1.1, sec(.88, -.38, .74)), (.35, sec(.95, -.46, .70)), (1.25, sec(.82, -.40, .60)), (2.05, sec(.48, -.18, .42))], b, bev=.03)
    prism(oc, [(1.98, -.20), (2.42, .02), (2.44, .16), (1.98, .36)], .74, b, bev=.05)
    for s in (-1, 1):
        # cheeks, steps, side plates with gaps
        prism(pa, [(-1.0, -.10), (.25, -.18), (.62, .10), (.55, .52), (-.85, .60)], .07, b, (s * .985, 0, .02), (0, s * .10, 0), bev=.025)
        prism(oc, [(-.92, .30), (-.10, .27), (-.10, .37), (-.92, .40)], .08, b, (s * .99, 0, .02), (0, s * .10, 0), bev=.012)
        prism(wh, [(.05, .28), (.42, .24), (.36, .42), (.05, .44)], .08, b, (s * .985, 0, .02), (0, s * .10, 0), bev=.012)
        bolts(st, [(s * 1.03, y, z) for y, z in ((-.85, -.02), (.18, -.10), (-.75, .52), (.45, .46))], .022, X, b)
        # roll cage: two hoops tied by rails; what the pilot looks through
        tube(st, [(s * .80, -.95, .70), (s * .74, -.92, 1.55), (s * .42, -.90, 1.95), (0, -.90, 2.02)], .045, b, 10, 2)
        tube(st, [(s * .72, 1.18, .55), (s * .62, .72, 1.45), (s * .36, .45, 1.86), (0, .42, 1.92)], .040, b, 10, 2)
        tube(st, [(s * .40, -.90, 1.95), (s * .37, .45, 1.86)], .032, b, 8, 0)
        tube(st, [(s * .77, -.93, 1.30), (s * .64, .80, 1.30)], .026, b, 8, 0)
        # gun mounts on the shoulders
        tube(po, [(s * .80, .72, .42), (s * 1.10, .75, .58), (s * 1.30, .75, .62)], .11, b, 14, 2)
        cyl(st, .17, .16, (s * 1.22, .75, .62), X, b, seg=24, bev=.03)
        # lamps in brackets
        box(po, (.24, .20, .20), (s * .62, 1.62, .55), bone=b, bev=.04)
        cyl(lamp(), .085, .03, (s * .62, 1.735, .55), Y, b, seg=20, bev=.006)
        # hip bosses
        for y in (1.15, -1.25):
            cyl(po, .24, .36, (s * .92, y, -.08), X, b, seg=28, bev=.04)
            cyl(st, .17, .42, (s * .95, y, -.08), X, b, seg=24, bev=.02)
        tube(ru, [(s * .60, -1.30, .55), (s * .92, -1.45, .30), (s * .98, -1.30, .08)], .035, b, 8, 2)
        tube(ru, [(s * .55, -1.40, .50), (s * .86, -1.62, .18), (s * .95, -1.36, -.02)], .028, b, 8, 2)
        # exhausts
        cyl(st, .085, .55, (s * .34, -1.72, .88), (-.45, 0, 0), b, seg=18, bev=.01, hollow=.02)
    # engine deck behind the seat: louvres, a tank each side, a rack
    loft(pa, [(-1.95, ring(24, .52, .34, 0, .36, 5)), (-1.05, ring(24, .66, .44, 0, .46, 5))], b, bev=.04)
    for i in range(6):
        box(po, (.72, .05, .14), (0, -1.80 + i * .13, .84), (.5, 0, 0), b, .01)
    box(po, (.50, .22, .62), (0, -.86, 1.02), (-.12, 0, 0), b, .06)   # seat back
    box(ru, (.44, .10, .55), (0, -.74, 1.02), (-.12, 0, 0), b, .045)
    box(ru, (.46, .52, .12), (0, -.42, .62), bone=b, bev=.05)
    for s in (-1, 1):
        box(strap(), (.05, .02, .60), (s * .13, -.675, 1.04), (-.12, 0, 0), b, .004)
    # the console under the shield, seen all the time: gauges, breakers, two sticks
    loft(po, [(.62, [(-.62, .30), (.62, .30), (.62, .74), (-.62, .74)]), (.98, [(-.66, .36), (.66, .36), (.62, .96), (-.62, .96)])], b, bev=.04)
    box(po, (1.16, .05, .26), (0, .775, .84), (-.62, 0, 0), b, .02)
    for i, x in enumerate((-.40, -.14, .14, .40)):
        cyl(st, .088, .03, (x, .745, .855), (math.pi / 2 - .62, 0, 0), b, seg=24, bev=.008)
        cyl(lamp((.30, .80, .85), .28, 'dial') if i in (1, 2) else lamp((1.0, .55, .2), .30, 'round'), .066, .034, (x, .742, .857), (math.pi / 2 - .62, 0, 0), b, seg=24, bev=.004)
    for i in range(9):
        cyl(st, .009, .05, (-.44 + i * .11, .69, .755), (.9, 0, 0), b, seg=8, bev=.002)
    for s in (-1, 1):
        tube(st, [(s * .34, .22, .42), (s * .34, .30, .72), (s * .33, .36, .86)], .018, b, 8, 1)
        cyl(ru, .030, .15, (s * .33, .385, .93), (-.35, 0, 0), b, seg=14, bev=.01)
        box(oc, (.022, .02, .03), (s * .33, .405, 1.02), bone=b, bev=.004)
    # a low armoured shield with a slit
    prism(pa, [(-.74, .94), (.74, .94), (.66, 1.12), (.20, 1.15), (.16, 1.09), (-.16, 1.09), (-.20, 1.15), (-.66, 1.12)], .05, b, (0, 1.05, 0), (-.18, 0, 0), bev=.012, axis='y')
    for s in (-1, 1):
        prism(pa, [(.0, .92), (.34, .92), (.10, 1.13), (.0, 1.13)], .04, b, (s * .72, .70, 0), (0, 0, s * .18), bev=.01)
    tube(st, [(-.52, -1.2, 1.0), (-.54, -1.35, 2.75)], .010, b, 6, 0)
    box(lamp((1.0, .30, .12), .75, 'red'), (.06, .06, .05), (.0, -.92, 2.07), bone=b, bev=.01)


def limb():
    hu, pa, po, st, oc, ru = hull(), paint(), poly(), steel(), ochre(), rubber()
    # thigh, origin at the hip, along +Y; the outside of the bend is +Z
    cyl(po, .25, .34, (0, 0, 0), X, 1, seg=28, bev=.04)
    loft(pa, [(.05, ring(20, .20, .22, 0, .02, 3.5)), (.55, ring(20, .19, .25, 0, .06, 3.5)), (1.45, ring(20, .13, .16, 0, .02, 3.5))], 1, bev=.02)
    prism(hu, [(.18, .20), (1.10, .24), (1.38, .12), (1.30, .30), (.95, .40), (.28, .34)], .30, 1, bev=.03)
    prism(oc, [(.95, .255), (1.12, .245), (1.12, .37), (.95, .41)], .31, 1, bev=.02)
    cyl(st, .16, .36, (0, THIGH, 0), X, 1, seg=24, bev=.03)
    cyl(po, .20, .22, (0, THIGH, 0), X, 1, seg=24, bev=.03)
    tube(st, [(0, .22, -.24), (0, 1.52, -.20)], .045, 1, 12, 0)
    tube(po, [(0, .22, -.24), (0, .92, -.22)], .072, 1, 12, 0)
    for s in (-1, 1):
        tube(ru, [(s * .16, .12, .16), (s * .22, .60, .02), (s * .17, 1.30, -.06), (s * .19, 1.70, .02)], .022, 1, 8, 2)
    # shin
    loft(hu, [(.02, ring(20, .13, .15, 0, .02, 3.5)), (.40, ring(20, .15, .20, 0, .05, 3.5)), (1.20, ring(20, .10, .13, 0, .02, 3.5)), (SHIN - .12, ring(20, .075, .085, 0, 0, 3))], 2, bev=.02)
    prism(pa, [(-.10, .16), (.10, .30), (.95, .24), (1.15, .10), (.30, .12)], .26, 2, bev=.03)
    tube(st, [(0, .30, -.17), (0, 1.35, -.13)], .038, 2, 12, 0)
    tube(po, [(0, .85, -.16), (0, 1.42, -.13)], .058, 2, 12, 0)
    cyl(st, .10, .24, (0, SHIN, 0), X, 2, seg=20, bev=.02)
    # foot: a pad and three toes, origin at the ankle, standing on z = -0.30
    cyl(po, .13, .20, (0, 0, -.06), bone=3, seg=20, bev=.03, r2=.10)
    cyl(st, .30, .09, (0, 0, -.22), bone=3, seg=28, bev=.03, r2=.22)
    for a in (0, 2.25, -2.25):
        o = prism(hu, [(.12, -.30), (.62, -.30), (.66, -.25), (.40, -.12), (.10, -.10)], .20, 3, bev=.025)
        o.data.transform(Euler((0, 0, a)).to_matrix().to_4x4())
        o = prism(ru, [(.10, -.33), (.60, -.33), (.60, -.29), (.10, -.29)], .16, 3, bev=.01)
        o.data.transform(Euler((0, 0, a)).to_matrix().to_4x4())


def cannon():
    pa, po, st, oc = paint(), poly(), steel(), ochre()
    b = 4
    cyl(po, .15, .24, (0, 0, 0), X, b, seg=24, bev=.03)
    loft(pa, [(-.62, ring(24, .15, .17, 0, 0, 4)), (-.30, ring(24, .19, .21, 0, 0, 4)), (.40, ring(24, .18, .19, 0, 0, 4)), (.62, ring(24, .13, .13, 0, 0, 3))], b, bev=.02)
    prism(oc, [(-.20, .195), (.20, .185), (.20, .215), (-.20, .225)], .20, b, bev=.008)
    for i in range(6):
        a = i * math.pi / 3
        cyl(st, .026, 1.05, (math.cos(a) * .078, 1.08, math.sin(a) * .078), Y, b, seg=12, bev=.004, hollow=.010)
    for y in (.78, 1.18, 1.52):
        cyl(st, .118, .045, (0, y, 0), Y, b, seg=28, bev=.008)
    box(po, (.26, .56, .30), (0, -.12, -.30), bone=b, bev=.05)
    for i in range(7):
        box(oc, (.12, .035, .07), (.0, -.12 + math.sin(i * .4) * .02, -.16 - i * .0), bone=b, bev=.008) if i == 0 else None
    tube(po, [(.0, -.40, -.30), (.0, -.75, -.25), (.0, -.86, .0)], .06, b, 12, 2)


def howitzer():
    pa, hu, po, st, oc, ru = paint(), hull(), poly(), steel(), ochre(), rubber()
    b = 5
    cyl(hu, .78, .22, (0, 0, .52), bone=b, seg=36, bev=.05)
    cyl(st, .60, .16, (0, 0, .70), bone=b, seg=36, bev=.03)
    cyl(po, .34, .50, (0, 0, .28), bone=b, seg=28, bev=.05)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        R = Euler((0, 0, a)).to_matrix().to_4x4()
        n0 = len(PARTS)
        loft(pa, [(.45, ring(14, .13, .13, 0, .46, 4)), (2.20, ring(14, .09, .09, 0, .16, 4))], b, bev=.015)
        prism(st, [(2.05, .22), (2.60, .10), (2.72, -.35), (2.55, -.38), (2.35, .0), (2.05, .02)], .30, b, bev=.02)
        cyl(st, .05, .75, (0, 2.12, .30), bone=b, seg=14, bev=.01)
        cyl(oc, .075, .07, (0, 2.12, .66), bone=b, seg=16, bev=.012)
        tube(ru, [(.10, .50, .56), (.16, 1.2, .42), (.10, 2.0, .26)], .022, b, 8, 2)
        for o in PARTS[n0:]:
            o.data.transform(R)
    # cheeks that carry the trunnions, gunner's step, ready rounds
    for s in (-1, 1):
        prism(hu, [(-.72, .76), (.62, .76), (.34, 1.92), (-.05, 1.98), (-.38, 1.86)], .10, b, (s * .42, 0, 0), bev=.03)
        prism(oc, [(-.40, 1.16), (.34, 1.16), (.30, 1.28), (-.38, 1.28)], .11, b, (s * .42, 0, 0), bev=.015)
        cyl(st, .15, .16, (s * .46, .02, 1.72), X, b, seg=24, bev=.03)
        bolts(st, [(s * .48, y, z) for y, z in ((-.55, .88), (.45, .88), (-.30, 1.55), (.20, 1.50))], .022, X, b)
    box(po, (.42, .32, .52), (-.74, -.15, 1.14), bone=b, bev=.05)
    box(lamp((.30, .80, .85), .28, 'dial'), (.02, .20, .13), (-.955, -.15, 1.24), bone=b, bev=.006)
    box(st, (.55, .60, .05), (-.95, -.15, .80), bone=b, bev=.015)
    # barrel, origin at the trunnion
    b = 6
    cyl(po, .19, .62, (0, 0, 0), X, b, seg=28, bev=.03)
    loft(hu, [(-1.05, ring(28, .22, .22, 0, 0, 4)), (-.45, ring(28, .26, .26, 0, 0, 4)), (.55, ring(28, .20, .20, 0, 0, 3)), (.95, ring(28, .145, .145))], b, bev=.02)
    cyl(st, .098, 2.9, (0, 2.25, 0), Y, b, seg=28, bev=.01, r2=.084)
    cyl(pa, .13, .55, (0, 1.28, 0), Y, b, seg=28, bev=.02)
    for i in range(3):
        cyl(po, .150, .10, (0, 3.42 + i * .15, 0), Y, b, seg=28, bev=.02)
    cyl(st, .105, .55, (0, 3.60, 0), Y, b, seg=28, bev=.01, hollow=.035)
    for s in (-1, 1):
        tube(st, [(s * .15, -.75, .24), (s * .15, 1.15, .20)], .042, b, 14, 0)
        tube(po, [(s * .15, -.90, .24), (s * .15, .25, .22)], .062, b, 14, 0)
    box(st, (.36, .20, .42), (0, -1.12, 0), bone=b, bev=.03)
    tube(st, [(.18, -1.12, .12), (.40, -1.12, .16), (.42, -1.12, .30)], .022, b, 8, 1)


def bot():
    pa, po, st, oc, ru, wh = paint(), poly(), steel(), ochre(), rubber(), bone_white()
    b = 7
    loft(oc, [(-.52, ring(20, .30, .16, 0, .46, 5)), (-.20, ring(20, .34, .20, 0, .48, 5)), (.34, ring(20, .32, .17, 0, .45, 5)), (.56, ring(20, .22, .09, 0, .40, 5))], b, bev=.02)
    for s in (-1, 1):
        prof = [(-.62, .16), (-.50, .02), (.48, .02), (.68, .20), (.62, .36), (.40, .42), (-.44, .42), (-.62, .32)]
        prism(ru, prof, .20, b, (s * .42, 0, 0), bev=.03)
        for i in range(13):
            box(ru, (.22, .035, .03), (s * .42, -.48 + i * .08, .012), bone=b, bev=.006)
            box(ru, (.22, .035, .03), (s * .42, -.44 + i * .07, .43), bone=b, bev=.006)
        for y in (-.42, -.14, .14, .42):
            cyl(st, .10, .03, (s * .535, y, .17), X, b, seg=20, bev=.008)
        prism(pa, [(-.50, .30), (.44, .30), (.50, .44), (-.46, .47)], .24, b, (s * .42, 0, 0), bev=.015)
    # a neck with one round lamp for a face
    tube(st, [(.12, .22, .60), (.12, .20, .86), (.10, .26, .98)], .028, b, 10, 1)
    cyl(po, .115, .16, (.10, .30, 1.02), Y, b, seg=28, bev=.02)
    cyl(lamp(), .080, .02, (.10, .386, 1.02), Y, b, seg=24, bev=.004)
    for s in (-1, 1):
        prism(wh, [(-.06, .06), (.08, .10), (.08, .13), (-.06, .10)], .03, b, (.10 + s * .07, .30, 1.02), (0, s * .5, 0), bev=.005)
    box(pa, (.40, .34, .22), (-.06, -.30, .74), bone=b, bev=.03)
    cyl(st, .075, .40, (-.18, -.28, .92), X, b, seg=18, bev=.02)
    tube(ru, [(-.20, -.10, .80), (-.30, .10, .84), (-.22, .30, .74)], .020, b, 8, 2)
    # arm: two links and a torch, origin at the shoulder, along +Y
    b = 8
    cyl(po, .075, .14, (0, 0, 0), X, b, seg=20, bev=.02)
    tube(oc, [(0, 0, 0), (0, .30, .24)], .045, b, 14, 0)
    cyl(po, .062, .13, (0, .30, .24), X, b, seg=20, bev=.02)
    tube(oc, [(0, .30, .24), (0, .72, .12)], .036, b, 14, 0)
    cyl(st, .045, .12, (0, .74, .11), (math.pi / 2 + .3, 0, 0), b, seg=16, bev=.012)
    cyl(st, .020, .14, (0, .84, .07), (math.pi / 2 + .4, 0, 0), b, seg=12, bev=.004, r2=.010)
    tube(ru, [(.05, .02, .06), (.07, .28, .36), (.05, .55, .26), (.02, .74, .16)], .013, b, 8, 2)


def barricade(b, broken):
    pa, hu, po, st, oc, wh = paint(), hull(), poly(), steel(), ochre(), bone_white()
    n0 = len(PARTS)
    lean = -.20
    outl = [(-.78, .06), (.78, .06), (.78, 1.18), (.62, 1.36), (-.62, 1.36), (-.78, 1.18)]
    for i, x in enumerate((-1.62, 0, 1.62)):
        prism(hu, outl, .11, b, (x, 0, 0), (lean, 0, 0), bev=.03, axis='y')
        prism(pa, [(-.60, .16), (.60, .16), (.60, .62), (-.60, .62)], .05, b, (x, .085, .02), (lean, 0, 0), bev=.02, axis='y')
        prism(oc if i != 1 else wh, [(-.60, .74), (.60, .74), (.60, .84), (-.60, .84)], .03, b, (x, .085, 0), (lean, 0, 0), bev=.008, axis='y')
        prism(po, [(-.46, 1.02), (.46, 1.02), (.46, 1.13), (-.46, 1.13)], .04, b, (x, .075, 0), (lean, 0, 0), bev=.01, axis='y')
        tube(st, [(x - .42, -.02, .95), (x - .42, -.85, .04)], .035, b, 10, 0)
        tube(st, [(x + .42, -.02, .95), (x + .42, -.85, .04)], .035, b, 10, 0)
        box(st, (1.10, .16, .05), (x, -.86, .03), bone=b, bev=.012)
        box(po, (1.52, .32, .07), (x, .02, .04), bone=b, bev=.02)
        for s in (-1, 1):
            cyl(st, .045, .05, (x + s * .66, .045 + .07, 1.0), (math.pi / 2 + lean, 0, 0), b, seg=16, bev=.01)
    for x in (-.81, .81):
        for z in (.30, .72, 1.10):
            cyl(st, .045, .26, (x, .06 + z * .2, z), bone=b, seg=14, bev=.01)
    if broken:
        # torn and pushed over: everything above the knee is bent back and pulled apart
        from mathutils import noise as N
        for o in PARTS[n0:]:
            me = o.data
            for v in me.vertices:
                c = v.co
                k = max(0, min(1, (c.z - .12) / 1.1))
                w = .55 + .45 * math.sin(c.x * 1.7 + .6)
                q = N.noise_vector(Vector((c.x * 1.9, c.y * 1.9, c.z * 1.9 + 4)))
                a = 1.15 * w * k
                z = c.z - .12
                c.y, c.z = c.y - math.sin(a) * z * 1.0, .12 + math.cos(a) * z
                c += q * .16 * k
                if c.z < .02:
                    c.z = .02
            me.update()


def flak():
    pa, hu, po, st, oc, ru = paint(), hull(), poly(), steel(), ochre(), rubber()
    b = 11
    cyl(hu, .62, .40, (0, 0, .62), bone=b, seg=32, bev=.06, r2=.50)
    cyl(st, .46, .10, (0, 0, .87), bone=b, seg=32, bev=.02)
    for k in range(3):
        a = k * 2 * math.pi / 3
        R = Euler((0, 0, a)).to_matrix().to_4x4()
        n0 = len(PARTS)
        prism(pa, [(.30, .48), (.55, .74), (1.35, .22), (1.35, .08), (1.10, .06)], .22, b, bev=.025)
        box(st, (.42, .42, .08), (0, 1.38, .05), bone=b, bev=.025)
        cyl(oc, .05, .16, (0, 1.38, .14), bone=b, seg=14, bev=.012)
        for o in PARTS[n0:]:
            o.data.transform(R)
    b = 12  # origin on the turntable; guns along +Y
    box(hu, (.74, .86, .52), (0, -.10, .34), bone=b, bev=.07, taper=(.82, .78))
    box(po, (.50, .10, .26), (0, .34, .36), bone=b, bev=.03)
    cyl(st, .07, .06, (.13, .40, .38), Y, b, seg=20, bev=.01)
    cyl(lamp((1.0, .30, .12), .75, 'red'), .032, .05, (-.12, .40, .42), Y, b, seg=16, bev=.004)
    for s in (-1, 1):
        cyl(po, .16, .22, (s * .47, .02, .42), X, b, seg=24, bev=.03)
        box(pa, (.22, .92, .34), (s * .66, .02, .42), bone=b, bev=.04)
        prism(oc, [(-.30, .10), (.10, .10), (.10, .16), (-.30, .16)], .235, b, (s * .66, .0, .42), bev=.01)
        for dz in (-.075, .085):
            cyl(st, .034, 1.35, (s * .66, 1.10, .42 + dz), Y, b, seg=16, bev=.004)
            cyl(po, .054, .30, (s * .66, 1.70, .42 + dz), Y, b, seg=16, bev=.01, hollow=.018)
            cyl(po, .055, .34, (s * .66, .62, .42 + dz), Y, b, seg=16, bev=.01)
        cyl(st, .20, .16, (s * .66, -.22, .16), X, b, seg=24, bev=.03)
    # a search dish on top, listening
    tube(st, [(0, -.28, .58), (0, -.30, .86)], .04, b, 12, 0)
    loft(po, [(-.02, ring(24, .10, .07, 0, .98)), (.04, ring(24, .30, .17, 0, .98)), (.12, ring(24, .42, .24, 0, .98)), (.105, ring(24, .40, .22, 0, .98)), (.03, ring(24, .26, .14, 0, .98))], b, (0, -.32, 0), bev=.004)
    tube(st, [(0, -.28, .98), (0, -.02, .98)], .012, b, 8, 0)


def mast():
    st, pa, oc, po, ru = steel(), paint(), ochre(), poly(), rubber()
    b = 13
    H = 8.2
    box(paint(), (1.5, 1.5, .16), (0, 0, .08), bone=b, bev=.03)
    P = [(.42 * math.cos(a), .42 * math.sin(a)) for a in (math.pi / 2, math.pi / 2 + 2.094, math.pi / 2 + 4.189)]
    q = lambda k, z: (P[k % 3][0] * (1 - z / H * .55), P[k % 3][1] * (1 - z / H * .55), z)
    for k in range(3):
        tube(st, [q(k, .1), q(k, H)], .032, b, 8, 0)
        for i in range(11):
            z = .3 + i * .72
            tube(st, [q(k, z), q(k + 1, z + .72 if z + .72 < H else H)], .014, b, 6, 0)
            tube(st, [q(k, z), q(k + 1, z)], .014, b, 6, 0)
        a = (math.pi / 2, math.pi / 2 + 2.094, math.pi / 2 + 4.189)[k]
        tube(st, [q(k, H * .72), (3.0 * math.cos(a), 3.0 * math.sin(a), .02)], .009, b, 6, 0)
        cyl(oc, .06, .30, (3.0 * math.cos(a), 3.0 * math.sin(a), .10), bone=b, seg=12, bev=.01)
    box(oc, (.62, .50, .10), (0, 0, 5.2), bone=b, bev=.02)
    for a, z in ((.4, 6.3), (2.6, 7.0)):
        c, s = math.cos(a), math.sin(a)
        d = loft(po, [(-.02, ring(24, .06)), (.05, ring(24, .28)), (.16, ring(24, .42)), (.145, ring(24, .40)), (.04, ring(24, .24))], b, bev=.004)
        d.data.transform(Matrix.Translation((c * .36, s * .36, z)) @ Matrix.Rotation(a - math.pi / 2, 4, 'Z') @ Matrix.Rotation(.25, 4, 'X'))
    tube(st, [(0, 0, H - .3), (0, 0, H + 1.5)], .018, b, 8, 0)
    cyl(lamp((1.0, .30, .12), .75, 'red'), .06, .12, (0, 0, H + .1), bone=b, seg=16, bev=.02)
    box(pa, (.56, .34, .82), (0, -.52, .60), bone=b, bev=.04)
    box(lamp((.30, .80, .85), .28, 'dial'), (.30, .02, .18), (0, -.70, .78), bone=b, bev=.006)
    tube(ru, [(.12, -.40, 1.0), (.10, -.10, 1.5), (.03, .0, 3.0), (.02, .0, 5.2)], .02, b, 8, 2)


def pod():
    hu, po, st, oc, ru, wh = hull(), poly(), steel(), ochre(), rubber(), bone_white()
    b = 14
    burnt = mat('burnt', (.022, .019, .017), .88, wear=(.16, .13, .11), worn=.5, dirt=.8, bump=.5, grain=60, edge=.02, var=.6)
    # a teardrop that came down hard: scorched below, its door blown off
    n = 10
    prof = [(.62, -.35), (1.02, .05), (1.12, .55), (1.05, 1.55), (.82, 2.40), (.42, 2.90)]
    for k in range(n):
        if k in (0, 1):  # the way out, toward +Y
            continue
        a0, a1 = [(k + d) * 2 * math.pi / n + math.pi / 2 - 2 * math.pi / n for d in (.03, .97)]
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            bm = bmesh.new()
            v = []
            for rr in (0, -.10):
                for r, z, a in ((r0, z0, a0), (r0, z0, a1), (r1, z1, a1), (r1, z1, a0)):
                    v.append(bm.verts.new(((r + rr) * math.cos(a), (r + rr) * math.sin(a), z + (.015 if z == z0 else -.015))))
            for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
                bm.faces.new([v[i] for i in f])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            from_bm(bm, burnt if z0 < .5 else (oc if z0 == 1.55 and k in (3, 4) else hu), b, bev=.02)
    cyl(po, .52, .30, (0, 0, 2.92), bone=b, seg=24, bev=.06, r2=.34)
    cyl(burnt, .98, .20, (0, 0, .10), bone=b, seg=28, bev=.04)
    box(po, (.62, .14, 1.30), (0, -.58, 1.25), (.08, 0, 0), b, .05)
    box(ru, (.50, .10, 1.10), (0, -.48, 1.22), (.08, 0, 0), b, .04)
    for s in (-1, 1):
        tube(oc, [(s * .30, -.55, 1.95), (s * .34, .02, 1.75), (s * .30, .18, 1.15), (s * .26, .02, .80)], .042, b, 12, 2)
        box(strap(), (.06, .02, .9), (s * .14, -.42, 1.3), (.08, 0, 0), b, .004)
    box(lamp((1.0, .30, .12), .75, 'red'), (.30, .04, .05), (0, -.30, 2.42), bone=b, bev=.01)
    for k in range(4):
        a = k * math.pi / 2 + .785
        prism(st, [(.85, .20), (1.45, -.22), (1.60, -.22), (1.22, .60), (1.02, .70)], .10, b, bev=.02).data.transform(Euler((0, 0, a)).to_matrix().to_4x4())
    d = prism(hu, [(-.52, 0), (.52, 0), (.56, 1.0), (.34, 1.9), (-.34, 1.9), (-.56, 1.0)], .12, b, bev=.03, axis='z')
    d.data.transform(Matrix.Translation((.5, 1.7, .10)) @ Matrix.Rotation(.5, 4, 'Z') @ Matrix.Rotation(.05, 4, 'X'))


def rack():
    pa, po, st, oc, ru, wh = paint(), poly(), steel(), ochre(), rubber(), bone_white()
    b = 15
    box(st, (.62, .50, .06), (0, 0, .03), bone=b, bev=.015)
    tube(st, [(0, -.12, .05), (0, -.12, .75)], .05, b, 14, 0)
    box(wh, (.58, .24, .72), (0, 0, 1.06), bone=b, bev=.04)
    box(po, (.48, .06, .50), (0, .11, 1.10), bone=b, bev=.02)
    for i in range(4):
        x = -.165 + i * .11
        cyl(oc, .030, .24, (x, .155, 1.13), bone=b, seg=16, bev=.008)
        cyl(st, .022, .10, (x, .155, 1.29), bone=b, seg=14, bev=.004)
        cyl(ru, .034, .06, (x, .155, .99), bone=b, seg=14, bev=.008)
    prism(oc, [(-.05, -.14), (.05, -.14), (.05, .14), (-.05, .14)], .02, b, (0, .125, .80), bev=.004, axis='y')
    prism(oc, [(-.14, -.05), (.14, -.05), (.14, .05), (-.14, .05)], .021, b, (0, .125, .80), bev=.004, axis='y')
    box(lamp((.30, .80, .85), .28, 'dial'), (.42, .03, .03), (0, .125, 1.385), bone=b, bev=.006)


def stores():
    pa, hu, po, st, oc, ru, wh = paint(), hull(), poly(), steel(), ochre(), rubber(), bone_white()
    b = 16  # ammunition: a case with the lid thrown back
    box(pa, (.92, .52, .40), (0, 0, .22), bone=b, bev=.025)
    box(pa, (.94, .06, .42), (0, -.31, .60), (-.28, 0, 0), b, .02)
    box(po, (.80, .40, .06), (0, 0, .415), bone=b, bev=.015)
    for i in range(5):
        box(po, (.085, .30, .14), (-.30 + i * .15, .0, .47), (0, .06, 0), b, .012)
        box(oc, (.060, .20, .03), (-.30 + i * .15, .0, .55), (0, .06, 0), b, .006)
    for s in (-1, 1):
        box(st, (.05, .10, .16), (s * .47, 0, .28), bone=b, bev=.01)
        box(st, (.07, .03, .10), (s * .26, .27, .36), bone=b, bev=.008)
    prism(wh, [(-.20, .14), (.20, .14), (.20, .20), (-.20, .20)], .53, b, bev=.004, axis='y')
    b = 17  # generator
    box(oc, (1.62, .82, .16), (0, 0, .16), bone=b, bev=.03)
    box(hu, (1.18, .72, .66), (-.16, 0, .58), bone=b, bev=.05)
    for i in range(9):
        box(po, (.05, .74, .40), (-.60 + i * .085, 0, .60), (0, .35, 0), b, .008)
    cyl(st, .26, .34, (.62, 0, .52), X, b, seg=28, bev=.03)
    cyl(po, .20, .12, (.80, 0, .52), X, b, seg=28, bev=.02)
    tube(st, [(.10, .20, .88), (.10, .20, 1.14), (.22, .26, 1.24)], .045, b, 12, 1)
    for s in (-1, 1):
        tube(st, [(-.76, s * .40, .10), (-.76, s * .40, 1.02), (.80, s * .40, 1.02), (.80, s * .40, .10)], .026, b, 10, 1)
    box(po, (.30, .05, .26), (.18, .385, .62), bone=b, bev=.015)
    box(lamp((1.0, .55, .2), .30, 'round'), (.16, .02, .07), (.18, .415, .67), bone=b, bev=.004)
    tube(ru, [(.30, .40, .52), (.55, .62, .20), (.95, .66, .04), (1.5, .90, .03)], .024, b, 8, 2)
    b = 18  # fuel
    prof = [(.0, .285), (.03, .30), (.30, .29), (.32, .305), (.35, .29), (.60, .29), (.62, .305), (.65, .29), (.88, .30), (.90, .285)]
    loft(oc, [(z, ring(28, r)) for z, r in prof], b, axis='z', bev=.004)
    cyl(st, .255, .012, (0, 0, .897), bone=b, seg=28, bev=.003)
    cyl(st, .036, .04, (.14, .06, .91), bone=b, seg=14, bev=.008)
    prism(wh, [(-.12, .42), (.12, .42), (0, .58)], .585, b, bev=.002, axis='y')
    b = 19  # a mine that listens
    cyl(po, .24, .07, (0, 0, .045), bone=b, seg=28, bev=.02, r2=.20)
    cyl(st, .13, .05, (0, 0, .095), bone=b, seg=24, bev=.015)
    cyl(lamp((1.0, .30, .12), .75, 'red'), .034, .03, (0, 0, .128), bone=b, seg=16, bev=.008)
    for k in range(3):
        a = k * 2.094
        box(st, (.06, .20, .03), (math.sin(a) * .27, math.cos(a) * .27, .025), (0, 0, -a), b, .008)


def flag():
    st, oc = steel(), ochre()
    from mathutils import noise as N
    b = 20
    tube(st, [(0, 0, -.2), (.05, .02, 1.9), (.12, .03, 3.7)], .026, b, 10, 1)
    red = mat('flag', (.20, .035, .022), .95, dirt=.8, bump=.4, grain=300, weave=200, var=.6)
    bm = bmesh.new()
    W, H = 34, 22
    g = {}
    for i in range(W):
        for j in range(H):
            u, v = i / (W - 1), j / (H - 1)
            x = .11 + u * 1.75
            z = 3.58 - v * 1.1 - u * u * .55
            y = .03 + math.sin(u * 7 + v * 1.2) * .13 * u + math.sin(u * 13 - v * 3) * .035 * u
            g[i, j] = bm.verts.new((x, y, z))
    for i in range(W - 1):
        for j in range(H - 1):
            u, v = i / (W - 1), j / (H - 1)
            tear = N.noise(Vector((u * 5.5, v * 9.5, 3.1)))
            if u > .72 + tear * .42 or (tear > .33 and u > .25) or abs(v - .52) < (u - .45) * .13:
                continue
            bm.faces.new((g[i, j], g[i + 1, j], g[i + 1, j + 1], g[i, j + 1]))
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    r = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))
    bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, .010, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    from_bm(bm, red, b)


def grave():
    pa, po, st, wh = paint(), poly(), steel(), bone_white()
    b = 21
    n0 = len(PARTS)
    # the rifle, muzzle down in the ground
    cyl(st, .013, .42, (0, 0, .10), bone=b, seg=12, bev=.002)
    loft(po, [(.28, ring(16, .026, .034, 0, 0, 4)), (.62, ring(16, .030, .040, 0, .004, 4))], b, axis='z', bev=.006)
    loft(pa, [(.60, ring(16, .028, .050, 0, .010, 4)), (.86, ring(16, .028, .058, 0, .012, 4))], b, axis='z', bev=.008)
    loft(po, [(.86, ring(16, .024, .045, 0, .012, 4)), (1.10, ring(16, .024, .068, 0, .030, 4))], b, axis='z', bev=.008)
    box(po, (.030, .16, .055), (0, .12, .73), (.18, 0, 0), b, .010)
    box(po, (.028, .10, .045), (0, .09, .88), (-.25, 0, 0), b, .010)
    for o in PARTS[n0:]:
        o.data.transform(Matrix.Rotation(.07, 4, 'X') @ Matrix.Rotation(.10, 4, 'Y'))
    # helmet on the stock, turned a little
    h = loft(pa, [(0, ring(28, .150, .175)), (.07, ring(28, .152, .180, 0, .0)), (.15, ring(28, .125, .150)), (.20, ring(28, .070, .090))], b, axis='z', bev=.01)
    v = loft(visor(), [(-.005, ring(24, .118, .05, 0, .150)), (.075, ring(24, .118, .05, 0, .145))], b, axis='z', bev=.015)
    r = loft(poly(), [(-.02, ring(28, .154, .182)), (.004, ring(28, .158, .186))], b, axis='z', bev=.006)
    for o in (h, v, r):
        o.data.transform(Matrix.Translation((.12, .02, 1.05)) @ Matrix.Rotation(.16, 4, 'Y') @ Matrix.Rotation(-.12, 4, 'X') @ Matrix.Rotation(.4, 4, 'Z'))
    # tags on a chain
    tube(st, [(.03, .06, .92), (.10, .14, .80), (.09, .15, .66)], .004, b, 6, 2)
    for k, a in ((0, .25), (1, -.2)):
        t = prism(wh if k else st, [(-.022, -.04), (.022, -.04), (.026, 0), (.022, .04), (-.022, .04), (-.026, 0)], .005, b, bev=.001, axis='y')
        t.data.transform(Matrix.Translation((.09 + k * .02, .15 + k * .012, .61)) @ Matrix.Rotation(a, 4, 'Y'))
    rk = mat('stone', (.10, .095, .088), .9, dirt=.6, bump=.8, grain=30, var=.6)
    for k in range(9):
        a = k * .7
        o = box(rk, (.20, .15, .11), (math.cos(a) * .20, math.sin(a) * .19, .03), (a, a * 2, a * 3), b, .045)
        rough(o, .02, 9)


def unwrap(ob, res, weight):
    """islands sized by how near the eye comes to the thing they are on"""
    ob.data.uv_layers.new(name='uv')
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    me = ob.data
    b = np.zeros(len(me.vertices), int)
    me.attributes['b0'].data.foreach_get('value', b)
    lv = np.zeros(len(me.loops), int)
    me.loops.foreach_get('vertex_index', lv)
    uv = np.zeros(len(me.loops) * 2)
    me.uv_layers['uv'].data.foreach_get('uv', uv)
    k = np.array([weight.get(int(x), 1.0) for x in range(b.max() + 1)])[b[lv]]
    uv = (uv.reshape(-1, 2) * k[:, None]).ravel()
    me.uv_layers['uv'].data.foreach_set('uv', uv)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin=2.5 / res, margin_method='FRACTION')
    bpy.ops.object.mode_set(mode='OBJECT')


if __name__ == '__main__':
    reset()
    ALL = [walker, limb, cannon, howitzer, bot, lambda: barricade(9, 0), lambda: barricade(10, 1), flak, mast, pod, rack, stores, flag, grave]
    for f in ALL:
        f()
    at = {0: (0, 0, 2.75), 1: (-3, 0, 1), 2: (-3.8, 0, 1), 3: (-4.8, 0, .33), 4: (0, 4, 2), 5: (6, 0, 0), 6: (6, .02, 1.72), 7: (10, 2, 0), 8: (9.8, 2.1, .75), 9: (14, 2, 0), 10: (14, -1.5, 0), 11: (10, -2, 0), 12: (10, -2, .92), 13: (19, 0, 0), 14: (6, -6, 0), 15: (9, -6, 0), 16: (10.3, -6, 0), 17: (12, -6, 0), 18: (13.7, -6, 0), 19: (14.6, -6, 0), 20: (16, -6, 0), 21: (17.6, -6, 0)}
    if PREVIEW:
        d = ARGS[ARGS.index('preview') + 1]
        for o in PARTS:
            o.data.transform(Matrix.Translation(at[o['bone']]))
        print('FACES', sum(len(o.data.polygons) for o in PARTS))
        shot(d + '/g0.png', (0, 0, 2.6), 13, 35, 14, (640, 480), 16, 60)
        shot(d + '/g1.png', (0, 1.0, 3.5), 1.9, 180, 8, (640, 480), 16, 18)
        shot(d + '/g2.png', (6, 0, 1.3), 11, 40, 14, (640, 480), 16, 50)
        shot(d + '/g3.png', (12, 0, .8), 13, 20, 14, (900, 480), 16, 45)
        shot(d + '/g4.png', (11.5, -6, 1), 15, 8, 12, (1100, 420), 16, 45)
        shot(d + '/g5.png', (19, 0, 4.5), 20, 30, 5, (320, 480), 16, 45)
    else:
        ob = join_all()
        unwrap(ob, 2048, {0: 1.7, 4: 1.4, 5: .8, 13: .45, 14: .8, 15: 1.5, 16: 1.1, 21: 2.2, 19: 1.4, 7: 1.2, 8: 1.4, 9: 1.0, 10: .8, 1: .9, 2: .9})
        bake(ob, 'gear', 2048, spp=(6, 20), quality=82, apart=tuple(range(1, 22)))
        ob.data.calc_loop_triangles()
        n = len(ob.data.loop_triangles)
        print('TRIS', n)
        write(ob, 'gear', ({None: .42, 0: .5, 19: .6, 21: .55, 20: .5, 13: .7}, {None: .12, 13: .3, 20: .2}), J=dict(hips=[yup(h) for h in HIPS], guns=[yup(g) for g in GUNS], thigh=THIGH, shin=SHIN))
