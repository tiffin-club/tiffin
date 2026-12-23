"""Reads every spoken line back with whisper-small (MIT). A line that comes back wrong is spoken again, up to six
times, and the best take is kept. Run beside lines.json, w/ and m/:  python check.py [0.76]"""
import difflib, json, re, sys
import librosa, soundfile as sf, torch
from transformers import pipeline

least = float(sys.argv[1]) if len(sys.argv) > 1 else 0.76
ear = pipeline('automatic-speech-recognition', 'openai/whisper-small', device='cpu', dtype=torch.float32)
voice = None
NUM = {'400': '사백', '40m': '사십미터', '2km': '이킬로미터'}


def plain(s):
    s = s.lower()
    for k, v in NUM.items():
        s = s.replace(k, v)
    return re.sub(r'[^\w가-힣]', '', s)


def score(x, sr, l):
    ko = l['lang'] == 'ko'
    y = librosa.resample(x.astype('float32'), orig_sr=sr, target_sr=16000)
    heard = ear(y, generate_kwargs=dict(language='korean' if ko else 'english', task='transcribe'))['text'].strip()
    long = len(librosa.effects.trim(x, top_db=32)[0]) / sr
    want = len(plain(l['text'])) / (5.2 if ko else 14) + .5
    same = difflib.SequenceMatcher(None, plain(heard), plain(l['text'])).ratio()
    return same - .12 * max(0, long / want - 1.7), heard  # a take that rambles on is a wrong take


for l in json.load(open('lines.json')):
    path = f"w/{l['id']}.wav"
    x, sr = sf.read(path)
    best = (*score(x, sr, l), None)
    if best[0] < least:
        if voice is None:
            from qwen_tts import Qwen3TTSModel
            voice = Qwen3TTSModel.from_pretrained('m', device_map='cpu', dtype=torch.bfloat16)
        for seed in range(1, 7):
            torch.manual_seed(seed * 31)
            w, sr = voice.generate_custom_voice(text=l['text'], language='Korean' if l['lang'] == 'ko' else 'English', speaker=l['sp'], max_new_tokens=90)
            take = (*score(w[0], sr, l), w[0])
            best = max(best, take, key=lambda t: t[0])
            if best[0] > .84:
                break
        if best[2] is not None:
            sf.write(path, best[2], sr)
    print(f"{best[0]:.2f} {l['id']} | {l['text']} | {best[1]}", flush=True)
