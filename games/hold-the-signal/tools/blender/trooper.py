"""The drop infantry. A real human body (Blender Studio Human Base Meshes, CC0) in a dust-worn suit, plates cut from its own shape.
Bones 0-13 are the body and what it holds; the rest is kit worn by one role only, hidden on the others:
14 pack, 15 medic's tanks, 16 heavy's tanks and shields, 17 spotter's optic and scarf, 18 carbine, 19 cutter, 20 foam sprayer, 21 long rifle."""
import glob
from kit import *
from paints import *
import rifle

BLEND = os.environ.get('HUMAN_BLEND', '')
K = 1.306
JB = dict(hip=(.125, .02, 1.17), knee=(.185, -.02, .62), ankle=(.223, -.07, .13), sh=(.235, .010, 1.76), el=(.365, -.002, 1.445), wr=(.488, .088, 1.147), chest=(0, .02, 1.28), head=(0, .06, 1.90))
GUN = (0.1, 0.62, 1.5)
L = lambda p: (-p[0], p[1], p[2])
SEG = [((0, .02, 1.05), (0, .02, 1.22)), ((0, .02, 1.34), (0, .03, 1.80)), ((0, .06, 1.94), (0, .10, 2.15)),
       (L(JB['sh']), L(JB['el'])), (L(JB['el']), L(JB['wr'])), (JB['sh'], JB['el']), (JB['el'], JB['wr']),
       (L(JB['hip']), L(JB['knee'])), (L(JB['knee']), L(JB['ankle'])), (L(JB['ankle']), L((.26, .10, .03))),
       (JB['hip'], JB['knee']), (JB['knee'], JB['ankle']), (JB['ankle'], (.26, .10, .03))]
RAD = [.17, .20, .12, .075, .06, .075, .06, .11, .08, .06, .11, .08, .06]


def weights(co):
    """nearest two bones, blended over a hand's breadth at the joint"""
    D = []
    for (a, b), r in zip(SEG, RAD):
        a, b = np.array(a), np.array(b)
        d = b - a
        t = np.clip(((co - a) @ d) / (d @ d), 0, 1)
        D.append(np.linalg.norm(co - a - t[:, None] * d, axis=1) - r)
    D = np.array(D).T
    # an arm hanging by the side is not part of the chest's reach, nor one leg of the other
    side = co[:, 0]
    for b in (3, 4, 7, 8, 9):
        D[side > (-.02 if b > 6 else -.12), b] += 1
    for b in (5, 6, 10, 11, 12):
        D[side < (.02 if b > 6 else .12), b] += 1
    o = np.argsort(D, 1)
    b0, b1 = o[:, 0], o[:, 1]
    gap = np.take_along_axis(D, o[:, 1:2], 1)[:, 0] - np.take_along_axis(D, o[:, :1], 1)[:, 0]
    kin = {(0, 1), (1, 2), (1, 3), (3, 4), (1, 5), (5, 6), (0, 7), (7, 8), (8, 9), (0, 10), (10, 11), (11, 12)}
    ok = np.array([(min(a, b), max(a, b)) in kin for a, b in zip(b0, b1)])
    w = np.where(ok, 0.5 * np.clip(1 - gap / .07, 0, 1), 0)
    return b0, b1, (w * 255).astype(int)


def skin(ob):
    co = np.zeros(len(ob.data.vertices) * 3)
    ob.data.vertices.foreach_get('co', co)
    b0, b1, w = weights(co.reshape(-1, 3))
    for k, v in (('b0', b0), ('b1', b1), ('w1', w)):
        a = ob.data.attributes.get(k) or ob.data.attributes.new(k, 'INT', 'POINT')
        a.data.foreach_set('value', v.astype(int))


def body():
    with bpy.data.libraries.load(BLEND) as (a, b):
        b.objects = ['GEO-body_male_realistic']
    o = b.objects[0]
    bpy.context.scene.collection.objects.link(o)
    o.modifiers[0].levels = o.modifiers[0].render_levels = o.modifiers[0].sculpt_levels = 1
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
        bpy.ops.object.modifier_apply(modifier=o.modifiers[0].name)
    o.data.transform(Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Scale(K, 4))
    o.matrix_world = Matrix()
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bm.to_mesh(o.data)
    bm.free()
    return o


def cut(ob, keep=None, planes=()):
    """planes: (point, normal), what lies on the normal's side stays, with a clean edge"""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    if keep:
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median())], context='FACES')
    for p, n in planes:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=p, plane_no=n, clear_inner=True)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def plate(car, m, keep, planes, bone, out=.012, thick=.014, bev=.004, dec=.35):
    o = bpy.data.objects.new('pl', car.data.copy())
    bpy.context.scene.collection.objects.link(o)
    cut(o, keep, planes)
    if not len(o.data.polygons):
        print('EMPTY plate', bone, planes[:1])
        bpy.data.objects.remove(o)
        return None
    o.data.materials.clear()
    o.data.materials.append(m)
    apply(o, ('DECIMATE', dict(ratio=dec, use_symmetry=False)), ('DISPLACE', dict(strength=out, mid_level=0)), ('SOLIDIFY', dict(thickness=thick, offset=1, use_even_offset=False)), ('BEVEL', dict(width=bev, segments=2, limit_method='ANGLE', angle_limit=.9)))
    o['bone'] = bone
    with bpy.context.temp_override(active_object=o, object=o, selected_editable_objects=[o], selected_objects=[o]):
        bpy.ops.object.shade_smooth_by_angle(angle=.75)
    PARTS.append(o)
    return o


TW = {3: 5, 4: 6, 7: 10, 8: 11, 9: 12, 5: 3, 6: 4, 10: 7, 11: 8, 12: 9}


def suit():
    pa, po, st, oc, cl, ru, sp, gl = paint(), poly(), steel(), ochre(), cloth(), rubber(), strap(), glove()
    b = body()
    car = bpy.data.objects.new('car', b.data.copy())
    bpy.context.scene.collection.objects.link(car)
    apply(car, ('DISPLACE', dict(strength=.012, mid_level=0)), ('REMESH', dict(mode='VOXEL', voxel_size=.013)), ('SMOOTH', dict(factor=.6, iterations=16)))
    print('CARAPACE', len(car.data.polygons))
    cut(car, lambda c: c.z < 1.93)
    # the suit under it: cloth with folds; the head and hands come off
    cut(b, lambda c: c.z < 1.95 and not (abs(c.x) > .47 and c.z < 1.135))
    apply(b, ('DISPLACE', dict(strength=.010, mid_level=0)), ('SMOOTH', dict(factor=.5, iterations=6)))
    PARTS.append(b)
    b.data.materials.clear()
    b.data.materials.append(cl)
    b['bone'] = 0
    rough(b, .007, 9, 3, True)
    rough(b, .003, 30, 2)
    b.data.shade_smooth()
    skin(b)
    apply(b, ('DECIMATE', dict(ratio=.16)))
    V = Vector
    one = []
    # chest and back, in two halves with a seam
    P = lambda *a, **k: one.append(plate(car, *a, **k))
    P(pa, lambda c: c.y > -.05 and 1.36 < c.z < 1.90 and -.05 < c.x < .27, [((.006, 0, 0), (1, 0, 0)), ((0, 0, 1.455), (.22, 0, 1)), ((0, 0, 1.80), (.55, 0, -1)), ((.222, 0, 0), (-1, 0, .10)), ((0, .045, 0), (0, 1, 0)), ((.075, 0, 1.83), (.6, 0, -1))], 1, .014, .020, .006)
    P(pa, lambda c: c.y < .09 and 1.33 < c.z < 1.88 and -.05 < c.x < .27, [((.004, 0, 0), (1, 0, 0)), ((0, 0, 1.40), (0, 0, 1)), ((0, 0, 1.79), (.25, 0, -1)), ((.215, 0, 0), (-1, 0, .1)), ((0, -.02, 0), (0, -1, 0))], 1, .012, .016, .005)
    # belly: two bands
    for z in (1.285, 1.368):
        P(po, lambda c, z=z: c.y > 0 and z - .06 < c.z < z + .12 and -.05 < c.x < .22, [((.003, 0, 0), (1, 0, 0)), ((0, 0, z), (0, 0, 1)), ((0, 0, z + .072), (0, 0, -1)), ((.165, 0, 0), (-1, 0, 0)), ((0, .06, 0), (0, 1, 0))], 1 if z > 1.3 else 0, .010, .012, .004)
    P(pa, lambda c: c.y > -.05 and 0.95 < c.z < 1.24 and -.05 < c.x < .16, [((.003, 0, 0), (1, 0, 0)), ((0, 0, 1.19), (0, 0, -1)), ((0, 0, 1.05), (-.55, 0, 1)), ((.10, 0, 1.12), (-1, 0, .3))], 0, .012, .014, .005)
    # shoulder: a close cap over a second one, never wider than the arm needs
    S, E, W = V(JB['sh']), V(JB['el']), V(JB['wr'])
    ua, fa = (E - S).normalized(), (W - E).normalized()
    arm = lambda c: c.x > .19
    P(pa, lambda c: c.x > .20 and c.z > 1.52, [(S + V((-.030, 0, .01)), (1, 0, .25)), (S + ua * .115, -ua)], 5, .024, .016, .006)
    P(po, lambda c: c.x > .24 and c.z > 1.45, [(S + ua * .10, ua), (S + ua * .175, -ua), ((.30, 0, 0), (1, 0, .45))], 5, .015, .010, .004)
    P(oc, lambda c: c.x > .24 and c.z > 1.45, [(S + ua * .075, ua), (S + ua * .093, -ua), ((.33, 0, 0), (1, 0, .5))], 5, .0405, .0025, .001)
    # elbow, gauntlet
    P(po, lambda c: c.x > .3 and 1.36 < c.z < 1.53 and c.y < .02, [(E - ua * .045, ua), (E + fa * .05, -fa), ((0, -.012, 0), (0, -1, 0))], 6, .012, .014, .005)
    P(pa, lambda c: c.x > .33 and c.z < 1.42, [(E + fa * .075, fa), (W - fa * .035, -fa), (E + V((-.012, 0, 0)), (1, -.35, .4))], 6, .016, .013, .005)
    P(po, lambda c: c.x > .4 and c.z < 1.25, [(W - fa * .030, fa), (W + fa * .012, -fa)], 6, .010, .010, .004)
    # thigh, knee, shin
    H, N, A = V(JB['hip']), V(JB['knee']), V(JB['ankle'])
    P(pa, lambda c: c.x > .01 and .66 < c.z < 1.08, [((0, 0, .735), (.15, 0, 1)), ((0, 0, 1.0), (-.35, 0, -1)), ((.185, .035, 0), (.8, .6, 0))], 10, .014, .014, .005)
    P(pa, lambda c: c.x > .01 and .5 < c.z < .74 and c.y > -.06, [((0, 0, .565), (0, 0, 1)), ((0, 0, .675), (0, 0, -1)), ((0, .012, 0), (0, 1, 0))], 11, .020, .018, .008)
    P(pa, lambda c: c.x > .01 and .15 < c.z < .60 and c.y > -.12, [((0, 0, .205), (0, 0, 1)), ((0, 0, .535), (0, 0, -1)), ((0, -.052, 0), (0, 1, 0))], 11, .014, .013, .005)
    P(po, lambda c: c.x > .01 and .2 < c.z < .52 and c.y < -.02, [((0, 0, .26), (0, 0, 1)), ((0, 0, .46), (0, 0, -1)), ((0, -.085, 0), (0, -1, 0))], 11, .008, .010, .004)
    one = [o for o in one if o]
    # boot: the foot in a hard shell with a cleated sole
    f = plate(car, ru, lambda c: c.x > .1 and c.z < .24, [((0, 0, .028), (0, 0, 1)), ((0, 0, .215), (0, 0, -1))], 12, .012, .010, .003)
    one.append(f)
    sole = [(x * 1.0, y) for x, y in ((-.055, -.150), (.045, -.150), (.062, -.03), (.082, .10), (.060, .195), (.0, .215), (-.050, .17), (-.052, .02))]
    one.append(prism(po, sole, .052, 12, (.258, -.012, .030), (0, 0, .0), .010, 'z'))
    for i in range(6):
        one.append(box(po, (.115, .022, .016), (.262, -.13 + i * .056, .008), bone=12, bev=.003, seg=1))
    one.append(box(pa, (.10, .10, .040), (.268, .135, .083), (-.32, 0, -.12), 12, .016, taper=(.7, .7)))
    one.append(plate(car, sp, lambda c: c.x > .1 and .08 < c.z < .25, [((0, 0, .150), (0, .25, 1)), ((0, 0, .185), (0, .25, -1))], 12, .026, .005, .001))
    # hand closed on whatever it holds: the palm is at the end of the forearm
    M = W + fa * .075
    side, inn = V((.62, -.75, 0)).normalized(), V((-.75, -.35, -.2)).normalized()
    inn = (inn - fa * inn.dot(fa)).normalized()
    side = fa.cross(inn).normalized()
    g = [tube(gl, [W - fa * .02, W + fa * .03, M + fa * .015], .036, 6, 12, 2)]
    for i in range(4):
        q = M + fa * .02 + side * (i - 1.5) * .025 - inn * .012
        g.append(tube(gl, [q - fa * .02, q + fa * .026, q + fa * .030 + inn * .036, q + fa * .002 + inn * .050], .0145, 6, 10, 2))
    g.append(tube(gl, [W + fa * .03 + side * .035, M + side * .052 + inn * .02, M + fa * .02 + side * .040 + inn * .055], .0155, 6, 10, 2))
    h = fuse(g, .0055, 3)
    h['bone'] = 6
    apply(h, ('DECIMATE', dict(ratio=.22)))
    one.append(h)
    one.append(box(pa, (.075, .016, .06), M - inn * .036, inn.to_track_quat('-Y', 'Z').to_euler(), 6, .006))
    # pockets and straps on the leg and hip
    one += [box(cl, (.045, .085, .12), (.262, .005, .88), (0, .1, .1), 10, .012, taper=(.9, .85)), box(sp, (.050, .090, .022), (.265, .005, .925), (0, .1, .1), 10, .004)]
    one.append(plate(car, sp, lambda c: c.x > .02 and .9 < c.z < 1.1, [((0, 0, .955), (.1, 0, 1)), ((0, 0, .985), (.1, 0, -1)), ((.035, 0, 0), (1, 0, 0))], 10, .006, .005, .001))
    mirror([o for o in one if o], TW)
    # middle: belt with pouches, collar, breastplate keel, chest light
    plate(car, sp, lambda c: 1.12 < c.z < 1.3, [((0, 0, 1.205), (0, 0, 1)), ((0, 0, 1.248), (0, 0, -1))], 0, .012, .008, .002)
    for x, y, r in ((.115, .165, -.35), (-.115, .165, .35), (.195, .085, -1.1), (-.195, .085, 1.1), (.20, -.05, -1.75), (-.20, -.05, 1.75)):
        box(cl, (.078, .045, .10), (x, y, 1.19), (0, 0, r), 0, .012, taper=(.94, .85))
        box(sp, (.082, .050, .026), (x, y, 1.232), (0, 0, r), 0, .005)
    box(st, (.05, .012, .040), (0, .182, 1.226), bone=0, bev=.004)
    for z, rr in ((1.835, .112), (1.868, .104), (1.897, .097)):
        loft(po if z != 1.868 else ru, [(z - .016, ring(24, rr, rr * 1.06, 0, .035 + (z - 1.83) * .5)), (z + .016, ring(24, rr * .97, rr * 1.03, 0, .040 + (z - 1.83) * .5))], 1, bev=.006, axis='z')
    box(po, (.05, .03, .16), (0, .196, 1.61), (.10, 0, 0), 1, .01, taper=(.8, .7))
    box(po, (.052, .030, .034), (-.135, .206, 1.735), (-.25, 0, .25), 1, .007)
    cyl(lamp(), .011, .006, (-.140, .223, 1.735), Y, 1, seg=16, bev=.001)
    box(oc, (.055, .003, .018), (.125, .2235, 1.685), (-.12, 0, -.22), 1, .001)
    for s in (-1, 1):
        tube(sp, [(s * .155, .17, 1.80), (s * .165, .06, 1.875), (s * .15, -.09, 1.84)], .012, 1, 8, 2)
        tube(ru, [(s * .085, .19, 1.46), (s * .16, .17, 1.42), (s * .20, .03, 1.45), (s * .17, -.13, 1.50)], .010, 1, 8, 3)
    # sheath on the chest strap, two grenades on the belt
    box(po, (.030, .026, .15), (.155, .190, 1.52), (.12, .25, -.3), 1, .006)
    for x in (.06, -.055):
        cyl(paint(.6), .021, .055, (x, .205, 1.185), bone=0, seg=16, bev=.006)
        cyl(st, .010, .02, (x, .205, 1.222), bone=0, seg=10, bev=.002)
    bpy.data.objects.remove(car)


def helmet():
    pa, po, st, oc, ru = paint(), poly(), steel(), ochre(), rubber()
    c = Vector((0, .085, 2.075))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        w = .134 * (1 - .10 * max(0, -z)) * (1 + .05 * max(0, -y))
        v.co = Vector((x * w, y * (.158 if y > 0 else .172), z * (.158 if z > 0 else .165)))
        if z < -.35:  # the bowl drops over the nape and opens under the chin
            v.co.z = -.35 * .165 + (z + .35) * .085 * (1 + max(0, -y))
    bm.verts.ensure_lookup_table()
    me = bpy.data.meshes.new('h')
    bm.to_mesh(me)
    bm.free()
    src = bpy.data.objects.new('h', me)
    bpy.context.scene.collection.objects.link(src)
    me.transform(Matrix.Translation(c))
    me.shade_smooth()

    def cap(m, planes, out, thick, bev=.004):
        o = bpy.data.objects.new('c', me.copy())
        bpy.context.scene.collection.objects.link(o)
        cut(o, None, planes)
        apply(o, ('DISPLACE', dict(strength=out, mid_level=0)), ('SOLIDIFY', dict(thickness=thick, offset=1)), ('BEVEL', dict(width=bev, segments=2, limit_method='ANGLE', angle_limit=.8)))
        with bpy.context.temp_override(active_object=o, object=o, selected_editable_objects=[o], selected_objects=[o]):
            bpy.ops.object.shade_smooth_by_angle(angle=.8)
        o.data.materials.clear()
        o['bone'] = 2
        o.data.materials.append(m)
        PARTS.append(o)

    # visor: one wide dark pane set back under a brow
    cap(visor(), [((0, .10, 0), (0, 1, 0)), ((0, 0, 2.020), (0, 0, 1)), ((0, 0, 2.135), (0, 0, -1))], -.004, .004, .001)
    cap(pa, [((0, .205, 2.118), (0, -.42, 1))], .006, .010)  # shell
    cap(pa, [((0, .115, 0), (0, -1, .15)), ((0, 0, 2.128), (0, -.42, -1))], .004, .010)  # sides and nape
    cap(po, [((0, .10, 0), (0, 1, .1)), ((0, 0, 2.026), (0, .1, -1))], .008, .012)  # jaw
    cap(oc, [((.022, 0, 0), (1, 0, 0)), ((.036, 0, 0), (-1, 0, 0)), ((0, .17, 2.14), (0, -.42, 1))], .0165, .0018, .0006)
    # brow ridge, breather, ear cups, lamps, rear lock
    prism(po, [(.02, .0), (.055, -.012), (.055, -.026), (.0, -.014)], .16, 2, (0, .185, 2.155), bev=.004)
    loft(po, [(.225, ring(20, .058, .036, 0, 1.985, 4)), (.262, ring(20, .046, .028, 0, 1.982, 4))], 2, bev=.005)
    for x in (-.026, 0, .026):
        box(st, (.012, .006, .040), (x, .263, 1.982), bone=2, bev=.002)
    for s in (-1, 1):
        cyl(ru, .024, .040, (s * .066, .222, 1.972), (1.2, 0, s * .5), 2, seg=20, bev=.005)
        cyl(st, .018, .044, (s * .067, .225, 1.971), (1.2, 0, s * .5), 2, seg=16, bev=.002, hollow=.004)
        cyl(po, .046, .030, (s * .142, .070, 2.055), X, 2, seg=28, bev=.007)
        cyl(st, .026, .036, (s * .145, .070, 2.055), X, 2, seg=20, bev=.004)
        box(po, (.026, .060, .026), (s * .137, .150, 2.140), (0, 0, s * .12), 2, .006)
        cyl(lamp(), .0092, .006, (s * .1335, .182, 2.140), Y, 2, seg=14, bev=.001)
        tube(ru, [(s * .10, .19, 1.965), (s * .13, .10, 1.93), (s * .09, -.04, 1.90)], .009, 2, 8, 3)
    box(po, (.075, .035, .055), (0, -.098, 2.045), bone=2, bev=.008)
    bpy.data.objects.remove(src)


def gl_():
    return mat('apron', (0.16, 0.085, 0.045), 0.88, dirt=.8, dirtcol=(.03, .025, .02), bump=.5, grain=260, var=.6)


def packs():
    pa, po, st, oc, ru, wh, cl, sp = paint(), poly(), steel(), ochre(), rubber(), bone_white(), cloth(), strap()
    # 14 the pack everyone jumps with
    loft(pa, [(-.135, ring(28, .150, .175, 0, 1.63, 5)), (-.215, ring(28, .145, .170, 0, 1.63, 5)), (-.255, ring(28, .118, .145, 0, 1.635, 4))], 14, bev=.006)
    for s in (-1, 1):
        cyl(po, .036, .27, (s * .108, -.262, 1.60), bone=14, seg=20, bev=.01)
        cyl(st, .026, .30, (s * .108, -.262, 1.60), bone=14, seg=16, bev=.004)
        tube(ru, [(s * .108, -.262, 1.75), (s * .10, -.24, 1.83), (s * .09, -.12, 1.87), (s * .07, -.05, 1.86)], .011, 14, 8, 3)
    for i in range(5):
        box(po, (.095, .012, .010), (0, -.262, 1.55 + i * .026), (.35, 0, 0), 14, .003)
    box(oc, (.09, .003, .022), (0, -.2585, 1.715), (.03, 0, 0), 14, .001)
    cl_roll = cyl(cl, .062, .30, (0, -.205, 1.845), X, 14, seg=22, bev=.02)
    rough(cl_roll, .004, 18, 2)
    for x in (-.09, .09):
        cyl(sp, .0645, .022, (x, -.205, 1.845), X, 14, seg=22, bev=.002)
    tube(st, [(.13, -.20, 1.78), (.14, -.21, 2.05), (.142, -.23, 2.34)], .0035, 14, 6, 1)
    # 15 the medic's: two pale tanks, a hose to the sprayer, a drop painted on the lid
    fo = lamp((.62, 1.0, .82), .38, 'foam')
    loft(wh, [(-.13, ring(28, .17, .20, 0, 1.63, 5)), (-.20, ring(28, .165, .195, 0, 1.63, 5)), (-.225, ring(28, .14, .17, 0, 1.63, 5))], 15, bev=.006)
    for s in (-1, 1):
        cyl(wh, .066, .36, (s * .088, -.285, 1.63), bone=15, seg=28, bev=.026)
        cyl(st, .070, .024, (s * .088, -.285, 1.73), bone=15, seg=28, bev=.003)
        cyl(st, .070, .024, (s * .088, -.285, 1.53), bone=15, seg=28, bev=.003)
        box(fo, (.012, .006, .13), (s * .088, -.351, 1.63), bone=15, bev=.002)
        cyl(st, .020, .05, (s * .088, -.285, 1.83), bone=15, seg=16, bev=.004)
    prism(fo, [(-.028, -.024), (-.012, -.040), (.012, -.040), (.028, -.024), (.028, -.004), (0, .044), (-.028, -.004)], .004, 15, (.10, .232, 1.60), (0, 0, math.pi / 2), .001)
    tube(ru, [(.088, -.285, 1.85), (.15, -.25, 1.93), (.27, -.10, 1.86), (.31, .06, 1.60), (.24, .26, 1.45)], .015, 15, 10, 3)
    box(wh, (.10, .06, .13), (-.235, -.03, 1.12), (0, 0, .2), 15, .012)
    box(fo, (.004, .030, .030), (-.288, -.04, 1.13), (0, 0, .2), 15, .002)
    # 16 the heavy's, a furnace man: one long cylinder slung across the small of the back, a quilted apron, a screen behind the head
    cyl(oc, .112, .60, (0, -.285, 1.40), X, 16, seg=32, bev=.05)
    for x in (-.19, .0, .19):
        cyl(st, .117, .030, (x, -.285, 1.40), X, 16, seg=32, bev=.004)
    cyl(st, .030, .09, (.33, -.285, 1.40), X, 16, seg=16, bev=.008)
    tube(st, [(.36, -.285, 1.34), (.40, -.285, 1.34), (.40, -.285, 1.46), (.36, -.285, 1.46)], .009, 16, 8, 1)
    box(po, (.30, .10, .30), (0, -.21, 1.66), bone=16, bev=.02)
    for i in range(7):
        box(st, (.27, .035, .010), (0, -.272, 1.555 + i * .034), (.3, 0, 0), 16, .003)
    prism(pa, [(-.20, 1.80), (-.235, 1.80), (-.265, 2.06), (-.225, 2.17), (-.205, 2.165), (-.24, 2.05)], .34, 16, (0, 0, 0), bev=.008)
    loft(pa, [(1.83, ring(30, .175, .150, 0, .035, 2.6)), (1.915, ring(30, .150, .135, 0, .045, 2.6)), (1.915, ring(30, .135, .120, 0, .045, 2.6)), (1.83, ring(30, .160, .135, 0, .035, 2.6))], 16, bev=.005, axis='z', cap=False)
    ap = []
    for i in range(5):
        for k in range(4):
            ap.append(box(gl_(), (.088, .040, .088), ((k - 1.5) * .083, .222 - .012 * abs(k - 1.5) ** 2 + (.012 if i < 3 else 0), 1.30 + i * .083), (.03, 0, -(k - 1.5) * .20), 16, .018))
    q = fuse(ap, .008, 3)
    q['bone'] = 16
    apply(q, ('DECIMATE', dict(ratio=.4)))
    for s_ in (-1, 1):
        tube(sp, [(s_ * .13, .235, 1.66), (s_ * .155, .16, 1.83), (s_ * .14, -.05, 1.87), (s_ * .11, -.20, 1.80)], .014, 16, 8, 3)
    tube(ru, [(.33, -.285, 1.40), (.40, -.16, 1.36), (.34, .08, 1.34), (.20, .30, 1.42)], .020, 16, 10, 3)
    # 17 the spotter's: an optic swung over the right eye, a scarf, a cloak roll
    cyl(po, .026, .085, (.062, .275, 2.085), Y, 17, seg=22, bev=.004)
    cyl(st, .029, .016, (.062, .312, 2.085), Y, 17, seg=22, bev=.003, hollow=.004)
    cyl(lamp((.4, .9, 1.0), .5, 'optic'), .021, .003, (.062, .311, 2.085), Y, 17, seg=20, bev=0)
    tube(st, [(.062, .25, 2.11), (.10, .21, 2.18), (.13, .13, 2.19)], .008, 17, 8, 2)
    sc = [tube(cl, [(.15 * math.cos(a) * 1.0, .035 + .145 * math.sin(a), 1.855 + .018 * math.sin(a * 2 + k)) for a in np.linspace(0, 6.283, 13)], .038 - k * .008, 17, 10, 2) for k in (0, 1)]
    sc.append(tube(cl, [(-.06, .17, 1.86), (-.10, .215, 1.77), (-.09, .235, 1.66)], .036, 17, 10, 2))
    f = fuse(sc, .010, 4)
    rough(f, .012, 14, 3, True)
    f['bone'] = 17
    apply(f, ('DECIMATE', dict(ratio=.3)))
    cyl(cl, .055, .36, (0, -.20, 1.44), X, 17, seg=20, bev=.02)


def arms():
    """what the hands hold, in the rifle's own frame, then moved to where the clips keep it"""
    pa, po, st, oc, ru, wh = paint(), poly(), steel(), ochre(), rubber(), bone_white()
    T = Matrix.Translation(GUN)

    def place(parts, dec=None):
        for o in parts:
            if dec and len(o.data.polygons) > 40:
                apply(o, ('DECIMATE', dict(ratio=dec)))
            o.data.transform(T)

    place(rifle.carbine(18, False), .42)
    n = len(PARTS)
    # 19 the cutter: a short fat plasma lance with a heat shroud and a pilot flame
    loft(po, [(-.20, ring(20, .034, .050, 0, .02, 4)), (.16, ring(20, .040, .060, 0, .02, 4))], 19, bev=.006)
    loft(pa, [(.10, ring(20, .050, .068, 0, .025, 4)), (.34, ring(20, .046, .060, 0, .025, 4))], 19, bev=.008)
    for i in range(5):
        cyl(st, .052 - i * .002, .022, (0, .37 + i * .042, .025), Y, 19, seg=24, bev=.004)
    cyl(st, .030, .30, (0, .48, .025), Y, 19, seg=20, bev=.002)
    loft(st, [(.60, ring(24, .034, None, 0, .025)), (.72, ring(24, .052, None, 0, .025)), (.722, ring(24, .040, None, 0, .025)), (.66, ring(24, .020, None, 0, .025))], 19)
    cyl(lamp((1, .42, .12), .9, 'pilot'), .008, .05, (0, .70, -.040), Y, 19, seg=10, bev=.002)
    tube(st, [(0, .45, -.03), (0, .56, -.045), (0, .68, -.040)], .006, 19, 8, 2)
    cyl(oc, .040, .20, (0, .02, -.075), Y, 19, seg=22, bev=.012)
    loft(ru, [(.0, ring(16, .018, .028, 0, -.07, 3)), (-.12, ring(16, .018, .028, 0, -.10, 3))], 19, axis='z', bev=.003)
    tube(st, [(-.045, .20, .08), (-.05, .24, .135), (.05, .24, .135), (.045, .20, .08)], .010, 19, 10, 1)
    # 20 the foam sprayer: a wide soft nozzle on a pistol body
    fo = lamp((.62, 1.0, .82), .38, 'foam')
    loft(wh, [(-.10, ring(20, .028, .045, 0, .02, 4)), (.24, ring(20, .032, .050, 0, .025, 4))], 20, bev=.007)
    cyl(po, .024, .34, (0, .40, .03), Y, 20, seg=20, bev=.003)
    loft(wh, [(.50, ring(24, .030, None, 0, .03)), (.60, ring(24, .055, .040, 0, .03)), (.64, ring(24, .058, .042, 0, .03)), (.64, ring(24, .046, .030, 0, .03)), (.58, ring(24, .02, .02, 0, .03))], 20, bev=.002)
    cyl(fo, .030, .12, (0, .15, -.055), bone=20, seg=20, bev=.006)
    cyl(st, .034, .02, (0, .15, -.115), bone=20, seg=20, bev=.004)
    loft(ru, [(.0, ring(16, .017, .026, 0, -.06, 3)), (-.11, ring(16, .017, .026, 0, -.09, 3))], 20, axis='z', bev=.003)
    box(ru, (.05, .10, .035), (0, .42, -.005), bone=20, bev=.01)
    # 21 the long rifle: the same family, half as long again
    loft(po, [(-.16, ring(20, .020, .040, 0, .035, 5)), (.30, ring(20, .026, .046, 0, .038, 5))], 21, bev=.004)
    loft(pa, [(.29, ring(16, .026, .032, 0, .045, 3)), (.66, ring(16, .024, .028, 0, .045, 3))], 21, bev=.004)
    cyl(st, .0115, .72, (0, .96, .045), Y, 21, seg=16, bev=.002)
    for i in range(3):
        box(st, (.050, .022, .030), (0, 1.27 + i * .034, .045), bone=21, bev=.005)
    prism(po, [(-.16, .085), (-.42, .085), (-.42, -.075), (-.38, -.075), (-.30, .0), (-.16, .0)], .034, 21, bev=.006)
    loft(po, [(-.02, ring(16, .017, .034, 0, .11, 5)), (-.13, ring(16, .017, .034, 0, .13, 5))], 21, axis='z', bev=.003)
    loft(ru, [(.0, ring(16, .016, .027, 0, -.052, 3)), (-.11, ring(16, .016, .026, 0, -.086, 3))], 21, axis='z', bev=.003)
    cyl(st, .017, .34, (0, .10, .155), Y, 21, seg=20, bev=.002)
    loft(po, [(.22, ring(24, .018, None, 0, .155)), (.27, ring(24, .032, None, 0, .155)), (.38, ring(24, .034, None, 0, .155))], 21, bev=.003)
    cyl(glass(), .029, .003, (0, .3795, .155), Y, 21, seg=20, bev=0)
    loft(po, [(-.06, ring(24, .018, None, 0, .155)), (-.12, ring(24, .024, None, 0, .155))], 21, bev=.003)
    box(st, (.026, .20, .05), (0, .09, .112), bone=21, bev=.004)
    for s in (-1, 1):
        tube(st, [(s * .02, .60, .02), (s * .035, .45, .005), (s * .035, .33, .0)], .007, 21, 8, 1)
    place(PARTS[n:], .6)


def joints():
    y = yup
    leg = lambda f: [y(f(JB[k])) for k in ('hip', 'knee', 'ankle')]
    arm = lambda f: [y(f(JB[k])) for k in ('sh', 'el', 'wr')]
    I = lambda p: p
    return dict(chest=y(JB['chest']), head=y(JB['head']), armL=arm(L), armR=arm(I), legL=leg(L), legR=leg(I), gun=y(GUN), gunscale=1.0)


def strays(ob):
    """the belt and thigh straps are cut from the suit by height, and the hanging hands are at that height: those go with the arm"""
    me = ob.data
    n = len(me.vertices)
    co = np.zeros(n * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    a = {k: np.zeros(n, int) for k in ('b0', 'b1', 'w1')}
    for k in a:
        me.attributes[k].data.foreach_get('value', a[k])
    m = np.isin(a['b0'], (0, 7, 10)) & (np.abs(co[:, 0]) > .36) & (co[:, 2] > .8)
    a['b0'][m] = a['b1'][m] = np.where(co[m, 0] < 0, 4, 6)
    a['w1'][m] = 0
    # joining averages the numbers of two bones where parts met, and names a third: what sits far from its own bone goes to the nearest
    D = []
    for (p, q), r in zip(SEG, RAD):
        p, q = np.array(p), np.array(q)
        t = np.clip(((co - p) @ (q - p)) / ((q - p) @ (q - p)), 0, 1)
        D.append(np.linalg.norm(co - p - t[:, None] * (q - p), axis=1) - r)
    D = np.array(D).T
    own = np.where(a['b0'] < 13, np.take_along_axis(D, np.minimum(a['b0'], 12)[:, None], 1)[:, 0], 0)
    w = (a['b0'] < 13) & (own - D.min(1) > .16)
    if w.any():
        a['b0'][w], a['b1'][w], a['w1'][w] = weights(co[w])
    print('STRAYS', int(m.sum()), int(w.sum()))
    for k in a:
        me.attributes[k].data.foreach_set('value', a[k])


if __name__ == '__main__':
    reset()
    suit()
    helmet()
    packs()
    arms()
    if PREVIEW:
        d = ARGS[ARGS.index('preview') + 1]
        role = lambda *k: [setattr(o, 'hide_render', o['bone'] > 13 and o['bone'] not in k) for o in PARTS]
        for i, (k, yaw) in enumerate((((14,), 25), ((14,), 160), ((15,), -30), ((16,), 205), ((17,), 40), ((16,), 20))):
            role(*k)
            shot(f'{d}/tr{i}.png', (0, 0, 1.12), 6.2, yaw, 6, (380, 680), 20, 70)
        role(14)
        shot(f'{d}/tr6.png', (0, .05, 1.90), 1.9, 32, 4, (600, 560), 32, 70)
        role(18, 19, 20, 21)
        shot(f'{d}/tr7.png', (0, .9, 1.5), 3.2, 80, 14, (600, 420), 20, 60)
        n = sum(len(o.data.polygons) for o in PARTS)
        print('FACES', n)
    else:
        ob = join_all()
        strays(ob)
        ob.data.calc_loop_triangles()
        n = len(ob.data.loop_triangles)
        print('TRIS', n)
        bake(ob, 'soldier', 2048, spp=(6, 20), apart=(14, 15, 16, 17, 18, 19, 20, 21))
        k = min(1, 21000 / n)
        write(ob, 'soldier', (k if k < 1 else 1, k * .33, k * .09), J=joints())
