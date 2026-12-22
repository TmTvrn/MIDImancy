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
    print('Tone detection, review flags, pitch map, MIDI and comparison WAV passed.')

    # Short note within one 20 ms frame and a note ending at the exact excerpt boundary.
    (work / 'edge.txt').write_text('0.004 69 0.016\n0.50 69 0.60\n')
    run('trace.py', 'test.wav', '--start', '0.2', '--length', '0.6',
        '--notes', 'edge.txt', '--out', 'edge')
    with (work / 'edge' / 'notes.csv').open() as f:
        edge_rows = list(csv.DictReader(f))
    assert [n['review'] for n in edge_rows] == ['candidate', 'candidate']
    assert (work / 'edge' / 'Lead.mid').read_bytes().startswith(b'MThd')
    print('Edge notes passed.')

    # Two voices in different registers: a steady A3 and an A5 that glides 50 cents sharp.
    phase, pcm = 0, []
    for i in range(14400):
        t = i / 12000
        cents = 50 * min(1, max(0, (t - .25) / .65))
        phase += math.tau * 880 * 2 ** (cents / 1200) / 12000
        pcm.append(struct.pack('<h', int(6000 * math.sin(math.tau * 220 * t) + 6000 * math.sin(phase))))
    with wave.open(str(work / 'duo.wav'), 'wb') as f:
        f.setparams((1, 2, 12000, 0, 'NONE', ''))
        f.writeframes(b''.join(pcm))
    (work / 'low.txt').write_text('0.02 57 0.38\n0.42 57 0.76 *\n')
    (work / 'high.txt').write_text('0.05 81 0.70\n0.72 83 0.78\n')
    run('trace.py', 'duo.wav', '--start', '0.2', '--length', '0.8',
        '--notes', 'low.txt', '--part', 'Glide=high.txt', '--out', 'duo')
    out = work / 'duo'
    data = (out / 'Parts.mid').read_bytes()
    assert not (out / 'Lead.mid').exists()
    assert struct.unpack('>HHH', data[8:14]) == (1, 3, 480)
    tracks, at = [], 14
    while at < len(data):
        assert data[at:at+4] == b'MTrk'
        size = struct.unpack('>I', data[at+4:at+8])[0]
        body, events, i, tick = data[at+8:at+8+size], [], 0, 0
        at += 8 + size
        while i < len(body):
            delta = 0
            while True:
                delta = delta << 7 | body[i] & 127
                i += 1
                if body[i-1] < 128:
                    break
            tick += delta
            status = body[i]
            if status == 255:
                events.append((tick, body[i+1], body[i+3:i+3+body[i+2]]))  # every length here fits one byte
                i += 3 + body[i+2]
            else:
                size = 2 if status >> 4 == 12 else 3
                events.append((tick, status, body[i+1:i+size]))
                i += size
        tracks.append(events)
    names = [[d.decode() for _, kind, d in t if kind == 3] for t in tracks]
    assert names == [[], ['low'], ['Glide']], names
    low, high = tracks[1:]
    assert [e[1] for e in low if e[1] in (144, 128)] == [144, 128, 144, 128]
    assert [e[1] for e in high if e[1] in (145, 129)] == [145, 129, 145, 129]
    assert not [e for e in low if e[1] >> 4 == 14], 'the steady voice needs no bend'
    def second(events, kind):
        return [tick for tick, k, _ in events if k == kind][1]

    # Every note carries its source time. Flagged notes also carry the reason, in the
    # form the MIDImancy importer reads back as a review flag.
    marks = [[(tick, d.decode()) for tick, kind, d in t if kind == 1] for t in tracks]
    flags = [[m for m in t if m[1].startswith('flag:')] for t in marks]
    assert flags == [[], [(second(low, 144), 'flag: check @0.6200')], [(second(high, 145), 'flag: no peak @0.9200')]], marks
    assert [len(t) for t in marks] == [0, 2, 2] and all(m[1].startswith(('flag:', 'source @')) for t in marks for m in t), marks
    curve = [(tick, (d[0] | d[1] << 7) - 8192) for tick, kind, d in high if kind == 225]
    assert curve[-1][1] == 0 and 3 <= len(curve) <= 10, curve
    rising = [v for _, v in curve[:-1]]
    assert rising == sorted(rising) and rising[0] > 600, curve
    assert 1500 < rising[-1] < 2100, curve  # 50 cents of a 200-cent range is 2048
    assert [e[2] for e in high if e[1] == 177] == [bytes(p) for p in ((101, 0), (100, 0), (6, 2), (38, 0))]
    on = [tick for tick, kind, _ in high if kind == 145][0]
    off = [tick for tick, kind, _ in high if kind == 129][0]
    assert all(on <= tick <= off for tick, _ in curve), curve
    with (out / 'notes.csv').open() as f:
        rows = list(csv.DictReader(f))
    assert [(n['part'], n['review']) for n in rows] == [('low', 'candidate'), ('Glide', 'candidate'), ('low', 'check'), ('Glide', 'no peak')]
    assert abs(int(rows[0]['mean_peak_cents_from_note'])) <= 3
    assert 12 < int(rows[1]['mean_peak_cents_from_note']) < 35
    assert (out / 'Pitch-map.svg').read_text().count('#ffb152') == 2
    with wave.open(str(out / 'Review.wav')) as f:
        assert f.getnframes() == 39600
    print('Two named parts, pitch bends, review markers and the shared outputs passed.')
