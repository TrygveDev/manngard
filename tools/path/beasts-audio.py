# beasts.mp3 + beasts.json: single wingbeats, barks, snorts, hooves and wood breaking, cut out and put together. python -I beasts-audio.py <folder with recordings> <out folder>
import sys, json, subprocess, numpy as np; from scipy.signal import butter, sosfilt, resample
D, OUT = sys.argv[1:3]; SR = 32000; R = np.random.default_rng(3); clips = {}
def get(f, a=0, d=None): x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a), *(['-t', str(d)] if d else []), '-i', f'{D}/{f}', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, '<f4'); return x.astype(float)
rate = lambda x, k: resample(x, max(8, int(len(x) / k)))                                                                     # slower and deeper together, as if the animal were bigger
def filt(x, lo=None, hi=None, n=2): x = sosfilt(butter(n, lo, 'high', fs=SR, output='sos'), x) if lo else x; return sosfilt(butter(n, hi, 'low', fs=SR, output='sos'), x) if hi else x
def fade(x, a=.001, b=.03): x = x.copy(); i, j = max(1, int(a * SR)), max(1, int(b * SR)); x[:i] *= np.linspace(0, 1, i); x[-j:] *= np.linspace(1, 0, j) ** 1.5; return x
def onset(x, near=None, w=.03): # where it starts for real, close to a place in the recording
    e = np.abs(x); i = int(near * SR) if near is not None else 0; s = slice(max(0, i - int(w * SR)), i + int(w * SR)) if near is not None else slice(None); p = s.start + int(np.argmax(e[s])) if near is not None else int(np.argmax(e)); th = e[p] * .12; k = p
    while k > 0 and p - k < SR * .025 and e[max(0, k - 24):k + 1].max() > th: k -= 1
    return max(0, k - 8)
def mix(n, *parts): # (sound, start in s, loudness)
    o = np.zeros(int(n * SR))
    for x, t, g in parts: i = int(t * SR); m = min(len(x), len(o) - i); o[i:i + m] += x[:m] * g
    return o
unit = lambda x, p=.95: x / max(1e-9, np.abs(x).max()) * p
def soft(x, k=1.6): return np.tanh(x * k) / np.tanh(k)                                                                      # rounds off single spikes, so that what is left can be louder
def add(name, x, peak=.95, a=.001, b=.03): clips.setdefault(name, []).append(fade(unit(x, peak), a, b))
def noise(n, lo, hi, att, dec): t = np.arange(int(n * SR)) / SR; return unit(filt(R.standard_normal(len(t)), lo, hi) * np.minimum(1, t / att) * np.exp(-t / dec))
# --- wings. One clean clap of a big wing at a time, made larger, with the air it moves under it
P = get('0476.mp3'); e = np.array([np.abs(P[i:i + 160]).max() for i in range(0, len(P) - 160, 160)]); hits = [i * 160 for i in range(3, len(e) - 3) if e[i] > .16 and e[i] == e[max(0, i - 9):i + 10].max()]; print('wingbeats found', len(hits), [round(h / SR, 2) for h in hits][:30])
beats = []
for h in hits: i = onset(P, h / SR, .012); beats.append(P[i:i + int(.105 * SR)])
beats = sorted(beats, key=lambda x: -np.abs(x).max())[:12]; flaps = []
for j, x in enumerate(beats): k = .60 + .012 * (j % 5); y = soft(unit(rate(x, k)), 2.2); m = len(y) / SR; flaps.append(mix(m + .05, (y, 0, .8), (noise(m + .05, 55, 260, .006, .055), .0, .75), (noise(m + .04, 700, 5200, .004, .035), .004, .34)))
for y in flaps[:10]: add('flap', y, .95, .0008, .04)
F = get('2893.mp3'); i = onset(F, .33, .03); add('flutter', filt(soft(unit(rate(F[i:i + int(.72 * SR)], .7)), 3), 160), .8, .002, .3); F = get('2894.mp3'); i = onset(F, .31, .03); add('flutter', filt(soft(unit(rate(F[i:i + int(.8 * SR)], .72)), 3), 160), .8, .002, .3)
# --- wood
tw = [(get('1299.mp3'), [.25, 1.13, 1.64, 1.98, 2.78, 3.75, 3.97]), (get('1300.mp3'), [.175, .46, .91])]; sticks = []
for x, l in tw:
    for t in l: i = onset(x, t, .03); sticks.append(unit(x[i:i + int(.12 * SR)]))
heavy = [soft(unit(mix(.42, (rate(s, .42), 0, 1), (rate(sticks[(j + 3) % len(sticks)], .7), .012, .55), (noise(.3, 60, 340, .003, .05), .0, .5))), 2.4) for j, s in enumerate(sticks)]
for x in heavy[:6]: add('crack', x, .95, .0004, .1)
for x in sticks[:5]: add('stick', rate(x, .9), .9, .0004, .04)
br = get('1024.mp3'); sw = []
for a, d in ((3.1, .75), (5.2, .8), (7.0, .9), (8.2, .9)): x = filt(br[int(a * SR):int((a + d) * SR)], 250); sw.append(unit(soft(unit(x), 3) * np.hanning(len(x)) ** .7)); add('swish', sw[-1], .7, .05, .2)
def crash(seed, n, l, g=1.): # something heavy goes through young spruce. Full strength from the first millisecond
    r = np.random.default_rng(seed); q = [(heavy[seed % 6], 0, 1.1), (heavy[(seed + 2) % 6], .007, .8), (noise(l, 300, 6500, .002, l * .28), 0, .55), (noise(.3, 45, 190, .003, .09), 0, .8 * g)]
    for i in range(n): t = l * .8 * r.random() ** 1.7; q.append((rate(heavy[r.integers(6)] if r.random() < .45 else sticks[r.integers(len(sticks))], r.uniform(.7, 1.3)), t, r.uniform(.25, .7) * (1 - t / l)))
    q += [(sw[seed % 4], .05, .6), (sw[(seed + 1) % 4], .35, .35)]; return soft(unit(mix(l + .35, *q)), 2.2)
for s in range(3): add('crash', crash(s + 1, 15, .95), .95, .0004, .35)
# the bird leaving the ground: brush and dead twigs, and the first two claps almost on top of each other
for s in range(2): r = np.random.default_rng(40 + s); q = [(flaps[s], 0, 1), (flaps[s + 3], .028, .8), (noise(.5, 500, 7000, .002, .1), 0, .5), (noise(.3, 50, 170, .003, .08), 0, .8)] + [(sticks[r.integers(len(sticks))], r.uniform(.0, .32), r.uniform(.15, .45)) for _ in range(9)] + [(clips['flutter'][s], .04, .55)]; add('burst', soft(unit(mix(.9, *q)), 2.4), .95, .0004, .3)
# --- the animals themselves
for f, k in (('1543.mp3', .72), ('0287.mp3', .70), ('0285.mp3', .66)): x = get(f); y = filt(rate(x, k), 45, 7500); m = len(y) / SR; y = soft(unit(y), 2.6); i = int(np.argmax(np.abs(y) > .3)); y = y[max(0, i - int(.012 * SR)):]; add('snort', y, .95, .004, .15)
B = get('in349238.wav')
for t in (.30, 3.25, 6.26, 9.33, 12.65): i = onset(B, t + .02, .06); x = B[max(0, i - int(.004 * SR)):i + int(.17 * SR)]; x = filt(x, 260, 9000); add('bark', soft(unit(mix(.3, (rate(x, .93), 0, 1))), 1.7), .95, .002, .1)
X = get('in2037695.wav')
for a, d in ((.08, .62), (2.12, .5), (5.12, .5)): add('fox', filt(X[int(a * SR):int((a + d) * SR)], 420, None, 4), .85, .012, .12)
G = get('0611.mp3'); e = np.array([np.abs(G[i:i + 160]).max() for i in range(0, len(G) - 160, 160)]); hits = [i * 160 for i in range(3, len(e) - 3) if e[i] > .3 and e[i] == e[max(0, i - 8):i + 9].max()][:14]
for j, h in enumerate(hits[:8]): i = onset(G, h / SR, .012); x = G[i:i + int(.11 * SR)]; add('hoof', soft(unit(mix(.26, (rate(x, .62), 0, .8), (noise(.2, 45, 150, .004, .045), 0, .9), (noise(.16, 900, 6000, .003, .03), .003, .3))), 1.8), .95, .0008, .08)
# --- one file
o, m, t = [], {}, .05; gap = np.zeros(int(.06 * SR)); o.append(np.zeros(int(.05 * SR)))
for k, l in clips.items():
    for x in l: m.setdefault(k, []).append([round(t, 4), round(len(x) / SR, 4)]); o += [x, gap]; t += (len(x) + len(gap)) / SR
a = np.concatenate(o); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', OUT + '/beasts.mp3'], input=a.astype('<f4').tobytes()); json.dump(m, open(OUT + '/beasts.json', 'w'), separators=(',', ':'))
b = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', OUT + '/beasts.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, '<f4'); print('length', round(t, 1), 's, packed', len(b) / SR)
for k, l in m.items(): # how fast each one rises, and how much is left of it after packing
    q = []
    for s, d in l: x = np.abs(b[int(s * SR):int((s + d) * SR)]); p = x.max(); q.append(((np.argmax(x > p * .7) - np.argmax(x > p * .1)) / SR * 1000, p, np.sqrt((x ** 2).mean())))
    print(f"{k:8} {len(l):2}  10 to 70 % in {np.median([v[0] for v in q]):5.1f} ms  peak {np.mean([v[1] for v in q]):.2f}  rms {np.mean([v[2] for v in q]):.3f}  {np.mean([d for _, d in l]):.2f} s")
