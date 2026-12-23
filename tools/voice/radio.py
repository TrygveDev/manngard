# The walkie-talkie on your jacket: takes a finished recording of Base and sends it through a cheap handheld radio.
# button, squelch opening, voice squeezed into 350-3000 Hz with the channel's own hiss under it, squelch tail, button. Everything is in the clip, so the game only has to play it.
# `wrong`: the line that is not her. The squelch runs backwards, something lower says the words with her, the hiss breathes, and nobody lets go of the button.
import numpy as np
from scipy.signal import butter, sosfilt, iirpeak, lfilter, resample
SR = 44100; LEAD = .30  # seconds from the button to where the recording starts
def band(x, lo, hi, n=4): return sosfilt(butter(n, [lo, hi], 'band', fs=SR, output='sos'), x)
def peak(x, f, q, g): b, a = iirpeak(f, q, fs=SR); return x + g * lfilter(b, a, x)
def speaker(x):  # a 4 cm speaker in a plastic box: no bottom, a honk at 1 kHz, an edge at 2.4 kHz
    return band(peak(peak(x, 1050, 1.6, .55), 2350, 2.2, .8), 360, 3100, 3)
def squeeze(x, thr=.09, ratio=7, att=.003, rel=.11):
    e = 0.; a, r = np.exp(-1 / (att * SR / 16)), np.exp(-1 / (rel * SR / 16)); n = len(x) // 16 + 1; y = np.abs(np.pad(x, (0, n * 16 - len(x)))).reshape(n, 16).max(1); g = np.empty(n)
    for i, v in enumerate(y): e = v + (a if v > e else r) * (e - v); g[i] = 1 if e < thr else (thr / e) ** (1 - 1 / ratio)
    return x * np.interp(np.arange(len(x)), np.arange(n) * 16 + 8, g)
def button(rng, k=1.):  # two dry ticks, plastic on plastic
    n = int(.05 * SR); x = np.zeros(n); t = np.arange(n) / SR
    for at, g, f in [(0, 1, 2100), (.019, .55, 2900)]: i = int(at * SR); u = t[:n - i]; x[i:] += g * np.exp(-u * 420) * (np.sin(2 * np.pi * f * u) + .7 * rng.standard_normal(n - i))
    return x * .26 * k
def noise(rng, s): return band(rng.standard_normal(round(s * SR)), 420, 3300, 2) * 1.0
def fade(x, a, b): x = x.copy(); a, b = max(1, int(a * SR)), max(1, int(b * SR)); x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b); return x
def crackle(rng, s, per=9): x = np.zeros(round(s * SR)); k = rng.random(len(x)) < per / SR; x[k] = rng.uniform(-1, 1, k.sum()); return band(x, 500, 3000, 2) * 2.2
def radio(w, seed=1, wrong=False, ease=0.):  # ease 0: everything squeezed level, as in round 2. ease 1: loud stays loud and soft stays soft, for a voice that acts
    mix = lambda a, b: a + (b - a) * ease
    rng = np.random.default_rng(seed); w = np.asarray(w, 'float64'); w = w / (np.sqrt((w[np.abs(w) > .02] ** 2).mean()) + 1e-9) * .14; tail = .34 if not wrong else 1.25; n = int((LEAD + tail) * SR) + len(w); t = np.arange(n) / SR; i0 = int(LEAD * SR); end = LEAD + len(w) / SR
    v = np.zeros(n); v[i0:i0 + len(w)] = w
    if wrong:  # a second mouth, three semitones down and a hair late
        k = 2 ** (-3 / 12); low = np.interp(np.arange(len(w)) , np.arange(len(w)), w); m = 1764; win = np.hanning(m * 2); y = np.zeros(len(w) + 4 * m)
        for a in range(0, len(w) - 2 * m, m // 2): src = a + np.arange(2 * m) * k; y[a:a + 2 * m] += np.interp(src, np.arange(len(low)), low) * win * .5
        d = int(.031 * SR); v[i0 + d:i0 + len(w)] += .34 * y[:len(w) - d]
    v = band(v, 330, 3300, 3); v = squeeze(v * mix(2.2, 1.5), mix(.09, .2), mix(7, 2.2), rel=mix(.11, .2))
    carrier = noise(rng, n / SR) * mix(.0085, .0062) + crackle(rng, n / SR, 5) * .02; on = (t > .10) & (t < end + tail - .12); carrier *= on * (1 + .35 * np.sin(2 * np.pi * .7 * t + 1))
    if wrong: carrier *= mix(1, 2.1) * (1.3 + 2.6 * np.clip(np.sin(2 * np.pi * .31 * (t - .2)), 0, 1) ** 1.5)  # in, and out. The eased chain does not lift the hiss by itself, so it gets help
    x = np.tanh((v + carrier) * mix(6.2, 3.1)) * mix(.5, .62); x = x + .08 * (x ** 2 - np.mean(x ** 2)); x = squeeze(x, .3, mix(4, 1.6), .002, .09)  # the noise goes through the same squeeze, so it swells up between her words
    flut = 1 - .05 * np.clip(np.interp(t, np.arange(0, t[-1] + .1, .06), rng.standard_normal(len(np.arange(0, t[-1] + .1, .06)))), 0, 2); x *= flut
    def put(s, at, g=1.): i = int(at * SR); e = min(n, i + len(s)); x[i:e] += g * s[:e - i]
    open_ = fade(noise(rng, .15), .002, .07); put(open_[::-1] if wrong else open_, .07, .42)
    if not wrong: x[int((end + tail - .10) * SR):] = 0; put(fade(noise(rng, .2), .004, .012) * np.linspace(1, .62, int(.2 * SR)), end + .03, .46)
    x = speaker(x)
    if wrong: f = int(.02 * SR); e = int((end + tail - .12) * SR); x[e - f:e] *= np.linspace(1, 0, f); x[e:] = 0
    put(button(rng), 0);
    if not wrong: put(button(rng, .8), end + tail - .075)
    return x.astype('float32')
def click(seed=7):  # something was found: she only presses the button. Two short bursts
    rng = np.random.default_rng(seed); n = int(.62 * SR); x = np.zeros(n)
    def put(s, at, g=1.): i = int(at * SR); e = min(n, i + len(s)); x[i:e] += g * s[:e - i]
    put(fade(noise(rng, .13), .002, .02), .05, .42); put(fade(noise(rng, .17), .002, .012), .33, .42); x = speaker(x); put(button(rng), 0); put(button(rng, .7), .19); put(button(rng), .29); put(button(rng, .8), .52); return x.astype('float32')
