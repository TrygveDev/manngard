# Everything the forest does by itself, for forest.js. usage: python wood.py <out>
# The third number of each clip in forest.json is its loudness, measured in the game afterwards. A new run leaves those out, and brings back a first gust that is too quiet to use.
import sys, json; from kit import *
SRC = os.environ.get('RAW', HERE + '/raw') + '/'; Q = np.random.default_rng(5)
def snd(i): 
    for d in ['raw/snd/', 'sc-raw/']:
        if os.path.exists(SRC + d + i + '.mp3'): return raw(SRC + d + i + '.mp3').mean(1)
wm = lambda n: raw(HERE + f'/wm/{n}.mp3').mean(1)
nz = lambda x, p=.8: x * p / (np.abs(x).max() + 1e-9)
def E(x, *p): return x * env(len(x), *p)[:, 0]
def sp(x, r): return speed(np.stack([x, x], 1).astype(np.float32), r)[:, 0]
def mix(*xs):
    o = np.zeros(max(int(t * SR) + len(x) for x, t, g in xs))
    for x, t, g in xs: i = int(t * SR); o[i:i + len(x)] += x * g
    return o
def far(x, wet=.8, tail=1.6, dull=1100): # trunks and distance: no clean first arrival, and the end hangs in the air
    n = int(tail * SR); t = np.arange(n) / SR; h = lp(Q.standard_normal(n) * np.exp(-t * 4.2 / tail) * np.minimum(1, t / .03), dull); h /= np.sqrt((h ** 2).sum()); N = len(x) + n; y = np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(h, N), N); return np.pad(lp(x, dull * 1.6), (0, n)) * (1 - wet * .6) + y * wet
def best(x, L, n, gap=1.0, hi=True): # the n liveliest stretches of L seconds
    w = SR // 50; e = np.sqrt(np.add.reduceat(x[:len(x) // w * w] ** 2, np.arange(0, len(x) // w * w, w)) / w); k = int(L * 50); c = np.convolve(e, np.ones(k) / k, 'valid'); o = []
    for i in np.argsort(-c):
        if all(abs(i - j) > (L + gap) * 50 for j in o): o.append(i)
        if len(o) == n: break
    return [x[i * w:i * w + int(L * SR)].copy() for i in o]
C = {}
def add(n, x, p=.8, a=.01, b=.12): x = hp(x, 45); x = E(nz(x, p), (0, 0), (a, 1), (len(x) / SR - b, 1), (len(x) / SR, 0)); C.setdefault(n, []).append(x)
leaf, brush, grass, dry, tw, sn1, sn2 = snd('2889'), snd('1024'), snd('1253'), snd('0137'), snd('1301'), snd('1299'), snd('1300'); thump = snd('0516')
twigs = best(tw, .32, 8, .2); snaps = best(sn1, .5, 4, .15) + [sn2[:int(.6 * SR)]]
# bushes: something pushes through, stops, and pushes once more
B = best(brush, 1.1, 8, .3); G = best(grass, 1.0, 5, .3); V = best(leaf, .9, 8, .4)
for i in range(6):
    a, b, g = B[i % 8], V[(i * 3) % 8], G[i % 5]; t2 = [1.0, .75, 1.5, 0, 1.15, .9][i]
    y = [(E(nz(a), (0, 0), (.12, 1), (.6, .8), (1.1, 0)), 0, .8), (E(nz(b), (0, 0), (.2, 1), (.9, 0)), .1, .5), (nz(twigs[i]), .25 + .08 * i, .55)]
    if t2: y += [(E(nz(B[(i + 3) % 8]), (0, 0), (.08, 1), (.5, .6), (1.1, 0)), t2, .55), (nz(twigs[(i + 4) % 8]), t2 + .2, .35), (E(nz(g), (0, 0), (.1, 1), (1, 0)), t2 + .1, .35)]
    add('bush', hp(mix(*y), 160), .8)
for i in range(6): add('twig', hp(sp(nz(twigs[i]), [1, .85, 1.1, .75, .95, 1.2][i]), 200), .75, .003, .08)
# a branch lets go: the crack, the way down, the floor
for i, (r, d) in enumerate([(.9, 1.1), (.72, 1.5), (1.05, .8)]):
    y = [(sp(nz(snaps[i]), r), 0, 1), (sp(nz(snaps[(i + 1) % 5]), r * .8), .16, .5)]
    for k in range(6): u = (k + 1) / 7; y.append((E(nz(B[(i + k) % 8]), (0, 0), (.02, 1), (.25, .3), (.5, 0)), .25 + d * u ** .7, .22 + .3 * u)); y.append((nz(twigs[(i * 2 + k) % 8]), .3 + d * u ** .7, .3))
    y += [(nz(lp(sp(thump[int(.35 * SR):int(1.2 * SR)], .7), 260)), .3 + d, 1.1), (E(nz(V[i]), (0, 0), (.02, 1), (.5, 0)), .3 + d, .7), (nz(twigs[i]), .62 + d, .25)]; add('branch', mix(*y), .85, .003)
# something small gets up and runs. Light feet, faster than any person
fe = [E(x, (0, 0), (.004, 1), (.09, 0))[:int(.1 * SR)] for x in best(dry, .1, 14, .12)]
for i, (n, dt) in enumerate([(19, .105), (15, .125), (24, .092), (12, .14)]):
    t = .12; y = [(E(nz(B[i]), (0, 0), (.05, 1), (.4, 0)), 0, .6)]
    for k in range(n): y.append((nz(fe[Q.integers(14)]), t, (.75 if k % 4 < 2 else .5) * (1 - .6 * k / n) * Q.uniform(.7, 1))); t += dt * (1 if k % 4 != 1 else 1.5) * Q.uniform(.85, 1.15)
    if i % 2: y.append((nz(twigs[i]), .5, .5))
    add('flee', hp(mix(*y), 190), .75)
for i in range(3): # a mouse, or the thing you decide is a mouse
    t = 0; y = []
    for k in range(9 + 3 * i): y.append((hp(nz(fe[Q.integers(14)]), 1400), t, Q.uniform(.3, 1))); t += Q.uniform(.045, .09) * (3.2 if k in (3, 8) else 1)
    add('mouse', mix(*y), .6)
cl = snd('1104') # a big bird leaves its branch
for i, (f, n) in enumerate([(7.5, 13), (6, 11), (8.5, 17)]):
    y = [(E(nz(B[i + 2]), (0, 0), (.03, 1), (.35, 0)), 0, .45)]; t = .08
    for k in range(n): L = int(.75 / f * SR); w = lp(hp(cl[int((.28 + .02 * k) * SR):][:L] * 3 + Q.standard_normal(L) * .03, 120), 1500) * np.hanning(L) ** .8; y.append((nz(w), t, (.35 + .65 * min(1, k / 3)) * (1 - .75 * k / n))); t += 1 / f * (1 - .012 * k)
    add('flap', mix(*y), .75)
for i in range(3): # a cone, dropped from high up
    y = [(hp(nz(twigs[(i + j) % 8])[:int(.12 * SR)], 500) * 1, .0 + j * .17 + i * .03 * j, .35 + .1 * j) for j in range(2 + i % 2)]; e = max(q[1] for q in y) + .26; y += [(nz(lp(fe[i], 1500)), e, 1), (nz(fe[i + 4]), e + .11, .3)]; add('cone', mix(*y), .7, .002)
dr = snd('0555')
for i in range(8): # one heavy drop on a leaf
    L = int(.09 * SR); t = np.arange(L) / SR; f0 = Q.uniform(420, 1150); d = np.sin(6.283 * np.cumsum(f0 * (1 + .5 * np.exp(-t * 60))) / SR) * np.exp(-t * Q.uniform(45, 90)); tick = hp(Q.standard_normal(L), 1800) * np.exp(-t * 420); add('drop', mix((nz(d), 0, .5), (nz(tick), 0, .8), (nz(lp(fe[i], 3000)), .003, .5)), .6, .001, .02)
door, gate = snd('0306'), snd('0683') # trunks that lean on each other
for a, b, r, f in [(5.05, 5.95, .55, 1900), (3.6, 4.3, .4, 1300), (1.0, 2.3, .5, 1500), (.0, .62, .38, 1700), (5.2, 6.1, .33, 1100)]: y = hp(lp(sp(door[int(a * SR):int(b * SR)], r), f), 160); add('trunk', far(E(y, (0, 0), (.25, .7), (len(y) / SR * .7, 1), (len(y) / SR, 0)), .45, .8, 1500), .75, .05, .3)
ln = wm('loon'); LN = best(hp(ln, 500), 4.2, 3, 4)
for i, x in enumerate(LN): add('loon', far(E(lp(sp(x, .94), 2600), (0, 0), (.3, 1), (3.6, 1), (4.4, 0)), .75, 2.2, 1500), .7, .2, .5)
rv = wm('raven'); add('raven', far(hp(rv[int(4.4 * SR):int(6.9 * SR)], 350), .6, 1.6, 1900), .7, .02, .4); add('raven', far(sp(hp(rv[int(6.9 * SR):int(8.5 * SR)], 350), .88), .6, 1.6, 1700), .7, .02, .4)
cr = wm('crane1'); add('crane', far(hp(cr[int(3.4 * SR):int(8.8 * SR)], 400), .85, 2.4, 1300), .7, .3, .6); add('crane', far(sp(hp(cr[int(11.2 * SR):int(16.5 * SR)], 400), .9), .85, 2.4, 1200), .7, .3, .6)
gr = wm('grouse'); g = lp(sp(gr[int(1.2 * SR):int(10.9 * SR)], 1.25), 420); g = np.tanh(nz(g, 2.2)); add('drum', far(E(lp(g, 700), (0, .5), (5, .9), (7.4, 1), (7.75, .6)), .4, 1.1, 500), .8, .05, .4) # a grouse, beating the air. Nobody believes that the first time
k1, k2 = snd('0374'), snd('0095') # one knock. Never three: three is him
for x, r in [(best(k1, .4, 3, .1)[0], .7), (best(k1, .4, 3, .1)[1], .6), (best(k2, .4, 3, .1)[0], .72)]: add('knock1', far(sp(nz(x), r), .55, 1.3, 1300), .8, .003, .3)
def voice(f0, vow, T, breath=.05): # a throat: pulses through a mouth. f0 and vowel are (second, value) lines
    n = int(T * SR); t = np.arange(n) / SR; f = np.interp(t, *zip(*f0)) * (1 + .012 * np.sin(6.283 * 5.1 * t) * np.minimum(1, t / .5) + .006 * lp(Q.standard_normal(n), 9) * 30); ph = np.cumsum(f) / SR % 1; s = np.where(ph < .6, np.sin(np.pi * ph / .6) ** 2, 0); s = np.diff(s, prepend=0) * 30 + Q.standard_normal(n) * breath; o = np.zeros(n); W = 2048; h = 512; w = np.hanning(W); s = np.pad(s, (0, W)); o = np.pad(o, (0, W)); fr = np.fft.rfftfreq(W, 1 / SR)
    for i in range(0, n, h): F = [np.interp(i / SR, [v[0] for v in vow], [v[1][j] for v in vow]) for j in range(3)]; H = sum(a / (1 + ((fr - c) / b) ** 2) for c, b, a in zip(F, [70, 95, 140], [1, .55, .22])); o[i:i + W] += np.fft.irfft(np.fft.rfft(s[i:i + W] * w) * H) * w
    return o[:n]
U, O, A, I_, M = (320, 800, 2300), (430, 820, 2400), (720, 1150, 2500), (300, 2100, 2900), (260, 1000, 2200)
# someone calling, much too far away to hear what
for f0, vow, T in [([(0, 150), (.25, 215), (1.1, 205), (1.35, 160), (2.1, 145)], [(0, U), (.3, A), (1.1, A), (1.4, U), (2.1, U)], 2.1), ([(0, 250), (.3, 380), (.9, 360), (1.0, 300), (1.9, 270)], [(0, I_), (.45, I_), (.9, A), (1.9, A)], 1.9), ([(0, 170), (.2, 240), (.7, 235), (.75, 175), (1.7, 160)], [(0, A), (.6, A), (.85, O), (1.7, U)], 1.7)]: add('someone', far(E(voice(f0, vow, T), (0, 0), (.12, 1), (T * .7, .85), (T, 0)), .85, 2.4, 1150), .75, .05, .6)
# a child, humming. It is the tune from the score
t, y = 0, []
for m, l in [(71, 1), (67, 1), (64, 1), (66, 2), (59, 1), (64, 1), (67, 1), (66, 2.6)]: d = l * .62; f = 440 * 2 ** ((m - 69) / 12); y.append((E(voice([(0, f * .97), (.09, f), (d, f * .992)], [(0, M), (d, M)], d + .12, .03), (0, 0), (.07, 1), (d * .8, .8), (d + .12, 0)), t, 1)); t += d
hum = mix(*y); add('hum', far(lp(hum, 1500), .6, 1.9, 1000), .7, .05, .6); add('hum', far(lp(hum[:int(3.2 * SR)], 1300), .65, 1.9, 900), .7, .05, .6)
def bell(f, d=.5): t = np.arange(int(d * SR)) / SR; return sum(a * np.sin(6.283 * f * r * t + r) * np.exp(-t * k) for r, a, k in [(1, 1, 9), (1.48, .7, 12), (2.09, .5, 15), (2.71, .35, 22), (3.6, .2, 30)]) * np.minimum(1, t / .002)
for f, T in [(610, 5.5), (505, 4)]: # sheep are out here until October. It is December
    t = 0; y = []
    while t < T: y.append((bell(f * Q.uniform(.995, 1.005)), t, Q.uniform(.35, 1))); t += Q.choice([.28, .34, .6, 1.3], p=[.35, .3, .25, .1]) * Q.uniform(.9, 1.1)
    add('sheep', far(mix(*y), .7, 1.7, 1900), .65, .01, .5)
def whis(notes): 
    y = []; t = 0
    for f0, f1, d in notes: n = int(d * SR); tt = np.arange(n) / SR; f = f0 + (f1 - f0) * np.minimum(1, tt / d / .7) + 9 * np.sin(6.283 * 5.6 * tt); y.append((E(np.sin(6.283 * np.cumsum(f) / SR) + lp(hp(Q.standard_normal(n), 900), 2600) * .1, (0, 0), (.06, 1), (d * .75, .9), (d, 0)), t, 1)); t += d * .93
    return mix(*y)
add('lips', far(whis([(980, 1010, .34), (1320, 1175, .95)]), .8, 2.0, 1900), .6, .02, .6); add('lips', far(whis([(1175, 1190, .3), (988, 980, .3), (1110, 880, 1.2)]), .8, 2.0, 1700), .6, .02, .6)
rl = raw(LIB + lib('roll_mp.wav')[0]).mean(1); add('thunder', far(E(lp(sp(rl, .55), 190), (0, 0), (2.5, 1), (5, .5), (8, .8), (12, 0))[:int(11 * SR)], .5, 1.6, 300), .8, .4, 1)
bw = raw(LIB + lib('bow_20')[0]).mean(1); add('metal', far(E(lp(sp(bw, .3), 1300), (0, 0), (3, 1), (6, .7), (10, 0))[:int(10 * SR)], .85, 2.4, 900), .7, .3, 1); bw = raw(LIB + lib('bow_17')[0]).mean(1); add('metal', far(E(lp(sp(bw[int(2 * SR):], .24), 1000), (0, 0), (2, 1), (8, 0))[:int(8 * SR)], .85, 2.4, 800), .7, .3, 1)
y = [] # many people walking. Then not
for j in range(7):
    t = Q.uniform(0, .5); dt = Q.uniform(.48, .6)
    while t < 5.4: y.append((nz(V[Q.integers(8)][:int(.4 * SR)] * np.hanning(int(.8 * SR))[int(.4 * SR):][:int(.4 * SR)]), t, Q.uniform(.4, 1))); t += dt * Q.uniform(.94, 1.06)
add('crowd', far(mix(*y)[:int(5.75 * SR)], .6, .5, 1300), .75, .6, .1)
wd = snd('0904'); GU = best(lp(wd, 6000), 8, 4, 6)
for x in GU: add('gust', E(hp(x, 130), (0, 0), (3, .8), (4.2, 1), (8, 0)), .75, .5, 1)
out = sys.argv[1]; sr = 24000; pos = 0; M_ = {}; parts = [np.zeros(int(.1 * sr))]; pos = len(parts[0])
for n, l in C.items():
    for x in l: x = resample_poly(x, sr, SR); M_.setdefault(n, []).append([round(pos / sr, 4), round(len(x) / sr, 4)]); g = np.zeros(int(.12 * sr)); parts += [x, g]; pos += len(x) + len(g)
a = np.concatenate(parts); np.save(HERE + '/wav/wood.npy', a.astype(np.float32)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-q:a', '2', '-map_metadata', '-1', f'{out}/forest.mp3'], input=a.astype('<f4').tobytes(), check=True); json.dump(M_, open(f'{out}/forest.json', 'w'), separators=(',', ':')); print(round(pos / sr, 1), 's', os.path.getsize(f'{out}/forest.mp3') // 1000, 'kB', {k: [round(c[1], 1) for c in v] for k, v in M_.items()})
# a brook: the dipper sings on top of one. Below the birds there is only water; what is missing above them is made from the same water, thinner
w = wm('dipper')[int(16.5 * SR):int(41 * SR)]; e = lp(np.abs(hp(w, 2300)), 6); quiet = e < np.percentile(e, 70); base = lp(w, 1500, 6); n = len(w); t = np.arange(n) / SR; bub = np.zeros(n)
for k in range(1500): p = Q.integers(0, n - 3000); L = Q.integers(500, 2600); f = Q.uniform(380, 2100); tt = np.arange(L) / SR; bub[p:p + L] += np.sin(6.283 * f * (tt + 1.8 * tt ** 2)) * np.sin(np.pi * tt / tt[-1]) ** 2 * Q.uniform(.1, 1) ** 2
wash = lp(hp(Q.standard_normal(n), 500), 4200) * (1 + .5 * lp(Q.standard_normal(n), 3) * 60); y = nz(base) * .7 + nz(bub) * .55 + nz(wash) * .16; F = 2 * SR; r = np.linspace(0, 1, F); y[:F] = y[:F] * np.sqrt(r) + y[-F:] * np.sqrt(1 - r); y = y[:-F]; save('brook', np.stack([y, y], 1) * .25, out, 6, True); print('brook', len(y) / SR, os.path.getsize(out + '/brook.mp3') // 1000, 'kB')
