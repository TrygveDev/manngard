# samepack.py <old dir> <new dir>: every clip that is not a voice must be the same, sample for sample
import sys, json, soundfile as sf, numpy as np
A, B = [(json.load(open(d + '/sfx.json')), sf.read(d + '/sfx.flac', dtype='int16')[0]) for d in sys.argv[1:3]]; bad = 0; n = 0
for k in A[0]:
    if k == 'cap': continue
    if k not in B[0]: print('missing', k); bad += 1; continue
    if k.startswith(('base', 'kid')): continue
    if len(A[0][k]) != len(B[0][k]): print('count', k); bad += 1; continue
    for (s, d), (t, e) in zip(A[0][k], B[0][k]): n += 1; x, y = A[1][round(s * 44100):round((s + d) * 44100)], B[1][round(t * 44100):round((t + e) * 44100)]; m = min(len(x), len(y)); ok = abs(len(x) - len(y)) < 9 and np.array_equal(x[:m], y[:m]); bad += not ok; ok or print('differs', k, s, t, len(x), len(y))
print(n, 'clips compared,', bad, 'problems; new names:', sorted(set(B[0]) - set(A[0])))
