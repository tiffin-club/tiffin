"""Packs the built page's models again, tighter and without loss (zopfli): python tools/squeeze.py [dist]   (needs zopfli)
tiffin takes 30,000,000 bytes in all, counted unpacked."""
import glob, gzip, os, sys
from concurrent.futures import ProcessPoolExecutor
import zopfli.gzip
def one(p):
    a = open(p, 'rb').read(); raw = gzip.decompress(a); b = zopfli.gzip.compress(raw, numiterations=5)
    if len(b) < len(a) and gzip.decompress(b) == raw: open(p, 'wb').write(b); return len(a) - len(b)
    return 0
if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else 'dist'
    with ProcessPoolExecutor() as e: saved = sum(e.map(one, glob.glob(f'{d}/assets/*.bin')))
    total = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(d) for f in fs)
    print('saved', saved, 'bytes; the page is', total, 'of 30000000'); sys.exit(total > 30_000_000)
