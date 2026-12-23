"""Cuts, levels and joins the spoken lines: one mp3 per chapter and tongue, and src/voices.js that says where each line is.
python pack.py <folder with lines.json and w/*.wav> <game folder>"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
src, game = sys.argv[1:3]
L = json.load(open(f'{src}/lines.json')); SR = 24000; GAP = .16
def cut(x):
    e = np.sqrt(np.convolve(x * x, np.ones(480) / 480, 'same')); on = np.where(e > max(.006, e.max() * .03))[0]
    x = x[max(0, on[0] - 720): on[-1] + 1900]
    loud = np.sqrt((x[np.abs(x) > .02] ** 2).mean()); x = np.tanh(x * (.17 / loud) * 1.05)
    f = 240; x[:f] *= np.linspace(0, 1, f); x[-f * 4:] *= np.linspace(1, 0, f * 4)
    return x
out = {}; missing = []
for lang in ('ko', 'en'):
    files = [f'say_{lang}{n}.mp3' for n in '1230']; at = {}
    for n, pre in enumerate(('a', 'b', 'c', None)):
        parts, t = [np.zeros(int(SR * .06))], .06
        for l in L:
            k = l['key']; own = k[0] if '_' not in k else None
            if l['lang'] != lang or own != pre: continue
            f = f"{src}/w/{l['id']}.wav"
            if not os.path.exists(f): missing.append(l['id']); continue
            x, sr = sf.read(f); assert sr == SR
            x = cut(x.astype(np.float32)); at[l['id'][3:]] = [n, round(t, 3), round(len(x) / SR, 3)]
            parts += [x, np.zeros(int(SR * GAP))]; t += (len(x) + int(SR * GAP)) / SR
        sf.write('/tmp/say.wav', np.concatenate(parts), SR)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/say.wav', '-ac', '1', '-ar', '24000', '-b:a', '40k', f'{game}/assets/{files[n]}'], check=True)
        print(files[n], round(t, 1), 's', os.path.getsize(f'{game}/assets/{files[n]}') // 1024, 'KB')
    out[lang] = dict(files=files, at=at)
open(f'{game}/src/voices.js', 'w').write('// made by tools/voice/pack.py: which file, where in it, how long\nexport const VOICES = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print('missing', missing)
