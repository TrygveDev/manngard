# The car, the footbridge (whole and broken), the hunting tower, the fallen shed and the roof over the generator, from boxes and beams. Plus three CC0 props from Poly Haven.
# usage: blender -b -P places.py -- <raw folder> <out.glb> [preview folder]
import bpy, sys, math, random
from mathutils import Vector, Matrix
a = sys.argv[sys.argv.index('--') + 1:]; RAW, OUT = a[0], a[1]; PRE = a[2] if len(a) > 2 else None
bpy.ops.wm.read_factory_settings(use_empty=True); R = random.Random(4); C = bpy.context
def tex(nt, f, srgb=True):
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f'{RAW}/tex/{f}.jpg', check_existing=True)
    if not srgb: n.image.colorspace_settings.name = 'Non-Color'
    return n
def mat(name, col=(.5, .5, .5), rough=.7, img=None, emit=None, alpha=1):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0
    if img: nt.links.new(tex(nt, img + '_diff').outputs[0], b.inputs['Base Color']); k = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tex(nt, img + '_nor', False).outputs[0], k.inputs['Color']); nt.links.new(k.outputs[0], b.inputs['Normal'])
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 1
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    m.use_backface_culling = False; return m
WOOD = mat('planks', img='weathered_planks', rough=.9); TIN = mat('tin', img='corrugated_iron_02', rough=.6); POLE = mat('pole', (.13, .1, .075), .95)
PAINT = mat('car_paint', (.2, .035, .03), .34); BLACK = mat('car_black', (.018, .018, .02), .75); CLOTH = mat('car_cloth', (.075, .07, .066), .95); GLASS = mat('car_glass', (.02, .025, .025), .08, alpha=.28); RIM = mat('car_rim', (.35, .35, .36), .45); HEAD = mat('car_head', (.75, .75, .7), .2, emit=(0, 0, 0)); TAIL = mat('car_tail', (.3, .01, .01), .25, emit=(0, 0, 0)); DOME = mat('car_dome', (.7, .68, .6), .5, emit=(0, 0, 0)); PLATE = mat('car_plate', (.7, .7, .68), .5)
def obj(name, verts, faces, m, parent=None, bevel=0, seg=2, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); o = bpy.data.objects.new(name, me); C.collection.objects.link(o); me.materials.append(m); o.parent = parent
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'
    for p in me.polygons: p.use_smooth = smooth
    return o
def prism(name, prof, x0, x1, m, parent=None, bevel=.01, seg=2): # a side outline (y, z) pulled out from x0 to x1
    n = len(prof); v = [(x0, y, z) for y, z in prof] + [(x1, y, z) for y, z in prof]; f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]; o = obj(name, v, f, m, parent, bevel, seg); fix(o); return o
def fix(o):
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()
def box(name, c, s, m, parent=None, bevel=.01, rot=(0, 0, 0), seg=2):
    x, y, z = [k / 2 for k in s]; v = [(i, j, k) for i in (-x, x) for j in (-y, y) for k in (-z, z)]; f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; o = obj(name, v, f, m, parent, min(bevel, min(s) * .4) if bevel else 0, seg); o.location = c; o.rotation_euler = rot; fix(o); return o
def beam(name, p, q, w, d, m, parent=None, bevel=.006, round=0): # from one point to another
    p, q = Vector(p), Vector(q); l = (q - p).length
    if round:
        n = round; v = [(math.cos(i / n * 6.2832) * w * k, math.sin(i / n * 6.2832) * w * k, z) for z, k in ((-l / 2, 1), (l / 2, d)) for i in range(n)]; o = obj(name, v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))], m, parent, smooth=True)
    else: o = box(name, (0, 0, 0), (w, d, l), m, parent, bevel)
    o.location = (p + q) / 2; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (q - p).to_track_quat('Z', 'Y'); return o
def quad(name, pts, m, parent): return obj(name, pts, [tuple(range(len(pts)))], m, parent)
def empty(name): o = bpy.data.objects.new(name, None); C.collection.objects.link(o); return o
arc = lambda y, r, z=.31, a=0, b=180, n=9: [(y + r * math.cos(math.radians(a + (b - a) * i / n)), z + r * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]

# ---- the car: an old estate, nose towards -y, its left side towards +x
car, door = empty('car'), empty('car_door'); HX, HY = .86, .225 # the hinge of the left rear door
for e in (1, -1):
    X = lambda x: x * e
    prism('fender', [(-2.34, .4), (-2.36, .8), (-1.6, .885), (-.835, .94), (-.835, .27), (-1.0, .27)] + arc(-1.46, .37, .31, 0, 180), X(.825), X(.865), PAINT, car, .012)
    prism('door_f', [(-.825, .27), (-.825, .94), (.215, .94), (.215, .27)], X(.825), X(.867), PAINT, car, .012)
    prism('quarter', [(1.115, .94), (2.36, .93), (2.4, .5), (2.34, .4)] + arc(1.32, .37, .31, 0, 125)+ [(1.105, .65)], X(.825), X(.865), PAINT, car, .012)
    D, off = (door, (-HX, -HY)) if e == 1 else (car, (0, 0)); q = [(.225 + off[1], .27), (.225 + off[1], .94), (1.105 + off[1], .94), (1.09 + off[1], .66), (.985 + off[1], .5), (.95 + off[1], .27)]; ox = off[0]
    prism('door_r', q, X(.825) + ox, X(.867) + ox, PAINT, D, .012); prism('door_in', [(y * .97 + .01, z * .96 + .02) for y, z in q], X(.80) + ox, X(.825) + ox, CLOTH, D, .008)
    box('handle', (X(.875) + ox, .95 + off[1], .84), (.02, .15, .03), BLACK, D, .008); box('handle', (X(.875), .05, .84), (.02, .15, .03), BLACK, car, .008); box('trim', (X(.872) + ox, .62 + off[1], .56), (.014, .70, .035), BLACK, D, .005); box('trim', (X(.872), -.3, .56), (.014, 1.0, .035), BLACK, car, .005)
    box('sill', (X(.83), .02, .225), (.07, 1.98, .1), BLACK, car, .015)
    # window posts and glass
    A0, A1, B0, B1, C0, C1, D0, D1 = [(X(.80), -.84, .94), (X(.655), -.3, 1.395), (X(.835), .22, .94), (X(.67), .25, 1.42), (X(.835), 1.11, .94), (X(.67), 1.06, 1.425), (X(.81), 2.33, .93), (X(.65), 2.1, 1.39)]
    for n, p, r, w in (('a', A0, A1, .05), ('b', B0, B1, .08), ('c', C0, C1, .09), ('d', D0, D1, .1)): beam('post_' + n, p, r, .045, w, PAINT, car, .01)
    beam('rail', (X(.665), -.32, 1.40), (X(.66), 2.12, 1.395), .06, .05, PAINT, car, .015); beam('rack', (X(.6), .1, 1.51), (X(.6), 1.95, 1.49), .025, .025, BLACK, car, .008); [beam('rackp', (X(.6), y, 1.44), (X(.6), y, 1.51), .025, .03, BLACK, car, .005) for y in (.12, 1.0, 1.9)]
    quad('glass', [A0, B0, B1, A1], GLASS, car); quad('glass', [C0, D0, D1, C1], GLASS, car); w = [B0, C0, C1, B1]; quad('glass_r', [(p[0] + ox, p[1] + off[1], p[2]) for p in w], GLASS, D)
    if e == 1: [beam('frame', (p[0] + ox, p[1] + off[1], p[2]), (r[0] + ox, r[1] + off[1], r[2]), .03, .04, BLACK, D, .006) for p, r in ((B1, C1), (C0, C1), (B0, B1))]
    box('mirror', (X(.95), -.66, .99), (.16, .07, .11), BLACK, car, .02); box('head', (X(.60), -2.365, .68), (.36, .05, .15), HEAD, car, .02); box('blink', (X(.82), -2.33, .67), (.08, .09, .14), BLACK, car, .015); box('tail', (X(.77), 2.385, .72), (.15, .05, .36), TAIL, car, .015)
    for y in (-1.46, 1.32):
        for n, r, w, x, m in (('tyre', .31, .19, .755, BLACK), ('rim', .19, .02, .85, RIM), ('hub', .06, .03, .855, BLACK)): beam(n, (X(x) - w / 2, y, .31), (X(x) + w / 2, y, .31), r, 1, m, car, round=28)
        prism('liner', arc(y, .39, .31, 0, 180) + [(y - .39, .2), (y - .36, .2)] + arc(y, .36, .31, 180, 0) + [(y + .36, .2), (y + .39, .2)], X(.60), X(.83), BLACK, car, 0)
prism('hood', [(-2.37, .80), (-1.6, .905), (-.86, .955), (-.86, .925), (-1.6, .875), (-2.37, .77)], -.825, .825, PAINT, car, .012)
box('front', (0, -2.32, .60), (1.64, .06, .42), PAINT, car, .02); box('grille', (0, -2.362, .69), (.74, .03, .17), BLACK, car, .01); [box('bar', (0, -2.38, .64 + i * .033), (.72, .012, .008), RIM, car, 0) for i in range(4)]
for y, e in ((-2.44, -1), (2.46, 1)): box('bumper', (0, y, .44), (1.76, .17, .16), BLACK, car, .04, seg=3); box('plate', (0, y + e * .09, .45), (.5, .012, .1), PLATE, car, .003)
prism('roof', [(-.33, 1.385), (0, 1.43), (.6, 1.45), (1.3, 1.447), (2.0, 1.42), (2.15, 1.385), (2.12, 1.365), (1.3, 1.415), (.6, 1.418), (0, 1.4), (-.3, 1.36)], -.665, .665, PAINT, car, .02, 3); prism('lining', [(-.25, 1.375), (.6, 1.412), (1.3, 1.408), (2.05, 1.372), (2.05, 1.366), (1.3, 1.40), (.6, 1.404), (-.25, 1.368)], -.63, .63, CLOTH, car, 0)
box('gate', (0, 2.385, .7), (1.62, .05, .46), PAINT, car, .02); quad('screen', [(-.79, -.86, .95), (.79, -.86, .95), (.645, -.32, 1.385), (-.645, -.32, 1.385)], GLASS, car); quad('screen_b', [(-.78, 2.37, .94), (.78, 2.37, .94), (.63, 2.13, 1.375), (-.63, 2.13, 1.375)], GLASS, car); beam('screen_top', (-.64, -.33, 1.385), (.64, -.33, 1.385), .05, .05, PAINT, car); beam('screen_b_top', (-.63, 2.13, 1.375), (.63, 2.13, 1.375), .05, .05, PAINT, car)
box('floor', (0, .3, .235), (1.64, 3.9, .04), BLACK, car, 0); box('wall', (0, -.9, .6), (1.64, .04, .68), BLACK, car, 0); box('deck', (0, 1.88, .52), (1.62, .95, .04), CLOTH, car, .01); box('hump', (0, .3, .3), (.2, 2.2, .12), BLACK, car, .04)
prism('dash', [(-.88, .93), (-.5, .9), (-.44, .8), (-.5, .62), (-.88, .55)], -.79, .79, BLACK, car, .03, 3); box('clocks', (.37, -.47, .87), (.34, .1, .12), BLACK, car, .03)
bpy.ops.mesh.primitive_torus_add(major_radius=.185, minor_radius=.014, major_segments=36, minor_segments=8, location=(.37, -.32, .86), rotation=(math.radians(62), 0, 0)); w = C.object; w.name = 'wheel'; w.data.materials.append(BLACK); w.parent = car; beam('column', (.37, -.5, .78), (.37, -.33, .855), .03, .03, BLACK, car); box('spoke', (.37, -.32, .86), (.34, .012, .05), BLACK, car, .005, (math.radians(-28), 0, 0))
for x in (-.38, .38): box('seat', (x, .02, .47), (.5, .5, .15), CLOTH, car, .05, (math.radians(6), 0, 0), 3); box('back', (x, .32, .82), (.48, .13, .62), CLOTH, car, .055, (math.radians(-14), 0, 0), 3); box('rest', (x, .42, 1.2), (.27, .08, .16), CLOTH, car, .035, (math.radians(-12), 0, 0), 3); [beam('pin', (x + k, .39, 1.05), (x + k, .41, 1.18), .012, .012, RIM, car, 0) for k in (-.06, .06)]
box('bench', (0, .98, .46), (1.5, .52, .16), CLOTH, car, .05, (math.radians(6), 0, 0), 3); box('bench_b', (0, 1.32, .8), (1.5, .14, .6), CLOTH, car, .055, (math.radians(-16), 0, 0), 3); box('dome', (0, .32, 1.395), (.11, .06, .018), DOME, car, .005)

# ---- wood. Every plank gets its own piece of the picture
def uv(o, k=.55):
    me = o.data; l = me.uv_layers.new(name='UVMap'); u0, v0 = R.random(), R.random(); d = [max(v.co[i] for v in me.vertices) - min(v.co[i] for v in me.vertices) for i in range(3)]; L = d.index(max(d))
    for p in me.polygons:
        n = [abs(c) for c in p.normal]; ax = [i for i in range(3) if i != n.index(max(n))]; ax.sort(key=lambda i: i == L)
        for i in p.loop_indices: c = me.vertices[me.loops[i].vertex_index].co; l.data[i].uv = (c[ax[0]] * k + u0, c[ax[1]] * k + v0)
def plank(par, c, s, rot=(0, 0, 0), m=WOOD, k=.55): o = box('plank', c, s, m, par, .008, rot, 1); uv(o, k); return o
def pole(par, p, q, r=.06, r2=.85): return beam('pole', p, q, r, r2, POLE, par, round=8)
def bridge(name, whole):
    g = empty(name)
    for e in (-1, 1):
        if whole: pole(g, (e * .45, -3.0, -.16), (e * .45, 3.0, -.16), .1, .9)
        else: pole(g, (e * .45, -3.0, -.16), (e * .5, -.7, -.42), .1, .9); pole(g, (e * .45, 3.0, -.16), (e * .3, 1.3, -.75), .1, .9)
    n = 19
    for i in range(n):
        y = -2.75 + i * 5.5 / (n - 1); near = abs(y) / 2.75
        if whole: plank(g, (R.uniform(-.03, .03), y, -.03 + R.uniform(-.008, .008)), (1.34 + R.uniform(-.06, .08), .25, .045), (0, 0, R.uniform(-.03, .03)))
        elif y < -1.9 or y > 2.3: plank(g, (R.uniform(-.1, .1), y, -.05 - (1 - near) * .4), (1.3, .25, .045), (R.uniform(-.1, .1), R.uniform(-.14, .14), R.uniform(-.2, .2)))
        elif R.random() < .45: plank(g, (R.uniform(-.9, .9), y * .8, -.5), (1.2, .25, .045), (R.uniform(-.3, .3), R.uniform(-.5, .5), R.uniform(-1.4, 1.4)))
    for y in ((-2.6, -.9, .9, 2.6) if whole else (-2.6, 2.6)): pole(g, (.72, y, -.5), (.74 + (0 if whole else R.uniform(-.2, .2)), y, .92), .045)
    if whole: pole(g, (.73, -2.8, .88), (.73, 2.8, .86), .04)
    else: pole(g, (.72, -2.7, .84), (1.1, -.3, -.4), .04)
bridge('bridge', True); bridge('bridge_b', False)
def tower():
    g = empty('tower'); H = 3.5; c = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; b = lambda i, z: (c[i % 4][0] * (1 - .22 * z / H), c[i % 4][1] * (1 - .22 * z / H), z)
    for i in range(4):
        pole(g, b(i, -.35), b(i, H + 1.75), .085, .8); pole(g, b(i, .35), b(i + 1, 2.0), .04); pole(g, b(i + 1, 2.0), b(i, H - .1), .04); pole(g, b(i, H - .08), b(i + 1, H - .08), .06)
        for k in range(4): p, q = Vector(b(i, H + .15 + k * .235)), Vector(b(i + 1, H + .15 + k * .235)); d = (p + q) / 2; plank(g, d, ((q - p).length + .1, .2, .03) if i % 2 == 0 else (.2, (q - p).length + .1, .03), (math.radians(90), R.uniform(-.03, .03), 0) if i % 2 == 0 else (0, math.radians(90), 0)) if not (i == 0 and k > 1) else None
    [plank(g, (-.7 + k * .2, 0, H), (.19, 1.7, .035), (0, 0, R.uniform(-.02, .02))) for k in range(8)]; t = plank(g, (0, 0, H + 1.95), (2.2, 2.3, .03), (math.radians(9), 0, 0), TIN, .5)
    for x in (-.25, .25): pole(g, (x, -1.75, -.2), (x, -.86, H + .5), .04)
    for k in range(11):
        if k not in (3, 7): z = .25 + k * .31; y = -1.75 + (z + .2) / (H + .7) * .89; pole(g, (-.31, y, z), (.31, y + R.uniform(-.02, .02), z + (.12 if k == 5 else 0)), .026)
tower()
def shed():
    g = empty('shed')
    for k in range(11): plank(g, (-1.3, -1.5 + k * .28, .62 + R.uniform(-.1, .1)), (.035, .25, 1.5 + R.uniform(-.25, .2)), (R.uniform(-.05, .05), math.radians(24) + R.uniform(-.04, .04), 0)) if k not in (4, 5) else None
    for k in range(3): t = plank(g, (.35, -1.15 + k * 1.02, .78 + R.uniform(-.03, .03)), (2.9, 1.06, .02), (R.uniform(-.05, .05), math.radians(27), R.uniform(-.05, .05)), TIN, .45)
    pole(g, (-1.0, -1.6, -.1), (-1.15, -1.55, 1.75), .075); pole(g, (-1.0, 1.6, -.1), (-.6, 1.7, 1.5), .075); pole(g, (-1.1, -1.7, 1.55), (-.7, 1.8, 1.4), .07); pole(g, (1.7, -1.6, .1), (-1, -1.2, 1.35), .06); pole(g, (1.75, 1.3, .1), (-.8, 1.35, 1.35), .06)
    for k in range(9): plank(g, (R.uniform(-1.9, 2.1), R.uniform(-2.3, 2.3), .05 + R.uniform(0, .05)), (R.uniform(.9, 1.9), .2, .03), (R.uniform(-.08, .08), R.uniform(-.1, .1), R.uniform(0, 6.28)))
shed()
def lean():
    g = empty('lean')
    for x, y, z in ((-1.1, -.85, 2.05), (1.1, -.85, 2.05), (-1.1, .95, 1.6), (1.1, .95, 1.6)): pole(g, (x, y, -.3), (x, y, z), .06)
    for y, z in ((-.85, 2.05), (.95, 1.6)): pole(g, (-1.3, y, z), (1.3, y, z), .05)
    for k in range(3): plank(g, (-.9 + k * .9, .05, 1.9 + R.uniform(-.01, .01)), (.96, 2.3, .02), (math.radians(-14), 0, 0), TIN, .45)
    for k in range(5): plank(g, (0, .99, .25 + k * .27), (2.35, .03, .24), (0, R.uniform(-.015, .015), 0))
lean()

# ---- scans
for n, tris in (('portable_generator', 9000), ('metal_jerrycan', 2500)):
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{RAW}/{n}/{n}.gltf'); new = [o for o in bpy.data.objects if o not in old]; g = empty(n); ms = [o for o in new if o.type == 'MESH']; tot = sum(len(p.vertices) - 2 for o in ms for p in o.data.polygons)
    lo = Vector([min((o.matrix_world @ v.co)[i] for o in ms for v in o.data.vertices) for i in range(3)]); hi = Vector([max((o.matrix_world @ v.co)[i] for o in ms for v in o.data.vertices) for i in range(3)]); c = (lo + hi) / 2; print(n, tot, [round(x, 2) for x in hi - lo], [m.name for o in ms for m in o.data.materials])
    for o in ms:
        o.data.transform(Matrix.Translation((-c.x, -c.y, -lo.z)) @ o.matrix_world); o.parent = g; o.matrix_parent_inverse.identity(); o.matrix_basis.identity()
        if tot > tris: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris / tot
    for o in new:
        if o.type != 'MESH': bpy.data.objects.remove(o)
# ---- one mesh per material for each thing, so it draws in few calls
C.view_layer.update(); dg = C.evaluated_depsgraph_get()
import bmesh
for g in [o for o in bpy.data.objects if o.type == 'EMPTY']:
    by = {}
    for o in g.children_recursive:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
        if not me.uv_layers: me.uv_layers.new(name='UVMap')
        else: me.uv_layers[0].name = 'UVMap'
        by.setdefault(o.data.materials[0].name, []).append(me)
    for o in list(g.children_recursive): bpy.data.objects.remove(o)
    for m, L in by.items():
        b = bmesh.new(); [b.from_mesh(x) for x in L]; me = bpy.data.meshes.new(f'{g.name}_{m}'); b.to_mesh(me); b.free(); me.materials.append(bpy.data.materials[m]); o = bpy.data.objects.new(f'{g.name}_{m}', me); C.collection.objects.link(o); o.parent = g
    print(g.name, sum(len(p.vertices) - 2 for o in g.children for p in o.data.polygons), 'tris', len(g.children), 'parts')
for g in [o for o in bpy.data.objects if o.type == 'EMPTY' and '.' in o.name]: g.name = g.name.split('.')[0]
print([o.name for o in bpy.data.objects if o.type == 'EMPTY'])
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True)
if PRE:
    S = C.scene; S.render.engine = 'BLENDER_WORKBENCH'; S.display.shading.light = 'STUDIO'; S.display.shading.color_type = 'TEXTURE' if False else 'MATERIAL'; S.display.shading.show_cavity = True; S.render.resolution_x, S.render.resolution_y = 900, 560; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); C.collection.objects.link(cam); S.camera = cam; cam.data.lens = 38
    door_ = bpy.data.objects['car_door']; door_.location = (HX, HY, 0); door_.rotation_euler = (0, 0, math.radians(-62)) if False else (0, 0, math.radians(62))
    for m in bpy.data.materials: m.diffuse_color = {'planks': (.45, .36, .25, 1), 'tin': (.4, .4, .42, 1), 'pole': (.3, .22, .15, 1), 'car_paint': (.4, .08, .07, 1), 'car_black': (.05, .05, .05, 1), 'car_cloth': (.2, .19, .18, 1), 'car_glass': (.4, .6, .65, .25), 'car_rim': (.6, .6, .6, 1), 'car_head': (.9, .9, .8, 1), 'car_tail': (.8, .05, .05, 1)}.get(m.name, (.5, .5, .5, 1))
    shots = {'car': (['car', 'car_door'], (5, -4.6, 2.2), (0, 0, .7)), 'carb': (['car', 'car_door'], (4.2, 4.4, 1.7), (0, .3, .7)), 'inside': (['car', 'car_door'], (.36, 1.12, 1.16), (.25, -.9, .95)), 'bridge': (['bridge'], (4, -5, 2.4), (0, 0, 0)), 'bridge_b': (['bridge_b'], (4, -5, 2.4), (0, 0, 0)), 'tower': (['tower'], (5, -7, 2), (0, 0, 2.6)), 'shed': (['shed'], (4.5, -4, 2), (0, 0, .5)), 'lean': (['lean', 'portable_generator'], (3, -4, 1.7), (0, 0, .8))}
    for n, (vis, p, t) in shots.items():
        for o in bpy.data.objects:
            if o.type == 'MESH': o.hide_render = o.parent is None or o.parent.name not in vis
        cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 20 if n == 'inside' else 38; S.render.filepath = f'{PRE}/{n}.png'; bpy.ops.render.render(write_still=True)
