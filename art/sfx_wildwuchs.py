"""Short effects for Wildwuchs, made from scratch: python sfx_wildwuchs.py. Wood, skins and cartoon noises in A minor (music at 108 and 140 bpm).
Writes MP3 into the game and prints peak, loudness and the strongest tone of every file."""
import os, subprocess
import numpy as np, pyloudnorm as pyln, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; rng = np.random.default_rng(11)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'skins', 'wildwuchs', 'audio'); os.makedirs(OUT, exist_ok=True)
T = lambda d: np.arange(int(d * SR)) / SR
KEYS = dict(C=0, Cs=1, D=2, E=4, G=7, A=9, B=11)
f = lambda name: 440 * 2 ** ((12 * (int(name[-1]) + 1) + KEYS[name[:-1]] - 69) / 12)
noise = lambda d: rng.standard_normal(int(d * SR))
def filt(x, lo=None, hi=None):
    for v, k in ((lo, 'hp'), (hi, 'lp')): x = sosfilt(butter(2, v, k, fs=SR, output='sos'), x) if v else x
    return x
def env(x, a=.002, tau=.2): t = np.arange(len(x)) / SR; return x * np.minimum(1, t / a) * np.exp(-t / tau)
def modal(fr, parts, d): t = T(d); return sum(a * np.sin(2 * np.pi * fr * r * t) * np.exp(-t / tau) for r, a, tau in parts if fr * r < 16000)
def glide(freqs, d): return np.sin(2 * np.pi * np.cumsum(np.interp(T(d) / d, np.linspace(0, 1, len(freqs)), freqs)) / SR)
# instruments
def marimba(fr, d=.7): return modal(fr, [(1, 1, .22), (3.93, .3, .07), (9.2, .12, .025)], d) + filt(env(noise(d), .0005, .005), 700, 5000) * .25
def block(fr=950, d=.16): return modal(fr, [(1, 1, .03), (1.52, .6, .02), (2.6, .3, .01)], d) + filt(env(noise(d), .0003, .003), 1500) * .4
def drum(fr=95, d=.5, tau=.16, snap=.5): t = T(d); return np.sin(2 * np.pi * np.cumsum(fr * (1 + 1.1 * np.exp(-t / .022))) / SR) * np.exp(-t / tau) + modal(fr, [(1.59, .3, tau * .5), (2.14, .2, tau * .35)], d) + filt(env(noise(d), .0004, .012), 600, 6000) * snap
def shaker(d=.12): return filt(env(noise(d), .012, .03), 4500, 13000)
def boing(fr, d=.6): t = T(d); return np.sin(2 * np.pi * np.cumsum(fr * (1 + .5 * np.exp(-t / .2) * np.sin(2 * np.pi * (9 + 18 * t) * t))) / SR + 1.2 * np.exp(-t / .1) * np.sin(2 * np.pi * fr * 2 * t)) * np.exp(-t / (d * .32)) * np.minimum(1, t / .004)
def pop(a=330, b=1250, d=.075): return glide([a, b * .8, b], d) * np.sin(np.pi * np.minimum(1, T(d) / d)) ** .6
def shriek(freqs, d, shake=17, depth=.05):
    """A small animal that has lost its mind: rough voice through an open mouth."""
    t = T(d); p = np.interp(t / d, np.linspace(0, 1, len(freqs)), freqs) * (1 + depth * np.sin(2 * np.pi * shake * t)); ph = 2 * np.pi * np.cumsum(p) / SR
    x = sum(np.sin(k * ph) / k ** .7 for k in range(1, 16)) * (1 + .35 * np.sign(np.sin(ph / 2))) + noise(d) * .5; y = 0
    for c, w, g in ((950, 260, 1), (1700, 420, .8), (3100, 700, .45)): y = y + sosfilt(butter(2, [c - w / 2, c + w / 2], 'bp', fs=SR, output='sos'), x) * g
    return y * np.minimum(1, t / .025) * np.minimum(1, (d - t) / .09)
def buf(d): return np.zeros((2, int(d * SR)))
def put(b, x, at, g=1, pan=0):
    i = int(at * SR); x = x[:max(0, b.shape[1] - i)] * g
    for ch, a in enumerate((np.cos, np.sin)): b[ch, i:i + len(x)] += x * a((pan + 1) * np.pi / 4) * 1.2
def room(b, wet, size):
    d = T(size * 1.6); out = b.copy()
    for ch in (0, 1): ir = filt(rng.standard_normal(len(d)) * np.exp(-d / (size / 4.5)), 300, 5000); ir /= np.sqrt((ir ** 2).sum()); out[ch] += wet * fftconvolve(b[ch], ir)[:b.shape[1]]
    return out
S = {}
def sound(level, wet=.12, size=.5):
    def deco(fn):
        b = room(fn(), wet, size); b[:, -int(.03 * SR):] *= np.linspace(1, 0, int(.03 * SR)); S[fn.__name__] = (np.tanh(b / np.abs(b).max() * 1.2) / np.tanh(1.2), level); return fn
    return deco
def run(b, notes, at, step, g=1, d=.7):
    for i, n in enumerate(notes): put(b, marimba(f(n), d), at + i * step, g * (.8 + .2 * i / max(1, len(notes) - 1)), -.4 + .8 * i / max(1, len(notes) - 1))
def roll(b, at, to, fr=110, rate=17, g0=.3, g1=1):
    t = at; i = 0
    while t < to: k = (t - at) / (to - at); put(b, drum(fr * (1 + .3 * (i % 2)), .3, .09), t, g0 + (g1 - g0) * k, .4 * (-1) ** i); t += 1 / (rate * (1 + .5 * k)); i += 1

@sound(.5)
def spin():  # rustle and a quick grip into the wood
    b = buf(.45); t = T(.4); put(b, filt(noise(.4), 1800, 9000) * np.sin(np.pi * t / .4) ** 3, 0, .5)
    for i, x in enumerate((700, 880, 1100)): put(b, block(x), i * .055, .7, -.4 + i * .4)
    return b
@sound(.55, .06, .3)
def land(): b = buf(.22); put(b, marimba(f('A3'), .2), 0, .8); put(b, block(620), 0, .5); put(b, drum(130, .2, .04, .2), 0, .6); return b
def star(n):
    b = buf(1); put(b, drum(90 + 20 * n), 0, .8); run(b, [['A4', 'E5'], ['C5', 'G5'], ['E5', 'A5', 'C6', 'E6']][n], 0, .07, .9); put(b, boing(f(['A4', 'C5', 'E5'][n]), .5), .02, .35); return b
for i in range(3): star_i = (lambda i: lambda: star(i))(i); star_i.__name__ = f'star{i + 1}'; sound(.7 + .04 * i, .2, .8)(star_i)
@sound(.62)
def tension():  # holds his breath, drums get faster
    b = buf(1.5); roll(b, 0, 1.36, 100, 11, .15, .9); put(b, glide([300, 340, 520], 1.36) * np.linspace(0, 1, int(1.36 * SR)) * (1 + .5 * np.sin(2 * np.pi * 11 * T(1.36))), 0, .2); return b
@sound(.42, .05, .3)
def hit(): b = buf(.3); put(b, drum(165, .3, .07, .6), 0, 1); put(b, block(780), 0, .3); return b
@sound(.52, .05, .3)
def pop_(): b = buf(.2); put(b, pop(), 0, 1); put(b, filt(env(noise(.12), .001, .03), 400, 3000), .05, .4); return b
@sound(.55, .04, .3)
def lick():  # the tongue shoots out and snaps back
    b = buf(.42); t = T(.36); n = noise(.36); x = sum(filt(n, c, c * 1.5) * np.exp(-((t - at) / .06) ** 2) for c, at in ((500, .05), (900, .11), (1500, .17), (2300, .24)))
    put(b, x, 0, .7); put(b, glide([260, 900, 1500, 600], .3) * np.sin(np.pi * T(.3) / .3), 0, .5); put(b, block(1500), .15, .6); return b
@sound(.6, .04, .3)
def gulp(): b = buf(.34); put(b, glide([420, 190, 130], .13) * np.sin(np.pi * T(.13) / .13), 0, 1); put(b, glide([170, 420, 560], .1) * np.sin(np.pi * T(.1) / .1), .15, .8); return b
@sound(.8, .15, .8)
def grow():  # a slap, the wood creaks upwards, leaves shoot out
    b = buf(1); put(b, drum(70, .6, .2), 0, 1.2); d = .42; t = T(d); saw = np.sign(np.sin(2 * np.pi * np.cumsum(np.linspace(28, 95, len(t))) / SR)); put(b, filt(np.diff(saw, prepend=0) * 3, 500, 3500) * np.linspace(.4, 1, len(t)), .02, .7)
    put(b, glide([220, 330, 880], .4) * np.sin(np.pi * T(.4) / .4), .02, .45)
    for i in range(6): put(b, pop(300 + 60 * i, 900 + 160 * i), .3 + i * .045, .5, (-1) ** i * .6)
    put(b, boing(f('A3'), .5), .38, .5); return b
@sound(.42, .12, .6)
def yell(): b = buf(.75); put(b, shriek([420, 900, 1050, 820], .6), 0); return b
@sound(.88, .2, 1.1)
def top():  # eight rows
    b = buf(2.6); roll(b, 0, .5, 85, 18, .4, 1); run(b, ['A3', 'C4', 'E4', 'A4', 'C5', 'E5', 'A5', 'C6', 'E6', 'A6'], .1, .045, .8)
    for i, x in enumerate((0, .21, .42, .54, .75)): put(b, drum(70, .7, .22), .58 + x, 1.2); [put(b, marimba(f(n), 1), .58 + x, .7) for n in ('A3', 'Cs4', 'E4', 'A4')]
    put(b, shriek([500, 1100, 1300, 1150, 700], 1.3, 13, .09), .58, .8); return b
@sound(.6)
def win1(): b = buf(.7); run(b, ['A4', 'C5', 'E5'], 0, .075); put(b, block(900), 0, .4); return b
@sound(.68)
def win2(): b = buf(.95); run(b, ['A4', 'C5', 'D5', 'E5', 'A5'], 0, .07); [put(b, drum(120 + 25 * i, .3, .09), i * .14, .7) for i in range(3)]; return b
@sound(.76, .15, .8)
def win3(): b = buf(1.25); run(b, ['A3', 'E4', 'A4', 'C5', 'E5', 'G5', 'A5', 'C6'], 0, .06); [put(b, drum(85 + 15 * i), i * .12, .9) for i in range(4)]; put(b, boing(f('A4'), .6), .48, .4); return b
def tier(n):
    b = buf(2.1); roll(b, 0, .3, 95, 20, .5, 1); chord = ('A3', 'E4', 'A4', 'Cs5', 'E5')
    for k in range(n + 2): at = .32 + k * .16; put(b, drum(62, .8, .25), at, 1.3); [put(b, marimba(f(c) * 2 ** (n / 12), 1.1), at, .55, -.4 + .2 * j) for j, c in enumerate(chord)]
    put(b, shriek([[420, 760, 640], [450, 950, 1050, 700], [500, 1250, 1000, 1500, 900]][n], .8 + .25 * n, 14 + 3 * n, .05 + .03 * n), .32, .75); return b
for i in range(3): tier_i = (lambda i: lambda: tier(i))(i); tier_i.__name__ = f'tier{i + 1}'; sound(.82 + .04 * i, .2, 1)(tier_i)
@sound(.42, .05, .3)
def coin(): b = buf(.3); put(b, modal(f('A6'), [(1, 1, .06), (2.7, .5, .04), (4.1, .3, .03)], .28), 0, .8); put(b, modal(f('E7'), [(1, 1, .07), (2.7, .3, .03)], .24), .045, .7); return b
@sound(.3, 0.02, .2)
def tick(): b = buf(.07); put(b, block(1250, .07), 0); return b
@sound(.85, .22, 1.1)
def total(): b = buf(1.8); run(b, ['A4', 'Cs5', 'E5', 'A5'], 0, .05, .7); put(b, drum(60, .9, .3), .2, 1.4); [put(b, marimba(f(c), 1.4), .2, .7, -.4 + .2 * j) for j, c in enumerate(('A3', 'E4', 'A4', 'Cs5', 'A5'))]; put(b, boing(f('A3'), .8), .22, .35); return b
@sound(.88, .2, 1)
def free():  # three stars
    b = buf(2.6); roll(b, 0, 1.25, 80, 13, .25, 1.1); put(b, shriek([350, 500, 800, 1150], 1.2, 9, .06), .05, .5); run(b, ['A3', 'C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'E6', 'A6'], .5, .055, .8)
    put(b, drum(55, 1, .32), 1.3, 1.5); [put(b, marimba(f(c), 1.2), 1.3, .7) for c in ('A3', 'Cs4', 'E4', 'A4', 'E5')]; return b
@sound(.7, .15, .8)
def wipe():  # leaves slam shut
    b = buf(1.25); t = T(.42); x = filt(noise(.42), 900, 8000) * (t / .42) ** 2; put(b, x, 0, .6, -.5); put(b, filt(noise(.42), 900, 8000) * (t / .42) ** 2, 0, .6, .5); put(b, drum(65, .5, .18), .42, 1.4)
    t = T(.55); put(b, filt(noise(.55), 900, 7000) * np.sin(np.pi * t / .55) ** 2, .6, .4); return b
@sound(.42, .04, .3)
def tap(): b = buf(.12); put(b, block(820, .12), 0); return b

S['pop'] = S.pop('pop_')
print(f'{"":9}{"s":>5} {"Spitze":>7} {"LUFS":>6}  stärkster Ton')
for n, (x, lv) in S.items():
    w = f'/tmp/{n}.wav'; sf.write(w, (x * lv).T, SR); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-b:a', '112k', f'{OUT}/{n}.mp3'], check=True)
    y, sr = sf.read(f'{OUT}/{n}.mp3'); l = pyln.Meter(sr).integrated_loudness(np.concatenate([y, np.zeros((max(0, int(.45 * sr) - len(y)), 2))])); m = np.abs(np.fft.rfft(y.mean(1) * np.hanning(len(y)), 2 ** 18)); fr = np.fft.rfftfreq(2 ** 18, 1 / sr); m[fr < 70] = 0
    print(f'{n:9}{len(y) / sr:5.2f} {20 * np.log10(np.abs(y).max()):6.1f}  {l:6.1f}  {fr[m.argmax()]:6.0f} Hz')
