#!/usr/bin/env python3
"""C-Side: what a YouTube clip says, by time, from its own captions (owner 12-07: the watch skill in caption mode).

download.py, transcribe.py and runtime.py are the caption path of the watch skill, unchanged
(github.com/bradautomates/claude-video at 03ceb42, MIT, LICENSE beside them). Only captions are read: YouTube refuses
media to a cloud box, and nothing here tries another way. Prints one JSON line: {"lang", "lines": [[seconds, text]]}.
Automatic captions roll (each cue repeats the end of the one before); only the words a cue adds are kept, and they
are put together into a line every few seconds.
"""
import json
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from download import fetch_captions  # noqa: E402
from transcribe import parse_vtt  # noqa: E402



def said(cues, every=8):
    words, out = [], []
    for c in cues:
        new = c['text'].split()
        k = next((k for k in range(min(len(words), len(new)), 0, -1) if words[-k:] == new[:k]), 0)
        if not new[k:]:
            continue
        words += new[k:]
        if out and c['start'] - out[-1][0] < every:
            out[-1][1] += ' ' + ' '.join(new[k:])
        else:
            out.append([int(c['start']), ' '.join(new[k:])])
    return out


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as d:
        got = fetch_captions('https://www.youtube.com/watch?v=' + sys.argv[1], Path(d))
        cues = parse_vtt(got['subtitle_path']) if got['subtitle_path'] else []
        print(json.dumps({'lang': (got['caption_track'] or {}).get('language'), 'lines': said(cues)}, ensure_ascii=False))
