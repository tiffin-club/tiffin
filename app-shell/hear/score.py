# The same speech model reads what each hearing sent; how many characters differ from what was said.
import json, re, sys, unicodedata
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
read = lambda f: ' '.join(s.text.strip() for s in m.transcribe(f, beam_size=5, condition_on_previous_text=False)[0])
sums = {}
for g in [{'name': 'original', 'i': i} for i in range(10)] + got:
    f = f"{d}/s{g['i']}.wav" if g['name'] == 'original' else f"{d}/{g['name']}-{g['i']}.wav"
    t, ref = read(f), said[g['i']]['text']; e, n = off(clean(ref), clean(t)), len(clean(ref))
    s = sums.setdefault(g['name'], [0, 0, 0, 0]); s[0] += e; s[1] += n; s[2] += g.get('ms', 0); s[3] += g.get('whole', 0)
    print('@@ROW', json.dumps({**g, 'tag': tag, 'off': e, 'of': n, 'said': ref, 'read': t}, ensure_ascii=False), flush=True)
for k, s in sums.items(): print('@@SUM', tag, k, f'wrong {100 * s[0] / s[1]:.1f}%', f'kept {100 * s[2] / s[3]:.1f}%' if s[3] else '')
