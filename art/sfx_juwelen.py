"""Short effects for Juwelen, made from scratch: python sfx_juwelen.py. D minor, so that they fit the music (92 and 126 bpm).
Glass and thin metal instead of the iron of Glut. Writes MP3 into the game and prints peak, loudness and the strongest tone of every file."""
import os, subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
import pyloudnorm as pyln, soundfile as sf
SR = 44100; rng = np.random.default_rng(11)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'skins', 'juwelen', 'audio'); os.makedirs(OUT, exist_ok=True)
T = lambda d: np.arange(int(d * SR)) / SR
N = dict(C=0, D=2, E=4, F=5, Fs=6, G=7, A=9, Bb=10)
f = lambda n: 440 * 2 ** ((12 * (int(n[-1]) + 1) + N[n[:-1]] - 69) / 12)
def filt(x, lo=None, hi=None):
    if lo: x = sosfilt(butter(2, lo, 'hp', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(2, min(hi, 20000), 'lp', fs=SR, output='sos'), x)
    return x
noise = lambda d: rng.standard_normal(int(d * SR))
def env(x, a=.001, tau=.2): t = np.arange(len(x)) / SR; return x * np.minimum(1, t / a) * np.exp(-t / tau)
def modal(fr, parts, d): t = T(d); return sum(a * np.sin(2 * np.pi * fr * r * t + i) * np.exp(-t / tau) for i, (r, a, tau) in enumerate(parts) if fr * r < 19000)
def glass(fr, d=1.2, hard=1): return modal(fr, [(1, 1, .42), (2.32, .5 * hard, .22), (4.25, .3 * hard, .1), (6.63, .16 * hard, .05), (1.004, .5, .4)], d) * np.minimum(1, T(d) / .0008)
def vibes(fr, d=1.5): t = T(d); return modal(fr, [(1, 1, .8), (4, .28, .25), (9.9, .06, .05)], d) * (1 + .18 * np.sin(2 * np.pi * 5.6 * t))
def thump(f0, f1, d=.35, tau=.12): t = T(d); return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .025)) / SR) * np.exp(-t / tau)
def strings(fr, d, a=.03):
    t = T(d); x = 0
    for det in (.994, 1, 1.006): ph = 2 * np.pi * fr * det * t + rng.random() * 6; x = x + sum(np.sin(k * ph) / k ** 1.25 for k in range(1, 12) if k * fr < 9000)
    return x / 3 * np.minimum(1, t / a) * np.minimum(1, (d - t) / .12)
def put(b, x, at, g=1, pan=0):
    i = int(at * SR); x = x[:max(0, b.shape[1] - i)] * g; b[0, i:i + len(x)] += x * np.cos((pan + 1) * np.pi / 4) * 1.2; b[1, i:i + len(x)] += x * np.sin((pan + 1) * np.pi / 4) * 1.2
def room(b, wet, size):
    d = T(size * 1.6); out = b.copy()
    for ch in (0, 1): ir = filt(rng.standard_normal(len(d)) * np.exp(-d / (size / 4.5)), 500, 9000); out[ch] += wet * fftconvolve(b[ch], ir / np.sqrt((ir ** 2).sum()))[:b.shape[1]]
    return out
buf = lambda d: np.zeros((2, int(d * SR)))
def splinters(b, n, start, span, g, lo=2200, hi=9500):
    """Many small pieces that ring, dense at first and thinner later."""
    for _ in range(n): put(b, modal(rng.uniform(lo, hi), [(1, 1, rng.uniform(.015, .07)), (1.61, .5, .02), (2.7, .3, .012)], .25), start + span * rng.random() ** 2.2, g * rng.uniform(.2, 1), rng.uniform(-.8, .8))
S = {}
def sound(level, wet=.2, size=1):
    def deco(fn):
        b = room(fn(), wet, size) if wet else fn(); n = int(.04 * SR); b[:, -n:] *= np.linspace(1, 0, n); S[fn.__name__] = (np.tanh(b / np.abs(b).max() * 1.1) / np.tanh(1.1), level); return fn
    return deco

@sound(.42)
def spin(): b = buf(.9); splinters(b, 26, 0, .45, .5, 1500, 5000); put(b, filt(env(noise(.4), .08, .1), 900, 6000), 0, .5); put(b, thump(150, 70, .2, .05), 0, .5); return b
@sound(.4, .12, .6)
def land(): b = buf(.4); put(b, glass(f('D6'), .35, .7), 0, .7); put(b, filt(env(noise(.03), .0003, .004), 2500), 0, .5); put(b, thump(220, 110, .1, .02), 0, .5); return b
def star(ns):
    b = buf(1.8)
    for i, n in enumerate(ns): put(b, vibes(f(n), 1.6), i * .06, .7, (i - 1) * .4); put(b, glass(f(n) * 2, 1.2), i * .06, .3, (1 - i) * .4)
    put(b, thump(130, 50, .4, .1), 0, .7); return b
@sound(.55, .3, 1.4)
def star1(): return star(['D5', 'A5'])
@sound(.6, .3, 1.4)
def star2(): return star(['F5', 'D6'])
@sound(.7, .3, 1.4)
def star3(): return star(['Fs5', 'A5', 'D6', 'Fs6'])
@sound(.5, .15, 1)
def tension():  # 1.7 s: ticking lock, heartbeat, strings that slide up
    d = 1.75; b = buf(d); t = T(d); x = t / d
    for det in (.99, 1, 1.012): ph = 2 * np.pi * np.cumsum(f('D4') * det * 2 ** (x * .5)) / SR; put(b, sum(np.sin(k * ph) / k ** 1.3 for k in range(1, 9)) * (.6 + .4 * np.sin(2 * np.pi * 13 * t)) * x ** .8, 0, .16)
    k, at = 0, 0.
    while at < 1.65: put(b, modal(3100 if k % 2 else 2500, [(1, 1, .008), (2.3, .5, .004)], .05), at, .55, .3 if k % 2 else -.3); at += .19 - .085 * at / 1.7; k += 1
    for at in (0, .45, .86, 1.22, 1.5): put(b, thump(85, 40, .3, .09), at, .9)
    return b
@sound(.45, .2, 1)
def alarm(): b = buf(.8); [put(b, filt(np.sign(np.sin(2 * np.pi * fr * T(.18))) * np.sin(np.pi * T(.18) / .18), 300, 3000), i * .2, .4) for i, fr in enumerate((740, 587, 740))]; return b
@sound(.36, .25, 1)
def charge():  # the group lights up: a finger on the rim of a glass
    d = .6; b = buf(d); t = T(d); e = np.sin(np.pi * np.minimum(1, t / .48)) ** 1.5
    for i, n in enumerate(('D5', 'A5', 'D6')): put(b, np.sin(2 * np.pi * f(n) * (1 + .012 * t / d) * t) * e * (1 + .3 * np.sin(2 * np.pi * 21 * t)), 0, .4, (i - 1) * .5)
    put(b, filt(noise(d), 5000) * e * (t / d) ** 2, 0, .3); return b
def shatter(n, d, low):
    b = buf(d); put(b, filt(env(noise(.25), .0003, .03), 1800), 0, .9); put(b, thump(190, 60, .3, .06), 0, .5 * low); splinters(b, n, 0, d * .65, .55); splinters(b, n // 4, .01, .2, .7, 1200, 2600); return b
@sound(.58, .16, .9)
def shatter1(): return shatter(34, .9, .8)
@sound(.68, .2, 1.2)
def shatter2(): return shatter(64, 1.3, 1.3)
@sound(.8, .25, 1.6)
def shatter3(): b = shatter(120, 1.9, 2.2); put(b, filt(env(noise(.9), .001, .2), 60, 900), 0, .8); return b
def run(ns, step, d, bass=None):
    b = buf(len(ns) * step + d)
    for i, n in enumerate(ns): put(b, vibes(f(n), d), i * step, .6, (-1) ** i * .3); put(b, glass(f(n) * 2, .6), i * step, .22, (-1) ** i * -.4)
    if bass: put(b, strings(f(bass), .5, .01), 0, .35)
    return b
@sound(.5)
def pay1(): return run(['D5', 'F5', 'A5'], .06, .8)
@sound(.56)
def pay2(): return run(['D5', 'F5', 'A5', 'C6', 'D6'], .055, .9, 'D3')
@sound(.62)
def pay3(): return run(['D5', 'F5', 'G5', 'A5', 'C6', 'D6', 'F6', 'A6'], .05, 1.1, 'D3')
@sound(.5, .2, 1)
def field(): b = buf(.8); put(b, vibes(f('D5'), .7), 0, .7); put(b, glass(f('A5'), .5), .02, .4); put(b, filt(env(noise(.12), .002, .03), 3000), 0, .25); return b
@sound(.55, .15, 1)
def fly(): d = .55; b = buf(d); t = T(d); x = t / d; put(b, filt(noise(d), 700, 9000) * x ** 2.2, 0, .55); put(b, np.sin(2 * np.pi * np.cumsum(f('D5') * 2 ** (x * 1.6)) / SR) * x ** 1.2, 0, .45); splinters(b, 12, .1, .4, .2); return b
@sound(.88, .22, 1.4)
def slam():  # a multiplier hits the amount
    b = buf(1.5); put(b, thump(170, 38, .8, .2), 0, 1.5); put(b, filt(env(noise(.5), .0005, .06), 120, 6000), 0, .9); splinters(b, 46, .01, .7, .4)
    for i, n in enumerate(('D5', 'A5', 'D6')): put(b, glass(f(n), 1.2), 0, .4, (i - 1) * .5)
    put(b, strings(f('D3'), .6, .005), 0, .4); return b
@sound(.45)
def chain(): b = buf(.8); put(b, glass(f('D5'), .7), 0, .6, -.3); put(b, glass(f('A5'), .7), .07, .6, .3); put(b, modal(1800, [(1, 1, .01), (2.7, .6, .006)], .05), 0, .5); return b
def hit(chord, size):
    d = 2.2 + size * .3; b = buf(d); put(b, thump(150, 36, 1, .3), .42, 1.3); put(b, filt(noise(.45), 800, 9000) * (T(.45) / .45) ** 2.5, 0, .5)  # the word flies together first
    splinters(b, 40 + 25 * size, .42, 1, .35); put(b, filt(env(noise(1.6), .001, .3), 90, 7000), .42, .45)
    for i, n in enumerate(chord): put(b, strings(f(n), 1.1 + .25 * size, .012), .42, .36, (i - 1.5) * .4); put(b, vibes(f(n) * 2, 1.6), .42 + i * .04, .3, (1.5 - i) * .4)
    return b
@sound(.82, .25, 1.6)
def tier1(): return hit(['D3', 'A3', 'D4', 'F4'], 0)
@sound(.87, .27, 1.8)
def tier2(): return hit(['Bb2', 'F3', 'Bb3', 'D4', 'F4'], 1)
@sound(.92, .3, 2.2)
def tier3(): return hit(['D3', 'A3', 'D4', 'Fs4', 'A4', 'D5'], 2)
@sound(.3, 0)
def tick(): b = buf(.08); put(b, modal(f('D7'), [(1, 1, .014), (2.32, .5, .008)], .07), 0, 1); return b
@sound(.42, .15, .7)
def gem(): b = buf(.5); put(b, glass(f('D6'), .45), 0, .7, -.2); put(b, glass(f('A6'), .4), .04, .4, .3); return b
@sound(.8, .28, 1.6)
def total():
    b = run(['A5', 'D6'], .1, 1.7); put(b, thump(140, 42, .6, .16), .1, 1.1); splinters(b, 30, .1, .8, .3)
    for i, n in enumerate(('D3', 'A3', 'D4', 'Fs4')): put(b, strings(f(n), 1.2, .01), .1, .3, (i - 1.5) * .4)
    return b
@sound(.8, .28, 1.8)
def free():  # three stars: harp upwards, then the strike at 0.9 s
    b = buf(3)
    for i, n in enumerate(('D4', 'F4', 'A4', 'C5', 'D5', 'F5', 'A5', 'C6', 'D6', 'F6', 'A6')): put(b, vibes(f(n), 1.2), i * .078, .32 + i * .03, (i % 3 - 1) * .5)
    t = T(.9); put(b, filt(noise(.9), 1500, 10000) * (t / .9) ** 3, 0, .5)
    for i, n in enumerate(('D3', 'A3', 'D4', 'Fs4', 'A4')): put(b, strings(f(n), 1.8, .01), .9, .34, (i - 2) * .3); put(b, glass(f(n) * 4, 1.6), .9 + i * .05, .25, (2 - i) * .3)
    put(b, thump(150, 34, 1, .3), .9, 1.2); return b
@sound(.8, .2, 1.4)
def door():  # 0.85 s of heavy rolling, the stop, 0.75 s of turning wheel
    b = buf(1.75); t = T(.88); put(b, filt(noise(.88), 35, 260) * np.sin(np.pi * np.minimum(1, t / .95)) ** .7 * (1 + .4 * np.sin(2 * np.pi * 11 * t)), 0, 2.4); put(b, thump(130, 34, .6, .16), .85, 1.6)
    for r, g in ((523, .5), (1180, .3), (2090, .2)): put(b, modal(r, [(1, 1, .16), (1.48, .5, .1)], .6), .85, g)
    for k in range(13): put(b, modal(1500 + 60 * k, [(1, 1, .01), (2.6, .7, .006)], .06), .95 + .7 * (.5 - .5 * np.cos(np.pi * k / 12)), .5, .3 * (-1) ** k)
    return b
@sound(.78, .28, 1.8)
def open():
    b = buf(2.2); put(b, thump(160, 45, .4, .1), 0, 1.3); put(b, modal(880, [(1, 1, .1), (2.4, .6, .05)], .4), 0, .5); t = T(.9); put(b, filt(noise(.9), 200, 3000) * np.sin(np.pi * t / .9) ** 1.5, .05, .5)
    for i, n in enumerate(('D5', 'Fs5', 'A5', 'D6', 'Fs6', 'A6')): put(b, vibes(f(n), 1.3), .12 + i * .07, .4, (i - 2.5) * .3)
    return b
@sound(.4, .06, .4)
def tap(): b = buf(.2); put(b, glass(f('A5'), .15, .6), 0, .6); put(b, filt(env(noise(.02), .0003, .003), 2500), 0, .5); put(b, thump(260, 140, .08, .02), 0, .6); return b

for n, (x, lv) in S.items():
    w = f'/tmp/juwelen-{n}.wav'; sf.write(w, x.T * lv, SR); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-b:a', '112k', f'{OUT}/{n}.mp3'], check=True); os.remove(w)
    y, sr = sf.read(f'{OUT}/{n}.mp3'); pad = np.concatenate([y, np.zeros((max(0, int(.45 * sr) - len(y)), 2))]); m = np.abs(np.fft.rfft(y.mean(1), 2 ** 18)); fr = np.fft.rfftfreq(2 ** 18, 1 / sr); m[fr < 70] = 0
    print(f'{n:9}{len(y) / sr:5.2f} s {20 * np.log10(np.abs(y).max()):6.1f} dB {pyln.Meter(sr).integrated_loudness(pad):6.1f} LUFS {fr[m.argmax()]:6.0f} Hz')
