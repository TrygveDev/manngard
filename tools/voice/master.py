# From raw takes to finished clips: cuts the takes into phrases, sets the pauses, puts it on the radio, evens out the loudness, and writes down when each phrase starts and stops.
# picks.json: {"base_2": "takes/x/base_2.f03.wav"} or, to use the best sentence of several takes, {"base_2": [["takes/...wav", [0, 1, 2]], ["takes/...wav", [3, 4, 5]]]} (numbers of the phrases)
# usage: master.py <out dir> [name ...]     writes <name>.wav (44.1 kHz) and caps.json
import common, score, sys, os, json, subprocess, numpy as np, soundfile as sf, librosa, pyloudnorm
SR = 44100; LEAD, TAIL = .06, .16
def load(f): w, sr = sf.read(common.path(f), dtype='float32'); w = w if w.ndim == 1 else w.mean(1); return librosa.resample(w, orig_sr=sr, target_sr=SR) if sr != SR else w
def env(w): h = SR // 200; n = len(w) // h; e = np.sqrt((w[:n * h].reshape(n, h) ** 2).mean(1) + 1e-12); return 20 * np.log10(e / np.percentile(e, 97)) # 5 ms steps, dB under the loud parts
def phrases(w, name, model):
    """Where each phrase starts and stops: the words from the recogniser, moved to where the sound really begins and ends."""
    P = common.LINES[name]['cap'].split('|'); n = [len(score.norm(p)) for p in P]; w16 = librosa.resample(w, orig_sr=SR, target_sr=16000); al = score.align(w16, P); ws = score.words(model, w16, common.LINES[name]['cap'].replace('|', ' ')); got = [x for y in ws for x in [(y, t) for t in score.norm(y.word)]]
    if len(got) != sum(n): raise SystemExit(f'{name}: heard {len(got)} words, expected {sum(n)}: ' + ' '.join(t for _, t in got))
    e = env(w); t = lambda s: int(np.clip(s * 200, 0, len(e) - 1)); out = al
    cuts = [0] + [None] * (len(out) - 1) + [len(e)]
    for k in range(1, len(out)):  # the quietest 40 ms between the middle of the last word before and of the first word after
        a, b = t(out[k - 1][1]), max(t(out[k][0]), t(out[k - 1][1]) + 9); s = np.convolve(e[a:b], np.ones(8) / 8, 'valid'); cuts[k] = a + int(np.argmin(s)) + 4
    for k in range(len(out)):
        a, b = cuts[k], cuts[k + 1]; loud = np.where(e[a:b] > -30)[0]; on = np.where(e[a:b] > -38)[0]; s = loud[0]
        while s - 1 in on: s -= 1
        s = max(s, int((al[k][0] - .1) * 200) - a)  # a breath before the first word is not the first word
        f = loud[-1]
        while f + 1 in on and f - loud[-1] < 40: f += 1
        out[k] = [(a + s) / 200, (a + f + 1) / 200]
    return P, out, [c / 200 for c in cuts]
def build(name, spec, model):
    """One recording with the pauses we want. Breaths before a phrase stay. Nothing is ever stretched: only the silence between phrases gets longer or shorter."""
    spec = [[spec, None]] if isinstance(spec, str) else spec; bits = {}
    for f, which in spec:
        w = load(f); P, at, cuts = phrases(w, name, model); g = 10 ** ((-23 - pyloudnorm.Meter(SR).integrated_loudness(w if len(w) > SR * .5 else np.tile(w, 3))) / 20)
        for k in range(len(P)) if which is None else which: bits[k] = (w[int(cuts[k] * SR):int(cuts[k + 1] * SR)] * g, at[k][0] - cuts[k], at[k][1] - cuts[k], cuts[k + 1] - cuts[k])
    pause = common.LINES[name].get('pause', []); out = [np.zeros(int(LEAD * SR), 'float32')]; pos = LEAD; cap = []
    for k in range(len(P)):
        w, a, b, n = bits[k]; pre = min(a, .8 if k else .03); post = min(n - b, .16); s = w[int((a - pre) * SR):int((b + post) * SR)].copy(); f = int(.012 * SR); s[:f] *= np.linspace(0, 1, f); f = min(int(.05 * SR), int(post * SR) + 1); s[-f:] *= np.linspace(1, 0, f)
        if k:  # silence so far: `post` of the last one and `pre` of this one
            gap = tail + pre; want = pause[k - 1] if pause[k - 1] >= .4 else min(gap, .3); d = want - gap
            if d > 0: out.append(np.zeros(int(d * SR), 'float32')); pos += int(d * SR) / SR
            elif d < 0: c = int(min(-d, pre - .02) * SR); s = s[c:]; pre -= c / SR; f = int(min(.04, max(pre, .012)) * SR); s[:f] *= np.linspace(0, 1, f)
        cap.append([round(float(pos + pre), 3), round(float(pos + pre + b - a), 3)]); out.append(s); pos += len(s) / SR; tail = post
    out.append(np.zeros(int(TAIL * SR), 'float32')); return np.concatenate(out), cap
BASE = 'highpass=f=190:p=2,lowpass=f=6200:p=2,equalizer=f=320:t=q:w=1:g=-2.5,equalizer=f=2600:t=q:w=.8:g=4,acompressor=threshold=0.06:ratio=3.2:attack=6:release=140:knee=6:makeup=2.6,asoftclip=type=tanh:threshold=0.8:output=1,highpass=f=170,lowpass=f=6400:p=2'
KID = 'highpass=f=120,lowpass=f=8500'
def colour(w, name):
    af = BASE if name.startswith('base') else KID
    if name == 'base_4': af = BASE + ',vibrato=f=0.9:d=0.05'  # the one that is not her: the pitch is not quite steady
    p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', af, '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], input=w.astype('float32').tobytes(), capture_output=True); assert not p.stderr, p.stderr; return np.frombuffer(p.stdout, 'float32').copy()
def level(w, target, peak):
    x = w if len(w) > SR else np.tile(w, 4); g = 10 ** ((target - pyloudnorm.Meter(SR).integrated_loudness(x)) / 20); w = w * g; m = np.abs(w).max()
    if m > peak:  # round off the few peaks that stick out instead of turning everything down
        from scipy.ndimage import minimum_filter1d, uniform_filter1d; n = int(.004 * SR); q = np.minimum(1, peak / np.maximum(np.abs(w), 1e-9)); w = w * uniform_filter1d(minimum_filter1d(q, 2 * n), n)
    return np.clip(w, -peak, peak)
if __name__ == '__main__':
    out = sys.argv[1]; picks = json.load(open(common.path('picks.json'))); model = score.asr('medium'); cf = common.path(out, 'caps.json'); caps = {}
    for name in sys.argv[2:] or picks:
        w, cap = build(name, picks[name], model); w = level(colour(w, name), -18 if name.startswith('base') else -20, .82); sf.write(common.path(out, name + '.wav'), w, SR, subtype='PCM_16')
        if name.startswith('base'): caps[name] = cap
        print(name, round(len(w) / SR, 1), 's', cap, flush=True)
    if os.path.exists(cf): caps = {**json.load(open(cf)), **caps}
    json.dump(caps, open(cf, 'w'))
