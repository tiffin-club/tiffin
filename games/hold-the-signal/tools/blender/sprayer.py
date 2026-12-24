"""What Doha holds, before the eye. Bones: 0 the foam sprayer, 1 left hand on its foregrip, 2 right hand on the grip,
3 the left hand closed round a strap or a quill, 4 both hands stacked, for a heart that has stopped."""
from kit import *
from paints import *
import rifle
from rifle import hand, forearm


def sprayer(b=0):
    wh, po, st, ru, oc = bone_white(), poly(), steel(), rubber(), ochre()
    fo = lamp((.62, 1.0, .82), .38, 'foam')
    # body: a pale shell in two halves over a dark frame
    loft(po, [(-.125, ring(20, .020, .036, 0, .030, 5)), (-.09, ring(20, .025, .044, 0, .032, 5)), (.25, ring(20, .025, .044, 0, .036, 5)), (.29, ring(20, .021, .036, 0, .040, 5))], b, bev=.003)
    for s in (-1, 1):
        loft(wh, [(-.085, ring(16, .006, .030, s * .026, .040, 4)), (-.05, ring(16, .008, .037, s * .027, .040, 4)), (.16, ring(16, .008, .037, s * .027, .044, 4)), (.235, ring(16, .006, .026, s * .025, .050, 4))], b, bev=.003)
        for y, z in ((-.06, .064), (-.06, .016), (.19, .066), (.13, .012)):
            cyl(st, .0042, .010, (s * .034, y, z), X, b, seg=10, bev=.001)
        for i in range(5):
            box(po, (.003, .010, .024), (s * .0352, .02 + i * .020, .052), (.35, 0, 0), b, .001)
    box(st, (.024, .30, .010), (0, .08, .083), bone=b, bev=.003)
    # a cradle on top for the sight glass (the glass itself is drawn by the game, for the level in it moves)
    for y in (-.075, .125):
        box(st, (.034, .016, .024), (0, y, .097), bone=b, bev=.004)
        cyl(po, .0185, .016, (0, y, .112), Y, b, seg=22, bev=.003)
    tube(st, [(.018, -.075, .112), (.022, .03, .118), (.018, .125, .112)], .0022, b, 8, 2)
    # drop pressed into the shell, left and right
    for s in (-1, 1):
        prism(fo, [(-.011, -.010), (-.005, -.016), (.005, -.016), (.011, -.010), (.011, -.002), (0, .018), (-.011, -.002)], .002, b, (s * .0355, .150, .040), (0, 0, math.pi / 2), .0005, 'y')
    # mixing chamber: finned, with the two lines that meet in it
    cyl(st, .031, .10, (0, .335, .040), Y, b, seg=28, bev=.004)
    for i in range(6):
        cyl(st, .037, .006, (0, .296 + i * .0155, .040), Y, b, seg=28, bev=.0015)
    for s, m in ((-1, oc), (1, ru)):
        tube(m, [(s * .020, .20, .000), (s * .034, .26, -.004), (s * .036, .32, .012), (s * .026, .36, .030)], .0062, b, 10, 2)
    # lance and bell
    cyl(st, .017, .22, (0, .48, .040), Y, b, seg=22, bev=.002)
    loft(po, [(.40, ring(20, .025, .030, 0, .038, 3)), (.52, ring(20, .024, .028, 0, .038, 3))], b, bev=.004)
    for i in range(5):
        box(po, (.050, .008, .004), (0, .412 + i * .024, .012), bone=b, bev=.001)
    loft(wh, [(.565, ring(32, .020, None, 0, .040)), (.60, ring(32, .034, .030, 0, .040)), (.655, ring(32, .052, .040, 0, .040)), (.668, ring(32, .054, .042, 0, .040)), (.668, ring(32, .046, .034, 0, .040)), (.62, ring(32, .026, .022, 0, .040)), (.59, ring(32, .010, None, 0, .040))], b, bev=.0015)
    cyl(st, .024, .012, (0, .568, .040), Y, b, seg=24, bev=.002)
    for k in range(6):
        a = k * math.pi / 3
        box(st, (.004, .052, .003), (math.cos(a) * .041, .632, .040 + math.sin(a) * .033), (0, -a, 0), b, .001)
    # dried foam round the lip
    f = []
    for k in range(16):
        a = k * .392 + math.sin(k * 7.1) * .2
        r = .004 + .004 * abs(math.sin(k * 3.7))
        f.append(cyl(mat('dried', (.72, .80, .75), .85, dirt=.25, bump=.5, grain=300, var=.2), r, r * 1.6, (math.cos(a) * .050, .664 - .004 * (k % 3), .040 + math.sin(a) * .039), (a, a * 2, 0), b, seg=10, bev=.002))
    q = fuse(f, .0022, 4)
    q['bone'] = b
    # grip, guard, trigger, foregrip
    loft(ru, [(.002, ring(16, .0155, .027, 0, -.052, 3)), (-.05, ring(16, .0165, .024, 0, -.068, 3)), (-.10, ring(16, .016, .025, 0, -.086, 3)), (-.112, ring(16, .0175, .028, 0, -.09, 3))], b, bev=.002, axis='z')
    tube(st, [(0, -.026, -.006), (0, -.018, -.046), (0, .036, -.050), (0, .072, -.026)], .0042, b)
    tube(oc, [(0, .014, -.006), (0, .020, -.022), (0, .010, -.040)], .0045, b)
    loft(ru, [(.30, ring(16, .021, .014, 0, .000, 3)), (.46, ring(16, .021, .014, 0, .000, 3))], b, bev=.004)
    # feed: swivel under the body, armoured hose going down and back to the tanks
    cyl(st, .020, .030, (0, .085, -.020), bone=b, seg=22, bev=.003)
    cyl(oc, .022, .008, (0, .085, -.030), bone=b, seg=22, bev=.002)
    P = [(0, .085, -.03), (.004, .080, -.12), (.05, -.05, -.24), (.15, -.32, -.34), (.26, -.62, -.40)]
    tube(ru, P, .0135, b, 12, 3)
    n = 22
    V = [Vector(p) for p in P]
    for _ in range(3):
        Q = [V[0]]
        for a, c in zip(V, V[1:]):
            Q += [a.lerp(c, .25), a.lerp(c, .75)]
        V = Q + [V[-1]]
    for i in range(n):
        t = i / (n - 1) * (len(V) - 2)
        a, c = V[int(t)], V[int(t) + 1]
        cyl(st, .0152, .0055, a.lerp(c, t % 1), (c - a).to_track_quat('Z', 'Y').to_euler(), b, seg=16, bev=.0015)
    # stock: a short padded brace
    tube(st, [(-.014, -.12, .045), (-.016, -.24, .048), (-.014, -.30, .020)], .007, b, 10, 2)
    tube(st, [(.014, -.12, .045), (.016, -.24, .048), (.014, -.30, .020)], .007, b, 10, 2)
    box(ru, (.046, .026, .115), (0, -.312, .004), (.12, 0, 0), b, .009)


def pressed():
    """right hand over left, heels down, seen from above: the middle of the chest is the origin, down is -Z"""
    n = len(PARTS)
    gl = glove()
    for lay, (z, yaw, sx) in enumerate(((.014, .42, -1), (.046, -.30, 1))):
        P = []
        R = Matrix.Rotation(yaw, 3, 'Z')
        at = lambda x, y, h: tuple(R @ Vector((x, y, 0)) + Vector((0, 0, z + h)))
        # heel at the origin, fingers away from the eye
        for i in range(4):
            x = (i - 1.5) * .0205
            up = .010 if lay else .016
            P.append(tube(gl, [at(x * .8, .015, .006), at(x, .062, .010), at(x * 1.04, .092, up), at(x * 1.02, .118 - abs(i - 1.4) * .007, up - .004)], (.0122, .0126, .0120, .0106)[i], 4, 14, 2, lambda t: 1.1 - .25 * t))
        P.append(tube(gl, [at(sx * -.022, -.022, .004), at(sx * -.052, .018, .004), at(sx * -.058, .052, .002)], .0138, 4, 14, 2, lambda t: 1.15 - .3 * t))
        P.append(tube(gl, [at(0, -.075, .036), at(0, -.030, .016), at(0, .030, .008)], .033, 4, 16, 2, lambda t: .88 + .16 * math.sin(t * 3)))
        h = fuse(P, .0026, 5)
        rough(h, .0011, 60, 3)
        h['bone'] = 4
        box(paint(), (.050, .046, .010), at(0, .022, .042), (.12, 0, yaw), 4, .004)
        w = at(0, -.085, .046)
        forearm(w, (sx * .20, -.36, .27) if lay else (sx * .19, -.33, .25), 4, .6 * sx)
    return PARTS[n:]


if __name__ == '__main__':
    reset()
    sprayer()
    rifle.hands()
    for o in PARTS:
        if o['bone'] == 3:
            o.data.transform(Matrix.Translation(o.location))
    pressed()
    if PREVIEW:
        d = ARGS[ARGS.index('preview') + 1]
        see = lambda *k: [setattr(o, 'hide_render', o['bone'] not in k) for o in PARTS]
        see(0, 1, 2)
        shot(d + '/sp0.png', (0, 0.12, 0.0), 1.5, -115, 14, (900, 460), 32)
        shot(d + '/sp1.png', (-0.02, 0.15, 0.02), 0.95, 200, 28, (640, 480), 32, 40)
        see(4)
        shot(d + '/sp2.png', (0, 0, 0.05), 0.9, 180, 55, (480, 480), 32)
        see(3)
        shot(d + '/sp3.png', (-0.04, -0.08, 0), 0.7, 200, 24, (420, 420), 32)
        print('FACES', sum(len(o.data.polygons) for o in PARTS))
    else:
        ob = join_all()
        bake(ob, 'foamfp', 2048, spp=(6, 20), apart=(3, 4))
        write(ob, 'foamfp', (.5, .22))
