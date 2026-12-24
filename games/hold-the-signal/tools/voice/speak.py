# The spoken lines, one wav each: Qwen3-TTS-12Hz-0.6B-CustomVoice (Apache-2.0) in ./m, lines.json beside it. T threads, BF=1 for bfloat16.
import json, os, time, sys, torch, soundfile as sf
torch.set_num_threads(int(os.environ.get('T','3')))
from qwen_tts import Qwen3TTSModel
os.makedirs('w',exist_ok=True)
bf=os.environ.get('BF')=='1'
m=Qwen3TTSModel.from_pretrained('m',device_map='cpu',dtype=torch.bfloat16 if bf else torch.float32)
# several at once: B lines of about one length go through together
L=[l for l in json.load(open('lines.json')) if not os.path.exists(f"w/{l['id']}.wav")]; B=int(os.environ.get('B','8'))
L.sort(key=lambda l:(l['lang']!='ko',len(l['text'])))
for i in range(0,len(L),B):
    g=L[i:i+B]
    t=time.time(); torch.manual_seed(7)
    w,sr=m.generate_custom_voice(text=[l['text'] for l in g],language=['Korean' if l['lang']=='ko' else 'English' for l in g],speaker=[l['sp'] for l in g],max_new_tokens=120)
    for l,x in zip(g,w): sf.write(f"w/{l['id']}.wav",x,sr)
    print(' '.join(l['id'] for l in g),round(sum(map(len,w))/sr,2),'s in',round(time.time()-t,1),flush=True)
