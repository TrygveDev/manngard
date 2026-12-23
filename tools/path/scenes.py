# What the first team left behind: cloth that is really dropped and hung (Blender's cloth simulation), small things built from outlines, and a few CC0 scans from Poly Haven made lighter.
# usage: blender -b -P scenes.py -- <raw scans> <painted textures> <fabric scans> <out.glb>
import bpy, bmesh, sys, math, random
from mathutils import Vector, Matrix, noise
import os; RAW, PAINT, FAB, OUT = [os.path.abspath(p) for p in sys.argv[sys.argv.index("--") + 1:][:4]]
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; R = random.Random(7); S = C.scene; S.render.fps = 25
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a)))); lerp = lambda a, b, t: a + (b - a) * t
def mat(name, img=None, nor=None, rough=.8, tile=1, strength=1, col=(.8, .8, .8)):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0; b.inputs['Base Color'].default_value = (*col, 1); m.use_backface_culling = False
    def tex(f, srgb):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f, check_existing=True)
        if not srgb: n.image.colorspace_settings.name = 'Non-Color'
        return n
    if img: nt.links.new(tex(img, True).outputs[0], b.inputs['Base Color'])
    if nor:
        t = tex(nor, False); k = nt.nodes.new('ShaderNodeNormalMap'); k.inputs['Strength'].default_value = strength; nt.links.new(t.outputs[0], k.inputs['Color']); nt.links.new(k.outputs[0], b.inputs['Normal'])
        if tile != 1: u, p = nt.nodes.new('ShaderNodeUVMap'), nt.nodes.new('ShaderNodeMapping'); u.uv_map = 'UVMap'; p.inputs['Scale'].default_value = (tile, tile, 1); nt.links.new(u.outputs[0], p.inputs[0]); nt.links.new(p.outputs[0], t.inputs[0])
    return m
P = lambda n: f'{PAINT}/{n}.png'; F = lambda n: f'{FAB}/{n}_nor.jpg'
VEST = mat('sc_vest', P('vest'), F('knitted_fleece'), .75, 4, .7); TENT = mat('sc_tent', P('tent'), F('terlenka'), .5, 5, .6); BAG = mat('sc_bag', P('bag'), F('crepe_satin'), .5, 3, .8); LINING = mat('sc_lining', P('lining'), F('polar_fleece'), .95); WOOL = mat('sc_wool', P('wool'), P('wool_nor'), .95); PACK = mat('sc_pack', P('pack'), F('terlenka'), .7, 3)
STEEL = mat('sc_steel', P('grime'), rough=.32); BLACK = mat('sc_black', P('grime'), rough=.55); LABEL = mat('sc_label', P('grime'), rough=.6); STRAP = mat('sc_strap', P('grime'), rough=.9); LENS = mat('sc_lens', col=(.6, .6, .55), rough=.15); LED = mat('sc_led', col=(.3, .02, .01), rough=.3); TEA = mat('sc_tea', col=(.03, .012, .004), rough=.06); CORD = mat('sc_cord', col=(.32, .30, .25), rough=.95)
def link(o): C.collection.objects.link(o); return o
def empty(n): return link(bpy.data.objects.new(n, None))
def mesh(name, bm, m, parent=None, smooth=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new(name, me)); me.materials.append(m); o.parent = parent
    for p in me.polygons: p.use_smooth = smooth
    return o
def grid(nu, nv, pos, uv, bm=None, wrap=False): # a sheet: pos(u, v) and uv(u, v) with u and v from 0 to 1
    bm = bm or bmesh.new(); l = bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap'); V = [[bm.verts.new(pos(i / nu, j / nv)) for i in range(nu + (0 if wrap else 1))] for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; f = bm.faces.new([V[b][a % len(V[b])] for a, b in q])
            for lp, (a, b) in zip(f.loops, q): lp[l].uv = uv(a / nu, b / nv)
    return bm, V
def bake(o):
    me = bpy.data.meshes.new_from_object(o.evaluated_get(C.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; S.frame_set(1); return o
def cloth(o, frames, pin=None, selfhit=False, mass=.25, bend=.4, stiff=12, air=1.2):
    m = o.modifiers.new('cloth', 'CLOTH'); s, c = m.settings, m.collision_settings; s.quality = 8; s.mass = mass; s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = stiff / 3; s.bending_stiffness = bend; s.air_damping = air; c.use_collision = True; c.distance_min = .006; c.use_self_collision = selfhit; c.self_distance_min = .007; c.collision_quality = 3
    if pin: s.vertex_group_mass = pin
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; S.frame_start = 1; S.frame_end = frames
    for f in range(1, frames + 1): S.frame_set(f)
    return bake(o)
def group(o, name, idx, w=1): g = o.vertex_groups.get(name) or o.vertex_groups.new(name=name); g.add(list(idx), w, 'REPLACE'); return g
def force(kind, at, strength, **k):
    bpy.ops.object.effector_add(type=kind, location=at); e = C.object; e.field.strength = strength
    for a, b in k.items(): setattr(e.field, a, b)
    return e
def solid(o): o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .008; o.collision.cloth_friction = 12; return o
def gone(*L):
    for o in L: bpy.data.objects.remove(o)
def tube(pts, r, m, parent=None, n=5): # along a line of points
    pts = [Vector(p) for p in pts]; bm = bmesh.new(); l = bm.loops.layers.uv.new('UVMap'); rings = []; L = 0
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = d.orthogonal().normalized(); b = d.cross(a); rr = r(i / (len(pts) - 1)) if callable(r) else r; rings.append([bm.verts.new(p + (a * math.cos(k / n * 6.2832) + b * math.sin(k / n * 6.2832)) * rr) for k in range(n)])
    for i in range(len(pts) - 1):
        for k in range(n):
            f = bm.faces.new([rings[i][k], rings[i][(k + 1) % n], rings[i + 1][(k + 1) % n], rings[i + 1][k]])
            for lp, (a, b) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): lp[l].uv = ((k + a) / n * .2, (i + b) * .1)
    for q in (rings[0][::-1], rings[-1]): bm.faces.new(q)
    return mesh('tube', bm, m, parent)
def lathe(prof, m, parent=None, n=24, name='lathe'): # (radius, height) turned round z
    bm, V = grid(n, len(prof) - 1, lambda u, v: (lambda p: (math.cos(u * 6.2832) * p[0], math.sin(u * 6.2832) * p[0], p[1]))(prof[round(v * (len(prof) - 1))]), lambda u, v: (u, v), wrap=True); return mesh(name, bm, m, parent)
def box(c, s, m, parent=None, bevel=.004, seg=2, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts); l = bm.loops.layers.uv.new('UVMap')
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges, offset=min(bevel, min(s) * .45), segments=seg, affect='EDGES', profile=.5)
    a, b = R.random(), R.random()
    for f in bm.faces:
        ax = sorted(range(3), key=lambda i: abs(f.normal[i]))[:2]
        for lp in f.loops: lp[l].uv = (lp.vert.co[ax[0]] * 3 + a, lp.vert.co[ax[1]] * 3 + b)
    o = mesh('box', bm, m, parent); o.location = c; o.rotation_euler = rot; return o
def flat(outline, th, m, parent=None): # an outline (x, y) with a thickness
    bm = bmesh.new(); l = bm.loops.layers.uv.new('UVMap'); f = bm.faces.new([bm.verts.new((x, y, 0)) for x, y in outline]); r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, th), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        for lp in f.loops: lp[l].uv = (lp.vert.co.x * 6, lp.vert.co.y * 6)
    return mesh('flat', bm, m, parent, False)

# ---- the vest. A real pattern: back, two fronts, sewn at the sides and the shoulders
def pattern():
    H = .70; outer = lambda z: .275 if z < .42 else .275 - .068 * sm(.42, .53, z) + .012 * sm(.55, .7, z); nb = lambda z: .085 * sm(.655, .70, z); nf = lambda z: .004 + .081 * sm(.36, .69, z); bm = bmesh.new()
    def y(x, z, s): k = max(0, 1 - (x / .287) ** 2) ** .5; return s * (.085 * k * (1 - .75 * sm(.55, .7, z)) if z < H - 1e-4 else 0) * (1 if z < .42 else 1)
    for s, e in ((1, 1), (1, -1), (-1, 1), (-1, -1)): # back and front, right and left. +y is the back
        inn = nb if s > 0 else nf
        def pos(u, v): z = v * H; x = lerp(inn(z), outer(z), u); return (x * e, 0 if (u == 1 and z <= .421) else y(x, z, s), z)
        def uv(u, v): z = v * H; x = lerp(inn(z), outer(z), u) * e; return ((.25 if s > 0 else .75) + (-x if s > 0 else x) / 1.2, .03 + z / .75)
        grid(13, 36, pos, uv, bm)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0025); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
v = mesh('vest_m', pattern(), VEST); top = [p.index for p in v.data.vertices if p.co.z > .699]; group(v, 'pin', top); w = force('TURBULENCE', (0, .3, .3), 2.2, noise=1, size=.5, seed=3); w2 = force('WIND', (0, 0, 0), .35); w2.rotation_euler = (math.radians(75), 0, math.radians(30)); cloth(v, 55, 'pin', True); gone(w, w2)
hang = v.data.copy(); g = empty('vest'); v.parent = g; v.data.transform(Matrix.Translation((0, 0, -.70))) # its shoulders are at zero, the back towards +y
# the same one, dropped on the ground
f = link(bpy.data.objects.new('vest_fall', hang)); f.data.transform(Matrix.Translation((0, 0, .32)) @ Matrix.Rotation(math.radians(74), 4, 'X') @ Matrix.Rotation(math.radians(26), 4, 'Y') @ Matrix.Translation((0, 0, -.35)))
bm, _ = grid(24, 24, lambda a, b: ((a - .5) * 2.4, (b - .5) * 2.4, noise.noise(Vector((a * 9, b * 9, 2))) * .035), lambda a, b: (a, b)); fl = solid(mesh('floor', bm, VEST)); w = force('TURBULENCE', (0, 0, .3), 9, noise=1, size=.35, seed=8); cloth(f, 60, None, True, bend=.15); gone(w, fl); lo = min(p.co.z for p in f.data.vertices); print('vest on the ground', lo, max(p.co.z for p in f.data.vertices)); f.data.transform(Matrix.Translation((0, 0, .004 - lo))); g = empty('vest_g'); f.parent = g

# ---- the tent: a ridge along x, one pole down. The side towards -y is ripped from the inside
g = empty('tent'); NU, NV = 44, 42; Lx, Hy, Hz = 2.1, .70, .98; ridge = lambda v: Hz * (1 - .52 * sm(.45, 1, v)); ends = lambda v: 1 - .1 * sm(.82, 1, v)
def pos(u, v): s = u * 2 - 1; h = ridge(v); return ((v - .5) * Lx, s * Hy * ends(v), h * (1 - abs(s)) + .10 * math.sin(math.pi * min(1, abs(s))) * h * .35)
bm, V = grid(NU, NV, pos, lambda u, v: (u, v)); J = 20; cut = list(range(0, 15)) # the rip runs up this column of the side
bm.edges.ensure_lookup_table(); E = [e for i in cut for e in V[J][i].link_edges if e.other_vert(V[J][i]) is V[J][i + 1]]; bmesh.ops.split_edges(bm, edges=E)
bm.verts.index_update(); o = mesh('sheet', bm, TENT, g); vs = o.data.vertices; hold = []
for p in vs:
    x, y, z = p.co; v = x / Lx + .5; s = abs(y) / (Hy * ends(v)); peg = min(abs(v - q) for q in (0, .24, .74, 1)) < .013
    if (s > .985 and peg) or (s < .03 and (v < .03 or v > .985)): hold.append(p.index)
for p in vs: # the edges of the rip start out turned outwards
    d = p.co.x - (J / NV - .5) * Lx
    if p.co.y < -.3 * Hy and abs(d) < .3: k = (1 - abs(d) / .3) * sm(.30, .5, -p.co.y / Hy); p.co.y -= .16 * k; p.co.x += (.05 if d > 1e-4 else -.05) * k
group(o, 'pin', hold); bm, _ = grid(2, 2, lambda a, b: ((a - .5) * 5, (b - .5) * 5, -.004), lambda a, b: (a, b)); fl = solid(mesh('floor', bm, TENT)); w = force('FORCE', (-.1, -.1, .12), 1.6, falloff_power=1); w2 = force('TURBULENCE', (0, 0, .5), 1.6, noise=.6, size=.6, seed=4); cloth(o, 60, 'pin', False, mass=.2, bend=.25, stiff=8); gone(w, w2, fl)
# both ends: the back one closed, the front one hanging open
for v, e, name in ((0, 1, 'back'), (1, .45, 'front')):
    x = (v - .5) * Lx; h = ridge(v); hw = Hy * ends(v); bm, V = grid(16, 12, lambda a, b: (x + (.03 if v else -.03) * math.sin(b * 3) + (.25 * (1 - b) * a if v else 0), lerp(-hw, lerp(-hw, hw, e), a) * (1 - b) + 0 * b, h * b * .985), lambda a, b: (.05 + a * .4, b * .3 + .35)); q = mesh(name, bm, TENT, g); q.data.update(); hold = [p.index for p in q.data.vertices if p.co.z > h * .93 or (p.co.y < -hw * .97 and p.co.z < .01) or (not v and p.co.y > hw * .97 and p.co.z < .01) or (not v and abs(p.co.y) < .06 and p.co.z < .01) or (abs(p.co.y + hw * (1 - p.co.z / h)) < .012)]; group(q, 'pin', hold); w = force('TURBULENCE', (x, 0, .3), 1.6, noise=.8, size=.4, seed=6); cloth(q, 45, 'pin', False, mass=.2, bend=.25); gone(w)
a, b = -.5 * Lx, .5 * Lx; tube([(a + .01, 0, 0), (a + .01, 0, ridge(0) + .03)], .011, STEEL, g, 8); tube([(b - .5, .55, .03), (b + .12, .1, .05)], .011, STEEL, g, 8)
for p, q in (((a, 0, ridge(0)), (a - .85, .1, .02)), ((b, 0, ridge(1)), (b + .7, -.15, .02))): tube([p, q], .0032, CORD, g, 4); tube([(q[0], q[1], .07), (q[0] * .985, q[1], -.08)], .005, STEEL, g, 5)
for v in (.24, .74):
    for s in (-1, 1): x = (v - .5) * Lx; tube([(x, s * (Hy + .03), .05), (x, s * (Hy - .03), -.09)], .005, STEEL, g, 5)

# ---- the sleeping bag, long way along y, its open end towards -y
g = empty('bag'); L = 1.85
def bagpos(u, v, inside=0):
    a = u * 6.2832; t = v; w = (.23 + .16 * sm(0, .25, t) - .05 * sm(.72, 1, t)) * (1 - .55 * sm(.05, 0, t)); y = .75 - t * L; q = abs(math.sin(math.pi * t * L / .13)) ** .45; puff = .55 + .75 * noise.noise(Vector((u * 2.4, t * 5.2, 3))); th = (.035 + .10 * q) * max(.22, puff + .25) * (.6 + .4 * sm(0, .1, t)); x = math.cos(a) * w * (1 + .04 * q) + .10 * math.sin(t * 3.3 + .5) + .03 * math.sin(t * 11); s = math.sin(a); z = (th * abs(s) ** .7 if s > 0 else .004 * abs(s)) + .012 + .02 * noise.noise(Vector((math.cos(a) * 3, t * 9, 1))) * max(0, s); z += .05 * sm(.93, 1, t) * max(0, s); return (x, y, z)
bm, _ = grid(30, 60, lambda u, v: bagpos(u, v), lambda u, v: (u, v), wrap=True); mesh('b', bm, BAG, g)
def inner(u, v): x, y, z = bagpos(u, 1 - v * .28); c = bagpos(.25, 1 - v * .28); k = 1 - .10 - .25 * v; return ((x - c[0]) * k + c[0], y, max(.02, .02 + (z - .012) * (.82 - .3 * v)))
bm, _ = grid(30, 8, inner, lambda u, v: (u * 2, v), wrap=True); mesh('l', bm, LINING, g); bm, _ = grid(30, 1, lambda u, v: bagpos(u, 1) if v == 0 else inner(u, 0), lambda u, v: (u * 3, v * .1), wrap=True); mesh('r', bm, LINING, g)

# ---- the headlamp and its elastic band. It shines towards -y
g = empty('headlamp'); box((0, 0, .026), (.066, .036, .046), BLACK, g, .008, 3); lathe([(0, 0), (.014, .001), (.021, .004), (.0215, .008)], LENS, g, 20, 'lens'); C.view_layer.objects.active; o = g.children[-1]; o.rotation_euler = (math.radians(90), 0, 0); o.location = (0, -.014, .026); lathe([(.0215, 0), (.0215, .010), (.026, .010), (.027, 0)], BLACK, g, 20); o = g.children[-1]; o.rotation_euler = (math.radians(90), 0, 0); o.location = (0, -.013, .026)
def band(u, v): a = u * 6.2832; r = 1 + .10 * math.sin(a * 2 + 1); return (math.cos(a) * .085 * r, .09 + math.sin(a) * .085 * r * (1 if math.sin(a) > -.8 else .93), .004 + v * .026 * (.62 + .38 * math.cos(a * 1.5) ** 2) + .010 * max(0, math.sin(a * 3)))
bm, _ = grid(40, 1, band, lambda u, v: (u * 2, v * .1), wrap=True); mesh('band', bm, STRAP, g)

# ---- the cup of a thermos, half full
g = empty('cup'); lathe([(0, .002), (.034, .002), (.037, .006), (.0405, .062), (.042, .064), (.0405, .065), (.038, .062), (.0355, .012), (0, .010)], STEEL, g, 28); lathe([(.0372, .043), (.03, .0425), (0, .0425)], TEA, g, 28); tube([(.040, 0, .054), (.058, 0, .050), (.062, 0, .036), (.054, 0, .022), (.039, 0, .018)], .0036, STEEL, g, 6)

# ---- the radio. Lies on its back, z is up from its face, the aerial towards +y
g = empty('radio'); box((0, 0, .019), (.062, .125, .036), BLACK, g, .006, 3); box((0, -.028, .038), (.050, .058, .003), BLACK, g, .0012, 1)
for k in range(9): box((0, -.052 + k * .0058, .0402), (.040, .0024, .0022), STRAP, g, 0)
box((0, .024, .0382), (.046, .026, .003), LABEL, g, .001, 1); box((0, .050, .0385), (.034, .012, .003), STRAP, g, .001, 1); box((-.033, .02, .02), (.005, .038, .018), STRAP, g, .002, 1); tube([(.018, .062, .02), (.018, .082, .02)], .0085, BLACK, g, 12); tube([(.018, .08, .02), (.019, .13, .021), (.022, .19, .023), (.027, .235, .026)], lambda t: .0055 - .0022 * t, BLACK, g, 8); tube([(-.012, .062, .02), (-.012, .076, .02)], .0075, STRAP, g, 12); tube([(-.027, .062, .024), (-.027, .066, .024)], .0026, LED, g, 8); o = lathe([(0, .0035), (.002, .003), (.0032, 0)], LED, g, 10, 'led'); o.location = (.022, .052, .039)

# ---- one mitten, hanging from its cuff. The other is the same one mirrored
def blob(parts, res, tris, m, parent, uvk):
    mb = bpy.data.metaballs.new('mb'); mb.resolution = res; mb.threshold = .02; o = link(bpy.data.objects.new('mb', mb))
    for (x, y, z), (a, b, c), rot in parts: e = mb.elements.new(type='ELLIPSOID'); e.co = (x, y, z); e.radius = 1.6; e.size_x, e.size_y, e.size_z = [q / 1.6 * 1.05 for q in (a, b, c)]; e.rotation = Matrix.Rotation(rot, 3, 'Y').to_quaternion()
    C.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(C.evaluated_depsgraph_get())); gone(o); n = sum(len(p.vertices) - 2 for p in me.polygons); k = link(bpy.data.objects.new('blob', me)); print('blob', n, [round(d, 3) for d in k.dimensions]); return k
def mitten(): # by hand: an outline blown up. x across, z down from the cuff
    bm = bmesh.new(); wid = lambda t: (.034 + .004 * math.sin(t * 40) * (t < .28)) if t < .3 else .034 + .013 * sm(.3, .5, t) if t < .72 else .047 * max(0, 1 - ((t - .72) / .28) ** 2.2) ** .5; dep = lambda t: .017 + .004 * sm(.3, .6, t) if t < .75 else .021 * max(0, 1 - ((t - .75) / .25) ** 2.4) ** .5; Lm = .165
    def pos(u, v): a = u * 6.2832; t = v; n = noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, t * 7))) * .0035; return (math.cos(a) * (wid(t) + n), math.sin(a) * (dep(t) + n) * (1 + .25 * abs(math.sin(a))), -t * Lm)
    grid(22, 22, pos, lambda u, v: (u * .75, 1 - v * .62), bm, wrap=True)
    def th(u, v): a = u * 6.2832; t = v; r = .0165 * (1 if t < .6 else max(0, 1 - ((t - .6) / .4) ** 2.2) ** .5); c = Vector((.030, 0, -.075)) + Vector((.045 * t, 0, -.030 * t - .02 * t * t)); return (c.x + math.cos(a) * r * .55, math.sin(a) * r, c.z + math.cos(a) * r)
    grid(12, 8, th, lambda u, v: (u * .3, v * .25), bm, wrap=True); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004); bmesh.ops.reverse_faces(bm, faces=bm.faces); return bm
g = empty('mitten'); mesh('m', mitten(), WOOL, g)

# ---- his school bag. Hangs from the loop at the top, which is at zero
g = empty('pack')
def sag(o, k):
    for p in o.data.vertices: q = o.matrix_basis @ p.co; n = noise.noise(q * 9) * .010 + noise.noise(q * 23) * .004; p.co.y += n * 1.4 * k; p.co.x += noise.noise(q * 8 + Vector((4, 0, 0))) * .008 * k + (.10 * p.co.x * (.5 - (q.z + .40) / .36) if k == 1 else 0)
def soft(c, s, m, b=.03):
    o = box((0, 0, 0), s, m, g, b, 3); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .05], cuts=5, use_grid_fill=True); bm.to_mesh(o.data); bm.free(); o.data.transform(Matrix.Translation(c)); sag(o, 1 if m is PACK and s[2] > .3 else .5)
    for p in o.data.polygons: p.use_smooth = True
    return o
soft((0, 0, -.225), (.255, .125, .345), PACK, .035); soft((0, -.078, -.285), (.215, .05, .19), PACK, .02); soft((0, -.069, -.115), (.262, .035, .15), PACK, .014); box((0, -.108, -.235), (.20, .003, .018), LABEL, g, .001, 1); box((0, -.089, -.165), (.24, .003, .018), LABEL, g, .001, 1)
for e in (-1, 1): bm, _ = grid(2, 16, lambda u, v: (e * (.055 + .03 * v) + (u - .5) * .038, .062 + .055 * math.sin(v * 3.1416) + .006 * math.sin(v * 9), -.06 - v * (.34 if e > 0 else .30) + (.0 if e > 0 else -.02 * v)), lambda u, v: (u * .1, v)); mesh('strap', bm, STRAP, g); box((e * .055, -.092, -.20), (.016, .006, .05), STRAP, g, .001, 1); box((e * .055, -.097, -.182), (.026, .008, .016), STEEL, g, .002, 1)
bm, _ = grid(2, 12, lambda u, v: (math.cos(v * 3.1416) * .035, .05 + (u - .5) * .018, -.055 + math.sin(v * 3.1416) * .055), lambda u, v: (u * .1, v * .3)); mesh('loop', bm, STRAP, g)

# ---- a spoon and a fork, hanging by the handle, and two keys on a ring
def cutlery(name, bowl): # t from the end of the handle to the tip
    g = empty(name); L = .185; w = lambda t: (.0085 - .0045 * sm(0, .35, t)) if t < .66 else .004 + (.0165 if bowl else .0115) * math.sin(min(1, (t - .66) / .34) * 3.1416 * (.94 if bowl else .62)) ** .8
    if bowl: bm, _ = grid(8, 34, lambda u, v: ((u - .5) * 2 * w(v), .012 * math.sin(v * 3) - (.0085 * (1 - (u * 2 - 1) ** 2) * sm(.66, .82, v) * (1 - sm(.93, 1, v) * .8)), -v * L), lambda u, v: (u * .1, v * .4)); o = mesh('s', bm, STEEL, g); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .0016; bake(o)
    else:
        bm, _ = grid(4, 20, lambda u, v: ((u - .5) * 2 * w(v * .8), .012 * math.sin(v * 2.4), -v * .8 * L), lambda u, v: (u * .1, v * .4)); o = mesh('s', bm, STEEL, g); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .0018; bake(o)
        for k in range(4): x = (k - 1.5) * .0052; tube([(x, .0082, -.795 * L), (x, .0095, -.9 * L), (x * .95, .005, -1.02 * L)], lambda t: .0016 - .0007 * t, STEEL, g, 5)
cutlery('spoon', True); cutlery('fork', False)
g = empty('keys'); circ = lambda cx, cy, r, a, b, n: [(cx + math.cos(math.radians(a + (b - a) * i / n)) * r, cy + math.sin(math.radians(a + (b - a) * i / n)) * r) for i in range(n + 1)]; tube([(math.cos(a / 16 * 6.2832) * .012, 0, -.012 + math.sin(a / 16 * 6.2832) * .012) for a in range(17)], .0011, STEEL, g, 5)
for ang, y, s in ((-.22, .002, 1), (.3, -.003, .82)): o = flat(circ(0, -.012, .0125, 110, 430, 14) + [(.0036, -.026), (.0036, -.058), (-.0008, -.0625), (-.0036, -.058), (-.0052, -.054), (-.0036, -.051), (-.0058, -.046), (-.0036, -.042), (-.0036, -.026)], .0021, STEEL, g); o.data.transform(Matrix.Translation((0, y, -.018)) @ Matrix.Rotation(ang, 4, 'Y') @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Scale(s, 4))

# ---- scans, made lighter
def scan(n, want, pick=None):
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{RAW}/{n}/{n}.gltf'); new = [o for o in bpy.data.objects if o not in old]; [setattr(o, 'name', 'raw_' + o.name) for o in new]; print(n, [(o.name, len(o.data.polygons)) for o in new if o.type == 'MESH'])
    for name, tris, sel in want:
        ms = [o for o in new if o.type == 'MESH' and (sel is None or sel in o.name)]; g = empty(name); tot = sum(len(p.vertices) - 2 for o in ms for p in o.data.polygons); lo = Vector([min((o.matrix_world @ v.co)[i] for o in ms for v in o.data.vertices) for i in range(3)]); hi = Vector([max((o.matrix_world @ v.co)[i] for o in ms for v in o.data.vertices) for i in range(3)]); c = (lo + hi) / 2; print(' ', name, tot, [round(x, 2) for x in hi - lo])
        for o in ms:
            k = link(bpy.data.objects.new(name + '_m', o.data.copy())); k.data.transform(Matrix.Translation((-c.x, -c.y, -lo.z)) @ o.matrix_world); k.parent = g
            if tot > tris: d = k.modifiers.new('d', 'DECIMATE'); d.ratio = tris / tot
    for o in new: bpy.data.objects.remove(o)
scan('rubber_boots', [('boot_l', 1500, 'boots_l'), ('boot_dl', 1500, 'dirty_l')]); scan('plastic_monobloc_chair_01', [('chair', 3000, None)]); scan('modified_thermos', [('thermos', 2400, None)]); scan('clipboard', [('clipboard', 1500, None)])

# ---- one mesh per material for each thing
C.view_layer.update(); dg = C.evaluated_depsgraph_get()
for g in [o for o in bpy.data.objects if o.type == 'EMPTY' and not o.parent]:
    by = {}; tris = 0
    for o in list(g.children_recursive):
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
        for l in me.uv_layers: l.name = 'UVMap'; break
        by.setdefault(o.data.materials[0].name, []).append(me)
    for o in list(g.children_recursive): bpy.data.objects.remove(o)
    for m, L in by.items():
        bm = bmesh.new()
        for me in L: bm.from_mesh(me)
        me = bpy.data.meshes.new(f'{g.name}_{m}'); bm.to_mesh(me); bm.free(); me.validate(); me.materials.append(bpy.data.materials[m]); k = link(bpy.data.objects.new(f'{g.name}_{m}', me)); k.parent = g; tris += sum(len(p.vertices) - 2 for p in me.polygons)
    print('==', g.name, tris)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_yup=True, export_apply=True)
