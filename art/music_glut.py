"""Turns the finished music of a slot into files for the game: python art/music_glut.py <folder with musik.wav, musik-frei.wav, fanfare.wav> [slot, glut if left out]
Each loop gets a bit of itself before and after, so the gap that MP3 adds never falls into the loop."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile

SRC, OUT, LEAD = Path(sys.argv[1]), Path(__file__).parents[1] / 'src/skins' / (sys.argv[2] if len(sys.argv) > 2 else 'glut') / 'audio', 0.25
LEVEL = {'musik': -18.0, 'musik-frei': -16.5, 'fanfare': -14.0}  # LUFS, effects lie between -11 and -25


def lufs(path):
    log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[1]
    pick = lambda key: float(log.split(key)[1].split()[0])
    return pick('I:'), pick('Peak:')


loops = {'fanfare': {'loop': 0, 'lead': 0}}  # plays once
for name, want in LEVEL.items():
    src = SRC / f'{name}.wav'
    rate, x = wavfile.read(src)
    x = x.astype(np.float64) / (np.iinfo(x.dtype).max if x.dtype.kind == 'i' else 1)
    x *= 10 ** ((want - lufs(src)[0]) / 20)
    if name != 'fanfare':
        # Step from the last to the first sample against the usual step, and level on both sides of the seam.
        step, usual = np.abs(x[0] - x[-1]).max(), np.percentile(np.abs(np.diff(x, axis=0)), 99)
        rms = lambda y: 20 * np.log10(np.sqrt((y ** 2).mean()))
        half = rate // 2
        print(f'{name}: seam step {step:.4f} (99 % of steps below {usual:.4f}), level before {rms(x[-half:]):.1f} dB, after {rms(x[:half]):.1f} dB')
        lead = int(LEAD * rate)
        loops[name] = {'loop': round(len(x) / rate, 6), 'lead': LEAD}
        x = np.concatenate([x[-lead:], x, x[:lead]])
    tmp = Path('/tmp') / f'{name}-out.wav'
    wavfile.write(tmp, rate, x.astype(np.float32))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-map_metadata', '-1', '-b:a', '160k', OUT / f'{name}.mp3'], check=True)
    i, peak = lufs(OUT / f'{name}.mp3')
    print(f'{name}: {i} LUFS, peak {peak} dB, {(OUT / f"{name}.mp3").stat().st_size // 1024} KB')
(OUT / 'music.json').write_text(json.dumps(loops, indent=2) + '\n')
