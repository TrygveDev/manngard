# Takes in, finished clips for the game out. usage: finish.py <out dir> [name ...]     writes <name>.wav, caps.json and squelch.wav
# Base (round 3, voice A): the take stays as she acted it. Only silence is cut (over GAP), a slow take is sped up a touch, and she goes on the radio with the eased chain, so loud stays loud and soft stays soft.
# picks.json: {"base_fog": "takes/x.wav"}, or with one phrase from another take: {"base_intro": {"take": "a.wav", "phrase": 3, "from": "b.wav", "speed": 1.1}}
import common, score, master, radio, sys, os, json, subprocess, numpy as np, soundfile as sf, librosa
SR = 44100; GAP = .55; MOST = 1.12; WPM = {'base_intro': 165, 'base_last': 165, 'base_4': 0}  # words a minute, pauses included; the rest 140. The false call is never hurried
SEED = {'base_intro': 20, 'base_fog': 21, 'base_found': 22, 'base_check': 23, 'base_clear': 24, 'base_way': 25, 'base_last': 26, 'base_4': 27}  # which hiss and crackle. The first three are those of the audition
def tempo(w, k):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'rubberband=tempo={k}:formant=preserved:pitchq=quality', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], input=w.astype('float32').tobytes(), capture_output=True)
    return np.frombuffer(p.stdout, 'float32').copy() if p.returncode == 0 else librosa.effects.time_stretch(w, rate=k)
def env(w): return np.sqrt(np.convolve(w ** 2, np.ones(882) / 882, 'same') + 1e-12)
def trim(w):  # silence off the ends, a gap longer than GAP made GAP
    e = env(w); on = np.where(e > np.percentile(e, 97) * 10 ** (-38 / 20))[0]; a, b = max(0, on[0] - 2600), min(len(w), on[-1] + 5000); w = w[a:b].copy(); w[:300] *= np.linspace(0, 1, 300); w[-1500:] *= np.linspace(1, 0, 1500)
    e = env(w); q = e < np.percentile(e, 97) * 10 ** (-40 / 20); out, i = [], 0; m = int(GAP * SR); edge = np.flatnonzero(np.diff(q)) + 1
    for i, j in zip([0, *edge], [*edge, len(w)]): s = w[i:j]; out.append(np.concatenate([s[:m // 2], s[-(m - m // 2):]]) if q[i] and len(s) > m else s)
    return np.concatenate(out)
def pace(w, name): w16 = librosa.resample(w, orig_sr=SR, target_sr=16000); sp = score.speech(w16, 16000); return round(len(score.norm(common.LINES[name]['cap'].replace('|', ' '))) / (sp[-1][1] - sp[0][0]) * 60)
def swap(w, name, k, v, speed, model):
    """Phrase k of w said by take v instead, as loud as the one it replaces, with the pauses w had."""
    _, a, _ = master.phrases(w, name, model); _, b, _ = master.phrases(v, name, model); pre, post = .05, .12; rms = lambda x: np.sqrt((x ** 2).mean()); S = lambda x, p, q: x[int(p * SR):int(q * SR)]
    g = rms(S(w, *a[k])) / rms(S(v, *b[k])); s = tempo(S(v, b[k][0] - pre, b[k][1] + post), speed) * g; n = 500; s[:n] *= np.linspace(0, 1, n); s[-n * 4:] *= np.linspace(1, 0, n * 4)
    l, r = w[:int((a[k][0] - pre) * SR)].copy(), w[int((a[k][1] + post) * SR):].copy(); l[-n:] *= np.linspace(1, 0, n); r[:n] *= np.linspace(0, 1, n); return np.concatenate([l, s, r])
def hold(w, cap):  # she who is not her never draws breath: nothing at all between the phrases
    g = np.zeros(len(w)); t = np.arange(len(w)) / SR
    for a, b in cap: g = np.maximum(g, np.clip(np.minimum((t - a + .05) / .03, (b + .12 - t) / .06), 0, 1))
    return (w * g).astype('float32')
def dry(name, pick, model):
    if isinstance(pick, str): w = master.load(pick); p = pace(w, name)
    else: w = master.load(pick['take']); p = pace(w, name); w = swap(w, name, pick['phrase'], master.load(pick['from']), pick.get('speed', 1), model)
    w = trim(w); k = float(np.clip(WPM.get(name, 140) / p, 1, MOST)); return (tempo(w, k) if k > 1.02 else w), p, k
if __name__ == '__main__':
    out = sys.argv[1]; picks = json.load(open(common.path('picks.json'))); model = score.asr('medium'); cf = common.path(out, 'caps.json'); caps = json.load(open(cf)) if os.path.exists(cf) else {}
    for name in sys.argv[2:] or picks:
        P = common.LINES[name]['cap'].split('|')
        if name.startswith('kid'): common.LINES[name]['pause'] = [.24] * (len(P) - 1); w, _ = master.build(name, picks[name], model); w = tempo(w, .88) if name == 'kid_come' else w; w = master.level(master.colour(w, name), -20, .82); sf.write(common.path(out, name + '.wav'), w, SR, subtype='PCM_16'); print(name, round(len(w) / SR, 2)); continue
        w, p, k = dry(name, picks[name], model); _, cap, _ = master.phrases(w, name, model); w = hold(w, cap) if name == 'base_4' else w; x = master.level(radio.radio(w, seed=SEED[name], wrong=name == 'base_4', ease=1.), -18.5, .85)
        caps[name] = [[round(float(a + radio.LEAD), 3), round(float(b + radio.LEAD), 3)] for a, b in cap]; sf.write(common.path(out, name + '.wav'), x, SR, subtype='PCM_16'); sf.write(common.path(out, 'dry', name + '.wav'), w, SR, subtype='PCM_16')
        print(f'{name:11} clip {len(x) / SR:.2f} s | take {p} words a minute, sped up {k:.2f} | {caps[name]}', flush=True)
    q = master.level(radio.click(), -24, .5); sf.write(common.path(out, 'squelch.wav'), q, SR, subtype='PCM_16'); json.dump(caps, open(cf, 'w'))
