# Short wet hair that repeats, and locks of longer hair with see-through edges. usage: python beasts-hair.py <out folder>
import sys, numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter, map_coordinates
O = sys.argv[1]; R = np.random.default_rng(11); n = 512; yy, xx = np.mgrid[0:n, 0:n].astype(float)
def tile(a, s): return gaussian_filter(a, s, mode='wrap')
bend = tile(R.standard_normal((n, n)), 46); bend = bend / bend.std() * .16 + .42     # which way it lies: back, and a little down
def comb(a, L): # smear the noise along the hairs
    o = np.zeros_like(a); x, y = xx.copy(), yy.copy(); s = 0
    for k in range(L): w = np.sin(np.pi * (k + .5) / L); o += w * map_coordinates(a, [y, x], order=1, mode='grid-wrap'); s += w; b = map_coordinates(bend, [y, x], order=1, mode='grid-wrap'); x = x - np.cos(b); y = y + np.sin(b)
    return o / s
fine = comb(R.standard_normal((n, n)), 30); mid = comb(tile(R.standard_normal((n, n)), 1.6), 46); lock = comb(tile(R.standard_normal((n, n)), 5), 70); z = lambda a: (a - a.mean()) / a.std()
h = z(fine) * .36 + z(mid) * .42 + z(lock) * .5; h = tile(h, .5); gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5; k = 1.15; N = np.stack([-gx * k, gy * k, np.ones_like(h)], -1); N /= np.linalg.norm(N, axis=2, keepdims=True); Image.fromarray(((N * .5 + .5) * 255).astype('u1')).save(O + '/fur_n.png')
c = np.clip(.62 + .17 * z(h) + .05 * z(tile(R.standard_normal((n, n)), 30)), .14, 1); Image.fromarray((np.stack([c * 255, c ** 1.03 * 250, c ** 1.06 * 243], -1)).astype('u1')).save(O + '/fur_d.png')
W, H = 512, 256; A = np.zeros((H, W)); L = np.zeros((H, W)); Y, X = np.mgrid[0:H, 0:W].astype(float); t = 1 - Y / H # t: 0 at the root, 1 at the tip
for q in range(4):
    for i in range(46): r0 = R.normal(0, .17); c0 = R.normal(0, .06); ln = R.uniform(.5, .98) * (1 - abs(r0) * .9); cx = (q + .5 + np.clip(r0, -.36, .36) * (1 - t * .35) + c0 * t * t * 2.2 + .015 * np.sin(t * 9 + i)) * 128; w = 2.1 * np.clip(1 - t / ln, 0, 1) ** .55; a = np.clip(w - np.abs(X - cx) + .35, 0, 1) * (t < ln); v = R.uniform(.5, 1); L = np.where(a > .3, v, L); A = np.maximum(A, a)
L = np.where(A > 0, L, .7); L = np.where(gaussian_filter(A, 2) > 0, L, .7); Image.fromarray(np.dstack([L * 255, L * 250, L * 243, A * 255]).astype('u1')).save(O + '/hair.png'); print('ok', A.mean())
