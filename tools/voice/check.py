# Is the finished clip what the caption says, when the caption says it? Text: large-v3 on the finished clip. Times: a second, larger letter-by-letter aligner (HuBERT) for the first letter, and where the sound stops for the last. Neither set the captions.
# usage: check.py <dir with wavs and caps.json> [part/parts]
import common, score, sys, os, json, numpy as np, soundfile as sf, librosa, torch, torchaudio, pyloudnorm
D = common.path(sys.argv[1], ''); i, n = map(int, (sys.argv[2] if len(sys.argv) > 2 else '0/1').split('/')); m = score.asr('large-v3'); caps = json.load(open(D + 'caps.json')); R = []
for name in [k for k in common.LINES if k[0] != '_' and os.path.exists(D + k + '.wav')][i::n]:
    w, sr = sf.read(D + name + '.wav', dtype='float32'); w16 = librosa.resample(w, orig_sr=sr, target_sr=16000); cap = common.LINES[name]['cap']; P = cap.split('|'); want = score.norm(cap.replace('|', ' ')); got = score.norm(' '.join(x.word for x in score.words(m, w16))); cp = caps.get(name); r = dict(name=name, same=got == want, got=' '.join(got), dur=len(w) / sr)
    at = score.align(w16, P, 'HUBERT_ASR_LARGE'); words = [len(score.norm(p)) for p in P]; sp = score.speech(w, sr, -30); at = [[a, next((float(v[1]) for v in sp if v[1] > b - .05), b)] for a, b in at]
    talk = sum(y - x for x, y in (cp or at)); r.update(wpm=round(sum(words) / talk * 60), all=round(sum(words) / ((cp or at)[-1][1] - (cp or at)[0][0]) * 60), lufs=round(pyloudnorm.Meter(sr).integrated_loudness(w if len(w) > sr else np.tile(w, 4)), 1), peak=round(float(np.abs(w).max()), 2))
    if cp: r.update(start=[round(c[0] - x[0], 2) for c, x in zip(cp, at)], end=[round(c[1] - x[1], 2) for c, x in zip(cp, at)], pause=[round(b[0] - a[1], 2) for a, b in zip(cp, cp[1:])])
    R.append(r); print(f"{name:11} {'same words' if r['same'] else 'DIFFERENT: ' + r['got']} | {r['dur']:.1f} s | {r['wpm']} wpm in phrases, {r['all']} with pauses | {r['lufs']} LUFS peak {r['peak']}" + (f" | start off {r['start']} end off {r['end']}" if cp else ''), flush=True)
json.dump(R, open(D + f'check{i}.json', 'w'))
