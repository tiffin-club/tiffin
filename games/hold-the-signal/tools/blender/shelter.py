"""What stands in the shelter at Dawn Harbour and in the tunnels under it. One file, one bone a thing (origin on the floor, front to +Y):
0 field cot, 1 foam rack, 2 lantern, 3 luggage, 4 broken slab, 5 bulkhead door, 6 its frame, 7 pipes with a valve, 8 noodle cart, 9 steel shutter, 10 foam canister, 11 pulse monitor, 12 lodged quill, 13 bench."""
from kit import *
from paints import *
from gear import unwrap
from random import Random


def canvas(n='canvas', c=(.115, .120, .085)):
    return mat(n, c, .92, dirt=.7, dirtcol=(.09, .065, .045), bump=.5, grain=360, weave=240, var=.4)


def blanket(n, c):
    return mat(n, c, .95, dirt=.5, bump=.7, grain=300, weave=150, var=.4)


def concrete():
    return mat('concrete', (.21, .205, .195), .93, wear=(.32, .31, .29), worn=.5, dirt=.8, dirtcol=(.05, .045, .04), bump=.9, grain=70, var=.5)


FOAM = lambda: lamp((.62, 1.0, .82), 1.6, 'foamlit')


def cloth(m, bone, fn, nx=18, ny=26, thick=.008, amp=.006, fr=12, dec=.7):
    """a sheet: fn(u, v) -> point"""
    bm = bmesh.new()
    G = [[bm.verts.new(fn(i / nx, j / ny)) for i in range(nx + 1)] for j in range(ny + 1)]
    for a, c in zip(G, G[1:]):
        for i in range(nx):
            bm.faces.new((a[i], a[i + 1], c[i + 1], c[i]))
    o = from_bm(bm, m, bone, angle=3)
    apply(o, ('SUBSURF', dict(levels=1, render_levels=1)), ('SOLIDIFY', dict(thickness=thick, offset=0)))
    rough(o, amp, fr, 3, True)
    apply(o, ('DECIMATE', dict(ratio=dec)))
    o.data.shade_smooth()
    o['bone'] = bone
    return o


def cot(b=0):
    st, po, cv = steel(), poly(), canvas()
    for s in (-1, 1):
        cyl(st, .016, 2.0, (s * .36, 0, .44), Y, b, seg=14, bev=.003)
        for y in (-1.0, 1.0):
            cyl(po, .021, .03, (s * .36, y, .44), Y, b, seg=14, bev=.006)
    for y in (-.72, 0, .72):
        for s in (-1, 1):
            tube(st, [(s * .36, y, .44), (0, y, .22), (-s * .33, y, .015)], .010, b, 10, 1)
        cyl(po, .016, .05, (0, y, .22), Y, b, seg=12, bev=.004)
    cloth(cv, b, lambda u, v: ((u - .5) * .74, (v - .5) * 1.96, .455 - .055 * math.sin(u * math.pi) * (.6 + .4 * math.sin(v * math.pi)) - .012 * math.sin(v * 9)))
    p = loft(blanket('pillow', (.40, .41, .40)), [(-.13, ring(20, .20, .03, 0, .47, 3)), (0, ring(20, .23, .055, 0, .48, 3)), (.13, ring(20, .20, .03, 0, .47, 3))], b, bev=.01)
    p.data.transform(Matrix.Translation((0, .80, 0)))
    apply(p, ('SUBSURF', dict(levels=1, render_levels=1)))
    rough(p, .012, 9, 3, True)
    # pole, bottle, line
    cyl(st, .009, 1.5, (.40, .86, .75), bone=b, seg=10, bev=.002)
    tube(st, [(.40, .86, 1.49), (.36, .84, 1.53), (.30, .82, 1.49)], .006, b)
    loft(mat('bag', (.55, .62, .60), .25, dirt=.15, bump=.1), [(1.22, ring(18, .030, .010, .30, .82, 3)), (1.26, ring(18, .055, .022, .30, .82, 3)), (1.40, ring(18, .055, .020, .30, .82, 3)), (1.46, ring(18, .040, .006, .30, .82, 3))], b, axis='z', bev=.004)
    tube(rubber(), [(.30, .82, 1.22), (.31, .78, .95), (.36, .62, .60), (.27, .40, .50)], .0035, b)


def rack(b=1):
    st, po, wh, oc = steel(), poly(), bone_white(), ochre()
    for x in (-.62, .62):
        for y in (-.20, .20):
            box(st, (.045, .045, 1.55), (x, y, .775), bone=b, bev=.006)
    for z in (.10, .82, 1.50):
        for y in (-.20, .20):
            box(st, (1.24, .035, .045), (0, y, z), bone=b, bev=.006)
        for x in (-.62, .62):
            box(st, (.035, .40, .045), (x, 0, z), bone=b, bev=.006)
    box(st, (1.22, .38, .015), (0, 0, .13), bone=b, bev=.003)
    for i in range(4):
        canister(b, (-.45 + i * .30, 0, .14), 1)
    # manifold: a bar with four taps and the coupling her hose takes
    cyl(st, .028, 1.22, (0, .02, 1.12), X, b, seg=18, bev=.004)
    for i in range(4):
        x = -.45 + i * .30
        tube(rubber(), [(x, .0, .86), (x, .01, .98), (x, .02, 1.10)], .013, b)
        cyl(oc, .030, .014, (x, .062, 1.12), Y, b, seg=16, bev=.004)
    box(po, (.44, .09, .20), (0, .20, 1.32), bone=b, bev=.014)
    cyl(st, .040, .05, (0, .26, 1.32), Y, b, seg=22, bev=.005, hollow=.012)
    cyl(FOAM(), .026, .012, (0, .262, 1.32), Y, b, seg=20, bev=.002)
    box(FOAM(), (.12, .006, .020), (-.14, .247, 1.38), bone=b, bev=.002)
    box(FOAM(), (.12, .006, .020), (.14, .247, 1.38), bone=b, bev=.002)
    box(wh, (1.30, .46, .05), (0, 0, 1.575), bone=b, bev=.012)


def canister(b=10, at=(0, 0, 0), k=1.0):
    wh, st, oc = bone_white(), steel(), ochre()
    x, y, z = at
    loft(wh, [(z + .02, ring(24, .100, None, x, y)), (z + .05, ring(24, .118, None, x, y)), (z + .54, ring(24, .118, None, x, y)), (z + .61, ring(24, .085, None, x, y)), (z + .635, ring(24, .040, None, x, y))], b, axis='z', bev=.006)
    cyl(st, .122, .035, (x, y, z + .018), bone=b, seg=24, bev=.005)
    cyl(st, .030, .06, (x, y, z + .66), bone=b, seg=18, bev=.004)
    cyl(oc, .046, .014, (x, y, z + .70), bone=b, seg=18, bev=.004)
    cyl(FOAM(), .1195, .055, (x, y, z + .44), bone=b, seg=24, bev=.002)
    cyl(st, .120, .010, (x, y, z + .14), bone=b, seg=24, bev=.002)
    tube(st, [(x - .07, y, z + .60), (x - .072, y, z + .76), (x + .072, y, z + .76), (x + .07, y, z + .60)], .008, b, 8, 2)


def lantern(b=2):
    po, st = poly(), steel()
    cyl(po, .085, .06, (0, 0, .03), bone=b, seg=22, bev=.012)
    cyl(lamp((1.0, .60, .27), 6.0, 'warm'), .060, .15, (0, 0, .135), bone=b, seg=22, bev=.012)
    for i in range(4):
        a = i * math.pi / 2 + .78
        cyl(st, .005, .16, (math.cos(a) * .073, math.sin(a) * .073, .135), bone=b, seg=8, bev=.001)
    loft(po, [(.21, ring(22, .082, None, 0, 0)), (.235, ring(22, .080, None, 0, 0)), (.265, ring(22, .035, None, 0, 0))], b, axis='z', bev=.005)
    tube(st, [(-.075, 0, .215), (-.085, 0, .31), (0, 0, .36), (.085, 0, .31), (.075, 0, .215)], .005, b, 8, 2)


def luggage(b=3):
    r = Random(4)
    sh = [mat('case' + str(i), c, .6, wear=(.34, .33, .31), worn=.4, dirt=.7, bump=.2, grain=160) for i, c in enumerate(((.055, .075, .085), (.16, .045, .035), (.10, .085, .055)))]
    po, st, sp = poly(), steel(), strap()
    for i, (x, y, z, w, d, h, a, m) in enumerate(((-.35, 0, 0, .55, .30, .74, .1, 0), (.28, .05, 0, .62, .42, .40, -.15, 1), (.25, .03, .41, .50, .34, .30, .3, 2), (-.30, .38, 0, .48, .30, .32, .5, 2))):
        o = box(sh[m], (w, d, h), (x, y, z + h / 2 + .02), (0, 0, a), b, .045, seg=3)
        for s in (-1, 1):
            t = box(po, (.022, d * 1.02, h * 1.01), (x + math.cos(a) * s * w * .30, y + math.sin(a) * s * w * .30, z + h / 2 + .02), (0, 0, a), b, .008)
        tube(st, [(x - .09 * math.cos(a), y - .09 * math.sin(a), z + h + .01), (x - .08 * math.cos(a), y - .08 * math.sin(a), z + h + .055), (x + .08 * math.cos(a), y + .08 * math.sin(a), z + h + .055), (x + .09 * math.cos(a), y + .09 * math.sin(a), z + h + .01)], .008, b, 8, 1)
    d = loft(canvas('duffel', (.05, .062, .045)), [(-.40, ring(22, .10, None, 0, .18)), (-.36, ring(22, .165, None, 0, .17)), (.36, ring(22, .165, None, 0, .17)), (.40, ring(22, .10, None, 0, .18))], b, bev=.01)
    d.data.transform(Matrix.Translation((.18, -.52, 0)) @ Matrix.Rotation(1.2, 4, 'Z'))
    apply(d, ('SUBSURF', dict(levels=2, render_levels=2)))
    rough(d, .022, 7, 3, True)
    apply(d, ('DECIMATE', dict(ratio=.35)))


def slab(b=4):
    co, st = concrete(), mat('rebar', (.12, .055, .03), .85, wear=(.35, .22, .14), worn=.4, dirt=.6, bump=.4, grain=200)
    r = Random(8)
    P = [(-1.25, -.55), (-.9, -.85), (-.1, -.72), (.75, -.88), (1.30, -.50), (1.18, .10), (1.34, .62), (.60, .88), (-.05, .70), (-.80, .86), (-1.32, .45), (-1.15, -.05)]
    o = prism(co, P, .30, b, (0, 0, .15), (0, 0, 0), .02, 'z')
    apply(o, ('REMESH', dict(mode='VOXEL', voxel_size=.035)))
    rough(o, .035, 3.2, 4, True)
    rough(o, .010, 14, 3, True)
    apply(o, ('DECIMATE', dict(ratio=.16)))
    for i in range(9):
        a = -.75 + i * .19
        s = 1 if i % 2 else -1
        x = s * r.uniform(1.02, 1.18)
        tube(st, [(x * .7, a, .14 + r.uniform(-.05, .05)), (x, a, .15), (x + s * r.uniform(.12, .30), a + r.uniform(-.05, .05), .15 + r.uniform(-.10, .18)), (x + s * r.uniform(.3, .5), a + r.uniform(-.1, .1), .15 + r.uniform(-.14, .30))], .010, b, 8, 2)


def door(b=5, f=6):
    pa, st, po, oc = mat('doorpaint', (.13, .165, .160), .55, wear=(.30, .31, .31), worn=.7, dirt=.85, dirtcol=(.14, .065, .03), bump=.25, grain=60, edge=.012), steel(), poly(), ochre()
    # leaf 1.7 wide 2.5 high, origin at its middle foot
    prism(pa, [(-.85, .06), (-.72, .0), (.72, .0), (.85, .06), (.85, 2.36), (.68, 2.52), (-.68, 2.52), (-.85, 2.36)], .14, b, (0, 0, 0), bev=.018, axis='y')
    for z in (.42, 1.26, 2.10):
        box(pa, (1.50, .07, .15), (0, .095, z), bone=b, bev=.02)
    for x in (-.45, .45):
        box(pa, (.12, .06, 2.1), (x, .09, 1.26), bone=b, bev=.018)
    cyl(st, .26, .045, (0, .17, 1.26), Y, b, seg=36, bev=.006, hollow=.030)
    for i in range(3):
        a = i * math.pi / 3
        box(st, (.50, .028, .034), (0, .17, 1.26), (0, a, 0), b, .006)
    cyl(oc, .060, .09, (0, .16, 1.26), Y, b, seg=24, bev=.01)
    for z in (.42, 2.10):
        for s in (-1, 1):
            cyl(st, .035, .20, (s * .72, .14, z), X, b, seg=18, bev=.006)
    cyl(glass(), .10, .02, (0, .078, 1.86), Y, b, seg=26, bev=.004)
    cyl(st, .13, .05, (0, .085, 1.86), Y, b, seg=26, bev=.008, hollow=.028)
    fr = concrete()
    for s in (-1, 1):
        box(st, (.16, .34, 2.72), (s * .95, 0, 1.36), bone=f, bev=.02)
        for i in range(8):
            cyl(st, .020, .03, (s * .95, .18, .2 + i * .33), Y, f, seg=10, bev=.005)
    box(st, (2.06, .34, .18), (0, 0, 2.66), bone=f, bev=.02)
    box(st, (2.06, .40, .08), (0, 0, .02), bone=f, bev=.015)
    box(lamp((1.0, .16, .08), 3.0, 'redlamp'), (.16, .05, .07), (0, .20, 2.67), bone=f, bev=.012)


def pipes(b=7):
    a = mat('pipeA', (.14, .15, .145), .6, wear=(.32, .33, .33), worn=.5, dirt=.8, dirtcol=(.15, .07, .035), bump=.3, grain=50)
    c = mat('pipeB', (.26, .10, .045), .6, wear=(.35, .33, .30), worn=.5, dirt=.8, bump=.3, grain=50)
    st, oc = steel(), ochre()
    for x, z, r, m in ((0, 0, .11, a), (.24, .06, .060, c), (.38, -.02, .045, a)):
        cyl(m, r, 4.0, (x, 0, z), Y, b, seg=22, bev=0)
        for y in (-1.9, 0, 1.9):
            cyl(st, r * 1.35, .05, (x, y, z), Y, b, seg=22, bev=.006)
    for y in (-1.2, 1.2):
        box(st, (.62, .05, .035), (.17, y, -.13), bone=b, bev=.006)
        for x in (0, .24):
            tube(st, [(x - .12, y, -.13), (x - .11, y, .08), (x, y, .13), (x + .11, y, .08), (x + .12, y, -.13)], .009, b, 8, 2)
    cyl(st, .05, .20, (0, .55, .14), bone=b, seg=18, bev=.006)
    cyl(st, .15, .12, (0, .55, 0), Y, b, seg=24, bev=.015)
    cyl(oc, .15, .022, (0, .55, .25), bone=b, seg=28, bev=.005, hollow=.022)
    for i in range(3):
        box(oc, (.29, .022, .014), (0, .55, .25), (0, 0, i * 1.047), b, .004)


def cart(b=8):
    wd = mat('wood', (.15, .075, .035), .75, wear=(.36, .24, .14), worn=.6, dirt=.7, bump=.6, grain=120, var=.6)
    st, po, rd = steel(), poly(), mat('awning', (.22, .035, .028), .9, dirt=.7, bump=.4, grain=300, weave=200, var=.4)
    box(wd, (1.60, .72, .05), (0, 0, .92), bone=b, bev=.008)
    for i in range(6):
        box(wd, (1.52, .022, .115), (0, .335, .28 + i * .122), bone=b, bev=.005)
    for x in (-.76, .76):
        box(wd, (.06, .06, .92), (x, .30, .46), bone=b, bev=.008)
        box(wd, (.06, .06, .92), (x, -.30, .46), bone=b, bev=.008)
        for y in (-.30, .30):
            cyl(st, .014, 1.15, (x, y, 1.50), bone=b, seg=10, bev=.002)
        cyl(rubber(), .26, .07, (x * 1.12, -.02, .26), X, b, seg=28, bev=.02)
        cyl(st, .15, .075, (x * 1.12, -.02, .26), X, b, seg=20, bev=.01)
    cloth(rd, b, lambda u, v: ((u - .5) * 1.80, (v - .5) * 1.16, 2.12 + .10 * math.cos((v - .5) * 3) - .035 * math.sin(u * 3.14 * 3) ** 2), 20, 10, .010, .010, 7)
    n = 9
    for i in range(n):
        x = -.90 + (i + .5) * 1.8 / n
        box(rd, (1.8 / n - .012, .010, .17 + .02 * (i % 2)), (x, .585, 2.05), (.08, 0, 0), b, .003)
    loft(st, [(.945, ring(32, .20, None, -.35, 0)), (.96, ring(32, .235, None, -.35, 0)), (1.24, ring(32, .245, None, -.35, 0)), (1.255, ring(32, .262, None, -.35, 0)), (1.255, ring(32, .236, None, -.35, 0)), (1.17, ring(32, .230, None, -.35, 0))], b, axis='z', bev=.003)
    cyl(mat('broth', (.30, .15, .05), .12, dirt=0, bump=.05), .230, .01, (-.35, 0, 1.18), bone=b, seg=32, bev=0)
    for s in (-1, 1):
        tube(st, [(-.35 + s * .245, -.05, 1.19), (-.35 + s * .30, -.03, 1.20), (-.35 + s * .30, .03, 1.20), (-.35 + s * .245, .05, 1.19)], .010, b, 8, 2)
    bw = mat('bowl', (.42, .44, .42), .25, dirt=.2, bump=0)
    for i, (x, y, k) in enumerate(((.25, .08, 4), (.52, -.08, 3), (.50, .18, 1))):
        for j in range(k):
            z = .945 + j * .032
            loft(bw, [(z, ring(24, .045, None, x, y)), (z + .055, ring(24, .088, None, x, y)), (z + .055, ring(24, .082, None, x, y)), (z + .015, ring(24, .040, None, x, y))], b, axis='z', bev=.002)
    cyl(lamp((1.0, .56, .22), 5, 'bulb'), .035, .07, (.45, 0, 1.86), bone=b, seg=16, bev=.02)
    tube(po, [(.45, 0, 1.90), (.45, 0, 2.10)], .005, b)


def shutter(b=9):
    pa, st = mat('shutter', (.20, .21, .20), .6, wear=(.36, .37, .37), worn=.6, dirt=.9, dirtcol=(.13, .06, .03), bump=.25, grain=70), steel()
    for i in range(26):
        z = .07 + i * .135
        w = 5.0
        o = box(pa, (w, .035, .125), (0, .02 * (i % 2), z), bone=b, bev=.012, seg=1)
    for s in (-1, 1):
        box(st, (.14, .16, 3.65), (s * 2.56, 0, 1.82), bone=b, bev=.012)
    box(st, (5.26, .42, .42), (0, -.05, 3.72), bone=b, bev=.03)
    box(st, (5.0, .08, .10), (0, 0, .05), bone=b, bev=.01)


def monitor(b=11):
    ye, po, st = ochre(), poly(), steel()
    box(ye, (.30, .16, .22), (0, 0, .12), bone=b, bev=.022, seg=3)
    box(po, (.32, .11, .05), (0, 0, .03), bone=b, bev=.012)
    box(po, (.20, .012, .13), (-.03, .082, .14), bone=b, bev=.005)
    box(lamp((.45, 1.0, .72), 1.2, 'screen'), (.175, .005, .105), (-.03, .0895, .14), bone=b, bev=.001)
    cyl(po, .016, .016, (.11, .085, .18), Y, b, seg=14, bev=.003)
    cyl(st, .016, .016, (.11, .085, .11), Y, b, seg=14, bev=.003)
    tube(po, [(-.11, 0, .23), (-.10, 0, .28), (.10, 0, .28), (.11, 0, .23)], .010, b, 8, 2)
    tube(rubber(), [(.15, .02, .08), (.30, .10, .02), (.42, .02, .01), (.60, .12, .01)], .005, b)


def spike(b=12):
    ch = mat('chitin', (.115, .070, .035), .38, wear=(.42, .30, .16), worn=.4, dirt=.4, bump=.5, grain=130, var=.6, organic=.6)
    o = loft(ch, [(0, ring(12, .002, None, 0, 0)), (.10, ring(12, .012, .010, .002, 0)), (.30, ring(12, .019, .016, .006, .002)), (.48, ring(12, .015, .013, .004, .006)), (.56, ring(12, .021, .017, 0, .010)), (.585, ring(12, .009, None, 0, .010))], b, axis='z', bev=.001, angle=1)
    rough(o, .002, 40, 3)
    for i in range(7):
        a = i * 2.4
        z = .16 + i * .055
        loft(ch, [(0, ring(6, .005, None, 0, 0)), (.045, ring(6, .001, None, 0, .012))], b, axis='z', bev=0).data.transform(Matrix.Translation((math.cos(a) * .015, math.sin(a) * .015, z)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(1.0, 4, 'Y'))


def bench(b=13):
    st, wd = steel(), mat('seat', (.055, .085, .095), .5, wear=(.2, .22, .22), worn=.4, dirt=.7, bump=.15, grain=90)
    for i in range(4):
        x = -.93 + i * .62
        loft(wd, [(-.22, ring(20, .27, .022, x, .44, 4)), (0, ring(20, .27, .018, x, .425, 4)), (.20, ring(20, .27, .020, x, .445, 4))], b, bev=.006)
        q = loft(wd, [(.46, ring(20, .27, .018, x, -.25, 4)), (.66, ring(20, .27, .018, x, -.29, 4)), (.86, ring(20, .25, .018, x, -.32, 4))], b, axis='z', bev=.006)
    cyl(st, .030, 2.5, (0, -.04, .39), X, b, seg=16, bev=.004)
    for x in (-.95, .95):
        tube(st, [(x, -.04, .39), (x, -.04, .10), (x, -.30, .02)], .022, b, 12, 1)
        tube(st, [(x, -.04, .10), (x, .22, .02)], .022, b, 12, 1)


W = {0: .75, 1: .8, 2: 1.4, 3: .7, 4: .6, 5: 1.0, 6: .6, 7: .5, 8: .85, 9: .42, 10: 1.3, 11: 1.6, 12: 2.4, 13: .6}
if __name__ == '__main__':
    reset()
    for f in (cot, rack, lantern, luggage, slab, door, pipes, cart, shutter, canister, monitor, spike, bench):
        f()
    at = {0: (0, 0, 0), 1: (1.7, 0, 0), 2: (2.9, .3, 0), 3: (4.0, 0, 0), 4: (6.4, 0, 0), 5: (9, 0, 0), 6: (9, 0, 0), 7: (11.3, 0, .6), 8: (13.4, 0, 0), 9: (17, -.4, 0), 10: (3.0, -.5, 0), 11: (2.6, .9, 0), 12: (3.1, .9, 0), 13: (17, 1.6, 0)}
    if PREVIEW:
        d = ARGS[ARGS.index('preview') + 1]
        for o in PARTS:
            o.data.transform(Matrix.Translation(at[o['bone']]))
        print('FACES', sum(len(o.data.polygons) for o in PARTS))
        shot(d + '/sh0.png', (2.2, 0, .7), 9, 12, 16, (1000, 420), 16, 45)
        shot(d + '/sh1.png', (7.7, 0, 1.0), 10, 12, 14, (1000, 420), 16, 45)
        shot(d + '/sh2.png', (15.2, 0, 1.4), 12, 12, 12, (1000, 420), 16, 45)
    else:
        ob = join_all()
        ob.data.calc_loop_triangles()
        print('TRIS', len(ob.data.loop_triangles))
        unwrap(ob, 2048, W)
        bake(ob, 'ward', 2048, spp=(6, 20), quality=82, apart=tuple(range(1, 14)))
        write(ob, 'ward', ({None: .42, 2: .8, 12: 1, 11: .7, 10: .6}, {None: .14, 9: .3, 13: .25}))
