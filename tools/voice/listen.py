# Base's lines cut straight out of the game's own sound file, hung on the jacket the way radio() in audio.js does it. usage: listen4.py <folder with sfx.flac and sfx.json> <out folder>
import json, sys, os, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, lfilter
D, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); M = json.load(open(D + '/sfx.json')); W = sf.read(D + '/sfx.flac')[0]; SR = 44100
def ears(n): s, d = M[n][0]; x = np.concatenate([W[round(s * SR):round((s + d) * SR)], np.zeros(SR // 10)]); b, a = butter(2, 2300, fs=SR); return np.stack([x, lfilter(b, a, np.concatenate([np.zeros(14), x[:-14]])) * .66], 1)
def mp3(x, n): t = f'{OUT}/{n}.wav'; sf.write(t, x, SR); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t, '-b:a', '192k', f'{OUT}/{n}.mp3'], check=True); os.remove(t); print(n, round(len(x) / SR, 1), 's')
A = []
for n in ['base_check', 'base_clear', 'base_intro', 'base_fog', 'base_4', 'base_found', 'base_way', 'base_last']: x = ears(n); mp3(x, n); A += [x, np.zeros((int(.7 * SR), 2))]
mp3(np.concatenate(A), 'all')
