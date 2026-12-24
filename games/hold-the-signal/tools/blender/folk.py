"""The people of the harbour: one body in a padded jacket, and what each of them has on over it.
Bones 0-13 as the soldier's (trooper.py), so the same poses fit. The rest is worn by some and hidden on others:
14 raincoat cape, 15 rucksack, 16 life vest, 17 apron, 18 blanket round the shoulders (all on the chest),
22 raincoat hood, 23 knitted cap, 24 hard hat with a lamp, 25 hair tied up, 26 short hair (on the head), 27 coat skirt, 28 a belly eight months on (on the hips and chest).
The third channel of the last map is not light here: it says which cloth takes the wearer's own colour."""
from kit import *
from paints import *
import trooper
from trooper import body, cut, plate, skin, joints, weights, strays, JB, K


def dye(name, c=.36, **k):
    return mat(name, (c, c, c * .97), .9, dirt=.45, dirtcol=(.10, .085, .07), bump=.45, grain=420, var=.4, emit=1.0, **k)


def flesh():
    return mat('flesh', (.42, .235, .165), .55, dirt=.35, dirtcol=(.16, .09, .065), bump=.35, grain=240, var=.35)


def hairm():
    return mat('hair', (.020, .017, .015), .62, dirt=.2, bump=1.0, grain=300, weave=420, var=.5)


def region(o, fn):
    """one body, a material for each region: fn(centre) -> slot"""
    me = o.data
    me.materials.clear()
    for m in fn.mats:
        me.materials.append(m)
    for p in me.polygons:
        p.material_index = fn(p.center)


def people():
    po, st, sp, wh, ru, oc = poly(), steel(), strap(), bone_white(), rubber(), ochre()
    jac = dye('jacket', .36)
    trs = mat('trousers', (.050, .056, .068), .92, dirt=.7, dirtcol=(.12, .09, .07), bump=.5, grain=420, weave=240, var=.5)
    b = body()
    car = bpy.data.objects.new('car', b.data.copy())
    bpy.context.scene.collection.objects.link(car)
    apply(car, ('DISPLACE', dict(strength=.014, mid_level=0)), ('REMESH', dict(mode='VOXEL', voxel_size=.013)), ('SMOOTH', dict(factor=.6, iterations=16)))
    # lids over the open eyes: whoever looks closely finds them shut against the rain
    for s in (-1, 1):
        o = cyl(flesh(), .0205, .034, (s * .0405, .1655, 2.092), Y, 2, seg=24, bev=.0145)
        o.data.transform(Matrix.Translation((0, 0, 2.093)) @ Matrix.Scale(.72, 4, (0, 0, 1)) @ Matrix.Translation((0, 0, -2.093)))
        tube(hairm(), [(s * .025, .1805, 2.0885), (s * .041, .1835, 2.0835), (s * .056, .1780, 2.0885)], .0015, 2, 6, 2)
        tube(hairm(), [(s * .020, .196, 2.124), (s * .040, .199, 2.131), (s * .064, .184, 2.126)], .0042, 2, 6, 2, lambda t: .6 + math.sin(t * 3) * .5)
    # body: skin where it shows, a jacket to the hips, trousers below
    hand_ = lambda c: abs(c.x) > .455 and c.z < 1.175
    skin_ = bpy.data.objects.new('skin', b.data.copy())
    bpy.context.scene.collection.objects.link(skin_)
    cut(skin_, lambda c: c.z > 1.86 or hand_(c))
    skin_.data.materials.clear()
    skin_.data.materials.append(flesh())
    skin_['bone'] = 0
    skin_.data.shade_smooth()
    PARTS.append(skin_)
    skin(skin_)
    apply(skin_, ('DECIMATE', dict(ratio=.34)))
    tr = bpy.data.objects.new('tr', b.data.copy())
    bpy.context.scene.collection.objects.link(tr)
    cut(tr, lambda c: c.z < 1.24 and abs(c.x) < .36 and c.z > .09)
    tr.data.materials.clear()
    tr.data.materials.append(trs)
    apply(tr, ('DISPLACE', dict(strength=.016, mid_level=0)), ('SMOOTH', dict(factor=.5, iterations=8)))
    rough(tr, .010, 8, 3, True)
    rough(tr, .004, 26, 2)
    PARTS.append(tr)
    tr['bone'] = 0
    tr.data.shade_smooth()
    skin(tr)
    apply(tr, ('DECIMATE', dict(ratio=.20)))
    # the jacket: quilted, collar up, hem over the hips
    j = b
    cut(j, lambda c: 1.02 < c.z < 1.90 and not hand_(c) and not (c.z < 1.20 and .26 < abs(c.x) < .30))
    j.data.materials.clear()
    j.data.materials.append(jac)
    apply(j, ('DISPLACE', dict(strength=.026, mid_level=0)), ('SMOOTH', dict(factor=.6, iterations=10)))
    me = j.data
    for v in me.vertices:  # quilting: pressed in along rows
        q = abs(((v.co.z - 1.02) / .085) % 1 - .5) * 2
        v.co += v.normal * (-.012 * max(0, q - .80) / .20 + .004)
    rough(j, .006, 11, 3, True)
    PARTS.append(j)
    j['bone'] = 0
    j.data.shade_smooth()
    skin(j)
    apply(j, ('DECIMATE', dict(ratio=.22)), ('SOLIDIFY', dict(thickness=.008, offset=-1)))
    skin(j)
    loft(jac, [(1.83, ring(28, .105, .110, 0, .030)), (1.895, ring(28, .100, .108, 0, .045)), (1.93, ring(28, .104, .112, 0, .052)), (1.93, ring(28, .092, .100, 0, .052)), (1.85, ring(28, .088, .092, 0, .035))], 1, bev=.006, axis='z')
    prism(st, [(-.004, 1.12), (.004, 1.12), (.004, 1.86), (-.004, 1.86)], .006, 1, (0, .0, 0), bev=.001, axis='y')
    PARTS[-1].data.transform(Matrix.Translation((0, .205, 0)))
    # boots and cuffs
    V = Vector
    one = [plate(car, ru, lambda c: c.x > .1 and c.z < .30, [((0, 0, .02), (0, 0, 1)), ((0, 0, .275), (0, 0, -1))], 12, .012, .010, .003)]
    one.append(prism(ru, [(-.055, -.150), (.045, -.150), (.062, -.03), (.082, .10), (.060, .195), (.0, .215), (-.050, .17), (-.052, .02)], .040, 12, (.258, -.012, .022), (0, 0, 0), .010, 'z'))
    one.append(plate(car, sp, lambda c: c.x > .4 and c.z < 1.30, [((V(JB['wr']) + V((-.03, -.022, .075))), (.3, .22, -.75)), ((V(JB['wr']) + V((-.012, -.008, .03))), (-.3, -.22, .75))], 6, .022, .010, .003))
    one = [o for o in one if o]
    mirror(one, trooper.TW)
    # everyone was given a mask against the spores
    mk = mat('mask', (.34, .36, .37), .85, dirt=.7, bump=.4, grain=380, var=.3)
    loft(mk, [(.168, ring(24, .066, .058, 0, 2.012, 2.6)), (.205, ring(24, .058, .050, 0, 2.010, 2.6)), (.232, ring(24, .038, .034, 0, 2.006, 2.4)), (.238, ring(24, .016, .014, 0, 2.004, 2.2))], 2, bev=.004)
    cyl(oc, .013, .006, (.030, .218, 1.998), (1.35, 0, -.45), 2, seg=16, bev=.001)
    for s in (-1, 1):
        tube(sp, [(s * .058, .188, 2.028), (s * .100, .110, 2.052), (s * .085, -.03, 2.075), (0, -.072, 2.08)], .0045, 2, 6, 2)
    return car


def worn(car):
    po, st, sp, wh, ru, oc, cl = poly(), steel(), strap(), bone_white(), rubber(), ochre(), cloth()
    coat = dye('coat', .40)
    # 14 the raincoat's cape, 27 its skirt, 22 its hood
    def drape(secs, bone, m=coat, amp=.012, fr=9, sides=40, folds=9, deep=.10):
        S = []
        for z, rx, ry, cy, k in secs:
            S.append((z, [(rx * (1 + deep * k * math.sin(a * folds + z * 2)) * math.cos(a), cy + ry * (1 + deep * k * math.sin(a * folds + z * 2)) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, sides, endpoint=False)]))
        o = loft(m, S, bone, axis='z', cap=False, angle=3)
        apply(o, ('SUBSURF', dict(levels=1, render_levels=1)), ('SOLIDIFY', dict(thickness=.008, offset=-1)))
        rough(o, amp, fr, 3, True)
        o.data.shade_smooth()
        o['bone'] = bone
        apply(o, ('DECIMATE', dict(ratio=.5)))
        return o
    drape([(1.900, .115, .125, .040, 0), (1.855, .170, .165, .030, 0), (1.800, .285, .195, .015, .1), (1.70, .345, .235, .010, .3), (1.56, .365, .265, .010, .6), (1.40, .385, .290, .010, 1)], 14)
    drape([(1.30, .235, .200, .015, 0), (1.18, .262, .222, .010, .2), (1.00, .295, .250, .005, .6), (.80, .325, .275, .000, 1), (.62, .345, .295, .000, 1.2)], 27)
    n = 26
    H = []
    for y, r, zc, op in ((.205, .158, 2.085, 1), (.17, .168, 2.09, 1), (.08, .176, 2.10, .9), (-.02, .172, 2.09, .5), (-.10, .135, 2.06, 0), (-.145, .055, 2.03, 0)):
        H.append((y, [(math.cos(a) * r * .94, zc + math.sin(a) * r * (1.10 if math.sin(a) > 0 else 1.18)) for a in np.linspace(-math.pi / 2, math.pi * 1.5, n, endpoint=False)]))
    bm = bmesh.new()
    R = [[bm.verts.new((x, y, z)) for x, z in pts] for y, pts in H]
    for a, c in zip(R, R[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], c[(i + 1) % n], c[i]))
    bm.faces.new(R[-1][::-1])
    o = from_bm(bm, coat, 22, angle=3)
    apply(o, ('SUBSURF', dict(levels=1, render_levels=1)), ('SOLIDIFY', dict(thickness=.010, offset=-1)))
    rough(o, .010, 10, 3, True)
    o.data.shade_smooth()
    o['bone'] = 22
    apply(o, ('DECIMATE', dict(ratio=.6)))
    tube(coat, [(.12 * math.cos(a) * 1.22, .206, 2.085 + math.sin(a) * (.170 if math.sin(a) > 0 else .182)) for a in np.linspace(-1.2, 4.35, 16)], .0085, 22, 8, 2)
    # 15 rucksack with a roll of bedding
    rk = mat('ruck', (.085, .075, .050), .92, dirt=.7, bump=.5, grain=380, weave=300, var=.5)
    q = loft(rk, [(1.22, ring(28, .150, .085, 0, -.235, 4)), (1.30, ring(28, .172, .105, 0, -.245, 4)), (1.62, ring(28, .165, .100, 0, -.240, 4)), (1.74, ring(28, .130, .080, 0, -.225, 3))], 15, axis='z', bev=.01)
    apply(q, ('SUBSURF', dict(levels=2, render_levels=2)))
    rough(q, .012, 9, 3, True)
    apply(q, ('DECIMATE', dict(ratio=.4)))
    b1 = cyl(dye('roll', .30), .070, .40, (0, -.250, 1.80), X, 15, seg=22, bev=.025)
    rough(b1, .008, 14, 3)
    box(rk, (.20, .06, .16), (0, -.355, 1.40), bone=15, bev=.02)
    for x in (-.10, .10):
        cyl(sp, .073, .020, (x, -.250, 1.80), X, 15, seg=22, bev=.002)
        tube(sp, [(x * 1.3, -.15, 1.76), (x * 1.45, -.02, 1.88), (x * 1.5, .15, 1.80), (x * 1.6, .20, 1.60), (x * 1.9, .06, 1.42), (x * 1.6, -.16, 1.34)], .013, 15, 8, 3)
    cyl(st, .045, .11, (.20, -.27, 1.34), bone=15, seg=20, bev=.006)
    # 16 life vest: three blocks of foam in orange cloth, straps, a light
    og = mat('vest', (.62, .16, .025), .85, dirt=.55, bump=.4, grain=420, weave=300, var=.35)
    v = []
    for s in (-1, 1):
        v.append(loft(og, [(1.32, ring(20, .072, .040, s * .088, .215, 4)), (1.42, ring(20, .080, .052, s * .092, .222, 4)), (1.62, ring(20, .078, .052, s * .096, .222, 4)), (1.76, ring(20, .060, .040, s * .108, .190, 4))], 16, axis='z', bev=.012))
        v.append(tube(og, [(s * .108, .185, 1.74), (s * .125, .09, 1.875), (s * .115, -.05, 1.89), (s * .09, -.145, 1.82)], .040, 16, 12, 3))
    v.append(loft(og, [(1.34, ring(24, .165, .036, 0, -.165, 4)), (1.60, ring(24, .172, .044, 0, -.175, 4)), (1.84, ring(24, .130, .036, 0, -.150, 4))], 16, axis='z', bev=.012))
    f = fuse(v, .009, 5)
    f['bone'] = 16
    rough(f, .005, 16, 3)
    apply(f, ('DECIMATE', dict(ratio=.22)))
    refl = mat('refl', (.62, .64, .64), .35, dirt=.4, bump=.1, grain=200)
    for z in (1.40, 1.56):
        plate(car, sp, lambda c, z=z: z - .05 < c.z < z + .05 and abs(c.x) < .30 and True, [((0, 0, z - .012), (0, 0, 1)), ((0, 0, z + .012), (0, 0, -1)), ((.225, 0, 0), (-1, 0, 0)), ((-.225, 0, 0), (1, 0, 0))], 16, .050, .006, .001)
        box(po, (.055, .020, .036), (0, .272, z), bone=16, bev=.006)
    for s in (-1, 1):
        box(refl, (.060, .006, .024), (s * .098, .268, 1.665), (-.18, 0, 0), 16, .002)
    # 17 apron, with a towel through the string
    ap = mat('apr', (.030, .055, .085), .85, dirt=.6, bump=.4, grain=420, weave=360, var=.4)
    n = 14
    bm = bmesh.new()
    G = []
    for i in range(13):
        z = 1.66 - i * .068
        w = .115 if i < 4 else .22
        G.append([bm.verts.new((x * w, (.218 if i < 5 else .222 + (i - 5) * .002) - (abs(x) ** 2) * (.05 if i < 4 else .15) + .010 * math.sin(x * 6 + i * .4) * (i > 6), z)) for x in np.linspace(-1, 1, n)])
    for a, c in zip(G, G[1:]):
        for i in range(n - 1):
            bm.faces.new((a[i], c[i], c[i + 1], a[i + 1]))
    o = from_bm(bm, ap, 17, angle=3)
    apply(o, ('SUBSURF', dict(levels=1, render_levels=1)), ('SOLIDIFY', dict(thickness=.006, offset=1)))
    o.data.shade_smooth()
    o['bone'] = 17
    for s in (-1, 1):
        tube(ap, [(s * .11, .215, 1.655), (s * .10, .12, 1.86), (s * .06, -.05, 1.90)], .007, 17, 6, 2)
        tube(ap, [(s * .21, .10, 1.37), (s * .255, -.02, 1.36), (s * .12, -.185, 1.36)], .007, 17, 6, 2)
    t = box(wh, (.10, .022, .24), (.13, .232, 1.22), (0, 0, -.35), 17, .008)
    rough(t, .006, 20, 3)
    # 18 a blanket held round the shoulders
    drape([(1.905, .125, .130, .030, .1), (1.84, .235, .185, .010, .2), (1.74, .350, .240, -.010, .4), (1.55, .400, .285, -.02, .7), (1.32, .415, .310, -.02, 1), (1.12, .405, .310, -.02, 1.2)], 18, dye('blanket', .32, weave=160), .016, 7, 40, 7, .13)
    # 23 knitted cap
    kn = dye('knit', .28, weave=130)
    loft(kn, [(2.115, ring(28, .118, .136, 0, .075)), (2.150, ring(28, .124, .142, 0, .073)), (2.165, ring(28, .118, .136, 0, .073)), (2.215, ring(28, .105, .120, 0, .066)), (2.262, ring(28, .068, .078, 0, .058)), (2.282, ring(28, .020, .024, 0, .054))], 23, axis='z', bev=.008, angle=.3)
    # 24 hard hat and its lamp
    hh = mat('hat', (.55, .42, .06), .5, wear=(.6, .58, .5), worn=.5, dirt=.6, bump=.1, grain=90)
    loft(hh, [(2.140, ring(32, .150, .190, 0, .095)), (2.150, ring(32, .152, .194, 0, .097)), (2.158, ring(32, .131, .152, 0, .076)), (2.205, ring(32, .124, .144, 0, .072)), (2.255, ring(32, .096, .114, 0, .066)), (2.285, ring(32, .040, .052, 0, .062))], 24, axis='z', bev=.005, angle=.3)
    box(hh, (.030, .200, .020), (0, .062, 2.278), (0, 0, 0), 24, .008)
    box(po, (.052, .030, .040), (0, .232, 2.195), (-.2, 0, 0), 24, .008)
    cyl(mat('lens', (.8, .82, .78), .2, dirt=.1, bump=0), .017, .008, (0, .250, 2.198), (math.pi / 2 - .2, 0, 0), 24, seg=20, bev=.002)
    # 25 hair tied up, 26 cropped
    for bone, k in ((25, 1), (26, .88)):
        hs = bpy.data.objects.new('hs', car.data.copy())
        bpy.context.scene.collection.objects.link(hs)
        cut(hs, lambda c: c.z > (2.02 if bone == 25 else 2.07) and c.y < .165 - max(0, 2.16 - c.z) * 1.35)
        hs.data.materials.clear()
        hs.data.materials.append(hairm())
        apply(hs, ('SMOOTH', dict(factor=.5, iterations=14)), ('DISPLACE', dict(strength=.013 * k, mid_level=0)))
        rough(hs, .006, 30, 3, True)
        apply(hs, ('DECIMATE', dict(ratio=.35)))
        hs.data.shade_smooth()
        hs['bone'] = bone
        PARTS.append(hs)
    bun = cyl(hairm(), .048, .075, (0, -.095, 2.165), (1.1, 0, 0), 25, seg=20, bev=.022)
    rough(bun, .006, 26, 3, True)
    # 28 the belly, under the jacket
    bl = loft(dye('jacket2', .36), [(1.10, ring(28, .10, .06, 0, .13)), (1.20, ring(28, .175, .135, 0, .165)), (1.32, ring(28, .190, .165, 0, .175)), (1.44, ring(28, .160, .115, 0, .160)), (1.53, ring(28, .09, .05, 0, .14))], 28, axis='z', angle=3)
    apply(bl, ('SUBSURF', dict(levels=2, render_levels=2)))
    rough(bl, .005, 11, 3, True)
    apply(bl, ('DECIMATE', dict(ratio=.4)))
    bl.data.shade_smooth()


LOOKS = [(14, 22, 27), (15, 23), (16, 26), (17, 25), (24, 16), (18, 25, 28), (18, 23), (14, 27, 26)]

if __name__ == '__main__':
    reset()
    car = people()
    worn(car)
    bpy.data.objects.remove(car)
    if PREVIEW:
        d = ARGS[ARGS.index('preview') + 1]
        role = lambda *k: [setattr(o, 'hide_render', o['bone'] > 13 and o['bone'] not in k) for o in PARTS]
        for i, k in enumerate(LOOKS):
            role(*k)
            if 'all' in ARGS: shot(f'{d}/fo{i}.png', (0, 0, 1.12), 6.2, 25 if i % 3 else 150 if i == 3 else -28, 6, (300, 560), 14, 70)
        role(16, 26)
        shot(f'{d}/fo8.png', (0, .05, 1.95), 1.7, 28, 4, (560, 560), 28, 70)
        role(14, 22, 27)
        shot(f'{d}/fo9.png', (0, .05, 1.95), 1.7, -28, 8, (560, 560), 28, 70)
        print('FACES', sum(len(o.data.polygons) for o in PARTS))
    else:
        ob = join_all()
        strays(ob)
        ob.data.calc_loop_triangles()
        n = len(ob.data.loop_triangles)
        print('TRIS', n)
        bake(ob, 'folk', 2048, spp=(6, 20), apart=(14, 15, 16, 17, 18, 22, 23, 24, 25, 26, 27, 28))
        k = min(1, 23000 / n)
        write(ob, 'folk', (k, k * .33, k * .10), J=joints())
