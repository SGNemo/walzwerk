"""Short effects for Glut, made from scratch: python sfx_glut.py. E minor, so that they fit the music (105 and 130 bpm).
Writes MP3 into the game and prints peak, loudness and the strongest tone of every file."""
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; rng = np.random.default_rng(7)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'skins', 'glut', 'audio'); os.makedirs(OUT, exist_ok=True)
T = lambda d: np.arange(int(d * SR)) / SR
midi = lambda n: 440 * 2 ** ((n - 69) / 12)
N = dict(C=0, D=2, E=4, F=5.0, Fs=6, G=7, A=9, B=11)
def f(name): return midi(12 * (int(name[-1]) + 1) + N[name[:-1]])
def filt(x, lo=None, hi=None, order=2):
    if lo: x = sosfilt(butter(order, lo, 'hp', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(order, min(hi, 20000), 'lp', fs=SR, output='sos'), x)
    return x
noise = lambda d: rng.standard_normal(int(d * SR))
def env(x, a=.002, tau=.2): t = np.arange(len(x)) / SR; return x * np.minimum(1, t / a) * np.exp(-t / tau)
def modal(fr, parts, d): t = T(d); return sum(a * np.sin(2 * np.pi * fr * r * t + i) * np.exp(-t / tau) for i, (r, a, tau) in enumerate(parts))
def anvil(fr, d=1.4, bright=1): return modal(fr, [(1, 1, .5), (2.0, .5, .35), (2.76, .55 * bright, .28), (5.4, .35 * bright, .14), (8.93, .2 * bright, .07)], d) + filt(env(noise(d), .0005, .008), 2500) * .5 * bright
def bell(fr, d=1.6): return modal(fr, [(.5, .25, .9), (1, 1, .7), (2, .6, .45), (3, .32, .3), (4.2, .22, .18), (6.8, .1, .08)], d)
def thump(f0, f1, d=.35, tau=.12): t = T(d); ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .025)) / SR; return np.sin(ph) * np.exp(-t / tau)
def brass(fr, d, vib=5): 
    t = T(d); v = 1 + .004 * np.sin(2 * np.pi * vib * t) * np.minimum(1, t / .25); x = 0
    for det in (.996, 1, 1.004): ph = 2 * np.pi * np.cumsum(fr * det * v) / SR; x = x + sum(np.sin(k * ph) / k * np.exp(-((k - 1) / (2 + 9 * np.minimum(1, t / .06) * np.exp(-t / (d * .9)))) ** 1.3) for k in range(1, 15))
    e = np.minimum(1, t / .025) * np.minimum(1, (d - t) / .07); return x * e / 3
def put(buf, x, at, g=1, pan=0):
    i = int(at * SR); x = x[:max(0, buf.shape[1] - i)] * g; l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4); buf[0, i:i + len(x)] += x * l * 1.2; buf[1, i:i + len(x)] += x * r * 1.2
def room(b, wet=.18, size=.9):
    d = T(size * 1.6); out = b.copy()
    for ch in (0, 1): ir = filt(rng.standard_normal(len(d)) * np.exp(-d / (size / 4.5)), 250, 6500); ir /= np.sqrt((ir ** 2).sum()); out[ch] += wet * fftconvolve(b[ch], ir)[:b.shape[1]]
    return out
def buf(d): return np.zeros((2, int(d * SR)))
S = {}
def sound(level, wet=.15, size=.8, loop=False):
    def deco(fn):
        b = fn(); b = room(b, wet, size) if wet else b
        if not loop: n = int(.03 * SR); b[:, -n:] *= np.linspace(1, 0, n)
        S[fn.__name__] = (np.tanh(b / np.abs(b).max() * 1.15) / np.tanh(1.15), level); return fn
    return deco

@sound(.55)
def spin():  # lever and start of the drums
    b = buf(.5); put(b, thump(150, 60, .2, .05), 0, .8); put(b, filt(env(noise(.05), .0005, .006), 1200, 7000), .0, .6); put(b, filt(env(noise(.05), .0005, .008), 900, 5000), .07, .5)
    t = T(.4); put(b, filt(noise(.4), 300, 2500) * np.sin(np.pi * t / .4) ** 2, .06, .28); return b
@sound(.3, 0, loop=True)
def roll():  # drums turning, one second loop of 16 clicks
    b = buf(1)
    for k in range(16):
        x = filt(env(noise(.05), .0005, .006), 1500, 6500) * .5 + thump(190, 120, .05, .012); i = int(k / 16 * SR); idx = (i + np.arange(len(x))) % b.shape[1]; g = .8 if k % 2 else 1; b[0, idx] += x * g * (1 if k % 2 else .75); b[1, idx] += x * g * (.75 if k % 2 else 1)
    return b
@sound(.75, .1, .5)
def stop(): b = buf(.35); put(b, thump(180, 68, .25, .055), 0, 1); put(b, filt(env(noise(.06), .0003, .007), 1500, 8000), 0, .5); put(b, modal(f('E3'), [(1, 1, .05), (2.76, .6, .03)], .2), 0, .35); return b
def star(n):
    b = buf(1.5); put(b, bell([f('E5'), f('G5'), f('B5')][n], 1.4), 0, .8); put(b, bell([f('B5'), f('B5'), f('E6')][n], 1.2), .07, .4); put(b, thump(160, 55, .3, .09), 0, .7); put(b, filt(env(noise(.5), .01, .12), 3000), 0, .2); return b
@sound(.6)
def star1(): return star(0)
@sound(.65)
def star2(): return star(1)
@sound(.75)
def star3(): return star(2)
@sound(.55, .2, 1)
def tension():  # 1.8 s: rising noise, heartbeat, climbing tremolo
    d = 1.9; b = buf(d); t = T(d); x = t / d
    ph = 2 * np.pi * np.cumsum(f('E3') * 2 ** x) / SR; put(b, (np.sin(ph) + .5 * np.sin(2 * ph) + .3 * np.sin(3 * ph)) * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(7 + 10 * x) / SR)) * x ** .7, 0, .4)
    n = noise(d); put(b, (filt(n, 400, 1500) * (1 - x) + filt(n, 1500, 7000) * x) * x ** 1.5, 0, .5)
    for k in range(5): at = [0, .42, .8, 1.14, 1.44][k]; put(b, thump(90, 42, .3, .1), at, .8); put(b, thump(80, 42, .2, .07), at + .13, .5)
    return b
def riff(notes, step, d=.9, mets=1, brassy=.5, low=None):
    b = buf(len(notes) * step + d)
    for i, n in enumerate(notes):
        last = i == len(notes) - 1; put(b, anvil(f(n), .9 if not last else 1.3, .6), i * step, .4 * mets, (-1) ** i * .25)
        if brassy: put(b, brass(f(n) / 2, step * (.9 if not last else 2.6)), i * step, brassy)
    if low: put(b, brass(f(low), len(notes) * step + .4), 0, .35)
    return b
@sound(.5)
def win1(): return riff(['E4', 'G4', 'B4'], .075, .7, 1, 0)
@sound(.6)
def win2(): b = riff(['E4', 'G4', 'B4', 'E5'], .08, .9, 1, .3); put(b, thump(130, 55, .3, .1), 0, .5); return b
@sound(.65)
def win3(): b = riff(['E4', 'G4', 'A4', 'B4', 'D5', 'E5'], .08, 1.0, 1, .4, 'E3'); put(b, thump(130, 50, .4, .12), 0, .7); return b
def hit(root, chord, size):
    b = buf(2.4); put(b, thump(170, 38, .9, .28), 0, 1.1); put(b, filt(env(noise(1.6), .001, .28), 80, 5000), 0, .55)
    for i, n in enumerate(chord): put(b, brass(f(n), .5 + .25 * size), 0, .3, (i - 1) * .4); put(b, anvil(f(n) * 2, 1.6, 1), 0, .2, (1 - i) * .4)
    put(b, brass(f(root), .7 + .25 * size), 0, .5); return b
@sound(.8, .22, 1.3)
def tier1(): return hit('E2', ['E3', 'G3', 'B3'], 0)
@sound(.86, .24, 1.5)
def tier2(): return hit('G2', ['G3', 'B3', 'D4'], 1)
@sound(.92, .26, 1.8)
def tier3(): return hit('E2', ['E4', 'G4', 'B4'], 2)
@sound(.5, .1, .5)
def coin(): b = buf(.5); put(b, modal(2637, [(1, 1, .09), (1.5, .6, .12), (2.4, .4, .05)], .4), 0, .6); put(b, modal(3951, [(1, 1, .07), (1.5, .4, .06)], .3), .035, .4); return b
@sound(.35, 0)
def tick(): b = buf(.07); put(b, modal(f('B5'), [(1, 1, .018), (2.76, .5, .01)], .06), 0, 1); return b
@sound(.8, .22, 1.2)
def total():  # end of counting
    b = riff(['B4', 'E5'], .11, 1.6, 1, .5); put(b, thump(150, 45, .5, .16), .11, 1)
    for i, n in enumerate(('E3', 'G3', 'B3')): put(b, brass(f(n), 1.1), .11, .3, (i - 1) * .4)
    return b
@sound(.85, .25, 1.6)
def free():  # start screen: three hammer blows, then a chord
    b = buf(3.6)
    for i, n in enumerate(('E3', 'E3', 'E3')): put(b, anvil(f(n) * 2, 1.2, 1.2), i * .3, .5); put(b, thump(160, 45, .4, .13), i * .3, .9)
    for i, n in enumerate(('E3', 'B3', 'E4', 'G4')): put(b, brass(f(n), 1.6), .9, .36, (i - 1.5) * .35)
    put(b, thump(170, 36, 1, .3), .9, 1.1); put(b, filt(env(noise(2), .002, .5), 100, 6000), .9, .4)
    for i, n in enumerate(('E5', 'G5', 'B5', 'D6', 'E6')): put(b, bell(f(n), 1.2), 1.0 + i * .09, .22, (i - 2) * .3)
    return b
@sound(.7, .15, 1)
def wipe():  # wall of fire
    d = 1.5; b = buf(d); t = T(d); x = t / d; e = np.sin(np.pi * x ** .7) ** 1.6
    for ch in (0, 1): n = noise(d); b[ch] += (filt(n, 60, 500) * 2.2 + filt(n, 500, 4500) * .8 * (1 + .5 * np.sin(2 * np.pi * 13 * t + ch))) * e
    return b
@sound(.7)
def stick():  # joker sticks: hiss and hammer
    b = buf(1.1); put(b, anvil(f('E4'), 1.0, 1), 0, .7); put(b, anvil(f('B4'), .8, .8), .06, .35); put(b, thump(150, 60, .25, .08), 0, .8); put(b, filt(env(noise(.8), .02, .22), 4000), .03, .3); return b
@sound(.4, .05, .4)
def tap(): b = buf(.15); put(b, thump(240, 130, .1, .025), 0, 1); put(b, filt(env(noise(.03), .0005, .004), 2000, 9000), 0, .3); return b

import pyloudnorm as pyln, soundfile as sf
meter = pyln.Meter(SR); lead = 0
print(f'{"":9}{"s":>5} {"Spitze":>7} {"LUFS":>6}  stärkster Ton')
for n, (x, lv) in S.items():
    x = x * lv; w = f'/tmp/{n}.wav'; sf.write(w, x.T, SR)
    fmt = ['-c:a', 'pcm_s16le'] if n == 'roll' else ['-b:a', '112k']; ext = 'wav' if n == 'roll' else 'mp3'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, *(['-ac', '1', '-ar', '32000'] if n == 'roll' else []), *fmt, f'{OUT}/{n}.{ext}'], check=True)
    y, sr = sf.read(f'{OUT}/{n}.{ext}'); y = y if y.ndim == 2 else np.stack([y, y], 1)
    pad = np.concatenate([y, np.zeros((max(0, int(.45 * sr) - len(y)), 2))]); l = pyln.Meter(sr).integrated_loudness(pad); m = np.abs(np.fft.rfft(y.mean(1) * np.hanning(len(y)), 2 ** 18)); fr = np.fft.rfftfreq(2 ** 18, 1 / sr); m[fr < 70] = 0; p = fr[m.argmax()]
    k = 69 + 12 * np.log2(p / 440); print(f'{n:9}{len(y) / sr:5.2f} {20 * np.log10(np.abs(y).max()):6.1f}  {l:6.1f}  {p:6.0f} Hz {"C C# D D# E F F# G G# A A# B".split()[round(k) % 12]}{round(k) // 12 - 1} ({(k - round(k)) * 100:+.0f} ct)')
