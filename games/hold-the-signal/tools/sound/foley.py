"""The camera and the line, recorded: assets2/foley.mp3 and src/part2/sounds.js, which says where each cut is.
python tools/sound/foley.py <folder of the recordings> .        (needs ffmpeg, numpy, soundfile)

All are Joseph Sardin's, BigSoundBank.com, given to everyone (CC0): https://bigsoundbank.com/UPLOAD/mp3/<number>.mp3"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(__file__))
from pack import SR, level, read
# name: number, from, to (s, read off its waveform), semitones, loudness (dB)
FX = {
    'shut': ('2821', 0.122, 0.42, -2, -15),  # Instamatic, the shutter there and back
    'flash': ('2686', 0.04, 1.35, -2, -11),  # flash powder going off
    'ready': ('2818', 0.082, 0.14, 3, -22),  # a catch
    'wind': ('2820', 0.10, 0.70, 0, -20),  # Instamatic, the film wound on
    'flow': ('2500', None, 0.62, -5, -20),  # blood in an artery, heard through a Doppler probe: one beat of it
}
if __name__ == '__main__':
    src, game = sys.argv[1:3]; out, at, t = [np.zeros((int(SR * .06), 1), 'float32')], {}, .06
    for k, (n, a, b, semi, db) in FX.items():
        x = read(os.path.join(src, n + '.mp3'), 1, semi)
        r = 2 ** (-semi / 12)
        if a is None:
            # the strongest beat, from where it starts to rise
            e = np.convolve(np.abs(x[:, 0]), np.ones(int(SR * .05)) / int(SR * .05), 'same'); lo = int(SR * 1); hi = int(SR * 14); d = e[lo + int(SR * .12):hi + int(SR * .12)] - e[lo:hi]; a = (lo + int(np.argmax(d))) / SR - .02; b = a + b; r = 1
        x = x[int(a * r * SR):int(b * r * SR)].copy(); f = int(len(x) * .4)
        x[-f:] *= (np.linspace(1, 0, f) ** 1.5)[:, None]; x[:120] *= np.linspace(0, 1, 120)[:, None]
        x = level(x, db); at[k] = [round(t, 4), round(len(x) / SR, 4), 'foley.mp3']; gap = np.zeros((int(SR * .1), 1), 'float32'); out += [x, gap]; t += (len(x) + len(gap)) / SR
    y = np.concatenate(out); sf.write('/tmp/foley.wav', y, SR)
    # an mp3 begins a little late: what the decoder adds is measured, not assumed
    mp3 = os.path.join(game, 'assets2/foley.mp3'); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/foley.wav', '-c:a', 'libmp3lame', '-b:a', '64k', '-ac', '1', mp3], check=True); os.remove('/tmp/foley.wav')
    z = read(mp3)[:, 0]; n = min(len(z), len(y)); c = np.fft.irfft(np.fft.rfft(z[:n], 2 * n) * np.conj(np.fft.rfft(y[:n, 0], 2 * n))); s = int(np.argmax(c[:4000]))
    print('late by', s, 'samples;', os.path.getsize(mp3), 'bytes', at)
    open(os.path.join(game, 'src/part2/sounds.js'), 'w').write("import { SOUNDS as ALL } from '../sounds.js';\n\n// made by tools/sound/foley.py: the camera and the line, in a file of their own beside the effects every part has\nexport const SOUNDS = { ...ALL, more: 'foley.mp3', at: { ...ALL.at, ..." + json.dumps(at) + " } };\n")
