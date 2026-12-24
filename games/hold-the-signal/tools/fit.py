# python3 tools/fit.py <dist> <assets.json> : brings a built page's pictures down to what tiffin's check can carry whole.
# The check takes 23,000,000 characters of base64 (about 17.2 MB); past that it plays the page with files missing.
# The pictures in assets*/ stay as they were baked. "fit" in the part's assets.json: [name, widest px, quality], first match.
import io, json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
ROOM = 23_000_000

def one(a):
    path, px, q = a
    im = Image.open(path); was = os.path.getsize(path)
    if im.width > px: im = im.resize((px, round(im.height * px / im.width)), Image.LANCZOS)
    o = io.BytesIO(); im.save(o, 'webp', quality=q, method=6)
    if o.tell() < was: open(path, 'wb').write(o.getvalue())
    return was - os.path.getsize(path)

if __name__ == '__main__':
    out, rules = sys.argv[1], json.load(open(sys.argv[2])).get('fit', [])
    d = os.path.join(out, 'assets'); jobs = []
    for f in sorted(os.listdir(d)):
        r = next((r for r in rules if re.fullmatch(r[0], f)), None)
        if r: jobs.append((os.path.join(d, f), r[1], r[2]))
    with ProcessPoolExecutor(4) as ex: saved = sum(ex.map(one, jobs))
    size = [os.path.getsize(os.path.join(p, f)) for p, _, F in os.walk(out) for f in F]
    text = sum((s + 2) // 3 * 4 for s in size)
    print(len(jobs), 'pictures', saved, 'bytes less; all', sum(size), 'bytes,', text, 'characters of', ROOM, 'OK' if text < ROOM - 200_000 else 'TOO MANY')
