"""Inspect a recording and check a hand-picked monophonic transcription."""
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
        hits = []
        for frame in frames[math.ceil(a * 50):math.ceil(b * 50)]:
            for m, db in frame:
                if abs(m - n) < .55:
                    hits.append((m, db))
                    break
        velocity = max(42, min(105, round(133 + 2.6 * max((db for _, db in hits), default=-40))))
        cents = round(100 * (sum(m for m, _ in hits) / len(hits) - n)) if hits else ''
        status = 'no peak' if not hits else 'check' if flag else 'candidate'
        notes.append((a, b, n, velocity, status, cents))
    return notes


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
    # MIDImancy reads these text events back as review flags on the lead.
    text = (f'flag: {status}' if status != 'candidate' else 'source') + f' @{seconds:.4f}'
    return b'\xff\x01' + vlq(len(text)) + text.encode()


def midi(notes, bpm, length, start=0):
    tempo = round(60_000_000 / bpm)
    events = bytearray(b'\x00\xff\x51\x03' + tempo.to_bytes(3, 'big') + b'\x00\xc0\x49')
    tick = 0
    for a, b, n, v, status, _ in notes:
        on, off = [round(t * PPQ * bpm / 60) for t in (a, b)]
        if off == on:
            raise ValueError('Note shorter than MIDI resolution')
        events += vlq(on - tick) + marker(status, start + a) + b'\x00' + bytes([144, n, v]) + vlq(off - on) + bytes([128, n, 0])
        tick = off
    events += vlq(round(length * PPQ * bpm / 60) - tick) + bytes([255, 47, 0])
    return chunk(b'MThd', struct.pack('>HHH', 0, 1, PPQ)) + chunk(b'MTrk', events)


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
    for a, b, n, _, status, _ in notes:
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
    for a, b, n, v, _, _ in notes:
        at = round(a * RATE)
        size = round(b * RATE) - at
        inc = math.tau * 440 * 2**((n-69)/12) / RATE
        for i in range(size):
            mix[at+i] = min(1, i/68, (size-i)/118) * v/100 * (math.sin(inc*i) + .15*math.sin(2*inc*i))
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
    p.add_argument('--notes', type=Path)
    p.add_argument('--out', type=Path, default=Path('renders/analysis'))
    args = p.parse_args()
    low, high = args.range
    if not (0 <= low < high <= 127 and 0 <= args.start < math.inf and .02 <= args.length <= 60 and 20 <= args.bpm <= 300):
        p.error('Check pitch range, nonnegative start, duration (0.02–60 s) and tempo (20–300 BPM).')
    samples, frames = analyze(args.audio, args.start, args.length)
    notes = check(args.notes, frames, args.length) if args.notes else []
    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    (out/'peaks.json').write_text(json.dumps(frames))
    (out/'Pitch-map.svg').write_text(chart(frames, notes, args.start, args.length, low, high))
    if notes:
        (out/'Lead.mid').write_bytes(midi(notes, args.bpm, args.length, args.start))
        with (out/'notes.csv').open('w', newline='') as f:
            w = csv.writer(f)
            w.writerow(['source_seconds','key','MIDI','duration_ms','velocity','review','mean_peak_cents_from_note'])
            for a, b, n, v, status, cents in notes:
                w.writerow([round(args.start+a, 4), label(n), n, round((b-a)*1000), v, status, cents])
        review(out/'Review.wav', samples, notes)
    print(out, len(frames), 'frames,', len(notes), 'notes')


if __name__ == '__main__':
    main()
