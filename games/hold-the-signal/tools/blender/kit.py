"""Modelling, baking and export for the game's own models. Runs in Blender's Python (pip install bpy) or in Blender itself.
A model is a list of parts, each with a material and a bone. Forward is +Y, up +Z, metres; the file is written forward -Z, up +Y.
Textures come out of the mesh itself: worn edges, dirt in the corners and panel detail are baked by Cycles."""
import bpy, bmesh, json, math, os, struct, sys
import numpy as np
from mathutils import Vector, Matrix, Euler
from mathutils.kdtree import KDTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.environ.get('KIT_OUT', os.path.join(ROOT, 'assets'))
PARTS = []
MATS = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    PARTS.clear()
    MATS.clear()
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    try:
        p = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA'):
            try:
                p.compute_device_type = kind
                p.get_devices()
                if any(d.type == kind for d in p.devices):
                    for d in p.devices:
                        d.use = d.type == kind
                    s.cycles.device = 'GPU'
                    break
            except Exception:
                pass
    except Exception:
        pass
    return s


# ---------------------------------------------------------------- materials
class NT:
    def __init__(s, mat):
        s.t = mat.node_tree
        s.t.nodes.clear()

    def n(s, kind, **kw):
        o = s.t.nodes.new('ShaderNode' + kind)
        ins = kw.pop('ins', {})
        for k, v in kw.items():
            setattr(o, k, v)
        for k, v in ins.items():
            s.put(o.inputs[k], v)
        return o

    def put(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            s.t.links.new(v, sock)
        elif isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == 'RGBA':
            sock.default_value = (*v, 1)
        else:
            sock.default_value = v

    def math(s, op, a, b=0.0, c=0.0, clamp=False):
        o = s.n('Math', operation=op, use_clamp=clamp)
        s.put(o.inputs[0], a)
        s.put(o.inputs[1], b)
        if op in ('MULTIPLY_ADD', 'SMOOTH_MIN'):
            s.put(o.inputs[2], c)
        return o.outputs[0]

    def mix(s, f, a, b, mode='MIX'):
        o = s.n('Mix', data_type='RGBA', blend_type=mode)
        s.put(o.inputs[0], f)
        s.put(o.inputs[6], a)
        s.put(o.inputs[7], b)
        return o.outputs[2]

    def ramp(s, v, lo, hi):
        o = s.n('MapRange', interpolation_type='SMOOTHSTEP')
        s.put(o.inputs[0], v)
        o.inputs[1].default_value = lo
        o.inputs[2].default_value = hi
        return o.outputs[0]

    def noise(s, scale, detail=6, rough=0.6, vec=None, kind='Noise', out=0):
        o = s.n('Tex' + kind)
        s.put(o.inputs['Vector'], vec or s.co)
        o.inputs['Scale'].default_value = scale
        if kind == 'Noise':
            o.inputs['Detail'].default_value = detail
            o.inputs['Roughness'].default_value = rough
        return o.outputs[out]


def mat(name, col, rough=0.6, wear=None, worn=0.5, dirt=0.5, dirtcol=(0.09, 0.065, 0.05), bump=0.15, grain=60, edge=0.006, emit=0.0, var=0.25, panels=0.0, weave=0.0, organic=0.0, veins=None):
    """col: paint. wear: what shows on rubbed edges. dirt: how much gathers in corners and on top."""
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = NT(m)
    t.co = t.n('TexCoord').outputs['Object']
    geo = t.n('NewGeometry')
    big = t.noise(3.1)
    mid = t.noise(13.0)
    fine = t.noise(grain, 4)
    bev = t.n('Bevel', samples=6, ins={'Radius': edge})
    # paint, uneven
    c = t.mix(t.math('MULTIPLY', t.ramp(big, 0.3, 0.7), var), col, tuple(x * 0.55 for x in col))
    c = t.mix(t.math('MULTIPLY', t.ramp(mid, 0.45, 0.75), var * 0.8), c, tuple(min(1, x * 1.5 + 0.01) for x in col))
    r = t.math('ADD', rough, t.math('MULTIPLY', t.math('SUBTRACT', mid, 0.5), 0.35))
    h = t.math('MULTIPLY', fine, bump)
    if organic:
        cell = t.noise(organic, kind='Voronoi')
        cell2 = t.noise(organic * 3.1, kind='Voronoi')
        h = t.math('ADD', h, t.math('ADD', t.math('MULTIPLY', t.ramp(cell, 0.0, 0.7), 1.1), t.math('MULTIPLY', t.ramp(cell2, 0.0, 0.7), 0.4)))
        c = t.mix(t.math('MULTIPLY', t.ramp(cell, 0.55, 0.0), 0.35), c, tuple(x * 0.35 for x in col))
    if weave:
        w = t.n('TexWave', wave_type='BANDS', bands_direction='DIAGONAL', ins={'Vector': t.co, 'Scale': weave})
        h = t.math('ADD', h, t.math('MULTIPLY', w.outputs[1], 0.25))
    if panels:
        br = t.n('TexBrick', offset=0.37, squash=1.7, ins={'Vector': t.co, 'Scale': panels, 'Mortar Size': 0.008, 'Mortar Smooth': 0.2})
        h = t.math('SUBTRACT', h, t.math('MULTIPLY', br.outputs[1], 0.9))
        c = t.mix(t.math('MULTIPLY', br.outputs[1], 0.8), c, (0.01, 0.01, 0.01))
    if veins:
        v = t.noise(veins[0], kind='Voronoi')
        t.t.nodes[-1].feature = 'DISTANCE_TO_EDGE'
        vk = t.ramp(t.math('ADD', v, t.math('MULTIPLY', t.math('SUBTRACT', mid, 0.5), 0.12)), 0.075, 0.0)
        c = t.mix(vk, c, veins[1])
        h = t.math('ADD', h, t.math('MULTIPLY', vk, 0.6))
    if wear:
        d = t.n('VectorMath', operation='DOT_PRODUCT')
        t.put(d.inputs[0], bev.outputs[0])
        t.put(d.inputs[1], geo.outputs['Normal'])
        e = t.math('SUBTRACT', 1.0, d.outputs['Value'])
        k = t.ramp(t.math('ADD', t.math('MULTIPLY', e, 5.0), t.math('MULTIPLY', t.math('SUBTRACT', mid, 0.56), 1.2)), 0.42 - 0.35 * worn, 0.62 - 0.25 * worn)
        k = t.math('MAXIMUM', k, t.ramp(t.noise(7.0, 12, 0.75), 0.745 - 0.05 * worn, 0.76 - 0.05 * worn))
        c = t.mix(k, c, wear)
        r = t.math('SUBTRACT', r, t.math('MULTIPLY', k, 0.22))
        h = t.math('SUBTRACT', h, t.math('MULTIPLY', k, 0.25))
    if dirt:
        ao = t.n('AmbientOcclusion', samples=8, ins={'Distance': 0.12})
        sep = t.n('SeparateXYZ', ins={0: geo.outputs['Normal']})
        up = t.math('MULTIPLY', t.ramp(sep.outputs[2], 0.35, 1.0), 0.55)
        g = t.math('ADD', t.ramp(ao.outputs[1], 0.85, 0.3), up)
        g = t.math('MULTIPLY', g, t.math('MULTIPLY', t.ramp(mid, 0.3, 0.62), dirt), clamp=True)
        c = t.mix(g, c, dirtcol)
        r = t.math('ADD', r, t.math('MULTIPLY', g, 0.3))
    bm = t.n('Bump', ins={'Strength': 0.55, 'Distance': 0.004 if not organic else 0.02, 'Height': h, 'Normal': bev.outputs[0]})
    sh = t.n('BsdfPrincipled', ins={'Base Color': c, 'Roughness': r, 'Normal': bm.outputs[0]})
    em = t.n('Emission')
    if emit:
        t.put(sh.inputs['Emission Color'], c)
        sh.inputs['Emission Strength'].default_value = emit * 3
    out = t.n('OutputMaterial')
    t.t.links.new(sh.outputs[0], out.inputs[0])
    ev = t.n('Value')
    ev.outputs[0].default_value = emit
    rc = t.n('Math', operation='ADD', use_clamp=True)
    t.put(rc.inputs[0], r)
    rc.inputs[1].default_value = 0
    m['k'] = 1
    MATS[name] = m
    m_socks[name] = (c, rc.outputs[0], ev.outputs[0], sh.outputs[0], em, out)
    return m


m_socks = {}


# ---------------------------------------------------------------- parts
def add(me_or_ob, m, bone=0, smooth=False, name='p'):
    ob = me_or_ob
    if isinstance(ob, bpy.types.Mesh):
        ob = bpy.data.objects.new(name, ob)
    if ob.name not in bpy.context.scene.collection.all_objects:
        bpy.context.scene.collection.objects.link(ob)
    if m is not None:
        ob.data.materials.clear()
        ob.data.materials.append(m)
    ob['bone'] = bone
    if smooth:
        ob.data.shade_smooth()
    PARTS.append(ob)
    return ob


def from_bm(bm, m, bone=0, loc=(0, 0, 0), rot=(0, 0, 0), bev=0.0, seg=2, smooth=True, angle=0.6):
    if bev:
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > angle]
        bmesh.ops.bevel(bm, geom=es, offset=bev, segments=seg, profile=0.6, affect='EDGES', clamp_overlap=True)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4(), verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('p')
    bm.to_mesh(me)
    bm.free()
    ob = add(me, m, bone)
    if smooth:
        with bpy.context.temp_override(active_object=ob, object=ob, selected_editable_objects=[ob], selected_objects=[ob]):
            bpy.ops.object.shade_smooth_by_angle(angle=0.7)
    return ob


def box(m, size, loc=(0, 0, 0), rot=(0, 0, 0), bone=0, bev=0.012, taper=(1, 1), shear=(0, 0), seg=2):
    """taper: how much the top (+Z) is scaled in x, y. shear: how far it leans."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        up = v.co.z > 0
        v.co.x *= size[0] * (taper[0] if up else 1)
        v.co.y *= size[1] * (taper[1] if up else 1)
        v.co.z *= size[2]
        if up:
            v.co.x += shear[0]
            v.co.y += shear[1]
    return from_bm(bm, m, bone, loc, rot, min(bev, min(size) * 0.45), seg)


def cyl(m, r, h, loc=(0, 0, 0), rot=(0, 0, 0), bone=0, r2=None, seg=24, bev=0.006, hollow=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if hollow:
        for f in [f for f in bm.faces if len(f.verts) > 4]:
            g = bmesh.ops.inset_individual(bm, faces=[f], thickness=hollow)
            bmesh.ops.translate(bm, verts=f.verts, vec=-f.normal * min(h * 0.45, r * 1.2))
    return from_bm(bm, m, bone, loc, rot, bev, 2, angle=0.9)


Y = (math.pi / 2, 0, 0)  # turns a cylinder to lie along y
X = (0, math.pi / 2, 0)


def loft(m, secs, bone=0, loc=(0, 0, 0), rot=(0, 0, 0), bev=0.0, seg=2, cap=True, axis='y', angle=0.6):
    """secs: [(position along the axis, [(a, b), ...])] with the same number of points in each ring."""
    bm = bmesh.new()
    rings = []
    for y, pts in secs:
        rings.append([bm.verts.new((a, y, b) if axis == 'y' else (a, b, y) if axis == 'z' else (y, a, b)) for a, b in pts])
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if cap:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1][::-1])
    return from_bm(bm, m, bone, loc, rot, bev, seg, angle=angle)


def ring(n, rx, ry=None, cx=0, cy=0, sq=2.0, start=0.0):
    """a superellipse: sq 2 is round, 4 and up is a rounded box"""
    ry = rx if ry is None else ry
    o = []
    for i in range(n):
        a = start + 2 * math.pi * i / n
        c, s = math.cos(a), math.sin(a)
        o.append((cx + rx * math.copysign(abs(c) ** (2 / sq), c), cy + ry * math.copysign(abs(s) ** (2 / sq), s)))
    return o


def prism(m, poly, thick, bone=0, loc=(0, 0, 0), rot=(0, 0, 0), bev=0.006, axis='x', seg=2):
    """a flat outline given depth, centred; outline in (y, z) for axis x, (x, z) for y, (x, y) for z"""
    a = thick / 2
    secs = [(-a, poly), (a, poly)]
    if axis == 'x':
        return loft(m, secs, bone, loc, rot, bev, seg, axis='x')
    return loft(m, secs, bone, loc, rot, bev, seg, axis=axis)


def tube(m, pts, r, bone=0, seg=10, smooth=3, taper=None):
    """a hose or a rod through points"""
    P = [Vector(p) for p in pts]
    if smooth:
        for _ in range(smooth):
            Q = [P[0]]
            for a, b in zip(P, P[1:]):
                Q += [a.lerp(b, 0.25), a.lerp(b, 0.75)]
            Q.append(P[-1])
            P = Q
    bm = bmesh.new()
    prev = None
    up = Vector((0.13, 0.21, 0.97))
    rings = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        u = (up - d * up.dot(d)).normalized()
        up = u
        w = d.cross(u)
        rr = r if taper is None else r * (taper(i / (len(P) - 1)))
        rings.append([bm.verts.new(p + (u * math.cos(a) + w * math.sin(a)) * rr) for a in [2 * math.pi * k / seg for k in range(seg)]])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    return from_bm(bm, m, bone)


def mirror(objs, bones=None):
    """the same parts on the other side; bones maps a bone to its twin"""
    out = []
    for o in objs:
        me = o.data.copy()
        me.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
        me.flip_normals()
        n = add(me, None, (bones or {}).get(o['bone'], o['bone']))
        for k in ('b0', 'b1'):
            a = n.data.attributes.get(k)
            if a and bones:
                v = np.zeros(len(a.data), int)
                a.data.foreach_get('value', v)
                a.data.foreach_set('value', np.array([bones.get(x, x) for x in v]))
        out.append(n)
    return out


def apply(ob, *mods):
    """mods: (type, {settings})"""
    for kind, kw in mods:
        md = ob.modifiers.new(kind, kind)
        for k, v in kw.items():
            setattr(md, k, v)
        with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
            bpy.ops.object.modifier_apply(modifier=md.name)
    return ob


def fuse(objs, voxel=0.02, smooth=6, name='f'):
    """several shapes grown into one skin"""
    for o in objs:
        PARTS.remove(o)
    ob = _join(objs)
    apply(ob, ('REMESH', dict(mode='VOXEL', voxel_size=voxel)), ('SMOOTH', dict(factor=0.5, iterations=smooth)))
    ob.data.shade_smooth()
    PARTS.append(ob)
    return ob


def rough(ob, amp, scale, octaves=4, ridged=False):
    """pushes the skin in and out by noise"""
    from mathutils import noise as N
    me = ob.data
    co = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    no = np.array([v.normal for v in me.vertices])
    co = co.reshape(-1, 3)
    d = np.array([(N.ridged_multi_fractal(Vector(c) * scale, 1, 2, octaves, 1, 2) - 1.2) if ridged else N.fractal(Vector(c) * scale, 1, 2, octaves) for c in co])
    co += no * d[:, None] * amp
    me.vertices.foreach_set('co', co.ravel())
    me.update()
    return ob


def _join(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    return objs[0]


def tag(ob):
    me = ob.data
    n = len(me.vertices)
    if 'b0' not in me.attributes:
        for k, v in (('b0', ob['bone']), ('b1', ob['bone']), ('w1', 0)):
            a = me.attributes.new(k, 'INT', 'POINT')
            a.data.foreach_set('value', np.full(n, v, int))


def join_all():
    for o in PARTS:
        tag(o)
    ob = _join(list(PARTS))
    PARTS[:] = [ob]
    b = np.zeros(len(ob.data.vertices), int)
    ob.data.attributes['b0'].data.foreach_get('value', b)
    print('BONES', dict(enumerate(np.bincount(b).tolist())))
    return ob


# ---------------------------------------------------------------- pictures to judge by
def shot(path, at=(0, 0, 1), dist=4, yaw=35, pitch=12, size=(560, 560), spp=24, lens=60):
    s = bpy.context.scene
    if not s.world:
        w = s.world = bpy.data.worlds.new('w')
        w.use_nodes = True
        w.node_tree.nodes['Background'].inputs[0].default_value = (0.36, 0.38, 0.42, 1)
        w.node_tree.nodes['Background'].inputs[1].default_value = 0.8
        for rot, e in (((0.9, 0.2, 0.7), 3.2), ((1.1, 0, -2.4), 1.6)):
            l = bpy.data.lights.new('s', 'SUN')
            l.energy = e
            l.angle = 0.05
            lo = bpy.data.objects.new('s', l)
            lo.rotation_euler = rot
            s.collection.objects.link(lo)
        c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        s.collection.objects.link(c)
        s.camera = c
    c = s.camera
    c.data.lens = lens
    a, b = math.radians(yaw), math.radians(pitch)
    d = Vector((math.sin(a) * math.cos(b), math.cos(a) * math.cos(b), math.sin(b)))
    c.location = Vector(at) + d * dist
    c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    s.render.resolution_x, s.render.resolution_y = size
    s.cycles.samples = spp
    s.cycles.use_denoising = True
    s.render.filepath = path
    s.view_settings.view_transform = 'AgX'
    bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- bake and write
def _px(img):
    a = np.zeros(img.size[0] * img.size[1] * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)[::-1, :, :3]


def shift(ob, apart, k):
    """parts never seen together stand 20 m from each other while they are baked, or they would shade one another"""
    me = ob.data
    n = len(me.vertices)
    b = np.zeros(n, int)
    me.attributes['b0'].data.foreach_get('value', b)
    co = np.zeros(n * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    for i, a in enumerate(apart):
        co[np.isin(b, a), 0] += k * 20 * (i + 1)
    me.vertices.foreach_set('co', co.ravel())
    me.update()


def bake(ob, name, res=1024, high=None, spp=(6, 24), cage=0.03, quality=86, apart=()):
    """c: colour, n: normal, o: occlusion, roughness, light. apart: groups of bones not seen with the rest"""
    from PIL import Image
    apart = [a if isinstance(a, (list, tuple)) else [a] for a in apart]
    shift(ob, apart, 1)
    s = bpy.context.scene
    if 'uv' not in ob.data.uv_layers:
        # a scanned body brings a layer of its own; the unwrap, the bake and write() all have to mean this one
        own = ob.data.uv_layers.new(name='uv')
        ob.data.uv_layers.active = own
        own.active_render = True
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0025, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
        try:
            bpy.ops.uv.select_all(action='SELECT')
            bpy.ops.uv.pack_islands(rotate=True, margin=3.0 / res, margin_method='FRACTION')
        except Exception as e:
            print('pack', e)
        bpy.ops.object.mode_set(mode='OBJECT')
    if os.environ.get('KIT_MESH'):  # the maps are made already and only the mesh is wanted again
        return shift(ob, apart, -1)
    img = bpy.data.images.new('bk', res, res, float_buffer=True, alpha=False)
    if high:
        lm = bpy.data.materials.new('low')
        lm.use_nodes = True
        ob.data.materials.clear()
        ob.data.materials.append(lm)
    for m in ob.data.materials:
        nd = m.node_tree.nodes.new('ShaderNodeTexImage')
        nd.image = img
        m.node_tree.nodes.active = nd
    src = high or ob
    bpy.ops.object.select_all(action='DESELECT')
    if high:
        high.select_set(True)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    kw = dict(margin=8, use_clear=True)
    if high:
        kw.update(use_selected_to_active=True, cage_extrusion=cage, max_ray_distance=cage * 2.2)

    def run(kind, n, **k):
        s.cycles.samples = n
        s.cycles.use_denoising = False
        bpy.ops.object.bake(type=kind, **kw, **k)
        return _px(img).copy()

    def emit(i, n):
        for m in src.data.materials:
            c, r, e, sh, em, out = m_socks[m.name]
            m.node_tree.links.new((c, r, e)[i], em.inputs[0])
            m.node_tree.links.new(em.outputs[0], out.inputs[0])
        a = run('EMIT', n)
        for m in src.data.materials:
            c, r, e, sh, em, out = m_socks[m.name]
            m.node_tree.links.new(sh, out.inputs[0])
        return a

    N = run('NORMAL', spp[0], normal_space='TANGENT', normal_g='NEG_Y')
    C = emit(0, spp[0])
    R = emit(1, 2)[:, :, 0]
    L = emit(2, 1)[:, :, 0]
    if not s.world:
        s.world = bpy.data.worlds.new('w')
    s.world.light_settings.distance = 1.0
    A = run('AO', spp[1])[:, :, 0]
    srgb = np.where(C <= 0.0031308, C * 12.92, 1.055 * np.power(np.maximum(C, 1e-6), 1 / 2.4) - 0.055)
    save = lambda a, k, q: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, f'{name}_{k}.webp'), quality=q, method=6)
    save(srgb, 'c', quality)
    save(N, 'n', quality + 4)
    save(np.dstack([A, R, L]), 'o', quality - 4)
    bpy.data.images.remove(img)
    shift(ob, apart, -1)
    print('BAKED', name, 'occlusion mean %.2f, dark share %.2f' % (A[A > 0].mean(), (A[A > 0] < .12).mean()))


def rows(ob, skin=None):
    """corner data of a mesh, one row a vertex once merged"""
    me = ob.data
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    li = np.zeros(nt * 3, int)
    me.loop_triangles.foreach_get('loops', li)
    vi = np.zeros(len(me.loops), int)
    me.loops.foreach_get('vertex_index', vi)
    co = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    no = np.zeros(len(me.loops) * 3)
    me.corner_normals.foreach_get('vector', no)
    no = no.reshape(-1, 3)
    uv = np.zeros(len(me.loops) * 2)
    me.uv_layers['uv'].uv.foreach_get('vector', uv)
    uv = uv.reshape(-1, 2)
    if skin is None:
        sk = np.zeros((len(co), 3), int)
        for i, k in enumerate(('b0', 'b1', 'w1')):
            me.attributes[k].data.foreach_get('value', (a := np.zeros(len(co), int)))
            sk[:, i] = a
    else:
        # parts that stand in the same place (four guns, six growths) must not take each other's bones:
        # a thinned vertex still knows its own, and asks only those of its kind
        kds, sk0 = skin
        own = np.zeros(len(co), int)
        me.attributes['b0'].data.foreach_get('value', own)
        sk = np.array([sk0[kds.get(int(o), kds[None]).find(Vector(c))[1]] for o, c in zip(own, co)])
    v = vi[li]
    P = co[v][:, [0, 2, 1]] * [1, 1, -1]
    N = no[li][:, [0, 2, 1]] * [1, 1, -1]
    T = uv[li] * [1, -1] + [0, 1]
    return P, N, T, sk[v]


def write(ob, name, lods=(1, 0.35, 0.1), J=None, extra=None):
    me = ob.data
    base = rows(ob)
    sk = np.zeros((len(me.vertices), 3), int)
    for i, k in enumerate(('b0', 'b1', 'w1')):
        me.attributes[k].data.foreach_get('value', (a := np.zeros(len(me.vertices), int)))
        sk[:, i] = a
    kd = {}
    for b in (None, *np.unique(sk[:, 0]).tolist()):
        at = np.arange(len(sk)) if b is None else np.flatnonzero(sk[:, 0] == b)
        kd[b] = KDTree(len(at))
        for i in at:
            kd[b].insert(me.vertices[int(i)].co, int(i))
        kd[b].balance()
    sets = []
    for r in lods:
        if r == 1:
            sets.append(base)
            continue
        if isinstance(r, dict):  # a ratio for each bone: small things keep their shape, large ones are thinned
            got = []
            for b in np.unique(sk[:, 0]):
                c = ob.copy()
                c.data = ob.data.copy()
                bpy.context.scene.collection.objects.link(c)
                bm = bmesh.new()
                bm.from_mesh(c.data)
                bm.verts.ensure_lookup_table()
                bmesh.ops.delete(bm, geom=[v for v in bm.verts if sk[v.index, 0] != b], context='VERTS')
                bm.to_mesh(c.data)
                bm.free()
                q = r.get(int(b), r.get(None, 1))
                if q < 1:
                    apply(c, ('DECIMATE', dict(ratio=q)))
                got.append(rows(c, (kd, sk)))
                bpy.data.objects.remove(c)
            sets.append(tuple(np.concatenate([g[k] for g in got]) for k in range(4)))
            continue
        c = ob.copy()
        c.data = ob.data.copy()
        bpy.context.scene.collection.objects.link(c)
        apply(c, ('DECIMATE', dict(ratio=r)))
        sets.append(rows(c, (kd, sk)))
        bpy.data.objects.remove(c)
    mn = base[0].min(0) - 0.002
    mx = base[0].max(0) + 0.002
    size = mx - mn
    blob = bytearray()
    L = []

    def put(a):
        while len(blob) % 4:
            blob.append(0)
        o = len(blob)
        blob.extend(a.tobytes())
        return o

    for P, N, T, S in sets:
        p = np.clip((P - mn) / size * 65535 + 0.5, 0, 65535).astype(np.uint16)
        n = np.clip(np.round(N * 127), -127, 127).astype(np.int8)
        t = np.clip(T * 65535 + 0.5, 0, 65535).astype(np.uint16)
        s = S.astype(np.uint8)
        key = np.concatenate([p, n.astype(np.int32), t, s], 1).astype(np.int32)
        u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        inv = inv.ravel()
        tri = inv.reshape(-1, 3)
        tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
        nv = len(u)
        pad = lambda a, v=0: np.concatenate([a[first], np.full((nv, 4 - a.shape[1]), v, a.dtype)], 1)
        l = dict(nv=nv, ni=int(tri.size), i32=int(nv > 65535), uf=0)
        l['p'] = put(pad(p, 65535))
        l['n'] = put(pad(n))
        l['u'] = put(t[first])
        l['s'] = put(pad(s))
        l['i'] = put(tri.astype(np.uint32 if l['i32'] else np.uint16))
        L.append(l)
    h = dict(size=[round(float(x), 5) for x in size], min=[round(float(x), 5) for x in mn], lods=L, J=J or {}, **(extra or {}))
    j = json.dumps(h, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    with open(os.path.join(OUT, name + '.bin'), 'wb') as f:
        f.write(struct.pack('<I', len(j)) + j + bytes(blob))
    c = f'{OUT}/{name}_c.webp'
    if os.path.exists(c):  # a mesh that does not lie on its own texture renders black, and nothing else says so
        from PIL import Image
        a = np.asarray(Image.open(c).convert('RGB'))
        m = (sets[0][2].reshape(-1, 3, 2).mean(1).clip(0, .9999) * a.shape[0]).astype(int)
        off = float((a[m[:, 1], m[:, 0]].max(1) < 8).mean())
        print('OFF THE TEXTURE' if off > .05 else 'on its texture', round(off, 4))
    print('WROTE', name, [l['ni'] // 3 for l in L], round(os.path.getsize(os.path.join(OUT, name + '.bin')) / 1024), 'KB')


def yup(p):
    """a point of this file as the game has it"""
    return [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]


ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
PREVIEW = 'preview' in ARGS
