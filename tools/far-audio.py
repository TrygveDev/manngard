# Packs public/assets/audio/far.flac + far.json: the sounds only scares.js plays. usage: python sc-audio.py <raw mp3 folder> <out folder>
# All sources are CC0 recordings from bigsoundbank.com (Joseph Sardin). Far ones are slowed down, dulled and smeared here, so you hear that something happened but not what or exactly where.
import sys, json, subprocess, numpy as np
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
from fractions import Fraction
RAW, OUT = sys.argv[1:3]; SR = 22050; R = np.random.default_rng(8)
def load(i, a=0, b=None):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{RAW}/{i}.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float); return x[int(a * SR):int(b * SR) if b else None].copy()
def slow(x, k): f = Fraction(k).limit_denominator(60); return resample_poly(x, f.denominator, f.numerator)  # k .5 = twice as long, an octave down
lp = lambda x, f, n=4: sosfilt(butter(n, f, 'low', fs=SR, output='sos'), x)
hp = lambda x, f, n=2: sosfilt(butter(n, f, 'high', fs=SR, output='sos'), x)
def env(x, *pts): t = np.arange(len(x)) / SR; return x * np.interp(t, [p[0] for p in pts], [p[1] for p in pts])  # (second, gain) points
def fade(x, a=.01, b=.05): return env(x, (0, 0), (a, 1), (len(x) / SR - b, 1), (len(x) / SR, 0))
norm = lambda x, p: x * p / np.abs(x).max()
def mix(*xs): # (samples, start second, gain)
    o = np.zeros(max(int(t * SR) + len(x) for x, t, g in xs)); [o.__setitem__(slice(int(t * SR), int(t * SR) + len(x)), o[int(t * SR):int(t * SR) + len(x)] + x * g) for x, t, g in xs]; return o
def forest(x, wet=1.0, tail=1.5, dull=900): # what a few hundred metres of trunks do to a sound: no clean first arrival, and the end hangs in the air
    n = int(tail * SR); t = np.arange(n) / SR; h = lp(R.standard_normal(n) * np.exp(-t * 4.2 / tail) * np.minimum(1, t / .035), dull); h /= np.sqrt((h ** 2).sum()); y = fftconvolve(np.pad(x, (0, n)), h)[:len(x) + n]; return np.pad(x, (0, n)) * (1 - wet * .55) + y * wet
C = {}; add = lambda name, x, peak: C.setdefault(name, []).append(norm(fade(x), peak))

door = load('0306')
# a tree coming down slowly: fibres letting go one by one, faster, then the crown through the other trees and a floor that shakes a little
fib = env(lp(slow(door[int(5.15 * SR):int(6.1 * SR)], .34), 1500), (0, .25), (2.2, 1), (2.8, .5)); groan = env(lp(slow(door[int(1 * SR):int(2.3 * SR)], .3), 520), (0, 0), (2.6, .7), (4.3, 0)); crash = env(lp(slow(load('2750', 18.15, 20.6), .62), 950), (0, 0), (.5, .7), (1.1, 1), (3.95, 0)); boom = env(lp(slow(load('0516', .35, 1.2), .3), 130), (0, 0), (.12, 1), (2.8, 0))
add('fell', forest(mix((norm(fib, .5), 0, 1), (norm(groan, .6), 1.3, 1), (norm(crash, 1), 4.3, 1.5), (norm(boom, .8), 5.4, 1.5)), .85, 1.6, 800), .8)
# wood under weight
add('creak', forest(env(hp(lp(slow(door[int(5.05 * SR):int(5.95 * SR)], .42), 1500), 170), (0, .2), (1.2, 1), (2.1, 0)), .7, 1.1, 1000), .7)
add('creak', forest(env(hp(lp(slow(door[int(3.6 * SR):int(4.3 * SR)], .26), 900), 150), (0, 0), (1.7, 1), (2.6, 0)), .7, 1.1, 800), .7)
add('creak', forest(env(lp(slow(door[:int(.62 * SR)], .3), 1300), (0, .6), (.7, 1), (2.0, 0)), .7, 1.1, 1000), .7)
# a dog, a long way off, that stops in the middle of a bark
dog = load('2352', .1); dog = dog[:int(4.975 * SR)]; dog[-int(.012 * SR):] *= np.linspace(1, 0, int(.012 * SR)); add('dog', forest(hp(lp(slow(dog, .9), 1300), 160), .75, 1.0, 900), .75)
# one long call nobody can name (a gate, three times too slow)
g = load('0683'); add('call', forest(env(lp(slow(g[int(18.75 * SR):int(20.15 * SR)], .3), 1000), (0, 0), (1.1, 1), (2.6, .75), (4.6, 0)), .9, 2.0, 700), .75); add('call', forest(env(lp(slow(g[int(7.0 * SR):int(8.1 * SR)], .26), 900), (0, 0), (.5, .8), (1.5, 1), (4.2, 0)), .9, 2.0, 700), .75)
# something heavy into water. There is no water on the map
add('water', forest(lp(slow(load('1521', .28, 2.3), .52), 850), .7, 1.3, 800), .8)
# a car horn, one press, where there is no road
h = load('0850'); e = np.array([np.abs(q).max() for q in np.array_split(h, int(len(h) / SR * 50))]); i = int(np.argmax(e > .3 * e.max())); h = h[max(0, int((i / 50 - .05) * SR)):]; print('horn starts', i / 50); add('horn', forest(env(lp(h[:int(1.2 * SR)], 1100), (0, 0), (.06, 1), (.8, 1), (1.2, 0)), .9, 1.8, 800), .7)
# somebody's radio, still on
r = load('0312'); add('crackle', forest(env(hp(lp(r[int(1.0 * SR):int(3.4 * SR)], 1900), 420), (0, 0), (.04, 1), (1.1, .5), (1.6, 1), (2.36, 1), (2.4, 0)), .45, .7, 1400), .6); add('crackle', forest(env(hp(lp(r[int(3.4 * SR):], 1900), 420), (0, 0), (.03, 1), (.8, 1), (.95, 0)), .45, .7, 1400), .6)
# close, and behind you: soft, never crisp
c = load('1104')
for a, b, k in [(.28, .85, .8), (2.5, 3.15, .72), (7.75, 8.35, .85)]: add('cloth', env(lp(hp(slow(c[int(a * SR):int(b * SR)], k), 180), 2600), (0, 0), (.22, 1), ((b - a) / k, 0)), .6)
leaf = load('2889'); w = SR // 100; e = np.array([np.sqrt((leaf[j:j + w] ** 2).mean()) for j in range(0, len(leaf) - w, w)]); j = int(np.argsort(e)[int(len(e) * .985)]) * w; th = lp(slow(load('0516', .35, .95), .55), 210)
for o, k in [(0, .62), (int(1.1 * SR), .7)]: q = leaf[max(0, j + o - SR // 5):j + o + SR // 2]; add('put', mix((norm(env(lp(slow(q, k), 2400), (0, 0), (.3, 1), (len(q) / k / SR, 0)), .5), 0, 1), (norm(env(th, (0, 0), (.13, 1), (.5, .3), (1.0, 0)), .55), .3, 1)), .6)
s = load('1404', 2.86, 5.4); add('sigh', env(lp(hp(slow(s, .86), 140), 2300), (0, 0), (.35, 1), (1.0, .6), (2.4, 0)), .5)

pos = 0; M = {}; parts = []
for n, l in C.items():
    for x in l: M.setdefault(n, []).append([round(pos / SR, 4), round(len(x) / SR, 4)]); gap = np.zeros(int(.05 * SR)); parts += [x, gap]; pos += len(x) + len(gap)
a = np.concatenate(parts); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-sample_fmt', 's16', '-compression_level', '12', f'{OUT}/far.flac'], input=a.astype('<f4').tobytes(), check=True); json.dump(M, open(f'{OUT}/far.json', 'w'), separators=(',', ':')); import os; print(json.dumps(M)); print('seconds', round(pos / SR, 1), 'MB', os.path.getsize(f'{OUT}/far.flac') / 1e6)
