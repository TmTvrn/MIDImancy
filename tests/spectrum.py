"""Check the original Duath MIDI and a new trace without private audio."""
import csv
import hashlib
import math
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import wave

ROOT = Path(__file__).resolve().parents[1]
LAB = ROOT / 'spectrum'


def run(script, *args):
    subprocess.run([sys.executable, LAB / script, *args], cwd=work, check=True)


with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp)
    run('duath/v2/midi.py')
    run('duath/v3/score.py')
    expected = {
        'Duath-v2.mid': '6d3baddd41a12bc13b3819749c3b0bc7c49a1d3758651b97aece338bd543c9b3',
        'Duath-v3.mid': '3c6aa90397259a3c7a59578b03a6f3a3d570013c7a8d10e4cc2ce718d20622e9',
        'Piano.mid': '6fc9e4edd1aad7736fb0aaceabe0a7705c78f8a5fbd21f030755cb2b18c31f05',
    }
    for name, digest in expected.items():
        assert hashlib.sha256((work / name).read_bytes()).hexdigest() == digest, name
    print('Original Duath V2 and V3 MIDI exports match.')
    if not shutil.which('ffmpeg'):
        sys.exit('Install FFmpeg to run the recording test.')
    with wave.open(str(work / 'test.wav'), 'wb') as f:
        f.setparams((1, 2, 12000, 0, 'NONE', ''))
        f.writeframes(b''.join(struct.pack('<h', int(12000*math.sin(math.tau*440*i/12000)))
                               for i in range(12000)))
    (work / 'lead.txt').write_text('0.02 69 0.24\n0.26 69 0.44 *\n0.46 65 0.54\n')
    run('trace.py', 'test.wav', '--start', '0.2', '--length', '0.6',
        '--notes', 'lead.txt', '--out', 'probe')
    out = work / 'probe'
    with (out / 'notes.csv').open() as f:
        rows = list(csv.DictReader(f))
    assert [n['review'] for n in rows] == ['candidate', 'check', 'no peak']
    assert abs(int(rows[0]['mean_peak_cents_from_note'])) <= 2
    assert rows[0]['source_seconds'] == '0.22'
    assert (out / 'Lead.mid').read_bytes().startswith(b'MThd')
    assert (out / 'Pitch-map.svg').read_text().endswith('</svg>')
    with wave.open(str(out / 'Review.wav')) as f:
        assert f.getnframes() == 32400
    # Short note within one 20 ms frame and a note ending at the exact excerpt boundary.
    (work / 'edge.txt').write_text('0.004 69 0.016\n0.50 69 0.60\n')
    run('trace.py', 'test.wav', '--start', '0.2', '--length', '0.6',
        '--notes', 'edge.txt', '--out', 'edge')
    with (work / 'edge' / 'notes.csv').open() as f:
        edge_rows = list(csv.DictReader(f))
    assert [n['review'] for n in edge_rows] == ['candidate', 'candidate']
    assert (work / 'edge' / 'Lead.mid').read_bytes().startswith(b'MThd')
    print('Tone detection, review flags, edge notes, pitch map, MIDI and comparison WAV passed.')
