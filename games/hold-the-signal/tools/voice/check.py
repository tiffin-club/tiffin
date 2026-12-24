"""Reads every spoken line back with whisper-small (MIT). A line that comes back wrong is spoken again, six
times over, and the best take is kept. Run beside lines.json, w/ and m/:  python check.py [0.76]"""
import difflib, json, re, sys
import librosa, soundfile as sf, torch
from transformers import pipeline

least = float(sys.argv[1]) if len(sys.argv) > 1 else 0.76
ear = pipeline('automatic-speech-recognition', 'openai/whisper-small', device='cpu', dtype=torch.bfloat16)
NUM = {'400': '사백', '40m': '사십미터', '2km': '이킬로미터'}


def plain(s):
    s = s.lower()
    for k, v in NUM.items():
        s = s.replace(k, v)
    return re.sub(r'[^\w가-힣]', '', s)


def hear(takes, ko):
    """what whisper makes of several takes at once"""
    ys = [librosa.resample(x.astype('float32'), orig_sr=sr, target_sr=16000) for x, sr in takes]
    return [r['text'].strip() for r in ear(ys, batch_size=len(ys), generate_kwargs=dict(language='korean' if ko else 'english', task='transcribe', max_new_tokens=48))]


def score(x, sr, l, heard):
    long = len(librosa.effects.trim(x, top_db=32)[0]) / sr
    want = len(plain(l['text'])) / (5.2 if l['lang'] == 'ko' else 14) + .5
    same = difflib.SequenceMatcher(None, plain(heard), plain(l['text'])).ratio()
    return same - .12 * max(0, long / want - 1.7)  # a take that rambles on is a wrong take


L = json.load(open('lines.json'))
bad = []
for ko in (True, False):
    of = [l for l in L if (l['lang'] == 'ko') == ko]
    for i in range(0, len(of), 12):
        some = of[i:i + 12]
        takes = [sf.read(f"w/{l['id']}.wav") for l in some]
        for l, (x, sr), heard in zip(some, takes, hear(takes, ko)):
            k = score(x, sr, l, heard)
            print(f"{k:.2f} {l['id']} | {l['text']} | {heard}", flush=True)
            if k < least:
                bad.append((k, l))
if bad:
    from qwen_tts import Qwen3TTSModel
    voice = Qwen3TTSModel.from_pretrained('m', device_map='cpu', dtype=torch.bfloat16)
for was, l in bad:
    # six takes in one go: they differ, since each is drawn on its own
    torch.manual_seed(31)
    ko = l['lang'] == 'ko'
    w, sr = voice.generate_custom_voice(text=[l['text']] * 6, language=['Korean' if ko else 'English'] * 6, speaker=[l['sp']] * 6, max_new_tokens=90)
    k, i, heard = max((score(x, sr, l, h), i, h) for i, (x, h) in enumerate(zip(w, hear([(x, sr) for x in w], ko))))
    if k > was:
        sf.write(f"w/{l['id']}.wav", w[i], sr)
    print(f"again {was:.2f} -> {max(was, k):.2f} {l['id']} | {l['text']} | {heard}", flush=True)
