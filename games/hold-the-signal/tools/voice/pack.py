"""Cuts, levels and joins the spoken lines: one mp3 per chapter and tongue, and src/voices.js that says where each line is.
python pack.py <folder with lines.json and w/*.wav> <game folder> [part]"""
import json, os, re, subprocess, sys
import numpy as np, soundfile as sf
src, game = sys.argv[1:3]
part = sys.argv[3] if len(sys.argv) > 3 else ''; art = f'{game}/assets{part}'; code = f'{game}/src/part{part}' if part else f'{game}/src'
L = json.load(open(f'{src}/lines.json')); SR = 24000; GAP = .16; REST = .5
def cut(x):
    e = np.sqrt(np.convolve(x * x, np.ones(480) / 480, 'same')); on = np.where(e > max(.006, e.max() * .1))[0]
    # a soft first or last syllable belongs to the line; a long breath before it does not
    soft = np.where(e > max(.004, e.max() * .035))[0]; a = soft[soft > on[0] - SR * .3][0]; b = soft[soft < on[-1] + SR * .3][-1]
    # a breath between two sentences and no longer: what lies past it goes
    keep = np.zeros(len(x), bool); keep[max(0, a - 1200): b + 1900] = 1
    for i in np.where(np.diff(on) > SR * REST)[0]: keep[on[i] + int(SR * REST * .6): on[i + 1] - int(SR * REST * .4)] = 0
    x = x[keep]
    loud = np.sqrt((x[np.abs(x) > .02] ** 2).mean()); x = np.tanh(x * (.17 / loud) * 1.05)
    f = 240; x[:f] *= np.linspace(0, 1, f); x[-f * 4:] *= np.linspace(1, 0, f * 4)
    return x
out = {}; missing = []
for lang in ('ko', 'en'):
    files = [f'say_{lang}{n}.mp3' for n in '1230']; at = {}
    for n, pre in enumerate(('a', 'b', 'c', None)):
        parts, t = [np.zeros(int(SR * .06))], .06
        for l in L:
            k = l['key']; own = k[0] if re.match(r'[abc]\d', k) else None
            if l['lang'] != lang or own != pre: continue
            f = f"{src}/w/{l['id']}.wav"
            if not os.path.exists(f): missing.append(l['id']); continue
            x, sr = sf.read(f); assert sr == SR
            if l.get('tone'):
                # the same voice, a few steps up or down, and no slower for it
                k = 2 ** (l['tone'] / 12); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f, '-af', f'asetrate={int(SR * k)},aresample={SR},atempo={1 / k:.4f}', '/tmp/tone.wav'], check=True); x, sr = sf.read('/tmp/tone.wav')
            x = cut(x.astype(np.float32)); at[l['id'][3:]] = [n, round(t, 3), round(len(x) / SR, 3)]
            parts += [x, np.zeros(int(SR * GAP))]; t += (len(x) + int(SR * GAP)) / SR
        sf.write('/tmp/say.wav', np.concatenate(parts), SR)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/say.wav', '-ac', '1', '-ar', '24000', '-b:a', '40k', f'{art}/{files[n]}'], check=True)
        print(files[n], round(t, 1), 's', os.path.getsize(f'{art}/{files[n]}') // 1024, 'KB')
    out[lang] = dict(files=files, at=at)
open(f'{code}/voices.js', 'w').write('// made by tools/voice/pack.py: which file, where in it, how long\nexport const VOICES = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print('missing', missing + [l['id'] for l in L if l['id'][3:] not in out[l['lang']]['at']])
