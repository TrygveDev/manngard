# The score. usage: python score.py <out> [piece ...]   Everything circles one low E and a lullaby of eight notes that never gets to its last one.
import sys, json
from kit import *
CEL = Inst(r'Cello Section~susvib.*v1_1', 1); CEF = Inst(r'Cello Section~susvib.*v3', 1); CTR = Inst(r'Cello Section~trem.*v1', 1); CTF = Inst(r'Cello Section~trem.*v2', 1)
BAS = Inst(r'Contrabass~SusNV.*_v1', 1); BAF = Inst(r'Contrabass~SusNV.*_v3', 1); BTR = Inst(r'Contrabass~Trem.*_v1', 1); BTF = Inst(r'Contrabass~Trem.*_v2', 1)
VLN = Inst(r'Violin Section~susVib.*_v1', 1); VTR = Inst(r'Violin Section~Trem.*_v1', 1); VTF = Inst(r'Violin Section~Trem.*_v2', 1); VLA = Inst(r'Viola Section~susvib', 1); ATR = Inst(r'Viola Section~trem', 1)
PNO = Inst(r'Upright Nr1.*_mf_', 0); PPP = Inst(r'Upright Nr1.*_pp_', 0); TUB = Inst(r'Tuba~sus', 1); FLU = Inst(r'Flute~susNV', 1); SOL = Inst(r'Solo Violin~Arco', 0); VIB = Inst(r'Vibraphone~Bowed', 1); GLA = Inst(r'Wine Glasses', 1); PSA = Inst(r'Psaltery', 1); BOX = Inst(r'glock_soft_[CG]', 1)
W = lambda pat: raw(LIB + lib(pat)[0])
LUL = [(71, 1), (67, 1), (64, 1), (66, 2), (59, 1), (64, 1), (67, 1), (66, 3)] # his lullaby. The last note is always missing
def sec(c, I, m, t, dur, g=1, pan=0, a=1.5, r=2, wet=.6, n=2, spread=.35, **k): # a section: the same note from several desks, never quite together
    for i in range(n): o = (i / max(1, n - 1) - .5) * 2 if n > 1 else 0; c.add(note(I, m, dur, a, r, cents=o * 6 + R.uniform(-2, 2), k=i, skip=R.uniform(0, .5), **k), t + R.uniform(0, .12) * (n > 1), g / n ** .5, pan + o * spread, wet)
def wob(x, depth=.006, f=.7, drift=.004): # a tape that has been lying in the wet
    n = len(x); t = np.arange(n) / SR; p = R.uniform(0, 6, 3); return speed(x, 1 + depth * np.sin(6.28 * f * t + p[0]) + drift * np.sin(6.28 * .17 * t + p[1]) + depth * .4 * np.sin(6.28 * 3.1 * t + p[2]))
def piano(m, dur=9, k=0, det=11, soft=False): # an upright nobody has tuned since the war
    x, q = (PPP if soft else PNO).get(m, k); x = x / np.abs(x).max() * .5; n = int(dur * SR); a = speed(x, q)[:n]; b = speed(x, q * 2 ** (-det / 1200))[:n]; b = np.pad(b, ((0, max(0, len(a) - len(b))), (0, 0)))[:len(a)]; y = a * .62 + b * .5; return wob(lp(y, 3200, 2)) [:n] * 1
def box(m, dur=4, vel=1): # a music box in another room
    x, q = BOX.get(m, 0); x = x / np.abs(x).max() * .5; y = speed(x, q)[:int(dur * SR)]; y = hp(lp(y, 5200, 2), 500, 2); y[:len(y)] *= env(len(y), (0, 1), (dur * .8, .6), (dur, 0)); return y * vel
def tune(c, t, inst, beat=1.0, tr=0, g=1, pan=0, wet=1, notes=LUL, slow=0, dry=.4, **k):
    b = beat
    for i, (m, l) in enumerate(notes): x = inst(m + tr); c.add(x, t + R.uniform(-.03, .03), g * R.uniform(.82, 1), pan, wet, dry=dry); t += l * b; b *= 1 + slow
    return t
def pad(ms, I, T, a=3, r=4, win=.45, g=None): # a chord held until it is weather
    y = 0
    for i, m in enumerate(ms): y = y + stretch(note(I, m, 5, .3, .3, skip=.4), T, win) * (g[i] if g else 1)
    return y / len(ms) ** .5 * swell(len(y), a, r, 1.5)
def rev(x): return x[::-1].copy()

def menu():
    c = Canvas(56, True, T=6.5); c.add(pad([40, 47, 52, 55], CEL, 34, 9, 10), 0, .55, 0, .5); c.add(pad([40, 48, 52, 54], CEL, 34, 9, 10), 27, .5, 0, .5); c.add(pad([64, 71], FLU, 26, 8, 9), 14, .16, .2, .9)
    for t, m in [(0, 28), (13, 28), (28, 24), (42, 23)]: sec(c, BAS, m, t, 13, .5, 0, 4, 5, .4)
    tune(c, 5, lambda m: piano(m, 8), 1.5, -12, .62, -.15, .8, LUL[:5]); tune(c, 31, lambda m: piano(m, 9, 1), 1.55, -12, .55, .1, .9, LUL[5:]); c.add(piano(28, 13), 26.5, .55, 0, .6); c.add(piano(23, 13), 42, .5, 0, .6)
    tune(c, 45, box, 1.05, 12, .1, .45, 1.6, LUL[:5], .05, dry=.1); c.add(rev(W('bow_17')), 18, .16, -.4, 1); return master(c.out(), -23, 8000, loop=True)
def deep(): # the forest floor of the score: mostly not there
    c = Canvas(64, True, T=7, dark=1500)
    for t, m, d, g in [(0, 28, 15, .8), (9, 35, 10, .35), (24, 28, 12, .6), (30, 29, 11, .4), (44, 24, 15, .75), (50, 36, 11, .3)]: sec(c, BAS, m, t, d, g, 0, 5, 6, .5)
    for t, m, d, g in [(3, 40, 12, .26), (27, 41, 9, .22), (47, 43, 11, .24)]: sec(c, CEL, m, t, d, g, -.2, 4, 5, .9)
    c.add(lp(stretch(W('Sus8'), 64, .8), 260) * swell(64 * SR, 12, 12, 1), 6, .5, 0, .3); c.add(lp(stretch(W('ambience1'), 40, .6), 900) * swell(40 * SR, 12, 12, 1), 38, .13, .3, .8); c.add(stretch(W('gong_p'), 30, .7) * swell(30 * SR, 9, 12, 1), 16, .2, -.3, .8)
    return master(c.out(), -25, 5000, loop=True)
def watch(): # you are being looked at. High, thin, not quite a note
    c = Canvas(40, True, T=5, dark=5000)
    for t, m, d, g, p in [(0, 88, 15, .2, -.5), (4, 89, 14, .17, .5), (13, 83, 15, .2, .1), (20, 88, 13, .18, -.3), (24, 90, 13, .14, .55), (31, 84, 13, .18, -.1)]: sec(c, VTR, m, t, d, g, p, 6, 6, .8, 1)
    c.add(pad([76, 77], VLN, 40, 9, 9, .5), 0, .24, 0, .8); c.add(pad([64, 65], FLU, 30, 9, 9, .3), 9, .1, -.2, .9)
    for t, f, g, r in [(5, 'rub12', .17, .72), (21, 'rub10', .17, .66), (33.5, 'rub2', .13, .7)]: x = W(f); c.add(lp(speed(x / np.abs(x).max() * .5, r), 1800), t, g, R.uniform(-.5, .5), 1.1, dry=.4)
    c.add(W('bow_13') * .5, 15, .3, .5, 1); sec(c, BAS, 28, 2, 16, .35, 0, 6, 7, .5); sec(c, BAS, 29, 22, 15, .3, 0, 6, 7, .5); return master(c.out(), -25, 9500, loop=True)
def stalk(): # it walks when you walk
    c = Canvas(48, True, T=4.5, dark=2200); H = [W('hit_pp1'), W('hit_pp2'), W('hit_mp1'), W('hit_mp2')]
    for i in range(16): t = i * 3; x = lp(H[i % 4] / np.abs(H[i % 4]).max(), 420); c.add(x, t, .5, 0, .35); c.add(lp(H[(i + 1) % 4] / np.abs(H[(i + 1) % 4]).max(), 300), t + (.62 if i % 4 != 3 else 1.1), .33, .1, .35)
    for t, m in [(0, 28), (12, 29), (24, 28), (36, 27)]: sec(c, BTR, m, t, 13.5, .5, .15, 3, 4, .4, bend=None); sec(c, CTR, m + 12, t + 1, 12, .2, -.3, 4, 4, .6); sec(c, CTR, m + 18, t + 6, 8, .15, .4, 4, 3, .7)
    sec(c, VLA, 59, 4, 18, .16, .4, 5, 5, .9, 2, bend=[(0, 0), (6, 0), (16, 1.1), (18, 1.1)]); sec(c, VLA, 65, 27, 19, .14, -.4, 6, 5, .9, 2, bend=[(0, 0), (4, 0), (17, -1.2), (19, -1.2)])
    for t, m in [(10.5, 28), (34.5, 27)]: sec(c, TUB, m + 6, t, 8, .22, 0, 3, 4, .8, 1)
    x = W('rub7'); c.add(speed(x / np.abs(x).max() * .5, .5), 19, .3, -.5, 1); c.add(W('scrape_1') * .4, 43, .16, .6, 1.2)
    return master(c.out() * env(c.n, (0, .5), (9, .9), (17, 1.15), (19, .55), (22, .3), (26, .35), (38, 1), (43, 1.3), (45, .6), (48, .5)), -23, 7000, loop=True) # it comes closer and lets go again
def hit(): # first there was nothing. The recording starts on the blow; music.js makes the silence before it
    c = Canvas(12, False, T=3.4, dark=3600); n = lambda x: x / np.abs(x).max()
    c.add(n(W('bassdrum_hit_ff')), 0, 1.0, 0, .5); c.add(lp(speed(n(W('bassdrum_hit_ff')), .6), 160), .01, .9, 0, .2); c.add(n(W('gong_fff')), .01, .42, .1, .5); c.add(n(W('Timpani1_Hit_v4')), .01, .5, -.2, .5); c.add(speed(n(W('scrape_mf')), .7), 0, .3, .3, .5)
    for m, p in [(28, 0), (29, .2), (34, -.2)]: c.add(note(BAF, m, 3.2, .01, 2.4), 0, .75, p, .4)
    for m, p in [(40, -.4), (41, .4), (46, 0)]: c.add(note(CEF, m, 2.6, .01, 2), .01, .6, p, .5)
    for m, p in [(34, .1), (35, -.1)]: c.add(note(TUB, m, 2.8, .02, 2.2), .01, .5, p, .5)
    for i, m in enumerate([88, 89, 91, 94, 95]): c.add(note(VTF, m, 11.6, .02, 4, bend=[(0, -.6), (.25, 1), (2.5, 1.6), (11.6, 4 + i * .4)]) * env(int(11.6 * SR), (0, 1), (.5, .9), (1.6, .3), (6, .34), (11, .1)), .02, .3, (i - 2) * .35, .5)
    for i in range(24): # and then it runs
        t = 1.45 + i * .4; 
        if t < 11: c.add(lp(n(W('hit_mf1' if i % 3 == 0 else 'hit_mp1')), 260), t, (.4 if i % 3 == 0 else .24) * (1 if t < 7 else (11 - t) / 4), 0, .2); c.add(note(CTF, 40 + (i % 3 == 2), .42, .01, .12), t, .3 * (1 if t < 7 else (11 - t) / 4), -.25, .3); c.add(note(BTF, 28 + (i % 3 == 2), .42, .01, .12), t, .34 * (1 if t < 7 else (11 - t) / 4), .2, .25)
    return master(c.out() * env(c.n, (0, 1), (10, 1), (12, 0)), -17.5, 8500, peak=.72)
def after(): # it has gone past. You find out that you were holding your breath
    c = Canvas(17, False, T=6); [sec(c, CEL, m, 0, 11, .3, p, 2.2, 7, .8) for m, p in [(40, -.3), (47, .3), (54, 0)]]; sec(c, BAS, 28, 0, 13, .7, 0, 1.5, 9, .5); x = W('gong_p'); c.add(x / np.abs(x).max(), 0, .22, 0, .6); c.add(piano(40, 10, soft=True), 3.4, .6, -.2, .9); c.add(piano(54, 9, soft=True), 5.6, .4, .1, 1); return master(c.out() * env(c.n, (0, 1), (13, 1), (17, 0)), -25, 6000)
def taken(): # everything is pulled out of the room, and then you are somewhere else
    c = Canvas(18, False, T=7.5, dark=1800); g = W('gong_f')[:int(2.2 * SR)]; c.add(rev(g / np.abs(g).max()) * env(len(g), (0, 0), (2.05, 1), (2.2, 1)), 0, .3, 0, .3); t = np.arange(int(5 * SR)) / SR; f = 62 * np.exp(-t * .55) + 24; c.add((np.sin(6.283 * np.cumsum(f) / SR) * np.exp(-t * .8) * np.minimum(1, t / .01))[:, None].repeat(2, 1), 2.2, .55, 0, .2)
    c.add(pad([28, 29, 35], BAS, 15, .3, 9, .7), 2.2, .7, 0, .7); c.add(pad([64, 65, 71], FLU, 13, 3, 7, .3), 4, .16, 0, 1.2); tune(c, 6.5, box, 1.35, 0, .1, -.4, 2, LUL[:4], .1, dry=.05); return master(c.out() * env(c.n, (0, 1), (14, 1), (18, 0)), -23, 5000)
def lost(): # alone in it
    c = Canvas(60, True, T=8, dark=3400); c.add(pad([52, 59], FLU, 40, 10, 12, .4), 0, .3, -.2, .8); c.add(pad([52, 58], FLU, 34, 10, 12, .4), 29, .26, .25, .8)
    for t, m, p in [(2, 75, -.6), (12, 78, .5), (23, 74, -.3), (33, 75, .6), (45, 82, 0)]: c.add(note(GLA, m, 15, 5, 7), t, .2, p, 1)
    tune(c, 8, lambda m: wob(box(m), .009, .5), 1.25, 0, .17, -.45, 1.8, LUL[:4], .04, dry=.12); tune(c, 39, lambda m: wob(box(m), .012, .4), 1.4, 0, .15, .5, 1.8, LUL[4:], .08, dry=.1)
    for t, m, d in [(0, 28, 16), (18, 27, 14), (34, 28, 14), (47, 23, 14)]: sec(c, BAS, m, t, d, .5, 0, 5, 6, .6)
    x = W('extralong'); c.add(lp(speed(x / np.abs(x).max(), .33), 1400), 24, .055, .4, 1.6, dry=.1); x = W('siren3'); c.add(lp(speed(x / np.abs(x).max(), .4), 1200), 50, .06, -.5, 1.6, dry=.05); c.add(rev(W('gong_2_mp')) * .3, 10, .3, 0, .8); return master(c.out(), -23.5, 7500, loop=True)
def rise(): # a tone that climbs for ever and never arrives (Shepard, Risset). One octave a round, so the loop closes on itself
    T, X = 24, 3.0; c = Canvas(T, True, T=2.8, dark=3000); L = int((T + X) * SR); t = np.arange(L) / SR
    for I, base, pan, g in [(CTR, 33, -.45, 1), (ATR, 33, .45, .8), (CTR, 40, .2, .7), (VTR, 40, -.15, .55)]:
        for o in range(5):
            m0 = base + 12 * o; src = min(I.n, key=lambda a: abs(a - m0 - 6)); x = raw(LIB + I.n[src][0]); x = x * (.1 / rms(x)); r = 2 ** ((m0 - src) / 12 + t / T); y = speed(chain(x[int(.3 * SR):int(len(x) * .8)], int(r.sum()) + SR, int(.6 * SR)), r)[:L]; u = (o + t[:len(y)] / T) / 5; a = np.sin(np.pi * u) ** 2; f = np.minimum(1, np.minimum(t, T + X - t) / X)[:len(y)]; c.add(y * (a * np.sin(f * np.pi / 2))[:, None], 0, g * .4, pan, .5)
    return master(c.out(), -23, 7500, loop=True)
def found():
    c = Canvas(27, False, T=6)
    for t, ch, d in [(0, [40, 47, 55, 59], 8), (6.2, [36, 48, 55, 64], 8), (12.4, [43, 50, 59, 62], 8), (18.5, [35, 47, 54, 63], 8.4)]: [sec(c, CEL if m < 57 else VLA, m, t, d, .3, p, 2, 2.6, .7) for m, p in zip(ch, [0, -.35, .35, .1])]
    for t, m in [(0, 28), (6.2, 24), (12.4, 31), (18.5, 23)]: sec(c, BAS, m, t, 8, .55, 0, 1.5, 3, .4)
    tune(c, 1.2, lambda m: piano(m, 7, soft=True), 1.5, 0, .55, -.1, .9, LUL[:7]); sec(c, SOL, 76, 7, 6, .1, .3, 2, 2, 1, 1); sec(c, SOL, 79, 12.6, 6, .1, .2, 1.5, 3, 1, 1); sec(c, VLA, 65, 20, 6.4, .2, .3, 3, 3, 1); sec(c, BAS, 29, 20.5, 6, .3, 0, 3, 3, .6)
    return master(c.out() * env(c.n, (0, 1), (23, 1), (27, 0)), -22, 7500)
CH = [(28, [40, 47, 55, 59]), (24, [40, 48, 55, 60]), (21, [40, 45, 52, 60]), (23, [42, 47, 53, 59])] # the walk home: four bars of twelve seconds, and the last one is wrong
def home():
    c = Canvas(48, True, T=5.5); D1, D2 = W('hit_mp1'), W('hit_pp1')
    for b, (lo, ch) in enumerate(CH):
        t = b * 12; sec(c, BAS, lo, t - .3, 13, .6, 0, 1.2, 3, .4); sec(c, BAS, lo + 12, t - .3, 13, .25, .1, 2, 3, .5); [sec(c, CEL if m < 56 else VLA, m, t - .4, 13.4, .25, p, 2.2, 3, .7) for m, p in zip(ch, [0, -.4, .4, .15])]
        for i in range(4): c.add(lp(D1 / np.abs(D1).max(), 330), t + i * 3, .42 if i == 0 else .28, 0, .4); c.add(lp(D2 / np.abs(D2).max(), 260), t + i * 3 + 1.5, .13, 0, .4)
    t = 2
    for m, l in LUL[:4]: sec(c, VLA, m - 12, t, l * 2.2 + 1.4, .3, .25, .7, 1.4, .9); t += l * 2.2
    t = 25.5
    for m, l in LUL[4:]: sec(c, CEL, m - 12, t, l * 1.9 + 1.4, .28, -.3, .7, 1.4, .9); t += l * 1.9
    tune(c, 38.5, lambda m: wob(box(m), .008), 1.3, 0, .1, .4, 1.8, LUL[:4], .05, dry=.1); return master(c.out(), -22, 7000, loop=True)
def home2(): # the same bars with something in them
    c = Canvas(48, True, T=3.6, dark=3000)
    for b, (lo, ch) in enumerate(CH):
        t = b * 12; sec(c, BTR, lo, t - .3, 13, .5, .1, 2, 3, .3); [sec(c, CTR if m < 56 else ATR, m, t + i * .7, 12.6 - i * .7, .22, p, 3, 3, .6) for i, (m, p) in enumerate(zip(ch, [0, -.5, .5, .2]))]; sec(c, VTR, [83, 84, 81, 77][b], t + 3, 9.5, .09, -.4, 4, 4, .9, 1); sec(c, VTR, [84, 85, 82, 78][b], t + 5, 8, .07, .5, 4, 3, .9, 1)
        for i in range(8): x = W('hit_pp2'); c.add(lp(x / np.abs(x).max(), 240), t + i * 1.5 + .75, .3, 0, .3)
    x = W('rub10'); c.add(speed(x / np.abs(x).max(), .55), 30, .12, .5, 1); return master(c.out(), -23, 8000, loop=True)
def last(): # the light through the trees, and you must not run
    c = Canvas(48, True, T=4.5, dark=4000); up = [(64, 0), (66, 6), (67, 12), (69, 18), (71, 24), (72, 30), (71, 36), (77, 42)]
    for m, t in up: sec(c, VLN, m + 12, t - .3, 7.4, .17, .3, 1.5, 1.6, .8); sec(c, VLA, m, t - .3, 7.4, .24, -.3, 1.5, 1.6, .7)
    for b, (lo, ch) in enumerate(CH):
        t = b * 12; sec(c, CEF, lo + 12, t - .1, 12.8, .3, 0, .6, 2.5, .5); x = W('Timpani1_Roll'); r = x / np.abs(x).max(); c.add(speed(r, 2 ** ((lo - 28) / 12))[:int(12 * SR)] * swell(min(12 * SR, len(speed(r, 2 ** ((lo - 28) / 12)))), 9, 2.5, 2.5), t, .28, 0, .5)
        for i in range(24): c.add(note(CTR, [lo + 24, lo + 24, lo + 31][i % 3], .5, .02, .2, skip=i % 5 * .3), t + i * .5, .2 * (.7 + .3 * (i % 6 == 0)), .25, .4)
        for i in range(8): x = W('hit_mp2'); c.add(lp(x / np.abs(x).max(), 280), t + i * 1.5, .36 if i % 2 == 0 else .2, 0, .3)
    return master(c.out(), -22, 8500, loop=True)
def end_home():
    c = Canvas(40, False, T=7)
    for t, ch, lo, d in [(0, [40, 47, 55, 59], 28, 9), (7.5, [40, 48, 55, 60], 24, 9), (15, [43, 50, 55, 59], 31, 9), (22.5, [42, 47, 54, 59], 23, 9), (30, [40, 47, 52, 59], 28, 9.8)]: sec(c, BAS, lo, t, d, .5, 0, 1.6, 3, .4); [sec(c, CEL if m < 56 else VLA, m, t, d, .24, p, 2.2, 2.8, .8) for m, p in zip(ch, [0, -.4, .4, .1])]
    tune(c, 2, lambda m: piano(m, 9), 1.9, 0, .7, -.05, .8, LUL); sec(c, SOL, 83, 16, 7, .07, .3, 3, 3, 1.2, 1); sec(c, SOL, 78, 23, 7, .07, .2, 3, 3, 1.2, 1); c.add(piano(77, 8, soft=True), 33.4, .34, .5, 1.4); c.add(note(GLA, 77, 7, 2, 4), 33, .05, .5, 1.5) # one note more than was sent in
    return master(c.out() * env(c.n, (0, 1), (36, 1), (40, 0)), -21, 7500)
def end_lost():
    c = Canvas(36, False, T=8, dark=1700)
    for m, p in [(52, -.5), (53, .5), (58, 0), (64, -.2), (65, .3)]: sec(c, CEL if m < 60 else VLA, m, 0, 26, .22, p, 3, 10, .9, 2, bend=[(0, 0), (3, 0), (24, -6), (26, -6)])
    sec(c, BAS, 28, 0, 18, .7, 0, 2, 7, .5); sec(c, BAS, 27, 15, 19, .7, 0, 5, 9, .6); x = W('gong_mf'); c.add(speed(x / np.abs(x).max(), .7), 0, .3, 0, .6); t = tune(c, 13, lambda m: wob(box(m), .012, .35), 1.0, 0, .34, .2, 1.8, LUL + LUL[:4], .11, dry=.14)
    return master(c.out() * env(c.n, (0, 1), (31, 1), (36, 0)), -22, 6500)
def end_car(): # it sounds like being saved, for as long as you believe it
    c = Canvas(16, False, T=5); [sec(c, CEL if m < 57 else VLA, m, 0, 15, .3, p, 1.6, 3, .7) for m, p in [(40, 0), (47, -.4), (56, .4), (59, .1), (64, -.1)]]; sec(c, BAS, 28, 0, 15, .55, 0, 1.4, 3, .4); tune(c, 1.2, lambda m: piano(m, 6), 1.3, 0, .55, 0, .8, [(71, 1), (68, 1), (64, 1), (71, 2)]); a = c.out(); n = int(24 * SR); tt = np.arange(n) / SR; a = speed(a, 2 ** (np.interp(tt, [0, 6.5, 10, 24], [0, 0, -5, -26]) / 12)); a = lp(a, 7000) * env(len(a), (0, 1), (7, 1), (17, .5), (len(a) / SR, 0))
    d = Canvas(30, False, T=8, dark=1500); d.add(a, 0, 1, 0, .25); d.add(pad([28, 29, 34], BAS, 22, 5, 9, .7), 7, .8, 0, .7); x = W('gong_mf'); d.add(speed(x / np.abs(x).max(), .5), 9, .3, 0, .7); d.add(pad([64, 65], FLU, 18, 5, 8, .3), 10, .14, 0, 1.2); return master(d.out() * env(d.n, (0, 1), (26, 1), (30, 0)), -21.5, 7000)
def pulse(): # one beat, for counting down with
    c = Canvas(1.6, False, T=1.2, dark=900); x = W('hit_mp1'); c.add(lp(x / np.abs(x).max(), 300), 0, 1, 0, .25); c.add(note(BTF, 28, .5, .005, .3), 0, .5, 0, .2); return master(c.out() * env(c.n, (0, 1), (.9, .7), (1.6, 0)), -22, 1200)
# ---- phrases for the search. One at a time, with a long nothing in between
def P(D, f, L=-24.5, top=7000, **h):
    def g(): c = Canvas(D, False, **{"T": 6.5, **h}); f(c); return master(c.out() * env(c.n, (0, 1), (D - 4, 1), (D, 0)), L, top)
    return g
n1 = lambda pat: W(pat) / np.abs(W(pat)).max()
p1 = P(15, lambda c: [sec(c, CEL, 40, 0, 8, .6, -.2, 3, 4), sec(c, CEL, 41, 5, 8, .5, .2, 3, 4.5), sec(c, BAS, 28, 0, 13, .5, 0, 4, 6)])
p2 = P(16, lambda c: [c.add(piano(28, 15), 0, 1, -.1, .6), c.add(piano(35, 13), .05, .5, .1, .6), c.add(piano(53, 9, soft=True), 4.6, .5, .3, 1)])
p3 = P(15, lambda c: [c.add(note(GLA, 75, 10, 4, 5), 0, .4, -.5, 1), c.add(note(GLA, 74, 10, 4, 5), 4, .4, .5, 1)], L=-27)
p4 = P(14, lambda c: [c.add(rev(n1('bow_20')), 0, .5, .4, .9), c.add(n1('bow_7'), 6, .3, -.4, 1), sec(c, BAS, 29, 2, 10, .1, 0, 4, 5)], L=-27)
p5 = P(16, lambda c: [sec(c, BAF, 35, 0, 13, .7, 0, 2, 6, bend=[(0, 0), (3, 0), (5, -1), (7, -1), (10, -7), (13, -7)]), sec(c, CEL, 47, 0, 13, .25, .3, 3, 6, .9, bend=[(0, 0), (3, 0), (5, -1), (7, -1), (10, -7), (13, -7)])])
p6 = P(18, lambda c: [c.add(n1('gong_p'), 0, .6, 0, .7), sec(c, TUB, 34, 3, 8, .25, 0, 3, 4, 1, 1)], L=-26)
p7 = P(16, lambda c: tune(c, 1, lambda m: wob(box(m), .01), 1.3, 0, .5, .35, 2, LUL[:5], .05, dry=.08), L=-29, T=8)
p8 = P(15, lambda c: [sec(c, VLN, 88, 0, 11, .3, -.4, 4, 5, .9, 1), sec(c, VLN, 89, 2.5, 10, .28, .4, 4, 5, .9, 1), sec(c, BAS, 28, 1, 11, .4, 0, 4, 5)], L=-27.5, top=9000)
p9 = P(16, lambda c: [c.add(pad([64, 71], FLU, 12, 4, 6, .3), 0, .4, 0, .9), sec(c, TUB, 28 + 6, 1, 9, .3, 0, 3, 5, .9, 1), sec(c, BAS, 22, 1, 11, .5, 0, 4, 6)])
p10 = P(14, lambda c: [c.add(piano(71, 7), 0, .7, .2, 1.2), c.add(piano(70, 8, 1), 2.7, .6, -.2, 1.2)], L=-27)
p11 = P(16, lambda c: [c.add(note(VIB, 67, 10, 2, 5), 0, .4, -.4, 1), c.add(note(VIB, 66, 10, 2, 5), 3.5, .4, .4, 1), sec(c, BAS, 24, 0, 12, .4, 0, 3, 6)], L=-26)
p12 = P(13, lambda c: [c.add(lp(speed(n1('rub10'), .5), 1500), 0, .7, .4, 1.1), c.add(lp(speed(n1('rub2'), .45), 1300), 4.5, .5, -.5, 1.1)], L=-27)
LOOPS = ['menu', 'deep', 'watch', 'stalk', 'lost', 'rise', 'home', 'home2', 'last']; ONE = ['pulse', 'hit', 'after', 'taken', 'found', 'end_home', 'end_lost', 'end_car'] + [f'p{i}' for i in range(1, 13)]
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); os.makedirs(HERE + '/wav', exist_ok=True)
    for name in sys.argv[2:] or LOOPS + ONE:
        R.bit_generator.state = np.random.default_rng(sum(map(ord, name))).bit_generator.state; x = globals()[name](); np.save(HERE + f'/wav/{name}.npy', x.astype(np.float32)); kb = save(name, x, out, 5, name in LOOPS) // 1000
        S = lufs(x, False); print(f'{name:9} {len(x) / SR:5.1f}s {kb:4}kB  {lufs(x):6.1f} LUFS  max moment {S.max():6.1f}  quietest {S.min():6.1f}  peak {20 * np.log10(np.abs(x).max()):5.1f}', flush=True)
