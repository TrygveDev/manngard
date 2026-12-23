# Paints the cloth of the first team: vest, tent, sleeping bag, mittens, school bag, and a general layer of grime. usage: python textures.py <fabric folder> <out folder>
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import gaussian_filter as G
A, O = sys.argv[1:3]; os.makedirs(O, exist_ok=True); rs = np.random.RandomState(5)
def fab(n, w, h, k): # the scan as light and dark only, tiled k times
    a = np.asarray(Image.open(f'{A}/{n}_diff.jpg').convert('L'), np.float32); a = a / a.mean(); im = Image.fromarray(np.clip(a * 110, 0, 255).astype('uint8')).resize((max(8, w // k),) * 2, Image.LANCZOS); t = np.asarray(im, np.float32) / 110; return np.tile(t, (h // t.shape[0] + 1, w // t.shape[1] + 1))[:h, :w]
def cloud(w, h, s, wrap='wrap'): a = G(rs.randn(h, w).astype(np.float32), s, mode=wrap); return (a - a.min()) / (a.max() - a.min())
def fbm(w, h, s=90): return sum(cloud(w, h, s / 2 ** i) / 2 ** i for i in range(5)) / 1.94
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def save(c, n): Image.fromarray(np.clip(c * 255, 0, 255).astype('uint8')).save(f'{O}/{n}.png'); print(n, c.shape)
def soil(c, k, m, col=(.13, .1, .07)): m = np.clip(m * k, 0, 1)[..., None]; return c * (1 - m) + np.array(col) * m
def font(px):
    f = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'dl/barlow-condensed-700.woff'); return ImageFont.truetype(f, px)
# ---- the vest: the back on the left half, the two front halves on the right. 853 px a metre across, 1365 up
W = H = 1024; Y, X = np.mgrid[0:H, 0:W]; z = (1 - Y / H - .03) * .75; u = X / W; xb = (u - .25) * 1.2; xf = (u - .75) * 1.2; x = np.where(u < .5, xb, xf); c = np.ones((H, W, 3), np.float32) * np.array((.80, .93, .07)); c *= (.55 + .45 * fab('knitted_fleece', W, H, 5))[..., None]
strip = np.maximum.reduce([ss(.0265, .0245, abs(z - .115)), ss(.0265, .0245, abs(z - .275)), ss(.0265, .0245, abs(abs(x) - .145)) * (z > .275)]); bead = .80 + .05 * ((X // 3 + Y // 5) % 2); c = c * (1 - strip[..., None]) + (np.array((.80, .82, .84)) * bead[..., None]) * strip[..., None]
im = Image.new('L', (W, H)); d = ImageDraw.Draw(im); f = font(86); tw = d.textlength('TEAM 1', font=f); t = Image.new('L', (int(tw) + 8, 110)); ImageDraw.Draw(t).text((4, 4), 'TEAM 1', font=f, fill=255); t = t.resize((int(.222 * 853), int(.125 * 1365))); im.paste(t, (int(.25 * W - t.width / 2), int((1 - .03 - .435 / .75) * H))); ink = np.asarray(im, np.float32) / 255 * (.55 + .45 * ss(.25, .5, fbm(W, H, 20))); c = c * (1 - ink[..., None] * .93) + .03 * ink[..., None]
edge = np.maximum(ss(.010, .006, abs(xf)) * (u > .5), 0); c *= (1 - .55 * edge)[..., None]; m = fbm(W, H); c = soil(c, .8, ss(.5, .8, m) * .8 + ss(.12, 0, z) * .55); c *= (.72 + .28 * ss(.3, .6, fbm(W, H, 40)))[..., None]; save(c, 'vest')
# ---- the tent: across is hem to hem, up is along the ridge
W, H = 1024, 1024; Y, X = np.mgrid[0:H, 0:W]; s = X / W; hem = np.minimum(s, 1 - s); c = np.ones((H, W, 3), np.float32) * np.array((.60, .25, .07)); rip = 1 - .14 * (((X % 14) < 2) | ((Y % 14) < 2)); c *= (rip * (.82 + .18 * fab('terlenka', W, H, 4)))[..., None]; c *= (1 - .45 * np.maximum.reduce([ss(.006, .002, abs(s - q)) for q in (.02, .5, .98)] + [ss(.005, .002, abs(Y / H - q)) for q in (.02, .33, .66, .98)]))[..., None]
c = soil(c, 1, ss(.2, 0, hem) * (.35 + .65 * ss(.3, .7, fbm(W, H, 40))) * .92); c = soil(c, .85, ss(.52, .8, fbm(W, H, 60)), (.10, .11, .05)); run = np.repeat(fbm(W, 8, 8)[:1], H, 0) * ss(.3, .5, fbm(W, H, 120)); c *= (1 - .3 * run)[..., None]; c *= (.6 + .4 * ss(.2, .6, fbm(W, H, 30)))[..., None]; save(c, 'tent')
# ---- the sleeping bag. up is along it
W, H = 512, 1024; Y, X = np.mgrid[0:H, 0:W]; c = np.ones((H, W, 3), np.float32) * np.array((.10, .17, .30)); c *= (.7 + .3 * fab('crepe_satin', W, H, 3))[..., None]; b = (Y / H * 1.9 / .13) % 1; c *= (1 - .5 * ss(.06, .02, np.minimum(b, 1 - b)))[..., None]; c = soil(c, .9, ss(.5, .78, fbm(W, H, 50))); c *= (.55 + .45 * ss(.25, .65, fbm(W, H, 36)))[..., None]; save(c, 'bag')
c = np.ones((256, 256, 3), np.float32) * np.array((.36, .23, .13)); c *= (.7 + .3 * fab('polar_fleece', 256, 256, 1))[..., None]; c = soil(c, .8, ss(.45, .8, fbm(256, 256, 30))); save(c, 'lining')
# ---- the mittens somebody knitted for him: red, with a band of white
W = H = 512; Y, X = np.mgrid[0:H, 0:W]; g = 8; i, j = X // g, Y // g; red, white = np.array((.50, .045, .04)), np.array((.72, .69, .60)); r = j % 32; star = ((abs((i % 8) - 3.5) + abs(r - 15.5)) % 4 < 1.6) & (r > 10) & (r < 21); line = (r == 8) | (r == 23) | ((r == 6) & (i % 2 == 0)) | ((r == 25) & (i % 2 == 0)); pat = (star | line)[..., None]; c = np.where(pat, white, red); px, py = (X % g) / g - .5, (Y % g) / g - .5; v = abs(px) * 1.1 + py; st = np.exp(-((((v + .5) % 1) - .5) / .33) ** 2) * (1 - .6 * ss(.36, .5, abs(px))); c = c * (.35 + .75 * st)[..., None]; c = soil(c, .75, ss(.5, .8, fbm(W, H, 50))); save(c, 'wool'); h = st * 1.6; nx, ny = np.gradient(h, axis=1), np.gradient(h, axis=0); n = np.dstack([-nx * 2.4, ny * 2.4, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); save(n * .5 + .5, 'wool_nor')
# ---- the school bag
W = H = 512; c = np.ones((H, W, 3), np.float32) * np.array((.07, .20, .27)); c *= (.55 + .45 * fab('terlenka', W, H, 2))[..., None]; Y, X = np.mgrid[0:H, 0:W]; c *= (1 - .18 * (((X + Y) % 6) < 2))[..., None]; c = soil(c, .95, ss(.42, .75, fbm(W, H, 60))); c *= (.6 + .4 * ss(.25, .6, fbm(W, H, 24)))[..., None]; save(c, 'pack')
# ---- grime for everything of plastic and steel: tinted in the game
g = .62 + .38 * ss(.2, .6, fbm(512, 512, 40)); g *= .8 + .2 * fbm(512, 512, 6); L = Image.new('L', (512, 512)); d = ImageDraw.Draw(L)
for k in range(150): a = rs.rand() * 6.28; p = rs.rand(2) * 512; l = rs.rand() ** 3 * 120 + 6; d.line([tuple(p), (p[0] + np.cos(a) * l, p[1] + np.sin(a) * l)], fill=int(40 + rs.rand() * 120), width=1)
g = g * (1 + .5 * np.asarray(L.filter(ImageFilter.GaussianBlur(.6)), np.float32) / 255); c = soil(np.dstack([g] * 3), .8, ss(.55, .85, fbm(512, 512, 50)), (.2, .15, .1)); save(c, 'grime')
