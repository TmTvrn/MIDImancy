"""Inspect a recording and check hand-picked transcriptions, one monophonic part per note file."""
import argparse
import array
import csv
import json
import math
from pathlib import Path
import struct
import subprocess
import sys
import wave

from duath.v2.spectrum import spec, peaks

RATE = 12000
PPQ = 480


def analyze(audio, start, length):
    # Pad the excerpt so centered windows still see the recording at both edges.
    origin = max(0, start - .1)
    raw = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-ss', str(origin), '-i', str(audio),
        '-t', str(length + .2), '-ar', str(RATE), '-ac', '1', '-f', 'f32le', '-'])
    samples = array.array('f', raw)
    if sys.byteorder != 'little':
        samples.byteswap()
    offset = round((start - origin) * RATE)
    stop = offset + round(length * RATE)
    if len(samples) < stop:
        raise ValueError('The excerpt extends past the recording.')
    frames = []
    for i in range(math.ceil(length * 50)):
        bins = peaks(spec(samples, offset / RATE + i / 50, 1450))
        frames.append([(round(69 + 12 * math.log2(f / 440), 2), round(20 * math.log10(v), 1))
                       for v, f in bins if 39 < f < 2700 and v > .0005])
    return samples[offset:stop], frames


def check(path, frames, length):
    notes = []
    for i, line in enumerate(path.read_text().splitlines(), 1):
        fields = line.partition('#')[0].split()
        if not fields:
            continue
        a, n, b, *flag = fields
        a, n, b = float(a), int(n), float(b)
        if not (0 <= a < b <= length and 0 <= n <= 127 and flag in ([], ['*'])):
            raise ValueError(f'Invalid note on line {i}')
        if notes and notes[-1][1] > a:
            raise ValueError(f'Overlapping notes on line {i}. Use separate files for each voice.')
        hits, track = [], []
        lo, hi = math.ceil(a * 50), math.ceil(b * 50)
        if lo == hi and frames:
            lo = max(0, min(len(frames) - 1, round((a + b) * 25)))
            hi = lo + 1
        for i, frame in enumerate(frames[lo:hi], lo):
            for m, db in frame:
                if abs(m - n) < .55:
                    hits.append((m, db))
                    track.append((i / 50, 100 * (m - n)))
                    break
        velocity = max(42, min(105, round(133 + 2.6 * max((db for _, db in hits), default=-40))))
        cents = round(100 * (sum(m for m, _ in hits) / len(hits) - n)) if hits else ''
        status = 'no peak' if not hits else 'check' if flag else 'candidate'
        notes.append((a, b, n, velocity, status, cents, bends(track, a)))
    return notes


def bends(track, onset):
    # A few averaged steps per note follow a glide without copying frame jitter into the MIDI.
    # Deviations inside 15 cents stay in notes.csv as the mean offset and leave the note unbent.
    size = max(2, math.ceil(len(track) / 8))
    out, last = [], 0
    for i in range(0, len(track), size):
        part = track[i:i+size]
        cents = sum(c for _, c in part) / len(part)
        value = max(-8192, min(8191, round(cents * 8192 / 200))) if abs(cents) > 15 else 0
        if abs(value - last) > 200:
            out.append((part[0][0] if i else onset, value))
            last = value
    return out


def vlq(value):
    if value < 0:
        raise ValueError('Negative MIDI delta')
    out = [value & 127]
    while value > 127:
        value >>= 7
        out.insert(0, 128 | (value & 127))
    return bytes(out)


def chunk(tag, body):
    return tag + struct.pack('>I', len(body)) + body


def marker(status, seconds):
    # MIDImancy reads these text events back as review flags on whichever part takes the track.
    text = (f'flag: {status}' if status != 'candidate' else 'source') + f' @{seconds:.4f}'
    return b'\xff\x01' + vlq(len(text)) + text.encode()


def track(notes, bpm, length, head=b'', channel=0, start=None):
    def at(t):
        return round(t * PPQ * bpm / 60)

    # Ordered by tick, then note-off, bend reset, marker, bend and note-on.
    events = []
    for a, b, n, v, status, _, curve in notes:
        on, off = at(a), at(b)
        if off <= on:
            raise ValueError('Note shorter than MIDI resolution')
        events += [(on, 4, bytes([144 | channel, n, v])), (off, 0, bytes([128 | channel, n, 0]))]
        for t, value in curve:
            events.append((min(off, max(on, at(t))), 3, bytes([224 | channel, value + 8192 & 127, value + 8192 >> 7])))
        if curve and curve[-1][1]:
            events.append((off, 1, bytes([224 | channel, 0, 64])))
        if start is not None:
            # Every note carries its source time; flagged notes also carry the reason.
            events.append((on, 2, marker(status, start + a)))
    if any(n[6] for n in notes):
        # Declare the two-semitone range the bend values assume.
        head += b''.join(b'\x00' + bytes([176 | channel, c, v]) for c, v in ((101, 0), (100, 0), (6, 2), (38, 0)))
    body, tick = bytearray(head), 0
    for t, _, data in sorted(events, key=lambda e: e[:2]):
        body += vlq(t - tick) + data
        tick = t
    return chunk(b'MTrk', body + vlq(max(0, at(length) - tick)) + bytes([255, 47, 0]))


def midi(notes, bpm, length, start=0):
    tempo = b'\x00\xff\x51\x03' + round(60_000_000 / bpm).to_bytes(3, 'big')
    return chunk(b'MThd', struct.pack('>HHH', 0, 1, PPQ)) + track(notes, bpm, length, tempo + b'\x00\xc0\x49', 0, start)


def midi_parts(parts, bpm, length, start):
    # Format 1 keeps each voice on its own named track and channel. Channel 10 is left to drums.
    tempo = b'\x00\xff\x51\x03' + round(60_000_000 / bpm).to_bytes(3, 'big')
    out = chunk(b'MThd', struct.pack('>HHH', 1, len(parts) + 1, PPQ)) + chunk(b'MTrk', tempo + vlq(round(length * PPQ * bpm / 60)) + b'\xff\x2f\x00')
    for i, (name, notes) in enumerate(parts):
        channel = i + (i > 8)
        text = name.encode()
        head = b'\x00\xff\x03' + vlq(len(text)) + text + b'\x00' + bytes([192 | channel, 0x49])
        out += track(notes, bpm, length, head, channel, start)
    return out


def label(n):
    return 'C Db D Eb E F Gb G Ab A Bb B'.split()[n % 12] + str(n // 12 - 1)


def chart(frames, notes, start, length, low, high):
    def x(t):
        return 68 + 1100 * t / length

    def y(n):
        return 58 + (high - n) * 16

    bottom = y(low) + 16
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="1220" height="{bottom+40}" '
           'style="font:13px monospace;fill:#e6eceb">',
           '<rect width="100%" height="100%" fill="#0e1c2c"/>',
           f'<text x="20" y="26">MIDImancy   /   {start:.3f}–{start+length:.3f} s'
           '     •     teal = spectral peaks    white = proposed notes    amber = review</text>']
    for n in range(low, high + 1):
        svg.append(f'<path stroke="#253849" d="M60 {y(n)}h1110"/><text x="16" y="{y(n)+4}">{label(n)}</text>')
    for j in range(11):
        t = j * length / 10
        svg.append(f'<path stroke="#415065" d="M{x(t)} 46V{bottom}"/><text x="{x(t)-24}" y="{bottom+21}">{start+t:.3f}s</text>')
    for i, frame in enumerate(frames):
        for m, db in frame:
            if low - .45 < m < high + .45 and db > -45:
                svg.append(f'<circle cx="{x(i/50):.1f}" cy="{y(m):.1f}" r="3.5" fill="#35dada" opacity="{min(.94,(db+45)/32):.2f}"/>')
    for a, b, n, _, status, *_ in notes:
        if low <= n <= high:
            color = '#fff' if status == 'candidate' else '#ffb152'
            svg.append(f'<rect x="{x(a)}" y="{y(n)-2}" width="{max(1,x(b)-x(a)-1)}" height="4" fill="{color}"/>')
    return '\n'.join(svg + ['</svg>'])


def review(path, samples, notes):
    def normalize(a):
        gain = min(.85 / max(1e-9, max(map(abs, a))),
                   .135 / max(1e-9, math.sqrt(sum(v*v for v in a) / len(a))))
        return [v * gain * min(1, j / 90, (len(a)-j) / 90) for j, v in enumerate(a)]

    mix = [0.] * len(samples)
    for a, b, n, v, *_ in notes:
        at = max(0, min(len(samples), round(a * RATE)))
        size = max(0, min(len(samples), round(b * RATE)) - at)
        inc = math.tau * 440 * 2**((n-69)/12) / RATE
        for i in range(size):
            mix[at+i] += min(1, i/68, (size-i)/118) * v/100 * (math.sin(inc*i) + .15*math.sin(2*inc*i))
    ref, lead = normalize(samples), normalize(mix)
    gap = [0.] * round(.45 * RATE)
    both = [.7*x + .54*y for x, y in zip(ref, lead)]
    pcm = array.array('h', (round(30000*v) for v in ref + gap + lead + gap + both))
    with wave.open(str(path), 'wb') as out:
        out.setparams((1, 2, RATE, 0, 'NONE', ''))
        out.writeframes(pcm.tobytes())


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('audio', type=Path)
    p.add_argument('--start', type=float, default=0)
    p.add_argument('--length', type=float, default=5)
    p.add_argument('--bpm', type=float, default=105)
    p.add_argument('--range', type=int, nargs=2, default=[32, 93], metavar=('LOW','HIGH'))
    p.add_argument('--notes', type=Path, action='append', default=[], help='note list for one part; repeat for more parts')
    p.add_argument('--part', action='append', default=[], metavar='NAME=FILE', help='named note list for one part')
    p.add_argument('--out', type=Path, default=Path('renders/analysis'))
    args = p.parse_args()
    low, high = args.range
    if not (0 <= low < high <= 127 and 0 <= args.start < math.inf and .02 <= args.length <= 60 and 20 <= args.bpm <= 300):
        p.error('Check pitch range, nonnegative start, duration (0.02–60 s) and tempo (20–300 BPM).')
    samples, frames = analyze(args.audio, args.start, args.length)
    parts = [(f.stem, f) for f in args.notes]
    for pair in args.part:
        name, _, f = pair.partition('=')
        if not name or not f:
            p.error('Write each part as NAME=FILE.')
        parts.append((name, Path(f)))
    if len(parts) > 15 or len({name for name, _ in parts}) < len(parts):
        p.error('Use up to 15 parts with different names.')
    parts = [(name, check(f, frames, args.length)) for name, f in parts]
    many = len(parts) > 1
    # Voices may overlap each other, so the shared views list them in time order.
    notes = sorted((n + (name,) for name, part in parts for n in part), key=lambda n: n[:3]) if many else parts[0][1] if parts else []
    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    (out/'peaks.json').write_text(json.dumps(frames))
    (out/'Pitch-map.svg').write_text(chart(frames, notes, args.start, args.length, low, high))
    if notes:
        if many:
            (out/'Parts.mid').write_bytes(midi_parts(parts, args.bpm, args.length, args.start))
        else:
            (out/'Lead.mid').write_bytes(midi(notes, args.bpm, args.length, args.start))
        with (out/'notes.csv').open('w', newline='') as f:
            w = csv.writer(f)
            w.writerow(['source_seconds','key','MIDI','duration_ms','velocity','review','mean_peak_cents_from_note'] + ['part'] * many)
            for a, b, n, v, status, cents, _, *name in notes:
                w.writerow([round(args.start+a, 4), label(n), n, round((b-a)*1000), v, status, cents] + name)
        review(out/'Review.wav', samples, notes)
    print(out, len(frames), 'frames,', len(notes), 'notes' + f' in {len(parts)} parts' * many)


if __name__ == '__main__':
    main()
