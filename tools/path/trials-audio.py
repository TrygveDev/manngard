# Packs public/assets/audio/trials.mp3 + trials.json: the sounds only trials.js plays. usage: python trials-audio.py <folder with the raw mp3s> <out folder>
# Recordings: CC0 from bigsoundbank.com (Joseph Sardin): tin cans 0246 0247 0248 0249 0667, small bells 0293 0585, alarm clock 2661, its ticking 2816, music box 0195 (Le Temps des cerises, 1868), telephone on a table 1034, radio 0311 0313 2618. The phone's own ring is made here.
import sys, json, subprocess, numpy as np
from scipy.signal import butter, sosfilt, resample_poly
from fractions import Fraction
RAW, OUT = sys.argv[1:3]; SR = 32000; R = np.random.default_rng(41)
def load(i, a=0, b=None):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{RAW}/{i}.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float); return x[int(a * SR):int(b * SR) if b else None].copy()
def pitch(x, k): f = Fraction(k).limit_denominator(50); return resample_poly(x, f.denominator, f.numerator)  # k 2 = an octave up, half as long
lp = lambda x, f, n=2: sosfilt(butter(n, f, 'low', fs=SR, output='sos'), x)
hp = lambda x, f, n=2: sosfilt(butter(n, f, 'high', fs=SR, output='sos'), x)
bp = lambda x, a, b, n=2: sosfilt(butter(n, [a, b], 'band', fs=SR, output='sos'), x)
def env(x, *pts): t = np.arange(len(x)) / SR; return x * np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
def fade(x, a=.002, b=.04): return env(x, (0, 0), (a, 1), (max(a, len(x) / SR - b), 1), (len(x) / SR, 0))
norm = lambda x, p=1: x * p / np.abs(x).max()
def mix(L, *xs):
    o = np.zeros(int(L * SR))
    for x, t, g in xs:
        i = int(t * SR); n = min(len(x), len(o) - i)
        if n > 0: o[i:i + n] += x[:n] * g
    return o
C = {}
def add(name, x, peak, a=.002, b=.04): C.setdefault(name, []).append(norm(fade(x, a, b), peak))

# ---- cans. Single hits out of the recordings, damped by hand: a can on a string hangs free, but it is wet and there is no floor
cuts = [('0667', .10, .24), ('0667', 6.02, .3), ('0667', 8.08, .13), ('0667', 12.02, .18), ('0667', 14.25, .5), ('0667', 17.61, .13), ('0667', 19.65, .12), ('0667', 23.27, .5), ('0246', .46, .18), ('0247', .02, .3), ('0248', .02, .4), ('0249', .02, .24)]
hits = []
for i, a, d in cuts:
    x = hp(load(i, a, a + d), 260); hits.append(norm(env(fade(x, .001, .03), (0, 1), (.05, .8), (d, .12))))
def can(k=1.0): # one can against the next: two hits a hair apart
    h = lambda: norm(pitch(hits[R.integers(len(hits))], k * R.uniform(.82, 1.25))); return norm(mix(.5, (h(), 0, 1), (h(), R.uniform(.018, .07), R.uniform(.4, .8)), (lp(h(), 1800), .001, .5)))
for i in range(8): add('can', can(), .5)
def row(one, n, swing, L=2.9): # the whole row: the jerk, then everything swings, knocks together and comes to rest
    xs = []
    for c in range(n):
        t = abs(c - n / 2) * .018 + R.uniform(0, .02); T = R.uniform(.5, .74); g = R.uniform(.75, 1)
        while t < L - .5: xs.append((one(), t, g)); t += T * R.uniform(.34, .62); g *= R.uniform(*swing)
    return mix(L, *xs)
thump = env(lp(R.standard_normal(int(.22 * SR)), 240, 3), (0, 0), (.004, 1), (.05, .35), (.22, 0)); twang = sum(np.sin(2 * np.pi * f * np.arange(int(.5 * SR)) / SR) * np.exp(-np.arange(int(.5 * SR)) / SR * d) * g for f, d, g in [(96, 9, 1), (193, 13, .5), (291, 18, .3)]) # the line going tight, and the trunks it is tied to
for i in range(3): add('cans', np.tanh(1.5 * norm(mix(2.9, (norm(row(can, 7, (.5, .78))), 0, 1), (norm(thump), 0, .5), (norm(twang), 0, .4)))), .92, .0015, .5)

# ---- bells, the size of a thumbnail
b = load('0585'); ons = [.645, 1.215, 3.385, 7.115, 8.545, 10.805, 12.035]; bh = [norm(env(hp(b[int(t * SR):int((t + .22) * SR)], 1500), (0, 1), (.22, .05))) for t in ons]; ring = hp(load('0293', .015, 1.4), 1200); ring = norm(env(ring, (0, 1), (1.38, 0)))
def bell(): return norm(mix(.8, (pitch(bh[R.integers(len(bh))], R.uniform(.62, .95)), 0, 1), (pitch(ring, R.uniform(.45, .62)), 0, .5)))
for i in range(5): add('bell', bell(), .4, .001, .3)
for i in range(3): add('bells', np.tanh(1.3 * norm(mix(3.2, (norm(row(bell, 9, (.55, .85), 3.2)), 0, 1), (norm(thump), 0, .35), (norm(twang), 0, .4)))), .85, .0015, .7)

# ---- the phone: an old one with buttons. A small hard speaker and a motor, against wood
def tone(f, n, h=(1, .55, .42, .3, .2, .12)): t = np.arange(n) / SR; return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h) if f * (i + 1) < SR * .45)
n = int(.052 * SR); seq = np.concatenate([fade(tone(f, n), .0015, .006) for f in ([1318, 1109, 1318, 1661] * 5)]); gap = np.zeros(int(.07 * SR)); trill = np.concatenate([seq[:10 * n], gap, seq[:10 * n]]); trill = np.tanh(2.2 * norm(trill)); trill = .7 * bp(trill, 900, 7000) + 1.1 * bp(trill, 2300, 3400) + .35 * bp(trill, 350, 900)
buzz = load('1034', 6.33, 7.62); buzz = norm(np.tanh(2 * norm(lp(hp(buzz, 70), 3200)))); L = len(trill) / SR
for k in (1, .985): add('ring', mix(L + .25, (norm(trill) * (1 if k == 1 else .97), 0, 1), (buzz, 0, .55), (norm(thump), 0, .5)), .95, .001, .12)
t = np.arange(int(2.2 * SR)) / SR; add('wake', norm(lp(buzz, 900))[:int(.5 * SR)], .5, .02, .2) # it shivers once before it rings

# ---- the others
ck = hp(load('2661', .6, 5.2), 180); ck = .5 * norm(lp(ck, 5200, 4)) + .8 * norm(bp(pitch(np.concatenate([ck, ck]), .5)[:len(ck)], 500, 2600)); add('clock', np.tanh(1.7 * norm(ck)), .85, .001, .02) # the recording is all edge: half of it an octave down, for the bells to have a body
tk = load('2816', 2, 8); add('tick', hp(tk, 300), .5, .02, .02)
tn = hp(load('0195', .05, 17.4), 250); ev = np.sqrt(lp(tn ** 2, 6, 1).clip(1e-9)); tn = tn / (ev + .25 * ev.max()); add('tune', np.tanh(1.6 * norm(lp(tn, 6500))), .85, .01, .4)
s1, s2, sw = load('0311'), load('0313'), load('2618'); w = hp(lp(R.standard_normal(int(6 * SR)), 5200), 300); hs = mix(6, (norm(w), 0, .3), (norm(s1), 0, .55), (norm(s2), 2.1, .5), (norm(bp(sw[:int(4 * SR)], 350, 3400)), 1.6, .45)); add('hiss', np.tanh(1.6 * norm(hs)), .85, .05, .05)
c = norm(hp(load('0247', .02, .32), 400)); add('smash', np.tanh(2 * norm(mix(.7, (norm(pitch(buzz, .6))[:int(.3 * SR)], 0, .5), (norm(thump), 0, 1), (pitch(c, 1.7), .01, .5), (pitch(c, 2.3), .09, .35), (norm(R.standard_normal(int(.05 * SR))), .004, .5)))), .9, .0005, .2) # and then it doesn't
add('pick', mix(.35, (norm(lp(hits[2], 2500)), .02, .5), (norm(R.standard_normal(int(.012 * SR))), .1, .35), (norm(R.standard_normal(int(.01 * SR))), .16, .2)), .35) # a thumb on a button

gap = .12; pos = gap; parts = [np.zeros(int(gap * SR))]; J = {}
for k, l in C.items():
    for x in l: J.setdefault(k, []).append([round(pos, 4), round(len(x) / SR, 4)]); parts += [x, np.zeros(int(gap * SR))]; pos = sum(map(len, parts)) / SR
o = np.concatenate(parts).astype('<f4'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '112k', f'{OUT}/trials.mp3'], input=o.tobytes(), check=True); json.dump(J, open(f'{OUT}/trials.json', 'w'), separators=(',', ':')); print(round(pos, 1), 's', {k: len(v) for k, v in J.items()})
d = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{OUT}/trials.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4')
for k, l in J.items():
    a, n = l[0]; x = d[int(a * SR):int((a + n) * SR)]; pk = np.abs(x).max(); on = np.argmax(np.abs(x) > pk * .5) / SR * 1000; s = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); band = lambda a, b: 10 * np.log10(s[(f >= a) & (f < b)].sum() / s.sum() + 1e-9)
    print(f'{k:6} {n:5.2f} s  peak {pk:.2f}  rms {20 * np.log10(np.sqrt((x ** 2).mean())):.1f} dB  half peak after {on:.0f} ms  below 300: {band(0, 300):.0f}  300-1500: {band(300, 1500):.0f}  1500-5k: {band(1500, 5000):.0f}  above: {band(5000, 16000):.0f} dB')
