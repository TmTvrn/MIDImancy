#!/usr/bin/env python3
"""Adds hand-drums.sfz to the hands pack: the same recordings on the keys a drum part uses.

  python3 -I tools/packs/hand_drums.py      after tools/packs/drums.py
"""
import json, re
from pathlib import Path
here = Path(__file__).resolve().parents[2] / 'Samples/Packs/hands'
meta = json.loads((here / 'pack.json').read_text())
# Drum part key: key in hands.sfz.
KEYS = {35: 24, 36: 24, 37: 75, 38: 28, 39: 39, 40: 29, 41: 66, 42: 70, 43: 64, 44: 82, 45: 63, 46: 54,
        47: 61, 48: 60, 49: 93, 50: 60, 51: 86, 53: 80, 54: 54, 55: 84, 57: 93, 59: 81}
lines = (here / 'hands.sfz').read_text().splitlines()
head = [x for x in lines if not x.startswith('<region>')]
out = ['// Hand Drums. CC0 1.0. Built by tools/packs/hand_drums.py from hands.sfz.', *head[1:]]
for key, source in KEYS.items():
    rows = [x for x in lines if re.search(rf' key={source}\b', x)]
    assert rows, source
    out += [re.sub(r' key=\d+', f' key={key}', x) for x in rows]
(here / 'hand-drums.sfz').write_text('\n'.join(out) + '\n')
meta['mappings'] = {'hand-drums': {
    'name': 'Hand Drums', 'about': 'A drum kit made of hand percussion: frame drum, darbuka, congas, shakers and finger cymbals.',
    'keys': {str(k): meta['keys'][str(v)] for k, v in KEYS.items()}}}
(here / 'pack.json').write_text(json.dumps(meta, indent=1, ensure_ascii=False) + '\n')
