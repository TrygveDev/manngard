# Builds the forest: scanned spruce trunks + modelled boughs, dead limbs, young spruces, a snag.
# blender -b --factory-startup -P trees.py -- <rawDir> <outGlb> [previewPng]
import bpy, bmesh, sys, math, random
from mathutils import Vector, Matrix, Quaternion
a = sys.argv[sys.argv.index('--')+1:]; RAW, OUT = a[0], a[1]; PREV = a[2] if len(a) > 2 else None
random.seed(7); R = random.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
T = RAW+'/models/fir_tree_01/textures/fir_tree_01_'
def img(p, data=False):
    i = bpy.data.images.load(p); 
    if data: i.colorspace_settings.name = 'Non-Color'
    return i
def material(name, diff, nor, arm, alpha=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    d = nt.nodes.new('ShaderNodeTexImage'); d.image = img(diff); nt.links.new(d.outputs[0], b.inputs['Base Color'])
    if alpha: nt.links.new(d.outputs[1], b.inputs['Alpha'])
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(nor, True); nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    r = nt.nodes.new('ShaderNodeTexImage'); r.image = img(arm, True); s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(r.outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic'])
    return m
BARK = material('bark', T+'bark_diff_2k.jpg', T+'bark_nor_gl_2k.jpg', T+'bark_arm_2k.jpg')
TWIG = material('twig', RAW+'/twig_rgba.png', T+'twig_nor_gl_2k.jpg', T+'twig_arm_2k.jpg', True)
TR = {k: material('trunk_'+k, T+f'trunk_{k}_diff_2k.jpg', T+f'trunk_{k}_nor_gl_2k.jpg', T+f'trunk_{k}_arm_2k.jpg') for k in 'ab'}

# ---- pull the two scanned trunks out of the full scan
bpy.ops.import_scene.gltf(filepath=RAW+'/models/fir_tree_01/fir_tree_01.gltf')
trunks = {}
for k in 'ab':
    o = [o for o in bpy.data.objects if o.name.startswith(f'fir_tree_01_{k}_LOD0')][0]
    mi = [i for i, m in enumerate(o.data.materials) if 'trunk' in m.name][0]
    bm = bmesh.new(); bm.from_mesh(o.data); uvl = bm.loops.layers.uv.active
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != mi], context='FACES')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    me = bpy.data.meshes.new('trunksrc_'+k); bm.to_mesh(me); bm.free()
    me.transform(o.matrix_world.to_3x3().to_4x4()); trunks[k] = me
for o in list(bpy.data.objects): bpy.data.objects.remove(o)

def decimated(me, tris):
    o = bpy.data.objects.new('tmp', me.copy()); bpy.context.collection.objects.link(o)
    n = sum(len(p.vertices)-2 for p in o.data.polygons)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris/n)
    r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); return r
def centreline(me, step=.5):
    h = max(v.co.z for v in me.vertices); c = []
    for i in range(int(h/step)+1):
        z = i*step; vs = [v.co for v in me.vertices if abs(v.co.z-z) < step*.5]
        if not vs: c.append((c[-1][0].copy(), .02)); c[-1][0].z = z; continue
        m = sum(vs, Vector())/len(vs); m.z = z; r = sorted((Vector((v.x-m.x, v.y-m.y))).length for v in vs)[len(vs)//2]; c.append((m, r))
    return c, step
def at(cl, z):
    c, s = cl; i = min(max(z/s, 0), len(c)-1.001); k = int(i); f = i-k; return c[k][0].lerp(c[k+1][0], f), c[k][1]*(1-f)+c[k+1][1]*f

class Build:
    def __init__(s, name, mats): s.bm = bmesh.new(); s.uv = s.bm.loops.layers.uv.new('UVMap'); s.w = s.bm.verts.layers.float_color.new('_WIND'); s.name = name; s.mats = mats
    def add(s, me, mi, flex=0.0):
        n = len(s.bm.verts); f0 = len(s.bm.faces); s.bm.from_mesh(me); s.bm.verts.ensure_lookup_table(); s.bm.faces.ensure_lookup_table()
        src = me.uv_layers.active
        for v in s.bm.verts[n:]: v[s.w] = (0, 0, 1, 1)
        for f in s.bm.faces[f0:]: f.material_index = mi; f.smooth = True
    def tube(s, pts, rad, mi, sides=4, flex=None, phase=0, ao=1, vs=1.2):
        rings = []; L = 0
        for i, p in enumerate(pts):
            t = (pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]).normalized(); q = t.to_track_quat('Z', 'Y'); ring = []
            if i: L += (p-pts[i-1]).length
            for j in range(sides):
                an = j/sides*math.tau; v = s.bm.verts.new(p+q@Vector((math.cos(an), math.sin(an), 0))*rad[i]); v[s.w] = ((flex[i] if flex else 0), phase, ao, 1); ring.append(v)
            rings.append((ring, L))
        for i in range(len(rings)-1):
            for j in range(sides):
                k = (j+1) % sides; f = s.bm.faces.new((rings[i][0][j], rings[i][0][k], rings[i+1][0][k], rings[i+1][0][j])); f.material_index = mi; f.smooth = True
                for l, (u, vv) in zip(f.loops, ((j, i), (j+1, i), (j+1, i+1), (j, i+1))): l[s.uv].uv = (u/sides*.35+phase, rings[vv][1]*vs)
    def card(s, o, d, up, size, rect, mi, flex, phase, ao, bend=.25):
        # twig card: 2x2 quads so it can droop. rect = x0,y0,x1,y1 in atlas px/600 from the top; base of twig = bottom centre
        x0, y0, x1, y1 = [c/600 for c in rect]; asp = (x1-x0)/(y1-y0); side = d.cross(up).normalized(); n = side.cross(d).normalized(); g = []
        for i in range(3):
            t = i/2; row = []
            for j in range(3):
                u = j/2; p = o+d*size*t+side*size*asp*(u-.5)-n*size*bend*t*t-n*abs(u-.5)*size*.22
                v = s.bm.verts.new(p); v[s.w] = (flex*(.7+.5*t), phase, ao, 1); row.append((v, (x0+(x1-x0)*u, 1-(y1-(y1-y0)*t))))
            g.append(row)
        for i in range(2):
            for j in range(2):
                q = (g[i][j], g[i][j+1], g[i+1][j+1], g[i+1][j]); f = s.bm.faces.new([a[0] for a in q]); f.material_index = mi; f.smooth = True
                for l, a in zip(f.loops, q): l[s.uv].uv = a[1]
    def finish(s):
        me = bpy.data.meshes.new(s.name); s.bm.to_mesh(me); s.bm.free(); [me.materials.append(m) for m in s.mats]
        o = bpy.data.objects.new(s.name, me); bpy.context.collection.objects.link(o); return o
BIG = (183, 238, 390, 468); FORK = (380, 268, 578, 500); TRI = (393, 22, 562, 224); SM = (110, 25, 272, 190)

def bough(b, o, az, length, droop, density, phase, twig_mi, bark_mi, ao0=.45, twig=.42):
    d = Vector((math.cos(az), math.sin(az), 0)); n = max(4, int(length*4)); pts = []; p = o.copy(); ang = droop
    for i in range(n+1):
        pts.append(p.copy()); t = i/n; a2 = ang-1.0*droop*t*t*1.3+R(-.05, .05)   # sags, then lifts at the tip like a spruce
        p = p+(d*math.cos(a2)-Vector((0, 0, 1))*math.sin(a2))*length/n+d.cross(Vector((0, 0, 1)))*R(-.02, .02)
    fl = [min(1, .1+length*.4*(i/n)) for i in range(n+1)]
    b.tube(pts, [.018*(1-i/n*.8)*(.6+length*.35) for i in range(n+1)], bark_mi, 3, fl, phase, .7)
    m = max(3, int(length*density)); up = Vector((0, 0, 1)); sd = d.cross(up)
    for i in range(m):
        t = .22+.78*(i+.5)/m; k = min(t*n, n-.001); j = int(k); q = pts[j].lerp(pts[j+1], k-j); td = (pts[j+1]-pts[j]).normalized(); s = 1 if i % 2 else -1
        v = (td*R(.55, .9)+sd*s*R(.6, 1.0)*(1.1-t*.5)-up*R(.05, .4)).normalized()
        b.card(q, v, (up+sd*R(-.35, .35)).normalized(), twig*R(.8, 1.25)*(1.15-t*.35), random.choice((BIG, FORK, TRI, BIG)), twig_mi, fl[j], phase, min(1, ao0+.6*t), R(.1, .4))
    b.card(pts[-2], (pts[-1]-pts[-2]).normalized(), up, twig*1.1, BIG, twig_mi, fl[-1], phase, 1, .2)

def dead(b, o, az, length, tilt, phase, mi, r=.013, depth=0):
    d = Vector((math.cos(az), math.sin(az), 0)); n = max(3, int(length*5)); p = o.copy(); pts = [p.copy()]; a0 = tilt
    for i in range(n): a0 += R(-.16, .2); az2 = R(-.12, .12); d = (Quaternion((0, 0, 1), az2)@d); p = p+(d*math.cos(a0)-Vector((0, 0, 1))*math.sin(a0))*length/n; pts.append(p.copy())
    fl = [min(1, .05+length*.3*i/n) for i in range(n+1)]
    b.tube(pts, [max(.0022, r*(1-i/n)) for i in range(n+1)], mi, 3 if depth else 4, fl, phase, .8, 2.5)
    if depth < 2:
        for i in range(1, n):
            for _ in range(1 if depth else 2):
                if R(0, 1) < (.8 if not depth else .45): dead(b, pts[i], math.atan2(d.y, d.x)+random.choice((-1, 1))*R(.5, 1.2), length*R(.22, .5)*(1-i/n*.4), a0+R(-.3, .3), phase, mi, r*.45*(1-i/n*.4), depth+1)

def tree(name, k, tris, dead_n, dead_top, crown_from, whorls, dens, blen, sides_scale=1):
    me = decimated(trunks[k], tris); cl = centreline(trunks[k]); H = len(cl[0])*cl[1]
    b = Build(name, [TR[k], BARK, TWIG]); b.add(me, 0)
    for i in range(dead_n):
        z = .7+(dead_top-.7)*((i+R(0, 1))/dead_n); c, r = at(cl, z); az = i*2.399+R(-.4, .4); o = c+Vector((math.cos(az), math.sin(az), 0))*r*.75
        dead(b, o, az, R(.35, 1.5)*(1 if z > 1.7 else .5), R(-.1, .45), R(0, 1), 1, R(.008, .017))
    for w in range(whorls):
        f = (w+R(-.2, .2))/whorls; z = crown_from+(min(H-.8, 11)-crown_from)*max(0, f); c, r = at(cl, z); a0 = R(0, 6.28)
        for j in range(4 if w % 2 else 3):
            az = a0+j*math.tau/(4 if w % 2 else 3)+R(-.25, .25); L = blen*(1-.45*f)*R(.75, 1.2)
            bough(b, c+Vector((math.cos(az), math.sin(az), 0))*r*.7, az, L, R(.25, .6), dens, R(0, 1), 2, 1, .35)
    return b.finish()
def young(name, H, whorls, dens, blen, seed):
    random.seed(seed); b = Build(name, [BARK, BARK, TWIG]); n = 8; lean = Vector((R(-.05, .05), R(-.05, .05), 1)); pts = [lean*H*i/n+Vector((R(-.02, .02), R(-.02, .02), 0))*(i > 0) for i in range(n+1)]
    b.tube(pts, [(.012+.017*H*(1-i/n)) for i in range(n+1)], 0, 7, [0]*(n+1), 0, .6, .7)
    for w in range(whorls):
        f = (w+.35)/whorls; k = min(f*n, n-.01); i = int(k); c = pts[i].lerp(pts[i+1], k-i); a0 = R(0, 6.28); m = 5 if H > 2 else 4
        for j in range(m): bough(b, c, a0+j*math.tau/m+R(-.2, .2), blen*(1-f*.85)*R(.55, 1.3), R(.05, .7), dens, R(0, 1), 2, 1, .3, .42 if H > 2 else .26)
    b.card(pts[-1]-Vector((0, 0, .1)), Vector((0, 0, 1)), Vector((1, 0, 0)), .4, SM, 2, .5, 0, 1, 0); return b.finish()

objs = [tree('spruceA', 'a', 7000, 34, 5.2, 4.2, 9, 7.5, 2.3), tree('spruceA_l', 'a', 1600, 13, 5.0, 4.2, 6, 4, 2.4),
        tree('spruceB', 'b', 6500, 30, 4.4, 3.1, 9, 7.5, 2.2), tree('spruceB_l', 'b', 1500, 12, 4.4, 3.1, 6, 4, 2.3),
        tree('snag', 'b', 6500, 60, 9, 99, 0, 0, 0), tree('snag_l', 'b', 1500, 22, 9, 99, 0, 0, 0),
        young('youngA', 3.6, 11, 8, 1.35, 3), young('youngA_l', 3.6, 8, 4.5, 1.4, 3), young('youngB', 2.3, 9, 8, .95, 4), young('youngB_l', 2.3, 6, 5, 1.0, 4), young('sapling', 1.0, 6, 10, .45, 5)]
for o in objs: print(o.name, sum(len(p.vertices)-2 for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_attributes=True, export_yup=True, export_image_format='AUTO', export_tangents=False)
if PREV:
    for i, o in enumerate(objs): o.location = (i*4.2, 0, 0)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .6, 1)
    l = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); l.data.energy = 3; l.rotation_euler = (.8, .3, 0); sc.collection.objects.link(l)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); c.data.type = 'ORTHO'; c.data.ortho_scale = 46; c.location = (21, -40, 7); c.rotation_euler = (math.pi/2, 0, 0); sc.collection.objects.link(c); sc.camera = c
    sc.render.resolution_x = 2400; sc.render.resolution_y = 800; sc.render.filepath = PREV; bpy.ops.render.render(write_still=True)
