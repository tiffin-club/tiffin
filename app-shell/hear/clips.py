# Recorded speech with what is said in it (FLEURS, CC-BY 4.0), a bed of music as a work has, both as loud as each other.
import csv, io, json, os, re, sys, tarfile, urllib.request, wave
import numpy as np
lang, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
base = f'https://huggingface.co/datasets/google/fleurs/resolve/main/data/{lang}/'
rows = {r[1]: r for r in csv.reader(io.StringIO(urllib.request.urlopen(base + 'dev.tsv').read().decode()), delimiter='\t', quoting=csv.QUOTE_NONE)}
import soundfile as sf
def save(name, x, rate=16000):
    with wave.open(f'{out}/{name}.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
def level(x, to=.07):
    e = np.abs(x) > np.abs(x).max() * .05; return x * to / np.sqrt(np.mean(x[e] ** 2))
said, seen = [], set()
with urllib.request.urlopen(base + 'audio/dev.tar.gz') as u, tarfile.open(fileobj=u, mode='r|gz') as t:
    for m in t:
        r = rows.get(os.path.basename(m.name))
        if not r or r[0] in seen: continue
        x, rate = sf.read(io.BytesIO(t.extractfile(m).read())); assert rate == 16000
        x = level(x.astype(float)); on = np.where(np.convolve(np.abs(x), np.ones(480) / 480, 'same') > .008)[0]
        x = x[max(0, on[0] - 800):on[-1] + 160]
        if not 4 < len(x) / rate < 10: continue
        seen.add(r[0]); save(f's{len(said)}', x); said.append({'text': r[2], 'ms': len(x) / 16})
        if len(said) == 11: break
R = 48000; n = R * 8; T = np.arange(n) / R; rng = np.random.default_rng(1); mix = np.zeros(n)
for bar, notes in enumerate([(220, 261.6, 329.6), (174.6, 220, 261.6), (130.8, 164.8, 196), (196, 246.9, 293.7)]):
    s = (T >= bar * 2) & (T < bar * 2 + 2); t = T[s] - bar * 2
    for f in notes: mix[s] += sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, 8)) * .12
    mix[s] += np.sin(2 * np.pi * notes[0] / 2 * t) * .3
for b in range(16):
    t = np.arange(R // 4) / R; a = b * R // 2; mix[a:a + len(t)] += np.sin(2 * np.pi * (50 * t + 8 * (1 - np.exp(-t * 30)))) * np.exp(-t * 12) * .8
    h = a + R // 4; mix[h:h + len(t)] += rng.standard_normal(len(t)) * np.exp(-t * 60) * .25
save('music', level(mix), R)
json.dump(said, open(f'{out}/said.json', 'w'), ensure_ascii=False); print(len(said), [round(s['ms']) for s in said])
