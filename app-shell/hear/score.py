# The same speech model reads what each hearing sent; how many characters differ from what was said.
import json, os, re, sys, unicodedata
import numpy as np, soundfile as sf
from faster_whisper import WhisperModel
d, tag = sys.argv[1], sys.argv[2]; said = json.load(open(d + '/said.json')); got = json.load(open(d + '/got.json'))
m = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8', cpu_threads=4)
clean = lambda s: ''.join(c for c in unicodedata.normalize('NFC', s.lower()) if c.isalnum())
def off(a, b):
    r = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, r[0] = r[0], i
        for j, y in enumerate(b, 1): p, r[j] = r[j], min(r[j] + 1, r[j - 1] + 1, p + (x != y))
    return r[-1]
sound = lambda f: sf.read(f, dtype='float32')[0]
read = lambda f: ' '.join(s.text.strip() for s in m.transcribe(sound(f), beam_size=5, condition_on_previous_text=False)[0])
def same(f, i):
    """How much of the speech is in it as it was spoken, by pieces of 20 ms."""
    a, b = sound(f"{d}/s{i}.wav"), sound(f); n = 1 << 20; x = np.fft.irfft(np.fft.rfft(b, n) * np.conj(np.fft.rfft(a, n)), n); at = int(np.argmax(np.abs(x[:len(b)]))); ok = tot = 0
    for k in range(0, len(a) - 320, 320):
        p = a[k:k + 320]
        if np.sqrt(np.mean(p ** 2)) < .02: continue
        # A quarter of a second either way: a runner's own sound clock slips, and that is not the app's loss.
        tot += 1; q = b[max(0, at + k - 4000):at + k + 4320]
        if len(q) <= 320: continue
        dot = np.correlate(q, p, 'valid'); e = np.concatenate([[0], np.cumsum(q.astype(float) ** 2)]); ok += float((dot / (np.linalg.norm(p) * np.sqrt(np.maximum(e[320:] - e[:-320], 1e-9)))).max()) > .9
    return round(100 * ok / tot, 1)
for busy in [0, 20, 40, 60, 100, 200]:
    f = f'{d}/heavy-{busy}.wav'
    if os.path.exists(f): print('@@HEAVY', tag, busy, same(f, 0), flush=True)
sums = {}
for g in [{'name': 'original', 'i': i} for i in range(10)] + got:
    f = f"{d}/s{g['i']}.wav" if g['name'] == 'original' else f"{d}/{g['name']}-{g['i']}.wav"
    t, ref = read(f), said[g['i']]['text']; e, n = off(clean(ref), clean(t)), len(clean(ref))
    if g['name'] not in ('original', 'music', 'voice'): g = {**g, 'same': same(f, g['i'])}
    s = sums.setdefault(g['name'], [0, 0, 0, 0]); s[0] += e; s[1] += n; s[2] += g.get('same', 0); s[3] += 1
    print('@@ROW', json.dumps({**g, 'tag': tag, 'off': e, 'of': n, 'said': ref, 'read': t}, ensure_ascii=False), flush=True)
for k, s in sums.items(): print('@@SUM', tag, k, f'wrong {100 * s[0] / s[1]:.1f}%', f'same {s[2] / s[3]:.1f}%')
