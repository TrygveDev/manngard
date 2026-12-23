# Two birds in flight out of museum scans: takes away branches and folded wings, bends neck and tail into place, puts on spread wings.
# usage: blender -b -P bird-cut.py -- <caper|owl> <folder with the scans> <out folder>
# Out: metres, x to its left, y up, z the way it flies. Same files as beasts-body.py
import bpy, sys, os, math, json, numpy as np
from mathutils import Matrix
A = sys.argv[sys.argv.index('--') + 1:]; KIND, DL, OUT = A[:3]; V = lambda *a: np.array(a, 'f8')
def load(uid, yaw): # points, triangles and uv of a scan, turned so that it looks along +z with y up
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{DL}/{uid}.glb'); P, T, UV, n = [], [], [], 0; img = None
    for o in list(bpy.context.scene.objects):
        if o.type != 'MESH': continue
        M = np.array(Matrix.Rotation(math.radians(yaw), 4, 'Z') @ o.matrix_world); me = o.data; me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', v); v = np.c_[v.reshape(-1, 3), np.ones(len(v) // 3)] @ M.T
        lt = np.empty(len(me.loop_triangles) * 3, 'i4'); me.loop_triangles.foreach_get('loops', lt); lv = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', lv); uv = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers.active.data.foreach_get('uv', uv)
        P.append(np.stack([-v[:, 0], v[:, 2], v[:, 1]], 1)); T.append(lv[lt].reshape(-1, 3) + n); UV.append(uv.reshape(-1, 2)[lt].reshape(-1, 3, 2)); n += len(v)
        nt = me.materials[0].node_tree; b = [q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'][0]; img = b.inputs['Base Color'].links[0].from_node; img = img if img.type == 'TEX_IMAGE' else [q for q in nt.nodes if q.type == 'TEX_IMAGE'][0]; img = img.image
    return np.concatenate(P), np.concatenate(T), np.concatenate(UV), img
def save(img, name): img.filepath_raw = f'{OUT}/{name}'; img.file_format = 'PNG'; img.save()
def cut(P, T, UV, keep, faces, least=60): # the part where keep is true, without crumbs, with few triangles
    t = keep[T].all(1); T, UV = T[t], UV[t]; u, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3); P = P[u]
    me = bpy.data.meshes.new('c'); me.from_pydata(P.tolist(), [], T.tolist()); l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', UV.reshape(-1).astype('f4')); ob = bpy.data.objects.new('c', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); seen = set(); dead = []
    for f in bm.faces:
        if f in seen: continue
        st, isl = [f], []; seen.add(f)
        while st:
            g = st.pop(); isl.append(g)
            for e in g.edges:
                for q in e.link_faces:
                    if q not in seen: seen.add(q); st.append(q)
        if len(isl) < least: dead += isl
    bmesh.ops.delete(bm, geom=dead, context='FACES'); bm.to_mesh(me); bm.free(); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, faces / max(1, len(me.polygons))); m.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ev.calc_loop_triangles(); p = np.array([v.co[:] for v in ev.vertices]); lt = np.array([q.loops[:] for q in ev.loop_triangles]); vt = np.array([q.vertices[:] for q in ev.loop_triangles]); uv = np.empty(len(ev.loops) * 2, 'f4'); ev.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)[lt]; print('part', t.sum(), '->', len(vt)); return p, vt, uv
def rot(P, piv, ax, deg, w=1.): # turn about a point; w: how much each point follows
    a = np.radians(deg) * w; a = np.broadcast_to(a, (len(P),)); q = P - piv; i, j = [(1, 2), (2, 0), (0, 1)][ax]; o = q.copy(); c, s = np.cos(a), np.sin(a); o[:, i] = q[:, i] * c - q[:, j] * s; o[:, j] = q[:, i] * s + q[:, j] * c; return o + piv
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); BONES = []; PARTS = {}; blob = bytearray()
def bone(n, up, p): BONES.append([n, up, [round(float(v), 4) for v in p]])
def put(name, P, T, UV, W, mat, col=None, mirror=False): # W: {bone: weight per point}
    N = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); [np.add.at(N, T[:, k], f) for k in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); C = np.ones((len(P), 3)) if col is None else col(P, N); idx = {b[0]: i for i, b in enumerate(BONES)}
    if mirror: P = P * V(-1, 1, 1); N = N * V(-1, 1, 1); T = T[:, ::-1]; UV = UV[:, ::-1]; W = {k[:-1] + 'R' if k.endswith('L') else k: v for k, v in W.items()}
    ks = list(W); M = np.stack([W[k] for k in ks], 1); od = np.argsort(-M, 1)[:, :4]; w = np.take_along_axis(M, od, 1); w = w / np.maximum(w.sum(1, keepdims=True), 1e-9); j = np.array([idx[k] for k in ks])[od]
    if w.shape[1] < 4: pad = 4 - w.shape[1]; w = np.pad(w, ((0, 0), (0, pad))); j = np.pad(j, ((0, 0), (0, pad)))
    v0 = T.reshape(-1); u0 = UV.reshape(-1, 2); at = {}; v, uv, I = [], [], np.empty(len(v0), 'i8')
    for i, (a, t) in enumerate(zip(v0.tolist(), u0)): # one point for all triangles that meet there, unless the picture jumps
        for q in at.setdefault(a, []):
            if abs(uv[q][0] - t[0]) + abs(uv[q][1] - t[1]) < .012: I[i] = q; break
        else: I[i] = len(v); at[a].append(len(v)); v.append(a); uv.append(t)
    v = np.array(v); uv = np.array(uv) * V(1, -1) + V(0, 1); print(name, len(v), 'points'); q = {'mat': mat}
    for k, a, t in (('p', P[v], 'f4'), ('n', N[v], 'f4'), ('uv', uv, 'f4'), ('c', C[v], 'f4'), ('j', j[v], 'u1'), ('w', w[v], 'f4'), ('i', I, 'u4')):
        a = np.ascontiguousarray(a.astype(t)); 
        while len(blob) % 4: blob.append(0)
        q[k] = [len(blob), int(a.size), int(a.shape[1]) if a.ndim > 1 else 1]; blob.extend(a.tobytes())
    PARTS[name] = q
def egg(c, r, tilt, uvp, n=18): # what is under the feathers, so that nobody sees into it
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, n + 1)[:-1], np.linspace(0, np.pi, n // 2 + 1), indexing='ij'); p = np.stack([np.sin(b) * np.cos(a) * r[0], np.sin(b) * np.sin(a) * r[1], np.cos(b) * r[2]], -1).reshape(-1, 3); m = n // 2 + 1; T = []
    for i in range(n):
        for k in range(m - 1): u, v, x, y = i * m + k, (i + 1) % n * m + k, (i + 1) % n * m + k + 1, i * m + k + 1; T += [[u, y, x], [u, x, v]]
    p = rot(p, V(0, 0, 0), 0, tilt) + V(*c); T = np.array(T); f = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); T = T if (f * (p[T].mean(1) - V(*c))).sum() > 0 else T[:, ::-1]; return p, T, np.broadcast_to(V(*uvp), (len(T), 3, 2)).copy()
def dark(img): # a dull dark spot on the picture
    w, h = img.size; a = np.array(img.pixels[:], 'f4').reshape(h, w, 4)[..., :3].mean(2); k = 16; b = a[:h // k * k, :w // k * k].reshape(h // k, k, w // k, k); m, s = b.mean((1, 3)), b.std((1, 3)); c = np.where(m > .02, s + abs(m - .12), 9); y, x = np.unravel_index(c.argmin(), c.shape); return ((x + .5) * k / w, (y + .5) * k / h)
def wing(root, size, faces, tintT, tintU, mat): # the left wing of the buzzard, put on at the shoulder
    P, T, UV, img = load('e440e7d7', 180); save(img, 'wing_d.png'); x, y, z = P.T; k = (x > .165) & (y > np.where(x < .3, .30, .1)) & ~((z < -.255) & (x < .31) & (y < .37)); p, t, uv = cut(P, T, UV, k, faces); p = (p - V(.165, .435, .06)) * size; d = p[:, 0] / size
    a, b, c = 1 - ss(d, .075, .20), ss(d, .075, .20) * (1 - ss(d, .25, .42)), ss(d, .25, .42); sh = V(*root); p = p + sh; bone('armL', 'body', sh); bone('handL', 'armL', sh + V(.145, .03, .05) * size); bone('tipL', 'handL', sh + V(.33, .02, -.09) * size); bone('armR', 'body', sh * V(-1, 1, 1)); bone('handR', 'armR', (sh + V(.145, .03, .05) * size) * V(-1, 1, 1)); bone('tipR', 'handR', (sh + V(.33, .02, -.09) * size) * V(-1, 1, 1))
    in_ = np.clip(1 - d / .05, 0, 1); W = {'body': in_ * .85, 'armL': a * (1 - in_ * .85), 'handL': b * (1 - in_ * .85), 'tipL': c}; col = lambda P, N: np.where(N[:, 1:2] > 0, V(*tintT), V(*tintU)); return p, t, uv, W, col, mat
os.makedirs(OUT, exist_ok=True)
if KIND == 'caper':
    P, T, UV, img = load('87aeee7a', 38.3); save(img, 'caper_d.png'); P[:, 0] -= .012; x, y, z = P.T; spot = dark(img)
    tail = (y > .445) & (z < .022 + (y - .45) * .26) & ~((y < .47) & (z > -.02)); c, d = V(0, .315, -.08), V(0, .40, .24); ax = (d - c) / np.linalg.norm(d - c); q = P - c; s = q @ ax; r = np.linalg.norm(q - np.clip(s, 0, np.linalg.norm(d - c))[:, None] * ax, axis=1); wingy = (np.abs(x) > .088) & (z < .17) & (y < .43)
    body = ~tail & (((r < .135) & ~wingy & (y > np.where(z < .02, .262, .205)) & ((np.abs(x) < .1) | (y > .3) | (z > .1))) | ((z > .19) & (y > .33)) | ((y > .40) & (np.abs(x) < .105) & (z > -.07)))
    bp, bt, buv = cut(P, T, UV, body, 6200, 2500); tp, tt, tuv = cut(P, T, UV, tail, 3000)
    nk, hd, tl = V(0, .43, .20), V(0, .565, .325), V(0, .425, -.045); up = ss((bp - nk) @ V(0, .55, .83), -.05, .11); hw = ss((bp - hd) @ V(0, .55, .83), -.03, .04)     # neck down and forward, face level again. Turning about x: positive is nose down
    b1 = rot(bp, hd, 0, -24, hw); b1 = rot(b1, nk, 0, 41, up); hd = rot(hd[None], nk, 0, 41)[0]; hw = ss((bp - V(0, .565, .325)) @ V(0, .55, .83), -.03, .04)
    tp = rot(tp, tl, 0, -96) + V(0, -.005, .05); tb = tl + V(0, .0, -.02); print('tail', tp.min(0).round(2), tp.max(0).round(2), 'body', b1.min(0).round(2), b1.max(0).round(2))
    bone('body', None, (0, .36, .04)); bone('neck', 'body', nk); bone('head', 'neck', hd); bone('tail', 'body', tb); w = wing((.075, .405, .135), 1.02, 3000, (.80, .60, .47), (.86, .84, .80), 'bird_wing')
    put('body', b1, bt, buv, {'body': 1 - up, 'neck': up * (1 - hw), 'head': up * hw}, 'caper_body'); put('tail', tp, tt, tuv, {'tail': np.ones(len(tp))}, 'caper_body'); e, et, eu = egg((0, .345, .025), (.096, .078, .185), 4, spot); put('in', e, et, eu, {'body': np.ones(len(e))}, 'caper_body', lambda P, N: np.full((len(P), 3), .55))
    for m in (0, 1): put('wing' + 'LR'[m], *w[:3], w[3], w[5], w[4], bool(m))
    MATS = {'caper_body': {'map': 'caper_d.png', 'size': 1024, 'q': 78, 'rough': .62, 'two': 1}, 'bird_wing': {'map': 'wing_d.png', 'size': 1024, 'q': 78, 'rough': .72, 'two': 1}}
else:
    K = 1.6; P, T, UV, img = load('0e65de59', 119.4); save(img, 'owl_d.png'); P[:, 0] -= .075; x, y, z = P.T; spot = dark(img); c, d = V(0, .27, -.24), V(0, .50, .035); ax = (d - c) / np.linalg.norm(d - c); q = P - c; s = np.clip(q @ ax, 0, np.linalg.norm(d - c)); r = np.linalg.norm(q - s[:, None] * ax, axis=1); body = (r < np.interp(s, [0, .1, .2, .36], [.07, .085, .098, .13])) & ~((y < .325) & (z > -.14)) & ~((y < .305) & (z > -.2)) & ~((z > .02) & (y < .37))
    bp, bt, buv = cut(P, T, UV, body, 5200); nk = V(0, .43, .0); hw = ss((bp - nk) @ V(0, .8, .6), -.005, .055); face = V(0, .5, .02)
    b1 = rot(bp, face, 1, 27, hw); b1 = rot(b1, nk, 0, 40); b1 = rot(b1, nk, 0, -34, hw); b1 = b1 * K; nk = nk * K; cen = V(0, .43 * K, -.1 * K); print('owl', b1.min(0).round(2), b1.max(0).round(2)); shift = V(0, .36, .06) - V(0, .40, -.05) * K; b1 += shift; nk = nk + shift
    bone('body', None, (0, .36, .02)); bone('head', 'body', nk); bone('tail', 'body', nk + V(0, -.05, -.30)); e, et, eu = egg(nk + V(0, -.045, -.15), (.088, .075, .19), 6, spot); w = wing((.08, .405, .10), 1.12, 3000, (.92, .90, .88), (1, 1, 1), 'owl_wing'); L = load('e440e7d7', 180); q = L[0]; tk = (q[:, 2] < -.285) & (np.abs(q[:, 0] - .075) < .215) & (q[:, 1] < .335) & (q[:, 1] > .19); tp, tt, tuv = cut(*L[:3], tk, 1400); tp = (tp - V(.075, .27, -.285)) * V(1.1, 1.1, 1.0); tp = rot(tp, V(0, 0, 0), 0, 6) + nk + V(0, -.055, -.27)
    put('body', b1, bt, buv, {'body': 1 - hw, 'head': hw}, 'owl_body'); put('in', e, et, eu, {'body': np.ones(len(e))}, 'owl_body'); put('tail', tp, tt, tuv, {'tail': np.ones(len(tp))}, 'owl_wing')
    for m in (0, 1): put('wing' + 'LR'[m], *w[:3], w[3], w[5], w[4], bool(m))
    MATS = {'owl_body': {'map': 'owl_g.png', 'size': 768, 'q': 78, 'rough': .8, 'two': 1}, 'owl_wing': {'map': 'wing_d.png', 'size': 1024, 'q': 78, 'rough': .8, 'two': 1}}
open(f'{OUT}/{KIND}.bin', 'wb').write(blob); json.dump({'bones': BONES, 'parts': PARTS, 'mats': MATS}, open(f'{OUT}/{KIND}.json', 'w')); print('done', KIND, sum(q['i'][1] // 3 for q in PARTS.values()), 'triangles', len(blob))
