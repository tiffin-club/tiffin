"""Cuts, levels and joins the recorded sound: assets/sfx.mp3, assets/music_<n>.mp3 and src/sounds.js, which says where each is.
python tools/sound/pack.py <masters folder> <game folder>        (needs ffmpeg, numpy, soundfile)

An effect is cut where its moment begins, without the silence before it, faded by the time its moment has room for, and
brought to the loudness of its place. A loop's end is folded over its start, so it has no seam wherever the file is cut."""
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf
SR = 44100
# name: file, from, to (s, read off its waveform), semitones, loudness (dB, of its loud part), loop
FX = {
    'spray': ('stim/090_a.mp3', 1.33, 2.35, 0, -17, 0),  # the burst, after its long rise
    'slow': ('stim/020_a.mp3', 0.85, 2.15, 0, -20, 0),  # the tape stopping
    'roar': ('creature/016_a.mp3', 0.2, 3.0, -5, -15, 0),
    'drone': ('creature/032_b.mp3', 6.0, 14.0, 0, -24, 1),
    'stab': ('creature/049_a.mp3', 0.12, 1.15, 0, -17, 0),
    'thrust': ('allies/092_b.mp3', 0.42, 3.8, 0, -18, 0),  # it lights
    'burn': ('allies/092_b.mp3', 1.8, 4.8, 0, -23, 1),  # and burns
    'cannon': ('allies/096_a.mp3', 1.48, 3.15, 0, -15, 0),  # one gun
    'bombard': ('allies/096_a.mp3', 7.66, 10.0, 0, -13, 0),  # all of them
    'quake': ('world/095_b.mp3', 2.4, 5.2, 0, -16, 0),
}
MUSIC = {1: 'music/05_the-drop.mp3', 2: 'music/06_city-in-the-rain.mp3', 3: 'music/07_nerah.mp3'}
LOOP, MUSIC_DB = (30, 60), -25
def read(f, ch=1, semi=0):
    t = tempfile.mktemp('.wav')
    k = 2 ** (semi / 12)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f, '-ac', str(ch), *(['-af', f'aresample={SR},asetrate={SR * k:.0f},aresample={SR}'] if semi else []), '-ar', str(SR), t], check=True)
    x, _ = sf.read(t, dtype='float32', always_2d=True); os.remove(t); return x
def env(x, w=.02):
    n = int(SR * w); m = (x ** 2).mean(1); return np.sqrt(np.convolve(m, np.ones(n) / n, 'same'))
def level(x, db):
    e = env(x); loud = np.sqrt((e[e > e.max() * .25] ** 2).mean()); x = x * (10 ** (db / 20) / loud)
    top = np.abs(x).max(); return np.tanh(x / .89) * .89 if top > .89 else x
def fold(x, a, n, f):
    """n samples from a that run on into themselves: what comes after the end is laid over the start"""
    y = x[a:a + n].copy(); k = np.linspace(0, 1, f)[:, None]
    y[:f] = y[:f] * np.sqrt(k) + x[a + n:a + n + f] * np.sqrt(1 - k); return y
def effect(x, a, b, lp):
    a, n = int(SR * a), int(SR * (b - a))
    if lp: return fold(x, a, n, int(SR * .5))
    x = x[a:a + n].copy(); f = int(n * .5); x[-f:] *= (np.linspace(1, 0, f) ** 1.6)[:, None]; x[:200] *= np.linspace(0, 1, 200)[:, None]
    return x
def loop(x):
    """whole bars of the piece, 30 to 60 seconds, whose end is followed by what sounds most like their start"""
    m = x.mean(1); h = 512; n = 2048; fps = SR / h
    F = np.abs(np.stack([np.fft.rfft(m[i:i + n] * np.hanning(n)) for i in range(0, len(m) - n, h)]))
    g = np.unique(np.geomspace(2, 700, 37).astype(int)); B = np.log1p(np.stack([F[:, p:q].mean(1) for p, q in zip(g[:-1], g[1:])], 1))
    B = (B - B.mean(0)) / (B.std(0) + 1e-6); on = np.maximum(0, np.diff(B, axis=0)).sum(1); on -= on.mean()
    ac = np.correlate(on, on, 'full')[len(on) - 1:]; ac /= ac[0]
    bpm = max(np.arange(70, 181, .05), key=lambda v: np.interp(np.arange(1, 65) * 60 * fps / v, np.arange(len(ac)), ac).mean())
    w = np.ones(int(fps * 5)); run = lambda v: np.convolve(v, w, 'valid'); best = (-9, 0, 0)
    for beats in range(16, 200, 16):
        L = beats * 60 / bpm; k = int(round(L * fps))
        if not LOOP[0] <= L <= LOOP[1]: continue
        A, C = B[:-k], B[k:]; r = run((A * C).mean(1)) / run(np.sqrt((A ** 2).mean(1) * (C ** 2).mean(1)))
        lo, hi = int(fps * 14), len(r) - int(fps * 8); i = lo + int(np.argmax(r[lo:hi])); best = max(best, (float(r[i]), i, beats))
    r, i, beats = best; a = i * h; L = int(beats * 60 / bpm * SR)
    # to the sample: slide the end until the waves agree
    q = m[a:a + SR]; d = max(range(-h, h, 1), key=lambda k: float(np.dot(q, m[a + L + k:a + L + k + len(q)])))
    return a, L + d, round(bpm, 1), f'{beats} beats, alike {r:.2f}, moved {d / SR * 1000:.1f} ms'
if __name__ == '__main__':
    src, game = sys.argv[1:3]; at = {}; parts = [np.zeros((int(SR * .06), 1), 'f4')]; t = .06; music = {}
    for k, (f, a, b, semi, db, lp) in FX.items():
        p = f'{src}/{f}'
        if not os.path.exists(p): print('missing', f); continue
        r = 2 ** (semi / 12); x = level(effect(read(p, 1, semi), a / r, b / r, lp), db)
        # a loop is written once more round, so that where a decoder starts counting does not matter
        y = np.concatenate([x[-SR // 10:], x, x[:SR // 10]]) if lp else x
        at[k] = [round(t + (.1 if lp else 0), 4), round(len(x) / SR, 4)]; parts += [y, np.zeros((int(SR * .15), 1), 'f4')]; t += len(y) / SR + int(SR * .15) / SR
        print(k, f, round(len(x) / SR, 2), 's')
    def mp3(x, out, rate):
        w = tempfile.mktemp('.wav'); sf.write(w, x, SR); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', w, '-b:a', rate, '-map_metadata', '-1', out], check=True); os.remove(w); print(os.path.basename(out), os.path.getsize(out) // 1024, 'KB')
    if at: mp3(np.concatenate(parts), f'{game}/assets/sfx.mp3', '80k')
    for n, f in MUSIC.items():
        p = f'{src}/{f}'
        if not os.path.exists(p): print('missing', f); continue
        x = read(p, 2); a, L, bpm, s = loop(x); y = level(fold(x, a, L, int(SR * .25)), MUSIC_DB); pad = SR // 5
        mp3(np.concatenate([y[-pad:], y, y[:pad]]), f'{game}/assets/music_{n}.mp3', '80k'); music[n] = [f'music_{n}.mp3', .2, round(L / SR, 5)]
        print(f, 'from', round(a / SR, 2), 'for', round(L / SR, 2), 's, bpm', bpm, 'match', s)
    open(f'{game}/src/sounds.js', 'w').write('// made by tools/sound/pack.py: where each effect is in the one file, and each piece of music with the loop inside it\nexport const SOUNDS = ' + json.dumps(dict(file='sfx.mp3' if at else None, at=at, music=music), separators=(',', ':')) + ';\n')
