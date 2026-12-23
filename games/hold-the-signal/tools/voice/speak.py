# The spoken lines, one wav each: Qwen3-TTS-12Hz-0.6B-CustomVoice (Apache-2.0) in ./m, lines.json beside it. T threads, BF=1 for bfloat16.
import json, os, time, sys, torch, soundfile as sf
torch.set_num_threads(int(os.environ.get('T','3')))
from qwen_tts import Qwen3TTSModel
os.makedirs('w',exist_ok=True)
bf=os.environ.get('BF')=='1'
m=Qwen3TTSModel.from_pretrained('m',device_map='cpu',dtype=torch.bfloat16 if bf else torch.float32)
L=json.load(open('lines.json')); n=int(os.environ.get('N','999'))
for l in L:
    f=f"w/{l['id']}.wav"
    if os.path.exists(f): continue
    t=time.time(); torch.manual_seed(7)
    w,sr=m.generate_custom_voice(text=l['text'],language='Korean' if l['lang']=='ko' else 'English',speaker=l['sp'],max_new_tokens=120)
    sf.write(f,w[0],sr); print(l['id'],round(len(w[0])/sr,2),'s in',round(time.time()-t,1),flush=True)
    n-=1
    if n<=0: break
