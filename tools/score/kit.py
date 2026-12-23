# A small orchestra: single CC0 notes (VSCO 2 CE, VCSL by Versilian Studios) laid on a stereo canvas with a long dark hall behind it.
import os, re, subprocess, numpy as np
from scipy.signal import butter, sosfiltfilt, sosfilt, resample_poly
SR = 44100; HERE = os.path.dirname(os.path.abspath(__file__)); LIB = HERE + '/lib/'; R = np.random.default_rng(11)
NAMES = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
_c = {}
def raw(f):
    if f not in _c:
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(np.float32).reshape(-1, 2)
        e = np.abs(x).max(1); on = np.flatnonzero(e > .004 * max(e.max(), 1e-6)); _c[f] = x[max(0, on[0] - 200):on[-1] + 1].copy()
    return _c[f]
def lib(pat): return sorted(f for f in os.listdir(LIB) if re.search(pat, f))
def pitch(x, lo=28, hi=2200):
    m = x.mean(1); n = min(len(m), SR); s = m[len(m) // 3:len(m) // 3 + n]; s = s - s.mean(); F = np.abs(np.fft.rfft(s * np.hanning(len(s)), 1 << 18)); fr = np.fft.rfftfreq(1 << 18, 1 / SR)
    h = np.zeros_like(F); L = np.log(F + 1e-6 * F.max()); k = np.arange(int(lo / fr[1]), int(hi / fr[1])); s = sum(L[k * j] for j in range(1, 7)); f = fr[k[np.argmax(s)]]; return f
class Inst:
    """notes: midi -> file. The octave in the file names differs between folders, so `up` corrects it."""
    def __init__(s, pat, up=0):
        s.n = {}
        for f in lib(pat):
            m = re.search(r'[_~]([A-G]#?)(-?\d)(?=[_.])', f); s.n.setdefault(12 * (int(m[2]) + 1 + up) + NAMES[m[1]], []).append(f)
    def get(s, m, k=0): q = min(s.n, key=lambda a: abs(a - m)); l = s.n[q]; return raw(LIB + l[k % len(l)]), 2 ** ((m - q) / 12)
def speed(x, r): # r 2 = an octave up. r may be an array (one per output sample): bends and tape wobble
    if np.isscalar(r): n = int(len(x) / r); p = np.arange(n) * r
    else: p = np.cumsum(r); p = p[p < len(x) - 2]
    if np.max(r) > 1.05: x = lp(x, SR / 2 / np.max(r) * .95)
    i = np.minimum(p.astype(int), len(x) - 2); f = (p - i)[:, None]; return (x[i] * (1 - f) + x[i + 1] * f).astype(np.float32)
def lp(x, f, n=4): return sosfilt(butter(n, min(f, SR * .49), 'low', fs=SR, output='sos'), x, axis=0) if f < SR * .49 else x
def hp(x, f, n=2): return sosfilt(butter(n, f, 'high', fs=SR, output='sos'), x, axis=0)
def env(n, *p): return np.interp(np.arange(n) / SR, [q[0] for q in p], [q[1] for q in p])[:, None]
def swell(n, a, r, c=2): # in and out like a bow, not like a fader
    t = np.arange(n) / SR; T = n / SR; e = np.minimum(1, t / max(a, .003)) ** c * np.minimum(1, (T - t) / max(r, .003)).clip(0) ** 1.4; return e[:, None]
rms = lambda x: np.sqrt((x ** 2).mean() + 1e-12)
def note(I, m, dur, a=.6, r=1.2, cents=0, k=0, skip=0, bend=None, level=True):
    """One held note. Longer than the recording: a new bow stroke under the old one."""
    x, q = I.get(m, k); q *= 2 ** (cents / 1200); n = int(dur * SR); x = x[int(skip * SR):]
    if level: x = x * (.1 / rms(x[len(x) // 5:len(x) * 3 // 5]))
    if bend is not None: rr = q * 2 ** (np.interp(np.arange(n) / SR, [b[0] for b in bend], [b[1] for b in bend]) / 12)
    out = np.zeros((n, 2), np.float32); s = speed(x, q); F = int(.55 * SR); L = len(s); body = s[:int(L * .8)] if level else s
    if bend is not None: # loop the source first, then bend
        need = int(n * rr.max()) + SR; y = chain(x[:int(len(x) * .8)], need, int(.5 * SR)); out = speed(y, rr)[:n]
    elif len(body) >= n: out[:] = body[:n]
    else: out[:] = chain(body, n, F)
    n = len(out); return out * swell(n, a, r)
def chain(b, n, F):
    F = min(F, len(b) // 3); w = np.sin(np.linspace(0, np.pi / 2, F))[:, None].astype(np.float32); out = np.zeros((n + len(b), 2), np.float32); p = 0; first = True
    while p < n:
        c = b.copy()
        if not first: c = c[int(len(b) * .12):]; c[:F] *= w
        c[-F:] *= w[::-1]; out[p:p + len(c)] += c; p += len(c) - F; first = False
    return out[:n]
def stretch(x, T, win=.35, rnd=None): # paulstretch: a moment of sound held until it turns into weather
    rnd = rnd or R; W = int(win * SR) // 2 * 2; h = W // 4; n = int(T * SR); out = np.zeros((n + W, 2), np.float32); w = np.hanning(W)[:, None]; steps = n // h; x = np.pad(x, ((0, W), (0, 0)))
    for i in range(steps): p = int(i / steps * (len(x) - W - 1)); F = np.fft.rfft(x[p:p + W] * w, axis=0); ph = np.exp(2j * np.pi * rnd.random((len(F), 2))); out[i * h:i * h + W] += (np.fft.irfft(np.abs(F) * ph, axis=0) * w).astype(np.float32)
    return out[:n] * .7
_ir = {}
def hall(T=5.5, dark=2600, pre=.035, seed=3): # a hall that is mostly night: the top dies fast, the bottom hangs
    k = (T, dark, pre, seed)
    if k in _ir: return _ir[k]
    r = np.random.default_rng(seed); n = int(T * 1.25 * SR); t = np.arange(n) / SR; h = np.zeros((n, 2))
    for f0, f1, d in [(30, 220, 1.15), (220, 700, 1.0), (700, 1800, .72), (1800, 4200, .42), (4200, 9000, .22)]:
        z = sosfilt(butter(2, [f0, f1], 'band', fs=SR, output='sos'), r.standard_normal((n, 2)), axis=0); h += z * np.exp(-6.9 * t / (T * d))[:, None] * (1 if f0 < dark else .45)
    h *= np.minimum(1, t / .05)[:, None]; h = np.vstack([np.zeros((int(pre * SR), 2)), h]); h /= np.sqrt((h ** 2).sum(0)); _ir[k] = h; return h
class Canvas:
    def __init__(s, D, loop=False, **h): s.n = int(D * SR); s.loop = loop; s.d = np.zeros((s.n, 2)); s.w = np.zeros((s.n, 2)); s.h = h
    def add(s, x, t, g=1, pan=0, wet=.5, width=1, dry=1):
        if x.ndim == 1: x = np.stack([x, x], 1)
        m = x.mean(1, keepdims=True); x = m + (x - m) * width; a = (pan + 1) * np.pi / 4; x = x * np.array([np.cos(a), np.sin(a)]) * 1.41 * g; p = int(t * SR)
        if s.loop:
            i = (np.arange(len(x)) + p) % s.n
            for o in range(0, len(x), s.n): j = i[o:o + s.n]; s.d[j] += x[o:o + s.n] * dry; s.w[j] += x[o:o + s.n] * wet
        else: x = x[max(0, -p):max(0, s.n - p)]; p = max(0, p); s.d[p:p + len(x)] += x * dry; s.w[p:p + len(x)] += x * wet
    def out(s):
        h = hall(**s.h);
        if s.loop: # circular on purpose: the end of the room rings into the beginning
            H = np.zeros((s.n, 2));
            for o in range(0, len(h), s.n): q = h[o:o + s.n]; H[:len(q)] += q
            y = np.fft.irfft(np.fft.rfft(s.w, axis=0) * np.fft.rfft(H, axis=0), s.n, axis=0)
        else: N = s.n + len(h); y = np.fft.irfft(np.fft.rfft(s.w, N, axis=0) * np.fft.rfft(h, N, axis=0), N, axis=0)[:s.n]
        return s.d + y * 1.3
def lufs(x, gate=True, sr=SR):
    b = [sosfilt(np.array([[1.53512485958697, -2.69169618940638, 1.19839281085285, 1, -1.69065929318241, .73248077421585]]), x, axis=0)] if abs(sr - 48000) < 5000 else [x]; y = sosfilt(np.array([[1, -2, 1, 1, -1.99004745483398, .99007225036621]]), b[0], axis=0)
    w = int(.4 * sr); h = w // 4; c = np.cumsum(np.vstack([np.zeros((1, y.shape[1])), y ** 2]), 0); i = np.arange(0, max(1, len(y) - w), h); z = ((c[np.minimum(i + w, len(y))] - c[i]) / w).sum(1); L = -.691 + 10 * np.log10(z + 1e-12)
    if not gate: return L
    a = z[L > -70];
    if not len(a): return -99
    t = -.691 + 10 * np.log10(a.mean()) - 10; a = a[-.691 + 10 * np.log10(a) > t]; return -.691 + 10 * np.log10(a.mean())
def master(x, target=-23, top=9000, low=42, peak=.7, loop=False):
    if loop: k = min(len(x), SR * 2); x = np.vstack([x[-k:], x]) # let the filters settle on the end before the beginning
    x = lp(hp(x, low, 2), top, 3); x = x[k:] if loop else x
    m = x.mean(1, keepdims=True); d = x - m; x = m + sosfiltfilt(butter(2, 130, 'high', fs=SR, output='sos'), d, axis=0) * .8 # the bottom stands in the middle, the rest is wide
    b = lp(x, 95, 3); k = 2.2 / (np.abs(b).max() + 1e-9); x = x - b * .45 + lp(hp(np.tanh(b * k * 1.6) + .35 * np.tanh(b * k) ** 2, 75), 420, 2) / k * .85 # headphones and laptops have no real bottom: let its overtones say that it is there
    x = x * 10 ** ((target - lufs(x)) / 20); p = np.abs(x).max()
    if p > peak: x = np.tanh(x / peak * .9) * peak # rare: only the big hits
    return x
def save(name, x, out, q=5, loop=False, sr=24000):
    x = resample_poly(np.vstack([x[-SR:], x, x[:SR]]) if loop else x, sr, SR, axis=0)
    if loop: k = int(.2 * sr); x = x[sr - k:len(x) - sr + k] # a fifth of a second of the other end on each side: wherever the decoder puts the first sample, the loop still closes
    f = f'{out}/{name}.mp3'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-q:a', str(q), '-joint_stereo', '1', '-map_metadata', '-1', f], input=x.astype('<f4').tobytes(), check=True); return os.path.getsize(f)
