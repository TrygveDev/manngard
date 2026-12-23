# A moose and a roe deer from nothing: bones, flesh as blended volumes round them, skin over that, short wet hair.
# usage: blender -b -P beasts-body.py -- <moose|roe> <out folder> [faces]
# Metres. x to its left and right, y up, z the way its nose points. What each patch of skin follows comes from the same volumes, so knees bend like knees.
import bpy, sys, os, json, numpy as np
A = sys.argv[sys.argv.index('--') + 1:]; KIND, OUT = A[0], A[1]; FACES = int(A[2]) if len(A) > 2 else 13000; os.makedirs(OUT, exist_ok=True); R = np.random.default_rng(5)
V = lambda *a: np.array(a, 'f4')
J, P = {}, []  # joints: name -> (parent, place). volumes: (bone, shape, ...). Everything with x > 0 is mirrored
def bone(n, parent, p): J[n] = (parent, V(*p))
def cap(b, a, c, ra, rc, sq=1, k=.05): P.append((b, 'c', V(*a), V(*c), ra, rc, sq, k))   # tapered, sq < 1: flat from side to side
def egg(b, c, r, tilt=0, k=.06): P.append((b, 'e', V(*c), V(*r), tilt, 0, 1, k))         # tilt: radians, nose down
if KIND == 'moose':
    H = 1.0; h1, h2, h3, h4, h5 = (.165, 1.30, -.70), (.205, .99, -.47), (.165, .665, -.87), (.155, .165, -.80), (.155, .03, -.72); f1, f2, f3, f4, f5 = (.19, 1.18, .64), (.185, 1.0, .40), (.15, .585, .46), (.145, .16, .44), (.145, .03, .52)
    bone('pelvis', None, (0, 1.50, -.62)); bone('spine', 'pelvis', (0, 1.55, -.12)); bone('chest', 'spine', (0, 1.52, .32)); bone('neck', 'chest', (0, 1.50, .68)); bone('neck2', 'neck', (0, 1.66, .94)); bone('head', 'neck2', (0, 1.79, 1.17)); bone('tail', 'pelvis', (0, 1.58, -1.0))
    egg('chest', (0, 1.41, .30), (.295, .47, .56)); egg('spine', (0, 1.425, -.24), (.315, .40, .62), .02); egg('pelvis', (0, 1.47, -.70), (.25, .285, .37), -.12)
    cap('chest', (0, 1.77, .47), (0, 1.70, .02), .165, .11, .72, .1); cap('chest', (0, 1.16, .70), (0, 1.08, .28), .185, .16, .85, .09)
    cap('neck', (0, 1.47, .66), (0, 1.60, .95), .33, .255, .66, .1); cap('neck2', (0, 1.60, .95), (0, 1.70, 1.15), .25, .185, .68, .08); cap('neck', (0, 1.77, .56), (0, 1.82, .98), .14, .095, .7, .1)
    cap('head', (0, 1.795, 1.17), (0, 1.72, 1.37), .128, .112, .82, .05); cap('head', (0, 1.71, 1.37), (0, 1.535, 1.63), .108, .088, .74, .05); egg('head', (0, 1.475, 1.715), (.082, .098, .115), .62, .05); egg('head', (0, 1.425, 1.755), (.062, .06, .06), .3, .03); cap('head', (0, 1.63, 1.24), (0, 1.425, 1.60), .098, .052, .68, .05); egg('head', (.078, 1.775, 1.345), (.034, .036, .05), .5, .03); egg('head', (.045, 1.852, 1.215), (.05, .035, .05), 0, .04)
    cap('neck2', (0, 1.50, 1.16), (0, 1.30, 1.13), .05, .018, .55, .05); cap('tail', (0, 1.58, -1.0), (0, 1.49, -1.07), .04, .02, .8, .03)
    egg('hL1', (.145, 1.33, -.68), (.125, .33, .30), .1, .08); cap('hL1', h1, h2, .185, .125, .62, .07); cap('hL2', h2, h3, .118, .046, .72, .05); egg('hL2', (.18, .87, -.60), (.06, .16, .10), .75, .06); egg('hL3', h3, (.04, .062, .055), 0, .03); cap('hL3', (.165, .75, -.935), (.165, .62, -.885), .024, .03, 1, .03); cap('hL3', h3, h4, .042, .033, .86, .03)
    egg('fL1', (.185, 1.42, .47), (.10, .37, .21), -.22, .09); cap('fL1', f1, f2, .135, .105, .7, .07); cap('fL2', f2, f3, .098, .05, .78, .05); egg('fL3', f3, (.045, .06, .052), 0, .03); cap('fL3', f3, f4, .039, .033, .88, .03)
    TOP, LEG = 1.0, 'moose'
else:
    H = .36; h1, h2, h3, h4, h5 = (.058, .565, -.29), (.075, .44, -.205), (.055, .285, -.375), (.05, .07, -.345), (.05, .012, -.315); f1, f2, f3, f4, f5 = (.06, .47, .235), (.058, .40, .15), (.046, .235, .175), (.043, .065, .165), (.043, .012, .195)
    bone('pelvis', None, (0, .63, -.25)); bone('spine', 'pelvis', (0, .64, -.05)); bone('chest', 'spine', (0, .60, .12)); bone('neck', 'chest', (0, .61, .26)); bone('neck2', 'neck', (0, .75, .345)); bone('head', 'neck2', (0, .895, .41)); bone('tail', 'pelvis', (0, .66, -.40))
    egg('chest', (0, .555, .11), (.098, .148, .205)); egg('spine', (0, .575, -.09), (.108, .128, .24)); egg('pelvis', (0, .60, -.28), (.094, .112, .145), -.1)
    cap('chest', (0, .665, .14), (0, .66, -.1), .045, .04, .8, .05); cap('chest', (0, .50, .24), (0, .455, .08), .066, .055, .85, .04)
    cap('neck', (0, .585, .235), (0, .74, .335), .108, .062, .74, .05); cap('neck2', (0, .74, .335), (0, .88, .405), .062, .05, .84, .03)
    cap('head', (0, .902, .415), (0, .885, .475), .054, .046, .9, .02); cap('head', (0, .885, .475), (0, .838, .575), .043, .025, .84, .02); egg('head', (0, .828, .592), (.021, .021, .024), .4, .012); cap('head', (0, .858, .445), (0, .825, .555), .032, .016, .8, .02); egg('head', (.034, .90, .468), (.016, .017, .021), .4, .012)
    cap('tail', (0, .66, -.40), (0, .63, -.425), .018, .012, .9, .015)
    egg('hL1', (.052, .575, -.275), (.05, .125, .115), .1, .035); cap('hL1', h1, h2, .07, .048, .66, .03); cap('hL2', h2, h3, .045, .0165, .75, .02); egg('hL3', h3, (.0155, .023, .02), 0, .01); cap('hL3', (.055, .318, -.402), (.055, .27, -.382), .0085, .011, 1, .01); cap('hL3', h3, h4, .0145, .0115, .9, .01)
    egg('fL1', (.062, .565, .165), (.036, .135, .075), -.22, .035); cap('fL1', f1, f2, .048, .037, .72, .03); cap('fL2', f2, f3, .034, .0165, .8, .02); egg('fL3', f3, (.016, .021, .018), 0, .01); cap('fL3', f3, f4, .0135, .0115, .9, .01)
    TOP, LEG = .36, 'roe'
for s, up, parent, q in (('h', 'pelvis', 'pelvis', (h1, h2, h3, h4, h5)), ('f', 'chest', 'chest', (f1, f2, f3, f4, f5))):
    par = parent
    for i in range(4): bone(f'{s}L{i+1}', par, q[i]); par = f'{s}L{i+1}'
    u = V(*q[3]); t = V(*q[4]); r = .036 if KIND == 'moose' else .0125; cap(f'{s}L4', u, t + V(0, .03 * H, -.02 * H), r * 1.12, r, .95, r * .6)
    for e in (-1, 1): egg(f'{s}L4', t + V(e * r * .62, r * .55, r * .5), (r * .66, r * 1.25, r * 1.95), .28, r * .22); egg(f'{s}L4', u + V(e * r * .5, -r * .9, -r * 1.35), (r * .32, r * .62, r * .36), .2, r * .3)
MIR = [n for n in J if n[:2] in ('hL', 'fL')]
def field(X, soft=True): # X: (n, 3) with x >= 0. distance to the skin, and to each volume
    D = []
    for b, sh, a, c, u, w, sq, k in P:
        q = X - a
        if sh == 'c':
            d = c - a; e = q * V(1 / sq, 1, 1); d = d * V(1 / sq, 1, 1); t = np.clip((e @ d) / (d @ d), 0, 1); D.append((np.sqrt(((e - t[:, None] * d) ** 2).sum(1)) - (u + (w - u) * t)) * (sq * .5 + .5))
        else:
            s, o = np.sin(u), np.cos(u); y, z = q[:, 1] * o + q[:, 2] * s, -q[:, 1] * s + q[:, 2] * o; e = np.stack([q[:, 0], y, z], 1); k0 = np.sqrt(((e / c) ** 2).sum(1)); k1 = np.sqrt(((e / c ** 2) ** 2).sum(1)); D.append(k0 * (k0 - 1) / np.maximum(k1, 1e-6))
    F = D[0]
    for d, pr in zip(D[1:], P[1:]): k = pr[7]; h = np.clip(.5 + .5 * (d - F) / k, 0, 1); F = d + (F - d) * h - k * h * (1 - h)
    return F, D
NOSE = [((.05, 1.50, 1.815), .024)] if KIND == 'moose' else [((.013, .834, .613), .0055)]; MOUTH = ((0, 1.40, 1.80), (0, 1.47, 1.60), .012) if KIND == 'moose' else ((0, .812, .612), (0, .835, .54), .0035)
def skin(X):
    X = np.abs(X) * V(1, 0, 0) + X * V(0, 1, 1); F, D = field(X)
    for c, r in NOSE: d = r - np.sqrt((((X - V(*c)) * V(1, .8, 1.2)) ** 2).sum(1)); h = np.clip(.5 + .5 * (F + 0 - d * -1) / (r * .6), 0, 1); F = np.maximum(F, d * .8)
    return F, D
def smooth_skin(X): return skin(X)[0]
h = .0125 * H if KIND == 'moose' else .0056; lo, hi = (V(-.02 * H - h, -.012, -1.16), V(.42, 2.02, 1.93)) if KIND == 'moose' else (V(-h * 2, -.006, -.47), V(.15, .99, .645))
n = np.ceil((hi - lo) / h).astype(int); print('grid', n, n.prod()); ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
F = np.empty(n, 'f4')
for i in range(n[0]): g = np.stack(np.meshgrid([ax[0][i]], ax[1], ax[2], indexing='ij'), -1).reshape(-1, 3).astype('f4'); F[i] = smooth_skin(g).reshape(n[1], n[2])
def nets(F, lo, h): # surface nets: one point in every cell the skin runs through
    S = F < 0; c = np.zeros(np.array(F.shape) - 1, 'u1')
    for a in (0, 1):
        for b in (0, 1):
            for d in (0, 1): c += S[a:S.shape[0] - 1 + a, b:S.shape[1] - 1 + b, d:S.shape[2] - 1 + d]
    I = np.argwhere((c > 0) & (c < 8)); idx = -np.ones(c.shape, 'i4'); idx[tuple(I.T)] = np.arange(len(I)); s = np.zeros((len(I), 3)); w = np.zeros(len(I)); C = [(a, b, d) for a in (0, 1) for b in (0, 1) for d in (0, 1)]
    for p in C:
        for ax_ in range(3):
            if p[ax_]: continue
            q = list(p); q[ax_] = 1; f0 = F[tuple((I + p).T)]; f1 = F[tuple((I + q).T)]; m = (f0 < 0) != (f1 < 0); t = np.where(m, f0 / np.where(m, f0 - f1, 1), 0); v = np.array(p, float)[None] + t[:, None] * np.eye(3)[ax_]; s += v * m[:, None]; w += m
    pts = lo + h * (I + s / w[:, None]); Q = []
    for a in range(3):
        b, d = (a + 1) % 3, (a + 2) % 3; s0 = [slice(None)] * 3; s1 = [slice(None)] * 3; s0[a] = slice(0, -1); s1[a] = slice(1, None); E = np.argwhere(S[tuple(s0)] != S[tuple(s1)]); E = E[(E[:, b] > 0) & (E[:, d] > 0) & (E[:, b] < F.shape[b] - 1) & (E[:, d] < F.shape[d] - 1)]; eb, ed = np.eye(3, dtype=int)[b], np.eye(3, dtype=int)[d]; fl = S[tuple(E.T)]
        q = np.stack([idx[tuple((E - eb - ed).T)], idx[tuple((E - ed).T)], idx[tuple(E.T)], idx[tuple((E - eb).T)]], 1); q[~fl] = q[~fl][:, ::-1]; Q.append(q)
    Q = np.concatenate(Q); return pts, Q[(Q >= 0).all(1)]
F2 = np.concatenate([F[:0:-1], F], 0) if False else None
# mirror the field so both halves are one skin
k0 = int(round(-lo[0] / h)); lo0 = lo.copy(); full = np.concatenate([F[k0 + 1:][::-1], F[k0:]], 0); lo0[0] = -(F.shape[0] - 1 - k0) * h + (lo[0] + k0 * h); pts, Q = nets(full, lo0, h); print('skin', len(pts), len(Q))
me = bpy.data.meshes.new('b'); me.from_pydata(pts.tolist(), [], Q.tolist()); ob = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
g = ob.vertex_groups.new(name='fine'); fine = np.where((pts[:, 2] > (1.12 if KIND == 'moose' else .4)), 1., np.where(pts[:, 1] < (.7 if KIND == 'moose' else .3), .7, .35))
for w in (1., .7, .35): g.add(np.where(fine == w)[0].tolist(), w, 'REPLACE')
m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = FACES / (len(Q) * 2); m.use_collapse_triangulate = True; m.vertex_group = 'fine'; m.invert_vertex_group = True; m.vertex_group_factor = 1.0
dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg).to_mesh(); ev.calc_loop_triangles(); p = np.array([v.co[:] for v in ev.vertices], 'f4'); T = np.array([t.vertices[:] for t in ev.loop_triangles], 'i4')
def grad(X, e): g = np.stack([smooth_skin(X + V(*(e * (i == j) for j in range(3)))) - smooth_skin(X - V(*(e * (i == j) for j in range(3)))) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
e = h * .7
for _ in range(2): p = p - grad(p, e) * smooth_skin(p)[:, None] * .9
N = grad(p, e * 1.4).astype('f4'); f = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); flip = (f * N[T].mean(1)).sum(1) < 0; print('faces', len(T), 'flipped', flip.mean());
if flip.mean() > .5: T = T[:, ::-1]
# which bones pull at which skin
names = list(J) + [q.replace('L', 'R', 1) for q in MIR] + ['earL', 'earR']; for_ = {}
def weights(X):
    F, D = skin(X); W = np.zeros((len(X), len(names)), 'f8'); soft = {'moose': .042, 'roe': .015}[KIND]; right = X[:, 0] < 0
    for d, pr in zip(D, P):
        b = pr[0]; w = np.exp(-np.maximum(d - F, 0) / (soft * (1 if b in ('chest', 'spine', 'pelvis', 'neck', 'neck2') else .55 if b[-1] in '12' else .3)))
        if b in MIR: r = names.index(b.replace('L', 'R', 1)); l = names.index(b); W[:, l] = np.where(right, W[:, l], np.maximum(W[:, l], w)); W[:, r] = np.where(right, np.maximum(W[:, r], w), W[:, r])
        else: i = names.index(b); W[:, i] = np.maximum(W[:, i], w)
    W = W ** 1.4; o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w[w < w[:, :1] * .02] = 0; return o.astype('u1'), (w / w.sum(1, keepdims=True)).astype('f4')
JI, JW = weights(p)
ao = np.clip(sum(smooth_skin(p + N * s) / s for s in ((.05, .12, .25) if KIND == 'moose' else (.02, .05, .1))) / 3, 0, 1); ao = .25 + .75 * ao ** .8
mixc = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]; st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
blot = lambda X, s, sd: sum(np.sin(X @ np.random.default_rng(sd + i).normal(0, s, 3) + i * 2.1) for i in range(5)) / 5
def coat(X, NN):
    x, y, z = np.abs(X[:, 0]), X[:, 1], X[:, 2]; n = blot(X, 9 / H, 3) * .5 + blot(X, 26 / H, 9) * .5
    if KIND == 'moose':
        c = np.tile(V(.052, .036, .026), (len(X), 1)); c = mixc(c, V(.105, .076, .052), st(1.55, 1.92, y + n * .1) * (z < 1.1)); c = mixc(c, V(.034, .025, .02), st(1.3, 1.0, y) * .8); leg = st(.98, .70, y + n * .05); c = mixc(c, V(.27, .235, .195), leg * .95); c = mixc(c, V(.15, .125, .10), leg * st(-.2, .2, NN[:, 2]) * .5); c = mixc(c, V(.012, .011, .01), st(.075, .045, y))
        c = mixc(c, V(.085, .066, .052), st(1.25, 1.5, z) * .7); c = mixc(c, V(.125, .105, .09), st(1.62, 1.78, z) * st(1.60, 1.46, y) * .8); c = mixc(c, V(.006, .005, .005), sum(st(.032, .017, np.sqrt(((np.stack([x, y, z], 1) - V(*q)) ** 2).sum(1))) for q, _ in NOSE))
    else:
        c = np.tile(V(.150, .115, .085), (len(X), 1)); c = mixc(c, V(.095, .073, .055), st(.6, .70, y + n * .03) * (z < .3)); c = mixc(c, V(.24, .2, .16), st(.50, .43, y) * (z < .28) * (np.abs(NN[:, 1]) > .3)); c = mixc(c, V(.17, .13, .095), st(.40, .28, y)); rump = st(.10, .075, np.sqrt(((np.stack([x * 1.05, y * .85, z * .8], 1) - V(0, .60 * .85, -.405 * .8)) ** 2).sum(1)) + n * .008); c = mixc(c, V(.80, .77, .72), rump); c = mixc(c, V(.012, .011, .01), st(.026, .016, y)); c = mixc(c, V(.013, .012, .012), st(.585, .60, z)); c = mixc(c, V(.45, .42, .38), st(.565, .58, z) * st(.596, .588, z) * st(.835, .82, y))
    return (c * (1 + n * .28)[:, None]).clip(0, 1)
COL = coat(p, N) * ao[:, None]; US = 2.2 / H ** .75
def uv(X): return np.stack([X[:, 2] * US, (X[:, 1] - np.abs(X[:, 0]) * .8) * US], 1).astype('f4')
parts = {'fur': dict(p=p, n=N, uv=uv(p), c=COL, j=JI, w=JW, i=T)}
def leaf(base, tip, wd, cup, side, bone_, nu=5, nv=9): # an ear: a cupped leaf with an inside
    a, b = V(*base), V(*tip); ax_ = b - a; L = np.linalg.norm(ax_); ax_ /= L; fw = V(side * .25, -.1, 1); fw -= ax_ * (fw @ ax_); fw /= np.linalg.norm(fw); sd = np.cross(ax_, fw); q = []; tx = []; col = []
    for back in (0, 1):
        for i in range(nv):
            t = i / (nv - 1); w = wd * np.sin(np.pi * min(1, .16 + t * .84) ** .85) ** .8 * (1 if t < .98 else .1)
            for k in range(nu): s = k / (nu - 1) * 2 - 1; q.append(a + ax_ * L * t + sd * w * s + fw * (cup * w * (s * s) * (1.2 - t) - (.012 * H if back else 0) * (1 - abs(s)))); tx.append((s * .1, t * .5)); col.append((V(.035, .027, .022) if KIND == 'moose' else V(.09, .07, .055)) if back or abs(s) > .8 else (V(.17, .135, .105) if KIND == 'moose' else V(.32, .28, .24)) * (.35 + .65 * t))
    F_ = []
    for back in (0, 1):
        o = back * nu * nv
        for i in range(nv - 1):
            for k in range(nu - 1): c = o + i * nu + k; f = [(c, c + 1, c + nu), (c + 1, c + nu + 1, c + nu)]; F_ += [t[::-1] if back else t for t in f]
    q = np.array(q, 'f4'); F_ = np.array(F_, 'i4'); nn = np.zeros_like(q); fn = np.cross(q[F_[:, 1]] - q[F_[:, 0]], q[F_[:, 2]] - q[F_[:, 0]])
    for k in range(3): np.add.at(nn, F_[:, k], fn)
    if (fn[:len(F_) // 2] @ fw).mean() < 0: F_ = F_[:, ::-1]; nn = -nn
    nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); j = np.zeros((len(q), 4), 'u1'); j[:, 0] = names.index(bone_); w = np.zeros((len(q), 4), 'f4'); w[:, 0] = 1; return dict(p=q, n=nn, uv=np.array(tx, 'f4'), c=np.array(col, 'f4'), j=j, w=w, i=F_)
for s in (1, -1):
    e0, e1, wd = ((.085, 1.865, 1.165), (.255, 2.045, 1.10), .062) if KIND == 'moose' else ((.036, .935, .405), (.088, 1.062, .385), .031)
    bn = 'earL' if s > 0 else 'earR'; J[bn] = ('head', V(e0[0] * s, *e0[1:])); parts['ear' + bn[-1]] = leaf((e0[0] * s, *e0[1:]), (e1[0] * s, *e1[1:]), wd, .55, s, bn)
for q in MIR: a, b = J[q]; J[q.replace('L', 'R', 1)] = (a.replace('L', 'R', 1) if a in MIR else a, b * V(-1, 1, 1))
def lone(p_, T_, col, b, uvs=3): j = np.zeros((len(p_), 4), 'u1'); j[:, 0] = names.index(b); w = np.zeros((len(p_), 4), 'f4'); w[:, 0] = 1; return dict(p=p_, uv=(p_[:, [2, 1]] * uvs).astype('f4'), c=col, j=j, w=w, i=T_)
# antlers. A young bull: a short beam, a narrow shovel, a handful of points. The roebuck has two rough spikes
if KIND == 'moose':
    K = [('c', V(.06, 1.875, 1.20), V(.17, 1.90, 1.17), .034, .027, 1), ('c', V(.17, 1.90, 1.17), V(.33, 1.93, 1.15), .027, .029, 1), ('c', V(.33, 1.93, 1.15), V(.50, 2.05, 1.06), .036, .055, 1), ('p', V(.50, 2.06, 1.05), V(.165, .115, .02), 0, 0, 1)]
    for a, b in (((.31, 1.93, 1.16), (.35, 1.99, 1.38)), ((.40, 1.98, 1.15), (.50, 2.08, 1.34)), ((.56, 2.02, 1.10), (.72, 2.13, 1.19)), ((.60, 2.08, 1.05), (.77, 2.24, 1.06)), ((.57, 2.13, 1.00), (.70, 2.33, .95)), ((.48, 2.14, .98), (.53, 2.34, .87)), ((.39, 2.08, 1.0), (.38, 2.25, .86))): a, b = V(*a), V(*b); m_ = a + (b - a) * .55 + V(0, -.012, 0); K += [('c', a, m_, .027, .019, 1), ('c', m_, b, .019, .006, 1)]
    ku, kh, klo, khi = .03, .0095, V(.0, 1.82, .82), V(.80, 2.38, 1.42)
    e1_ = V(.75, .60, -.28); e1_ /= np.linalg.norm(e1_); e3_ = V(-.42, .72, .42); e3_ -= e1_ * (e3_ @ e1_); e3_ /= np.linalg.norm(e3_); e2_ = np.cross(e3_, e1_)
else:
    K = [('c', V(.02, .94, .43), V(.032, 1.02, .425), .011, .0085, 1), ('c', V(.032, 1.02, .425), V(.045, 1.115, .40), .0085, .003, 1), ('c', V(.032, 1.03, .425), V(.036, 1.075, .465), .006, .002, 1), ('c', V(.041, 1.075, .41), V(.047, 1.11, .375), .005, .002, 1)]; ku, kh, klo, khi = .006, .0042, V(0, .92, .34), V(.07, 1.13, .49)
def horn(X):
    X = np.abs(X) * V(1, 0, 0) + X * V(0, 1, 1); F = np.full(len(X), 9.)
    for k_, a, b, u, w, _ in K:
        if k_ == 'c': q, d = X - a, b - a; t = np.clip(q @ d / (d @ d), 0, 1); D_ = np.sqrt(((q - t[:, None] * d) ** 2).sum(1)) - (u + (w - u) * t)
        else: q = X - a; q = np.stack([q @ e1_, q @ e2_, q @ e3_ + ((q @ e1_) ** 2 + (q @ e2_) ** 2) * -1.1], 1); k0 = np.sqrt(((q / b) ** 2).sum(1)); D_ = k0 * (k0 - 1) / np.maximum(np.sqrt(((q / b ** 2) ** 2).sum(1)), 1e-6)
        h_ = np.clip(.5 + .5 * (D_ - F) / ku, 0, 1); F = D_ + (F - D_) * h_ - ku * h_ * (1 - h_)
    return F + blot(X, 60 / H, 4) * .0022 * H
nn_ = np.ceil((khi - klo) / kh).astype(int) + 1; G = np.stack(np.meshgrid(*[klo[i] + kh * np.arange(nn_[i]) for i in range(3)], indexing='ij'), -1).reshape(-1, 3).astype('f4'); HF = horn(G).reshape(nn_).astype('f4'); HF[0] = .01; hp, hq = nets(HF, klo, kh); hq = np.concatenate([hq[:, [0, 1, 2]], hq[:, [0, 2, 3]]])
m2 = bpy.data.meshes.new('h'); m2.from_pydata(hp.tolist(), [], hq.tolist()); o2 = bpy.data.objects.new('h', m2); bpy.context.scene.collection.objects.link(o2); d2 = o2.modifiers.new('d', 'DECIMATE'); d2.ratio = min(1, (1500 if KIND == 'moose' else 260) / len(hq)); ev = o2.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ev.calc_loop_triangles(); hp = np.array([v.co[:] for v in ev.vertices], 'f4'); hq = np.array([t.vertices[:] for t in ev.loop_triangles], 'i4')
hn = np.stack([horn(hp + V(*(kh * .7 * (i == j) for j in range(3)))) - horn(hp - V(*(kh * .7 * (i == j) for j in range(3)))) for i in range(3)], 1); hn /= np.maximum(np.linalg.norm(hn, axis=1, keepdims=True), 1e-9); fn = np.cross(hp[hq[:, 1]] - hp[hq[:, 0]], hp[hq[:, 2]] - hp[hq[:, 0]]); hq = hq[:, ::-1] if (fn * hn[hq].mean(1)).sum() < 0 else hq
tipk = st(.33, .75, hp[:, 0]) if KIND == 'moose' else st(1.02, 1.11, hp[:, 1]); hc = mixc(np.tile(V(.13, .092, .06), (len(hp), 1)), V(.42, .34, .25), tipk * .8 + blot(hp, 40 / H, 7) * .3) * (1 + blot(hp, 70 / H, 8) * .3)[:, None]
for s in (1, -1): q = lone(hp * V(s, 1, 1), hq if s > 0 else hq[:, ::-1], hc.astype('f4'), 'head'); q['n'] = (hn * V(s, 1, 1)).astype('f4'); parts['horn' + ('L' if s > 0 else 'R')] = q
# eyes
ec, er = ((.094, 1.772, 1.352), .0225) if KIND == 'moose' else ((.0385, .8975, .470), .0125); ths = np.linspace(0, np.pi, 9); phs = np.linspace(0, 2 * np.pi, 13)[:-1]; sp = np.array([(np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)) for a in ths for b in phs], 'f4'); si = np.array([t for i in range(8) for k in range(12) for t in ((i * 12 + k, i * 12 + (k + 1) % 12, i * 12 + 12 + k), (i * 12 + (k + 1) % 12, i * 12 + 12 + (k + 1) % 12, i * 12 + 12 + k))], 'i4')
for s in (1, -1): q = lone((sp * er + V(ec[0] * s, *ec[1:])).astype('f4'), si, np.full((len(sp), 3), .02, 'f4'), 'head'); q['n'] = sp; fn = np.cross(q['p'][si[:, 1]] - q['p'][si[:, 0]], q['p'][si[:, 2]] - q['p'][si[:, 0]]); q['i'] = si[:, ::-1] if (fn * sp[si].mean(1)).sum() < 0 else si; parts['eye' + ('L' if s > 0 else 'R')] = q
# loose hair along the edges: mane, hump, bell, belly, the backs of the thighs
fn = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); ar = np.linalg.norm(fn, axis=1); cen = p[T].mean(1); cn = N[T].mean(1); y, z = cen[:, 1], cen[:, 2]
if KIND == 'moose': want = ar * (st(.5, .95, cn[:, 1]) * (z < 1.1) * (1 + 3 * st(.1, .5, z)) + st(-.3, -.8, cn[:, 1]) * (y > .85) * (z < .6) * .9 + ((z > .85) & (z < 1.3) & (y < 1.62)) * 2.2 + ((z < -.8) & (y > .9)) * 1.1 + ((y > .8) & (y < 1.7)) * .35); ln = lambda: .055 + .05 * st(.1, .6, z[f_]) * (cn[f_, 1] > .3) + .07 * ((y[f_] < 1.42) & (z[f_] > 1.0)); NH = 620
else: want = ar * (st(.4, .9, cn[:, 1]) + st(-.3, -.8, cn[:, 1]) * (y > .4) + ((z < -.33) & (y > .5)) * 5 + .3) * (y > .38) * (z < .42); ln = lambda: .02 + .018 * ((z[f_] < -.33) & (y[f_] > .5)); NH = 380
f_ = R.choice(len(T), NH, p=want / want.sum()); L = ln() * R.uniform(.7, 1.3, NH); b = R.dirichlet((1, 1, 1), NH); q0 = (p[T[f_]] * b[:, :, None]).sum(1); n0 = (N[T[f_]] * b[:, :, None]).sum(1); n0 /= np.linalg.norm(n0, axis=1, keepdims=True); fl = V(0, -.55, -1) + R.normal(0, .22, (NH, 3)); fl = fl - n0 * (fl * n0).sum(1, keepdims=True); fl /= np.linalg.norm(fl, axis=1, keepdims=True); up = fl * .86 + n0 * R.uniform(.25, .6, NH)[:, None]; up /= np.linalg.norm(up, axis=1, keepdims=True); sd = np.cross(fl, n0) * .72 + n0 * R.uniform(-.5, .5, NH)[:, None]; W_ = L * .55
Q0 = q0 - n0 * .006 * H - up * (L * .12)[:, None]; hv = np.stack([Q0 - sd * W_[:, None], Q0 + sd * W_[:, None], Q0 + sd * W_[:, None] * .8 + (up * L[:, None]), Q0 - sd * W_[:, None] * .8 + (up * L[:, None])], 1).reshape(-1, 3).astype('f4'); u0 = R.integers(0, 4, NH) / 4; tu = np.stack([np.stack([u0, np.ones(NH)], 1), np.stack([u0 + .25, np.ones(NH)], 1), np.stack([u0 + .25, np.zeros(NH)], 1), np.stack([u0, np.zeros(NH)], 1)], 1).reshape(-1, 2).astype('f4')
cc = coat(q0.astype('f4'), n0) * np.clip(sum(smooth_skin((q0 + n0 * s).astype('f4')) / s for s in ((.12, .25) if KIND == 'moose' else (.05, .1))) / 2, .3, 1)[:, None]; hc = np.repeat(cc, 4, 0); hc[0::4] *= .8; hc[1::4] *= .8; hc[2::4] *= 1.45; hc[3::4] *= 1.45; ji, jw = weights(q0.astype('f4')); o4 = np.arange(NH)[:, None] * 4; parts['hair'] = dict(p=hv, n=np.repeat(n0, 4, 0).astype('f4'), uv=tu, c=hc.clip(0, 1), j=np.repeat(ji, 4, 0), w=np.repeat(jw, 4, 0), i=np.concatenate([o4 + V(0, 1, 2), o4 + V(0, 2, 3)]).astype('i4'))
js = dict(kind=KIND, bones=[[n_, J[n_][0], [round(float(v), 4) for v in J[n_][1]]] for n_ in sorted(J, key=lambda q: (0 if q in ('pelvis',) else 1))], parts={}); order = [n_[0] for n_ in js['bones']]; remap = np.array([order.index(q) for q in names], 'u1')
blob = b''
for k_, q in parts.items():
    d = {}
    for f_n, t in (('p', 'f4'), ('n', 'f4'), ('uv', 'f4'), ('c', 'f4'), ('j', 'u1'), ('w', 'f4'), ('i', 'u4')): a = remap[q['j']] if f_n == 'j' else q[f_n]; a = np.ascontiguousarray(a).astype(t); d[f_n] = [len(blob), a.size, a.shape[1]]; blob += a.tobytes(); blob += b'\0' * (-len(blob) % 4)
    js['parts'][k_] = d; print(k_, len(q['p']), 'points', len(q['i']), 'triangles')
open(f'{OUT}/{KIND}.bin', 'wb').write(blob); json.dump(js, open(f'{OUT}/{KIND}.json', 'w')); print('bones', order)
