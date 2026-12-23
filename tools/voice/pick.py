# Measures every take in a folder and lists them line by line, best first. You choose, and write the choice into picks.json. usage: pick.py <dir> [part/parts]
# err: wrong words. f0: median pitch, Base sits at about 205 Hz when she just talks and gets shrill over 300. range: semitones, loud: dB, both bigger is livelier. mos: naturalness 1-5. wpm: pauses included.
# Not measured: how the name is said. Every recogniser spells it its own way. "Ever" can be right, "Aver" and "Ava" are wrong, it is EE-ver. Listen.
import common, score, glob, json, sys, os, re, warnings; warnings.filterwarnings('ignore')
import numpy as np, soundfile as sf, librosa
def loud(w, at): c = np.concatenate([[0], np.cumsum(w.astype('float64') ** 2)]); db = 10 * np.log10(np.array([(c[min(len(w), i + 1200)] - c[max(0, i - 1200)]) / 2400 for i in at]) + 1e-12); return float(np.percentile(db, 95) - np.percentile(db, 10))
def look(f, m):
    w, sr = sf.read(f, dtype='float32'); w = librosa.resample(w if w.ndim == 1 else w.mean(1), orig_sr=sr, target_sr=16000); n = os.path.basename(f).split('.')[0]; want = score.norm(common.LINES[n]['cap'].replace('|', ' ')); raw = ''.join(x.word for x in score.words(m, w)).strip(); sp = score.speech(w, 16000)
    p, v, q = librosa.pyin(w, fmin=55, fmax=600, sr=16000, frame_length=1024, hop_length=160, resolution=.2); ok = v & ~np.isnan(p) & (q > .1); s = 12 * np.log2(p[ok] / np.median(p[ok])); s = s[np.abs(s) < 14]
    return dict(file=os.path.basename(f), err=score.wer(want, score.norm(raw)), f0=round(float(np.median(p[ok]))), range=round(float(np.percentile(s, 95) - np.percentile(s, 5)), 1), loud=round(loud(w, np.where(ok)[0] * 160), 1), mos=round(score.mos(w), 2), wpm=round(len(want) / (sp[-1][1] - sp[0][0]) * 60), text=raw)
if __name__ == '__main__':
    p, of = map(int, (sys.argv[2] if len(sys.argv) > 2 else '0/1').split('/')); m = score.asr('base.en'); R = [look(f, m) for f in sorted(glob.glob(sys.argv[1] + '/*.wav'))[p::of]]
    for r in sorted(R, key=lambda r: (r['file'].split('.')[0], r['err'], abs(r['f0'] - 215) > 60, -r['mos'])): print(' '.join(f'{k} {v}' if k != 'file' else f'{v:22}' for k, v in r.items()))
