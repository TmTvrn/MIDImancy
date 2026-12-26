#!/usr/bin/env python3
"""Pack the Basic Pitch note model (Spotify, Apache-2.0) into src/page/listen/ear-model.js.

  python3 -I tools/ear-model.py path/to/basic_pitch/saved_models/icassp_2022/nmp.onnx

Needs `onnx` and `numpy`. The weights are stored as 16-bit floats. Nothing is retrained.
"""
import base64, hashlib, sys
from pathlib import Path
import numpy as np, onnx
from onnx import numpy_helper
raw = Path(sys.argv[1]).read_bytes()
graph = onnx.load_from_string(raw).graph
init = {t.name: numpy_helper.to_array(t) for t in graph.initializer}
convs = [n for n in graph.node if n.op_type == 'Conv']
shape = lambda n: init[n.input[1]].shape
pair = [n for n in convs if shape(n) == (36, 1, 1, 256)][:2]
low = next(n for n in convs if shape(n) == (1, 1, 1, 256))
scale = next(init[i] for n in graph.node if n.op_type == 'Mul' for i in n.input if i in init and init[i].size == 309)
muls = [next(init[i] for i in n.input if i in init) for n in graph.node if n.op_type in ('Mul', 'Add') and 'FusedBatchNorm' in n.output[0]]
parts = [init[pair[0].input[1]], init[pair[1].input[1]], init[low.input[1]], scale, *muls]
for want in [(8, 8, 3, 39), (1, 8, 5, 5), (32, 1, 7, 7), (1, 32, 7, 3), (32, 8, 5, 5), (1, 33, 3, 3)]:
    n = next(n for n in convs if shape(n) == want)
    parts += [init[n.input[1]], init[n.input[2]]]
flat = np.concatenate([p.ravel() for p in parts]).astype('<f2')
text = base64.b64encode(flat.tobytes()).decode()
out = Path(__file__).resolve().parents[1] / 'src/page/listen/ear-model.js'
out.write_text(f"""// Basic Pitch note model, ICASSP 2022. Copyright 2022 Spotify AB, Apache License 2.0.
// https://github.com/spotify/basic-pitch . Converted to 16-bit floats by tools/ear-model.py.
// Source nmp.onnx SHA-256 {hashlib.sha256(raw).hexdigest()}
const earWeights='{text}';
""")
print(flat.size, 'weights', len(text), 'characters')
