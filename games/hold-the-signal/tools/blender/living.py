"""The growths of the canyon. Bones: 0 egg, 1 burst husk, 2 spore chimney, 3 nest, 4 rib, 5 vertebra, 6 wall lobe, 7 lantern stalks, 8 root, 9 the hive tower."""
import random
from kit import *
from flesh import *

R = random.Random(5)


def lathe(m, prof, n=28, bone=0, wob=0.0, ph=0.0, lobes=5):
    secs = []
    for z, r in prof:
        secs.append((z, [(math.cos(a) * r * (1 + wob * math.sin(a * lobes + ph + z * 2.2)), math.sin(a) * r * (1 + wob * math.sin(a * lobes + ph + z * 2.2 + 1))) for a in [2 * math.pi * i / n for i in range(n)]]))
    return loft(m, secs, bone, axis='z')


def egg():
    b = 0
    P = [lathe(meat(), [(0.0, .30), (.12, .40), (.38, .47), (.66, .43), (.90, .30), (1.04, .15), (1.10, .05)], 40, b, .035, 0, 4)]
    for i in range(7):
        a = i * 2 * math.pi / 7 + .2
        P.append(tube(meat(), [(math.cos(a) * .62, math.sin(a) * .62, -.05), (math.cos(a) * .46, math.sin(a) * .46, .10), (math.cos(a + .15) * .47, math.sin(a + .15) * .47, .45), (math.cos(a + .3) * .30, math.sin(a + .3) * .30, .92)], .055, b, 8, 2, lambda t: 1.35 - t))
    e = fuse(P, .028, 3)
    rough(e, .022, 5, 3)
    apply(e, ('DECIMATE', dict(ratio=.30)))
    # the lids: four lips drawn shut
    for i in range(4):
        a = i * math.pi / 2 + .3
        tube(rind(), [(math.cos(a) * .37, math.sin(a) * .37, .72), (math.cos(a) * .33, math.sin(a) * .33, .90), (math.cos(a) * .19, math.sin(a) * .19, 1.06), (math.cos(a) * .03, math.sin(a) * .03, 1.12)], .075, b, 9, 2, lambda t: .15 + 1.0 * math.sin(math.pi * min(1, t * .8 + .1)))
    # the brood shows through the skin between the cords, a slit to each gap and no two alike
    for i in range(7):
        a = (i + .5) * 2 * math.pi / 7 + .33
        h, z = R.uniform(.13, .27), R.uniform(.38, .52)
        o = lathe(yolk(), [(-h, .006), (-h * .7, .030), (0, .046), (h * .6, .034), (h, .006)], 10, b)
        o.data.transform(Matrix.Translation((math.cos(a) * .442, math.sin(a) * .442, z)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(-.10, 4, 'Y') @ Matrix.Scale(.55, 4, (1, 0, 0)))


def husk():
    b = 1
    P = [lathe(meat(), [(0.0, .34), (.10, .46), (.24, .50), (.36, .47)], 32, b, .05, 1, 4)]
    for i in range(6):
        a = i * 2 * math.pi / 6
        c, s = math.cos(a), math.sin(a)
        for k in (-.22, 0, .22):
            c2, s2 = math.cos(a + k), math.sin(a + k)
            P.append(tube(meat(), [(c2 * .44, s2 * .44, .26), (c2 * .60, s2 * .60, .52), (c * .92, s * .92, .50 - .12 * (i % 2)), (c * 1.08, s * 1.08, .22)], .062, b, 8, 2, lambda t: 1.15 - .75 * t))
    e = fuse(P, .030, 3)
    rough(e, .03, 5, 3)
    apply(e, ('DECIMATE', dict(ratio=.30)))
    lathe(yolk(), [(.18, .30), (.33, .36), (.36, .20), (.37, .02)], 20, b, .06)


def chimney():
    b = 2
    prof = [(-.3, 1.15), (.1, .92), (.6, .66), (1.3, .50), (2.1, .44), (2.8, .52), (3.15, .64), (3.3, .60), (3.25, .46), (2.9, .30), (2.5, .22)]
    P = [lathe(meat(), prof, 40, b, .07, 0, 6)]
    for i in range(9):
        a = i * .698 + R.uniform(-.1, .1)
        w = R.uniform(.7, 1.15)
        P.append(tube(meat(), [(math.cos(a) * 1.7 * w, math.sin(a) * 1.7 * w, -.25), (math.cos(a) * .95, math.sin(a) * .95, .20), (math.cos(a + .3) * .58, math.sin(a + .3) * .58, 1.2), (math.cos(a + .5) * .50, math.sin(a + .5) * .50, 2.4), (math.cos(a + .6) * .62, math.sin(a + .6) * .62, 3.2)], .15, b, 10, 2, lambda t: 1.4 - t))
    for i in range(11):  # a torn lip, not a turned edge
        a, q = i * .571 + R.uniform(-.12, .12), R.uniform(.25, .75)
        P.append(tube(meat(), [(math.cos(a) * .60, math.sin(a) * .60, 2.95), (math.cos(a) * .66, math.sin(a) * .66, 3.25), (math.cos(a) * (.60 + .3 * q), math.sin(a) * (.60 + .3 * q), 3.28 + q * .5)], .11, b, 8, 2, lambda t: 1.3 - .9 * t))
    e = fuse(P, .055, 3)
    rough(e, .07, 2.2, 4)
    rough(e, .035, 6, 3, True)
    apply(e, ('DECIMATE', dict(ratio=.42)))
    lathe(cold(), [(2.45, .20), (2.75, .27), (2.78, .02)], 16, b)
    for i in range(10):
        a, z = R.uniform(0, 6.28), R.uniform(.5, 2.6)
        r = .60 if z < 1 else .50
        o = lathe(cold(), [(-.06, .01), (0, .055), (.06, .01)], 8, b)
        o.data.transform(Matrix.Translation((math.cos(a) * r, math.sin(a) * r, z)))


def nest():
    b = 3
    P = []
    bl = lambda x, y, z, r: P.append(cyl(meat(), r * .5, r, (x, y, z), bone=b, seg=14, bev=r * .45))
    for i in range(26):
        a, k = R.uniform(0, 6.28), R.random() ** .7
        rr = 2.6 * k
        z = 2.7 * (1 - k ** 1.7) * R.uniform(.55, 1)
        P.append(lathe(meat(), [(-.9, .05), (-.6, .62), (0, .85), (.6, .60), (.9, .05)], 14, b))
        P[-1].data.transform(Matrix.Translation((math.cos(a) * rr, math.sin(a) * rr, z)) @ Matrix.Scale(R.uniform(.8, 1.25), 4))
    P.append(lathe(meat(), [(-.4, 3.3), (.3, 2.9), (1.2, 2.2), (2.2, 1.3), (2.9, .5)], 30, b, .08))
    for i in range(12):
        a = i * .5236 + R.uniform(-.2, .2)
        l = R.uniform(3.6, 5.0)
        P.append(tube(meat(), [(math.cos(a) * l, math.sin(a) * l, -.3), (math.cos(a) * 3.2, math.sin(a) * 3.2, .25), (math.cos(a + .2) * 2.3, math.sin(a + .2) * 2.3, 1.3), (math.cos(a + .5) * 1.1, math.sin(a + .5) * 1.1, 2.9)], .34, b, 10, 2, lambda t: 1.2 - .7 * t))
    e = fuse(P, .11, 2)
    rough(e, .16, 1.1, 4)
    rough(e, .06, 3.5, 3, True)
    apply(e, ('DECIMATE', dict(ratio=.55)))
    # mouths, each with a ring of teeth and a glow far back
    for a, z, r in ((1.57, .95, .85), (3.5, 1.35, .62), (5.6, 1.15, .70), (.2, 1.9, .45), (2.6, 2.3, .42)):
        q = Matrix.Translation((math.cos(a) * (3.05 - z * .72), math.sin(a) * (3.05 - z * .72), z)) @ Matrix.Rotation(a - math.pi / 2, 4, 'Z') @ Matrix.Rotation(-math.pi / 2 + .25, 4, 'X')
        o = lathe(rind(), [(-.5, r * .62), (0, r * .98), (.22, r * 1.05), (.30, r * .92), (.12, r * .74), (-.45, r * .55)], 26, b, .05)
        o.data.transform(q)
        o = lathe(yolk(), [(-.42, r * .60), (-.30, r * .02)], 18, b)
        o.data.transform(q)
        n = 11
        for i in range(n):
            t = i * 2 * math.pi / n
            c, s = math.cos(t), math.sin(t)
            o = tube(tooth(), [(c * r * .90, s * r * .90, .22), (c * r * .80, s * r * .80, .42), (c * r * .52, s * r * .52, .52)], .06 * (r / .7), b, 7, 1, lambda t: 1.1 - t)
            o.data.transform(q)
    for i in range(16):
        a, z = R.uniform(0, 6.28), R.uniform(.4, 2.5)
        rr = 3.0 - z * .78
        o = lathe(yolk(), [(-.22, .02), (-.1, .19), (.08, .20), (.22, .02)], 12, b)
        o.data.transform(Matrix.Translation((math.cos(a) * rr, math.sin(a) * rr, z)) @ Matrix.Scale(R.uniform(.6, 1.3), 4))


def rib():
    """one unit tall, foot at the origin, leaning over +X: flat in section with a groove along it, thick at the root, broken off at the tip"""
    b = 4
    pts = [(0, 0, -.14), (-.10, .02, .10), (-.16, .03, .40), (-.06, .02, .74), (.16, .0, .97), (.42, -.02, 1.06), (.62, -.03, 1.02)]
    P = [tube(bone(), [(x, y + d, z) for x, y, z in pts], .046, b, 14, 3, lambda t: 1.22 - .72 * t ** 1.5) for d in (-.034, .034)]
    P.append(tube(bone(), [(-.150, .0, .30), (-.115, .0, .56), (-.03, .0, .78), (.10, 0, .93)], .036, b, 10, 2, lambda t: 1 - 1.2 * abs(t - .5)))
    P.append(tube(bone(), [(-.02, 0, -.14), (.055, .0, .03), (-.05, .0, .20)], .062, b, 10, 2, lambda t: 1.2 - .7 * t))
    for i in range(3):  # splinters where it broke
        P.append(tube(bone(), [(.56, -.03 + .03 * (i - 1), 1.035), (.66 + .03 * i, -.03 + .045 * (i - 1), 1.0 - .02 * i)], .020, b, 6, 1, lambda t: 1.1 - t))
    e = fuse(P, .0115, 4)
    rough(e, .012, 5, 4)
    rough(e, .0055, 26, 3, True)
    apply(e, ('DECIMATE', dict(ratio=.24)))


def vertebra():
    b = 5
    P = [cyl(bone(), .42, .55, (0, 0, 0), Y, b, seg=20, bev=.12), tube(bone(), [(0, 0, .3), (0, -.12, .8), (0, -.38, 1.35)], .15, b, 10, 2, lambda t: 1.2 - .7 * t)]
    for s in (-1, 1):
        P.append(tube(bone(), [(s * .25, 0, .12), (s * .72, -.06, .30), (s * 1.0, -.16, .22)], .13, b, 10, 2, lambda t: 1.2 - .6 * t))
    e = fuse(P, .045, 4)
    rough(e, .05, 3, 4)
    apply(e, ('DECIMATE', dict(ratio=.35)))


def lobe():
    """half of a wall that shuts: foot at the origin, five tall, curling toward +X with teeth along the closing edge"""
    b = 6
    P = []
    for i, (y, h, l) in enumerate(((-1.6, 4.0, .9), (-.8, 5.0, 1.25), (0, 5.4, 1.4), (.8, 4.9, 1.2), (1.6, 3.9, .85))):
        P.append(tube(meat(), [(-1.1, y * 1.25, -.6), (-.75, y * 1.1, h * .25), (-.42, y, h * .55), (l * .35, y * .72, h * .88), (l, y * .45, h)], .78, b, 14, 2, lambda t: 1.15 - .72 * t))
    for i in range(6):
        y = -2 + i * .8
        P.append(tube(meat(), [(-2.6, y * 1.6, -.5), (-1.5, y * 1.2, .3), (-1.0, y, 1.6), (-.6, y * .8, 3.0)], .24, b, 10, 2, lambda t: 1.3 - .7 * t))
    e = fuse(P, .12, 3)
    rough(e, .16, 1.1, 4)
    rough(e, .05, 3.6, 3, True)
    apply(e, ('DECIMATE', dict(ratio=.6)))
    for i in range(9):
        t = i / 8
        z = .5 + 4.3 * t
        x = .26 + .55 * t ** 2.4
        for s in (-1, 1):
            y = s * .42 * (1 - .5 * t)
            tube(tooth(), [(x - .3, y, z), (x + .22, y * .8, z + .06), (x + .70 - .2 * t, y * .5, z + .26)], .10, b, 8, 2, lambda u: 1.15 - u)
    for i in range(12):
        a, z = R.uniform(-1.7, 1.7), R.uniform(.6, 4)
        o = lathe(cold(), [(-.12, .01), (0, .085), (.12, .01)], 9, b)
        o.data.transform(Matrix.Translation((-.10 + .1 * z - abs(a) * .13, a, z)))


def stalks():
    b = 7
    for i in range(6):
        a, h = i * 1.05 + R.uniform(-.3, .3), R.uniform(.5, 1.35)
        x, y, l = math.cos(a) * .22, math.sin(a) * .22, R.uniform(.15, .5)
        P = [(x, y, -.1), (x * 1.6, y * 1.6, h * .5), (x * 1.6 + math.cos(a) * l * .5, y * 1.6 + math.sin(a) * l * .5, h), (x * 1.6 + math.cos(a) * l, y * 1.6 + math.sin(a) * l, h * .93)]
        tube(rind(), P, .032, b, 7, 2, lambda t: 1.5 - .9 * t)
        o = lathe(cold(), [(-.13, .01), (-.09, .06), (0, .078), (.06, .05), (.09, .01)], 10, b)
        o.data.transform(Matrix.Translation(Vector(P[-1]) + Vector((0, 0, -.06))))
    e = lathe(meat(), [(-.15, .5), (.02, .36), (.12, .16), (.14, .01)], 16, b, .15)


def root():
    b = 8
    P = [tube(meat(), [(-2.6, .2, -.25), (-1.6, -.2, .08), (-.5, .25, .16), (.7, -.15, .13), (1.7, .25, .05), (2.7, -.1, -.25)], .20, b, 12, 2, lambda t: 1.25 - .85 * abs(t - .35))]
    P.append(tube(meat(), [(-.4, .2, .14), (.2, .8, .08), (.9, 1.3, -.2)], .13, b, 9, 2, lambda t: 1.2 - .8 * t))
    P.append(tube(meat(), [(.7, -.15, .10), (1.2, -.9, .05), (1.5, -1.5, -.2)], .12, b, 9, 2, lambda t: 1.2 - .8 * t))
    e = fuse(P, .055, 3)
    rough(e, .05, 2.6, 4)
    apply(e, ('DECIMATE', dict(ratio=.30)))


def tower():
    """twenty high: tendons wound round a lit gullet, open like a hand at the top"""
    b = 9
    P = []
    for i in range(9):
        a = i * .698
        pts = []
        for k in range(9):
            t = k / 8
            rr = 5.2 * (1 - t) ** 1.8 + 1.5 + 2.6 * max(0, t - .72) / .28
            q = a + t * 1.5
            pts.append((math.cos(q) * rr, math.sin(q) * rr, -1 + 19 * t + (2.2 if k == 8 and i % 2 else 0)))
        P.append(tube(meat(), pts, .95, b, 12, 1, lambda t: 1.15 - .72 * t))
    for i in range(16):
        a = R.uniform(0, 6.28)
        l = R.uniform(8, 12)
        P.append(tube(meat(), [(math.cos(a) * l, math.sin(a) * l, -1), (math.cos(a) * 6.4, math.sin(a) * 6.4, .5), (math.cos(a + .3) * 3.8, math.sin(a + .3) * 3.8, 3.8)], .75, b, 10, 2, lambda t: 1.1 - .6 * t))
    e = fuse(P, .27, 2)
    rough(e, .35, .5, 4)
    rough(e, .12, 1.8, 3, True)
    apply(e, ('DECIMATE', dict(ratio=.7)))
    lathe(yolk(), [(1.5, 1.9), (5, 1.35), (10, 1.0), (14, .9), (15.5, .3)], 20, b, .10)


if __name__ == '__main__':
    reset()
    parts = [egg, husk, chimney, nest, rib, vertebra, lobe, stalks, root, tower]
    if PREVIEW:
        d = ARGS[ARGS.index('preview') + 1]
        views = {'egg': (.5, 3.2), 'husk': (.3, 4), 'chimney': (1.5, 9), 'nest': (1.2, 15), 'rib': (.5, 3.2), 'vertebra': (.4, 5), 'lobe': (2.4, 14), 'stalks': (.5, 4), 'root': (0, 9), 'tower': (8, 50)}
        want = ARGS[ARGS.index('preview') + 2].split(',') if len(ARGS) > ARGS.index('preview') + 2 else list(views)
        for f in parts:
            if f.__name__ not in want:
                continue
            for o in PARTS:
                bpy.data.objects.remove(o)
            PARTS.clear()
            f()
            z, dist = views[f.__name__]
            print(f.__name__, sum(len(p.vertices) - 2 for o in PARTS for p in o.data.polygons))
            shot(f'{d}/lv_{f.__name__}.png', (0, 0, z), dist, 25, 14, (440, 440), 16)
    else:
        for f in parts:
            f()
        ob = join_all()
        ob.data.calc_loop_triangles()
        print('TRIS', len(ob.data.loop_triangles))
        bake(ob, 'life', 2048, spp=(5, 18), quality=84, apart=range(1, 10))
        write(ob, 'life', ({0: .75, 1: .8, 2: .45, 3: .40, 6: .45, 9: .35}, {0: .22, 1: .25, 2: .14, 3: .13, 4: .45, 5: .6, 6: .14, 7: .5, 8: .35, 9: .12}), J={})
