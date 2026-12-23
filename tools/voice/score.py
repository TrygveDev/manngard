# Measures takes so the best can be picked without guessing. Runs on the processor, never on the graphics card.
# usage: score.py <dir> [--asr base.en|medium|large-v3] [--glob '*.wav'] [--json out.json]
# ce/pq: Audiobox Aesthetics, 1-10, how good it is to listen to / how clean. --jobs n: n processes side by side.
# words: recognised words against the text. mos: UTMOS naturalness 1-5. wpm: with every pause taken out / as heard, pauses included. f0/sd: pitch in Hz and its spread in semitones. age, F/M/C: who it sounds like. aro: how worked up, 0-1.
import common, sys, os, glob, json, re, argparse, time, warnings; warnings.filterwarnings('ignore')
import numpy as np, soundfile as sf, torch, librosa; torch.set_num_threads(4)
os.environ['TORCH_HOME'] = common.path('hf', 'torch', ''); USER = os.path.expanduser('~/.cache/huggingface/hub')
SAME = {'bass': 'base', 'either': 'iver', 'ieper': 'iver', 'iber': 'iver', 'eever': 'iver', 'ever': 'iver', 'ivor': 'iver', 'ivar': 'iver', 'eva': 'iver', 'iva': 'iver', 'evar': 'iver', 'eber': 'iver', 'eeva': 'iver', 'evor': 'iver', 'ieva': 'iver', 'mom': 'mum', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', 'anymore': 'any more', 'ok': 'okay'}
def norm(s): s = re.sub(r'[^a-z0-9 ]', ' ', re.sub("['’]", '', s.lower()).replace('-', ' ')); return ' '.join(' '.join(SAME.get(w, w) for w in s.split()).split()).replace('eve or', 'iver').split()
def wer(a, b):
    d = np.arange(len(b) + 1)
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return int(d[-1])
def asr(name):
    from faster_whisper import WhisperModel
    s = glob.glob(f'{USER}/models--Systran--faster-whisper-{name}/snapshots/*/'); return WhisperModel(s[0], device='cpu', compute_type='int8', cpu_threads=4)
def words(model, w16, prompt=None):
    sp = speech(w16, 16000); end = sp[-1][1] if sp else len(w16) / 16000; seg, _ = model.transcribe(np.concatenate([w16, np.zeros(8000, 'float32')]), language='en', beam_size=5, word_timestamps=True, condition_on_previous_text=False, initial_prompt=prompt, vad_filter=False); L = [x for s in seg for x in s.words]
    while L and (L[-1].start > end - .03 or L[-1].end - L[-1].start < .02): L.pop()  # made up in the silence at the end
    return L
def speech(w, sr, floor=-42):  # [(from, to)] in seconds: stretches louder than `floor` dB under the loud parts, small gaps closed
    h = int(sr * .01); e = np.sqrt(np.convolve(w ** 2, np.ones(h * 2) / (h * 2), 'same')[::h] + 1e-12); db = 20 * np.log10(e / np.percentile(e, 97)); on = db > floor; out = []
    for i, v in enumerate(on):
        if v and (not out or i * .01 - out[-1][1] > .12): out.append([i * .01, i * .01])
        if v: out[-1][1] = (i + 1) * .01
    return [x for x in out if x[1] - x[0] > .06]
_al = {}
def align(w16, P, which='WAV2VEC2_ASR_BASE_960H'):
    """[from, to] in seconds of every phrase, letter by letter (wav2vec2). The end is where the last letter starts to fade."""
    import torchaudio
    if which not in _al: torch.hub.set_dir(common.path('hf', 'torch', 'hub')); B = getattr(torchaudio.pipelines, which); _al[which] = B.get_model(dl_kwargs=dict(progress=False)).eval(), {c: k for k, c in enumerate(B.get_labels())}
    clean = [re.sub("[^A-Z' ]", '', p.upper()).split() for p in P]; net, let = _al[which]; t = [let[c] for c in '|'.join(x for p in clean for x in p)]
    with torch.inference_mode(): e = torch.log_softmax(net(torch.from_numpy(w16).float()[None])[0], -1)
    a, s = torchaudio.functional.forced_align(e, torch.tensor([t], dtype=torch.int32), blank=0); T = torchaudio.functional.merge_tokens(a[0], s[0].exp()); f = len(w16) / e.shape[1] / 16000; k = 0; out = []
    for p in clean: q = len('|'.join(p)); out.append([T[k].start * f, T[k + q - 1].end * f]); k += q + 1
    return out
_ag = None; TEXT = None
def agemodel():
    global _ag
    if _ag: return _ag
    import torch.nn as nn; from transformers.models.wav2vec2.modeling_wav2vec2 import Wav2Vec2Model, Wav2Vec2PreTrainedModel
    class Head(nn.Module):
        def __init__(s, c, n): super().__init__(); s.dense = nn.Linear(c.hidden_size, c.hidden_size); s.dropout = nn.Dropout(0); s.out_proj = nn.Linear(c.hidden_size, n)
        def forward(s, x): return s.out_proj(torch.tanh(s.dense(x)))
    class Age(Wav2Vec2PreTrainedModel):
        def __init__(s, c): super().__init__(c); s.wav2vec2 = Wav2Vec2Model(c); s.age = Head(c, 1); s.gender = Head(c, 3); s.post_init()
        def forward(s, x): h = s.wav2vec2(x)[0].mean(1); return s.age(h), torch.softmax(s.gender(h), 1)
    class Emo(Wav2Vec2PreTrainedModel):
        def __init__(s, c): super().__init__(c); s.wav2vec2 = Wav2Vec2Model(c); s.classifier = Head(c, c.num_labels); s.post_init()
        def forward(s, x): return s.classifier(s.wav2vec2(x)[0].mean(1))
    _ag = Age.from_pretrained(common.model('audeering/wav2vec2-large-robust-24-ft-age-gender')).eval(), Emo.from_pretrained(common.model('audeering/wav2vec2-large-robust-12-ft-emotion-msp-dim')).eval(); return _ag
_mos = None
def mos(w16):
    global _mos
    if _mos is None: _mos = torch.hub.load('tarepan/SpeechMOS:v1.2.0', 'utmos22_strong', trust_repo=True).eval()
    with torch.no_grad(): return float(_mos(torch.from_numpy(w16).float()[None], 16000))
_aes = None
def aes(w16):  # Audiobox Aesthetics, 1-10: how pleasant it is to listen to, and how clean the recording is
    global _aes
    if _aes is None: from audiobox_aesthetics.model.aes import AesMultiOutput, Normalize; _aes = AesMultiOutput.from_pretrained(common.path('hf', 'aes')).eval()
    x = torch.from_numpy(w16).float()[None, None]; n = 160000; P = [x[..., i:i + n] for i in range(0, x.shape[-1], n)]; P = [p for p in P if p.shape[-1] > 16000] or P[:1]; T = _aes.target_transform; O = []
    with torch.no_grad():
        for p in P: k = p.shape[-1]; p = torch.nn.functional.pad(p, (0, n - k)); mk = torch.zeros_like(p, dtype=torch.bool); mk[..., :k] = True; o = _aes({'wav': p, 'mask': mk}); O.append((k, {a: float(o[a]) * T[a]['std'] + T[a]['mean'] for a in ('CE', 'PQ')}))
    return [sum(k * o[a] for k, o in O) / sum(k for k, _ in O) for a in ('CE', 'PQ')]
def person(w16):
    a, e = agemodel(); x = (w16 - w16.mean()) / (w16.std() + 1e-7)
    with torch.no_grad(): x = torch.from_numpy(x).float()[None]; age, g = a(x); em = e(x)[0]
    return float(age) * 100, [float(v) for v in g[0]], float(em[0])
def pitch(w16):
    f, v, _ = librosa.pyin(w16, fmin=70, fmax=500, sr=16000, frame_length=1024, hop_length=320, resolution=.2); f = f[v & ~np.isnan(f)]; return (0, 0) if len(f) < 5 else (float(np.median(f)), float(np.std(12 * np.log2(f / np.median(f)))))
def measure(f, model, who=True):
    w, sr = sf.read(f, dtype='float32'); w = w if w.ndim == 1 else w.mean(1); w16 = librosa.resample(w, orig_sr=sr, target_sr=16000); name = os.path.basename(f).split('.')[0]; want = norm(TEXT or common.LINES[name]['cap'].replace('|', ' ')); ws = words(model, w16); got = norm(' '.join(x.word for x in ws)); sp = speech(w, sr); talk = sum(b - a for a, b in sp); f0, sd = pitch(w16)
    r = dict(file=os.path.basename(f), err=wer(want, got), text=' '.join(got), dur=round(len(w) / sr, 2), wpm=round(len(want) / max(talk, .1) * 60), all=round(len(want) / max(sp[-1][1] - sp[0][0], .1) * 60), gap=round(max([b[0] - a[1] for a, b in zip(sp, sp[1:])] or [0]), 2), f0=round(f0), sd=round(sd, 1), mos=round(mos(w16), 2), words=[[x.word.strip(), round(float(x.start), 2), round(float(x.end), 2)] for x in ws])
    if who: age, g, aro = person(w16); r.update(age=round(age), F=round(g[0], 2), M=round(g[1], 2), C=round(g[2], 2), aro=round(aro, 2)); ce, pq = aes(w16); r.update(ce=round(ce, 2), pq=round(pq, 2))
    return r
if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('dir'); a.add_argument('--asr', default='base.en'); a.add_argument('--glob', default='*.wav'); a.add_argument('--json'); a.add_argument('--text'); a.add_argument('--jobs', type=int, default=1); a.add_argument('--part', default='0/1'); a = a.parse_args(); p, of = map(int, a.part.split('/')); FS = sorted(glob.glob(os.path.join(a.dir, a.glob))); OUT = a.json or os.path.join(a.dir, 'score.json')
    if a.jobs > 1:
        import subprocess; k = min(a.jobs, len(FS)); P = [subprocess.Popen([sys.executable, *sys.argv, '--jobs', '1', '--part', f'{i}/{k}', '--json', f'{OUT}.{i}']) for i in range(k)]; [x.wait() for x in P]; R = sum([json.load(open(f'{OUT}.{i}')) for i in range(k)], []); [os.remove(f'{OUT}.{i}') for i in range(k)]; json.dump(sorted(R, key=lambda r: r['file']), open(OUT, 'w')); sys.exit()
    TEXT = a.text; m = asr(a.asr); R = []; t = time.time()
    for f in FS[p::of]:
        if os.path.exists(f + '.json'): R.append(json.load(open(f + '.json'))); continue  # measured before
        r = measure(f, m); json.dump(r, open(f + '.json', 'w')); R.append(r); print(f"{r['file']:24} err {r['err']} mos {r['mos']:.2f} wpm {r['wpm']:3}/{r['all']:3} dur {r['dur']:5} gap {r['gap']} f0 {r['f0']:3} sd {r['sd']} age {r['age']} F{r['F']} M{r['M']} C{r['C']} aro {r['aro']} ce {r['ce']} pq {r['pq']}" + (f"  << {r['text']}" if r['err'] else ''), flush=True)
    json.dump(R, open(OUT, 'w')); print(round(time.time() - t), 's')
