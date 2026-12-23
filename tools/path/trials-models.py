# What the tasks along the way need: a telephone, an alarm clock, a radio, a tin music box, cans and small bells. Clock, radio and three of the cans are CC0 models from Poly Haven, the rest is made here.
# usage: blender -b -P trials-models.py -- <folder with the Poly Haven models> <out.glb>, then node optimize.mjs <out.glb> <public/assets/trials.glb> 512
import bpy, bmesh, sys, math, random
import numpy as np
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; RAW, OUT = a[0], a[1]
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; R = random.Random(5); N = np.random.default_rng(5)
def empty(n): o = bpy.data.objects.new(n, None); C.collection.objects.link(o); return o
def mat(name, col=(.5, .5, .5), rough=.6, metal=0, img=None, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if img is not None: t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.links.new(t.outputs[0], b.inputs['Base Color'])
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 1
    m.use_backface_culling = False; return m
def image(name, px): # px: h x w x 3, 0..1, first row at the top
    h, w, _ = px.shape; im = bpy.data.images.new(name, w, h); d = np.ones((h, w, 4), 'f4'); d[..., :3] = px[::-1].clip(0, 1); im.pixels.foreach_set(d.ravel()); im.pack(); return im
def noise(h, w, cells): # smooth, wraps sideways
    o = np.zeros((h, w)); amp = 1
    for c in cells:
        g = N.random((c + 1, c)); y, x = np.mgrid[0:h, 0:w]; y = y / h * c; x = x / w * c; i, j = y.astype(int), x.astype(int); u, v = y - i, x - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); o += amp * ((g[i, j % c] * (1 - v) + g[i, (j + 1) % c] * v) * (1 - u) + (g[i + 1, j % c] * (1 - v) + g[i + 1, (j + 1) % c] * v) * u); amp *= .55
    return (o - o.min()) / (o.max() - o.min())
def link(name, me, m, parent, smooth=30):
    o = bpy.data.objects.new(name, me); C.collection.objects.link(o); me.materials.clear(); me.materials.append(m); o.parent = parent
    for p in me.polygons: p.use_smooth = True
    if smooth: C.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.shade_auto_smooth(angle=math.radians(smooth)) if hasattr(bpy.ops.object, 'shade_auto_smooth') else None; o.select_set(False)
    return o
def box(name, c, s, m, parent, bevel=.002, seg=3):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1); [setattr(v, 'co', Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))) for v in b.verts]
    if bevel: bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bevel, min(s) * .45), segments=seg, profile=.6, affect='EDGES')
    [setattr(v, 'co', v.co + Vector(c)) for v in b.verts]; me = bpy.data.meshes.new(name); b.to_mesh(me); b.free(); return link(name, me, m, parent)
def lathe(name, prof, m, parent, n=28, wob=0): # (radius, height, v) round the z axis. u goes round, v is up the texture
    v, f, uv = [], [], []
    for i in range(n + 1):
        t = i / n * 2 * math.pi
        for k, (r, z, w) in enumerate(prof): q = r * (1 + wob * math.sin(t * 3 + z * 60) * .5 + wob * math.sin(t * 5 + 1) * .5); v.append((q * math.cos(t), q * math.sin(t), z)); uv.append((i / n, w))
    p = len(prof)
    for i in range(n):
        for k in range(p - 1): f.append((i * p + k, (i + 1) * p + k, (i + 1) * p + k + 1, i * p + k + 1))
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); l = me.uv_layers.new(); [setattr(l.data[j], 'uv', uv[me.loops[j].vertex_index]) for j in range(len(me.loops))]; b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); return link(name, me, m, parent, 40)
def tube(name, pts, r, m, parent, n=8):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; s = cu.splines.new('POLY'); s.points.add(len(pts) - 1); [setattr(s.points[i], 'co', (*p, 1)) for i, p in enumerate(pts)]; cu.bevel_depth = r; cu.bevel_resolution = 2; o = bpy.data.objects.new(name, cu); C.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(C.evaluated_depsgraph_get())); bpy.data.objects.remove(o); return link(name, me, m, parent, 0)

# ---- the telephone, flat on its back: x across, y towards its top, z up. 12 cm, buttons, an aerial
def grime(col, h=256, w=256, k=.35): g = noise(h, w, [4, 9, 23, 60]); s = noise(h, w, [90]); return np.stack([c * (1 - k * g) + .05 * (s > .86) for c in col], -1)
SHELL = mat('phone_shell', img=image('phone_shell', grime((.085, .09, .098))), rough=.5); RUB = mat('phone_rubber', (.02, .02, .022), .85); KEY = mat('phone_keys', (.30, .36, .38), .55, emit=(.0, .0, .0)); SCR = mat('phone_screen', (.05, .07, .06), .15, emit=(0, 0, 0))
ph = empty('phone'); box('body', (0, 0, .011), (.052, .122, .020), SHELL, ph, .008, 4); box('grip', (0, -.004, .0105), (.0555, .082, .0135), RUB, ph, .006, 3); box('frame', (0, .0285, .0212), (.042, .040, .0022), RUB, ph, .001, 2); box('ear', (0, .0535, .0214), (.014, .0022, .0009), RUB, ph, .0004, 2)
q = bpy.data.meshes.new('screen'); q.from_pydata([(-.0180, .0125, .0226), (.0180, .0125, .0226), (.0180, .0445, .0226), (-.0180, .0445, .0226)], [], [(0, 1, 2, 3)]); l = q.uv_layers.new(); [setattr(l.data[i], 'uv', t) for i, t in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]; link('screen', q, SCR, ph, 0)
for r in range(4):
    for c in range(3): box('key', ((c - 1) * .0142, -.0165 - r * .0098, .0214), (.0118, .0068, .0026), KEY, ph, .0011, 2)
box('ok', (0, .0012, .0214), (.0125, .0085, .0026), KEY, ph, .0012, 2); [box('call', (e * .0146, .0012, .0214), (.0100, .0062, .0024), KEY, ph, .0011, 2) for e in (1, -1)]
tube('aerial', [(.0205, .055, .0125), (.0205, .082, .0125)], .0042, RUB, ph)

# ---- a tin music box: a drum with a painted scene, once red and cream, and a key in its side
h, w = 256, 1024; y, x = np.mgrid[0:h, 0:w]; u = x / w * 12; st = (u % 1) < .5; red, cre = np.array((.42, .055, .04)), np.array((.62, .54, .38)); px = np.where(st[..., None], red, cre); band = (y < 34) | (y > h - 34); px[band] = (.07, .12, .17); gold = ((y > 34) & (y < 42)) | ((y < h - 34) & (y > h - 42)); px[gold] = (.45, .33, .10)
for k in range(6): cx = (k + .5) * w / 6; d = np.hypot(x - cx, (y - 128)); px[d < 40] = (.70, .62, .46); px[(d > 40) & (d < 46)] = (.45, .33, .10); s = ((np.abs(x - cx) < 5) & (np.abs(y - 128) < 26)) | ((np.hypot(x - cx, y - 104) < 11)) | ((np.abs((x - cx)) < (y - 118) * .5) & (y > 118) & (y < 152)); px[s] = (.10, .09, .10) # a small figure in each
g, sc = noise(h, w, [5, 13, 37]), noise(h, w, [70, 150]); chip = (g * .55 + sc * .5) > .72; rust = np.stack([.20 + .12 * sc, .085 + .05 * sc, .035 + .02 * sc], -1); px = px * (.55 + .45 * (1 - g))[..., None]; px[chip] = rust[chip]
DRUM = mat('toy_paint', img=image('toy_paint', px), rough=.42); TIN = mat('toy_tin', img=image('toy_tin', grime((.33, .29, .22), k=.7)), rough=.45, metal=.6)
tb = empty('toy'); lathe('drum', [(.048, .002, .02), (.050, .006, .06), (.050, .068, .94), (.048, .072, .98)], DRUM, tb, 40, .012); lathe('lid', [(0, .0755, .5), (.030, .0755, .3), (.044, .0735, .1), (.0525, .0700, .05), (.0530, .0655, .02), (.0500, .0650, 0)], TIN, tb, 40); lathe('foot', [(0, 0, .5), (.0515, 0, .1), (.0525, .004, .05), (.0500, .008, 0)], TIN, tb, 40)
ky = empty('toy_key'); tube('shaft', [(0, 0, 0), (.022, 0, 0)], .0028, TIN, ky); [tube('wing', [(.022 + .0, 0, 0)] + [(.030 + .009 * math.cos(t), e * (.0105 + .009 * math.sin(t)), 0) for t in [i / 10 * 2 * math.pi + math.pi * 1.2 for i in range(11)]], .0022, TIN, ky, 6) for e in (1, -1)]

# ---- what hangs on the line. Origin at the top, where the string goes in
h, w = 256, 512; g, s = noise(h, w, [4, 11, 31, 80]), noise(h, w, [60, 140]); base = np.stack([.40 - .1 * g, .40 - .11 * g, .39 - .12 * g], -1); ru = (g * .7 + s * .4) > .63; base[ru] = np.stack([.26 + .1 * s, .11 + .06 * s, .04 + .03 * s], -1)[ru]; base *= (1 - .14 * (np.sin(np.mgrid[0:h, 0:w][0] / h * 2 * np.pi * 11) > .3))[..., None]
OLD = mat('can_tin', img=image('can_tin', base), rough=.38, metal=.75); BR = mat('bell_brass', img=image('bell_brass', grime((.40, .27, .09), k=.75)), rough=.36, metal=.8)
def tin(name, r, l, dent): # open at the bottom, the way it was emptied, upside down on its string
    o = empty(name); n = 9; prof = [(0, 0, .5), (r * .9, 0, .42), (r * .93, .002, .40), (r, .002, .39), (r * 1.025, .0005, .38), (r, -.003, .37)] + [(r * (1 + (.012 if i % 2 else -.004)), -.006 - i * (l - .012) / n, .36 - i * .34 / n) for i in range(n + 1)] + [(r * 1.025, -l, .01), (r * .985, -l + .002, 0), (r * .975, -.006, .3), (0, -.004, .5)]; m = lathe('shell', prof, OLD, o, 26, 0)
    for v in m.data.vertices: # somebody has stepped on it
        d = (Vector(v.co) - Vector((r, 0, -l * .55))).length; k = max(0, 1 - d / (r * 1.25)); v.co.x -= dent * r * k * k * 1.5
    return o
tin('can_a', .037, .098, .5); tin('can_b', .0425, .074, .25); tin('can_c', .033, .11, .9)
bl = empty('bell'); lathe('dome', [(0, -.004, .9), (.005, -.0045, .85), (.0095, -.008, .7), (.0125, -.014, .5), (.0128, -.0165, .42), (.0138, -.0172, .40), (.0138, -.0186, .38), (.0125, -.0195, .36), (.0095, -.0262, .2), (.004, -.0295, .05), (0, -.0300, 0)], BR, bl, 18); tube('eye', [(.0035 * math.cos(t), 0, -.0015 + .0035 * math.sin(t)) for t in [i / 8 * 2 * math.pi for i in range(9)]], .0011, BR, bl); box('slit', (0, 0, -.0262), (.0016, .0195, .006), RUB, bl, 0)

# ---- from Poly Haven
def take(folder, want, name, scale=1, turn=None, hang=False):
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{RAW}/{folder}/{folder}.gltf'); new = [o for o in bpy.data.objects if o not in old]; e = empty(name); C.view_layer.update(); keep = [o for o in new if o.type == 'MESH' and any(o.name.startswith(k) for k in want)]
    for o in keep: o.data.transform(o.matrix_world); o.parent = None; o.matrix_world.identity()
    co = [v.co for o in keep for v in o.data.vertices]; mid = Vector(((min(c.x for c in co) + max(c.x for c in co)) / 2, (min(c.y for c in co) + max(c.y for c in co)) / 2, max(c.z for c in co) if hang else min(c.z for c in co)))
    for o in keep:
        for v in o.data.vertices: v.co = (v.co - mid) * scale; v.co = turn @ v.co if turn else v.co
        o.parent = e
    for o in new:
        if o not in keep: bpy.data.objects.remove(o)
    print(name, sum(len(p.vertices) - 2 for o in keep for p in o.data.polygons), 'tris', [round(max(v.co[i] for o in keep for v in o.data.vertices) - min(v.co[i] for o in keep for v in o.data.vertices), 3) for i in range(3)]); return e, keep
take('alarm_clock_01', ['alarm', 'houd', 'minute', 'second'], 'clock', .82); take('portable_cassette_player', ['portable_cassette_player_lid', 'portable_cassette_player'], 'radio', 1.25)
_, k = take('can_rusted', ['can'], 'can_d', .66, None, True); take('russian_food_cans_01', ['russian_food_cans_01_can_cond'], 'can_e', 1.15, None, True)
for o in bpy.data.objects: # the casette lies apart in the original. Leave it out
    if o.type == 'MESH' and 'casette' in o.name and o.parent and o.parent.name == 'radio': bpy.data.objects.remove(o)
for o in [o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.polygons) > 3000]: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .4 if o.parent.name == 'clock' else .6
# one mesh per material
for g in [o for o in bpy.data.objects if o.type == 'EMPTY']:
    by = {}; dg = C.evaluated_depsgraph_get()
    for o in list(g.children): by.setdefault(o.data.materials[0].name, []).append(bpy.data.meshes.new_from_object(o.evaluated_get(dg)))
    for o in list(g.children): bpy.data.objects.remove(o)
    for m, L in by.items():
        objs = []
        for me in L: o = bpy.data.objects.new('t', me); C.collection.objects.link(o); objs.append(o)
        with C.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs): bpy.ops.object.join() if len(objs) > 1 else None
        objs[0].name = f'{g.name}_{m}'; objs[0].parent = g
    print(g.name, sum(len(p.vertices) - 2 for o in g.children for p in o.data.polygons), 'tris', [o.name for o in g.children])
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True)
