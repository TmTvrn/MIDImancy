#!/usr/bin/env python3
"""Builds the electric, upright, nylon and harp packs from their pinned sources.

  python3 -I tools/packs/melodic.py [sources] [--only electric,harp] [--out DIR] [--cache DIR]

sources (default /home/user/src) holds the git clones electric-guitar-fsbs-direct,
meta-open-sound and vcsl, and the piano archive in freepats/. Git files are read by
commit, so the state of a checkout does not matter. Needs numpy and ffmpeg.
"""
import argparse, hashlib, json, lzma, math, os, pathlib, struct, subprocess, tempfile, zlib
from concurrent.futures import ThreadPoolExecutor
import numpy as np

HERE = pathlib.Path(__file__).resolve().parents[2]
NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
db = lambda x: 20 * math.log10(max(float(x), 1e-12))
slug = lambda m: f"{NAMES[m % 12].lower().replace('#', 's')}{m // 12 - 1}"


# ---- sources ----

def seven_zip(path):
    """A small 7z reader: stored, Deflate, LZMA and LZMA2, one coder per folder. Returns {name: bytes}."""
    raw = open(path, 'rb').read()
    if raw[:6] != b'7z\xbc\xaf\x27\x1c':
        raise ValueError('not a 7z file')
    at, size, crc = struct.unpack('<QQI', raw[12:32])
    head = raw[32 + at:32 + at + size]
    if zlib.crc32(head) != crc:
        raise ValueError('7z header is damaged')

    class Reader:
        def __init__(self, b): self.b, self.p = b, 0
        def byte(self): self.p += 1; return self.b[self.p - 1]
        def take(self, n): self.p += n; return self.b[self.p - n:self.p]
        def num(self):
            first = self.byte(); mask = 0x80; value = 0
            for i in range(8):
                if not first & mask:
                    return value | (first & (mask - 1)) << (8 * i)
                value |= self.byte() << (8 * i); mask >>= 1
            return value
        def bits(self, n):
            out, b, m = [], 0, 0
            for _ in range(n):
                if not m: b, m = self.byte(), 0x80
                out.append(bool(b & m)); m >>= 1
            return out
        def defined(self, n): return [True] * n if self.byte() else self.bits(n)

    def streams(r):
        pos, packs, folders, subs = 0, [], [], None
        while (t := r.byte()) != 0:
            if t == 6:
                pos, n = r.num(), r.num()
                while (u := r.byte()) != 0:
                    if u == 9: packs = [r.num() for _ in range(n)]
                    elif u == 10: r.take(4 * sum(r.defined(n)))
            elif t == 7:
                assert r.byte() == 11
                n = r.num(); assert r.byte() == 0
                for _ in range(n):
                    assert r.num() == 1, 'only one coder per folder is read'
                    flag = r.byte(); assert not flag & 0x10
                    method = r.take(flag & 15); props = r.take(r.num()) if flag & 0x20 else b''
                    folders.append([method, props, 0])
                assert r.byte() == 12
                for f in folders: f[2] = r.num()
                while (u := r.byte()) != 0:
                    assert u == 10; r.take(4 * sum(r.defined(n)))
            elif t == 8:
                counts = [1] * len(folders); u = r.byte()
                if u == 13: counts = [r.num() for _ in folders]; u = r.byte()
                subs = []
                for c, f in zip(counts, folders):
                    s = [r.num() for _ in range(c - 1)] if u == 9 and c else []
                    subs.append(s + [f[2] - sum(s)] if c else [])
                if u == 9: u = r.byte()
                while u != 0:
                    if u == 10: r.take(4 * sum(r.defined(sum(counts))))
                    u = r.byte()
        out, p = [], 32 + pos
        for (method, props, size), pack in zip(folders, packs):
            data = raw[p:p + pack]; p += pack
            if method == b'\0': pass
            elif method == b'\4\1\x08': data = zlib.decompress(data, -15)
            else:
                if method == b'\x21':
                    b = props[0]; f = {'id': lzma.FILTER_LZMA2, 'dict_size': (2 | b & 1) << (b // 2 + 11)}
                elif method == b'\3\1\1':
                    b = props[0]
                    f = {'id': lzma.FILTER_LZMA1, 'lc': b % 9, 'lp': b // 9 % 5, 'pb': b // 45, 'dict_size': struct.unpack('<I', props[1:5])[0]}
                else: raise ValueError('7z method ' + method.hex())
                data = lzma.LZMADecompressor(lzma.FORMAT_RAW, filters=[f]).decompress(data, size)
            assert len(data) == size
            out.append(data)
        return out, subs

    r = Reader(head)
    if head[0] == 0x17:
        r.byte(); r = Reader(streams(r)[0][0])
    assert r.byte() == 1
    folders, subs, names, empty = [], [], [], []
    while (t := r.byte()) != 0:
        if t == 4: folders, subs = streams(r)
        elif t == 5:
            n = r.num()
            while (u := r.byte()) != 0:
                q = Reader(r.take(r.num()))
                if u == 0x11: q.byte(); names = q.b[1:].decode('utf-16le').split('\0')[:n]
                elif u == 0x0e: empty = q.bits(n)
    parts = []
    for data, sizes in zip(folders, subs or [[len(d)] for d in folders]):
        p = 0
        for s in sizes: parts.append(data[p:p + s]); p += s
    parts = iter(parts); empty = empty or [False] * len(names)
    return {name: next(parts) for name, e in zip(names, empty) if not e}


# Extra mappings of a pack's recordings, listed by tools/packs.mjs as packs of their own.
MAPPINGS = {'electric': {'mappings': {'electric-muted': {'name': 'Electric Guitar, Palm-muted', 'about': 'The electric guitar with a short decay and a low-pass, in place of real palm mutes.'}}}}

class Git:
    """Files of one commit, by path."""
    def __init__(self, folder, revision, cache):
        self.folder, self.revision, self.cache = folder, revision, cache
    def run(self, *args):
        return subprocess.run(['git', '-C', str(self.folder), *args], check=True, capture_output=True).stdout
    def names(self, prefix):
        out = self.run('ls-tree', '-r', '-z', '--name-only', self.revision, '--', prefix)
        return [n for n in out.decode().split('\0') if n]
    def read(self, path):
        kept = self.cache / hashlib.sha256((self.revision + path).encode()).hexdigest()
        if not kept.exists():
            part = kept.with_suffix('.part')
            part.write_bytes(self.run('cat-file', 'blob', f'{self.revision}:{path}'))
            part.replace(kept)
        return kept.read_bytes()


class Archive:
    def __init__(self, path, sha):
        found = hashlib.sha256(path.read_bytes()).hexdigest()
        if found != sha:
            raise SystemExit(f'{path.name} has SHA-256 {found}, expected {sha}')
        self.files = seven_zip(path)
        self.revision = 'sha256:' + sha
    def names(self, prefix):
        return [n for n in self.files if n.startswith(prefix)]
    def read(self, path):
        return self.files[path]


def decode(data):
    """Bytes of an audio file to (channels x frames, rate)."""
    with tempfile.NamedTemporaryFile() as f:
        f.write(data); f.flush()
        probe = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=channels,sample_rate',
                                           '-of', 'json', f.name], check=True, capture_output=True).stdout)['streams'][0]
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f.name, '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, int(probe['channels'])).T.astype(float), int(probe['sample_rate'])


# ---- measuring ----

def envelope(x, rate, ms):
    """RMS over every channel in steps of ms."""
    n = max(1, int(rate * ms / 1000)); m = x.shape[1] // n
    return np.sqrt((x[:, :m * n] ** 2).reshape(len(x), m, n).mean(axis=(0, 2)) + 1e-20)


def attack(x, rate, below=30):
    """First frame of the real attack: where 0.5 ms peaks pass `below` dB under the note's own peak for good."""
    step = max(1, rate // 2000); a = np.abs(x).max(0); m = len(a) // step
    e = a[:m * step].reshape(m, step).max(1)
    top = int(np.argmax(e[:int(3 * rate / step)]))
    limit = e[top] * 10 ** (-below / 20)
    # Step back from the peak until 20 ms in a row stay under the limit.
    first, quiet = top, 0
    for i in range(top, -1, -1):
        if e[i] >= limit: first, quiet = i, 0
        else:
            quiet += 1
            if quiet * step > .02 * rate: break
    return first * step


def weighted(x, rate):
    """BS.1770 K-weighting, applied as a zero-phase filter."""
    n = x.shape[1]; size = 1 << (n + rate // 4 - 1).bit_length()
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(size, 1 / rate) / 48000)
    h = (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z ** 2) / (1 - 1.69065929318241 * z + .73248077421585 * z ** 2)
    h = np.abs(h * (1 - z) ** 2 / (1 - 1.99004745483398 * z + .99007225036621 * z ** 2))
    return np.fft.irfft(np.fft.rfft(x, size) * h, size)[:, :n]


def loudness(x, rate, seconds=.4):
    """K-weighted level in dB over the first part of a trimmed note. Mono plays 3 dB down in each side."""
    k = weighted(x[:, :int(rate * 1.5)], rate)[:, :int(rate * seconds)]
    return 10 * math.log10((k ** 2).sum(0).mean() * (1 if len(x) > 1 else 1) + 1e-20)


def pitch(x, rate, near, start=.12, seconds=1.2, partials=range(1, 11)):
    """Fundamental in MIDI notes. near is a guess within about 60 cents.
    Reads partials up to 1.5 kHz from a windowed, interpolated FFT, divides each by its number,
    and averages those that agree. For stiff piano bass strings, pass the partials that matter."""
    y = x.mean(0)[int(start * rate):int((start + seconds) * rate)]
    y = y * np.hanning(len(y)); size = 1 << (len(y) * 4 - 1).bit_length()
    s = np.abs(np.fft.rfft(y, size)); hop = rate / size; f0 = hz(near); found = []
    for n in partials:
        guess = f0 * n
        if n > partials[0] and (guess > 1500 or guess > rate * .4): break
        lo, hi = int(guess * 2 ** (-.9 / 12) / hop), int(guess * 2 ** (.9 / 12) / hop) + 2
        k = lo + int(np.argmax(s[lo:hi]))
        if k in (lo, hi - 1) or s[k] < s.max() * .003: continue
        a, b, c = np.log(s[k - 1:k + 2] + 1e-20)
        found.append((n, (k + .5 * (a - c) / (a - 2 * b + c)) * hop / n, s[k]))
    if not found: return None
    f = np.array(found)
    if partials[0] > 1: return 69 + 12 * math.log2(np.average(f[:, 1], weights=np.sqrt(f[:, 2])) / 440)
    order = np.argsort(f[:, 1]); w = np.cumsum(f[order, 2])
    mid = f[order, 1][np.searchsorted(w, w[-1] / 2)]
    good = np.abs(1200 * np.log2(f[:, 1] / mid)) < 12
    return 69 + 12 * math.log2(np.average(f[good, 1], weights=f[good, 2]) / 440)


def treble(x, rate, above=2000):
    """Share of the first 0.8 s that lies above a frequency, in dB."""
    y = x.mean(0)[:int(.8 * rate)]; s = np.abs(np.fft.rfft(y * np.hanning(len(y)))) ** 2
    return 10 * math.log10(s[int(above * len(y) / rate):].sum() / s.sum() + 1e-12)


# ---- shaping ----

def highpass(x, rate, corner):
    """Removes DC and rumble. Second-order slope, zero phase."""
    n = x.shape[1]; size = 1 << (n + rate - 1).bit_length(); f = np.fft.rfftfreq(size, 1 / rate)
    h = f ** 2 / (f ** 2 + corner ** 2)
    return np.fft.irfft(np.fft.rfft(x, size) * h, size)[:, :n]


def trim(x, rate, below=30, lead=.002):
    """Starts 2 ms before the attack, with a rise over those 2 ms."""
    on = attack(x, rate, below); at = max(0, on - int(lead * rate)); y = x[:, at:].copy()
    n = max(8, min(on - at, int(lead * rate)))
    y[:, :n] *= .5 - .5 * np.cos(np.pi * np.arange(n) / n)
    return y, at


def slope_of(e, step, a, b):
    """Decay in dB per second between two times of an envelope."""
    i, j = int(a / step), min(len(e), int(b / step))
    return -np.polyfit(np.arange(i, j) * step, 20 * np.log10(e[i:j]), 1)[0] if j - i > 3 else 0


def finish(x, rate, cap):
    """Ends a note. Where the recording's own noise takes over, the note keeps falling at its own
    rate into silence. Otherwise it ends 60 dB down, or fades out before the cap."""
    step = .05; e = envelope(x, rate, 50); top = e.max(); total = len(e) * step
    tail = e[int(len(e) * .82):int(len(e) * .96)]
    if len(tail) > 4 and total > 1:
        floor = float(np.median(tail)); a, b = total * .82, total * .96
        if db(floor / top) > -75 and slope_of(e, step, a, b) < 4:
            above = np.nonzero(e > floor * 2)[0]; t1 = above[-1] * step
            fall = min(60, max(12, slope_of(e, step, max(.1, t1 - 1.2), t1)))
            t = np.arange(x.shape[1]) / rate
            x = x * 10 ** (-np.maximum(0, t - t1) * fall / 20); e = envelope(x, rate, 50)
    over = np.nonzero(e > top * 1e-3)[0]; end = min(x.shape[1], int((over[-1] + 1) * step * rate))
    fade = .3
    if end > cap * rate or db(e[over[-1]] / top) > -50 and end >= x.shape[1] - rate // 10:
        end = min(end, int(cap * rate)); fade = max(.3, min(2.5, end / rate * .3))
    x = x[:, :end].copy(); n = min(end // 2, int(fade * rate))
    x[:, -n:] *= .5 + .5 * np.cos(np.pi * (np.arange(n) + 1) / n)
    return x


def seam(x, start, end, rate):
    """Blends the end of a loop (end is exclusive) into the sound before its start.
    Returns the correlation of the two parts, which sets the blend."""
    n = min(int(.12 * rate), start // 2, (end - start) // 3)
    a, b = x[:, end - n:end].copy(), x[:, start - n:start]
    r = float((a * b).sum() / math.sqrt((a ** 2).sum() * (b ** 2).sum()))
    t = .5 - .5 * np.cos(np.pi * (np.arange(n) + 1) / n); u = 1 - t
    k = np.sqrt(u * u + t * t + 2 * u * t * max(0, r))
    x[:, end - n:end] = (a * u + b * t) / k
    return r


def find_loop(x, rate, start, end, reach=.25):
    """Moves a loop end to where the wave before it best matches the wave before the start."""
    n = int(.1 * rate); y = x.mean(0); ref = y[start - n:start]
    lo, hi = max(start + n * 2, int(end - reach * rate)), min(len(y), int(end + reach * rate))
    size = 1 << (hi - lo + 2 * n).bit_length(); part = y[lo - n:hi]
    c = np.fft.irfft(np.fft.rfft(part, size) * np.conj(np.fft.rfft(ref, size)), size)[:hi - lo + 1]
    p = np.concatenate([[0], np.cumsum(part ** 2)]); energy = p[n:n + len(c)] - p[:len(c)]
    return lo + int(np.argmax(c / np.sqrt(energy * (ref ** 2).sum() + 1e-20)))


# ---- writing ----

def write_flac(path, x, rate, peak):
    """Sets the peak level, adds triangular dither from a fixed seed and writes 16-bit FLAC."""
    x = x * (10 ** (peak / 20) / np.abs(x).max())
    noise = np.random.default_rng(zlib.crc32(path.name.encode()))
    y = np.round(x * 32767 + noise.random(x.shape) - noise.random(x.shape)).clip(-32768, 32767).astype('<i2')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(rate), '-ac', str(len(x)), '-i', '-',
                    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'flac', '-compression_level', '12', str(path)],
                   input=y.T.tobytes(), check=True)
    return x


def curve(velocity, track):
    return db(1 - track / 100 + track / 100 * (velocity / 127) ** 2)


def spans(roots, low, high):
    """Key ranges for sorted roots, meeting half way."""
    out = {}
    for i, r in enumerate(roots):
        out[r] = (low if i == 0 else (roots[i - 1] + r) // 2 + 1, high if i == len(roots) - 1 else (r + roots[i + 1]) // 2)
    return out


def write_sfz(path, title, notes, base, regions):
    lines = [f'// {title}', *('// ' + n for n in notes), '', '<global> ' + ' '.join(f'{k}={v}' for k, v in base.items())]
    for r in regions:
        r = dict(r)
        # The sample goes last because its value may hold any character.
        name = r.pop('sample')
        lines.append('<region> ' + ' '.join(f'{k}={v:.2f}'.rstrip('0').rstrip('.') if isinstance(v, float) else f'{k}={v}' for k, v in r.items()) + f' sample={name}')
    path.write_text('\n'.join(lines) + '\n')


class Pack:
    """Collects notes, then writes the FLACs, pack.json and the levels every map uses."""
    def __init__(self, out, info, peak, track, middle):
        self.dir = out / info['id']; self.info, self.peak, self.track, self.middle = info, peak, track, middle
        self.dir.mkdir(parents=True, exist_ok=True); self.notes = []
        for old in [*self.dir.glob('*.flac'), *self.dir.glob('*.sfz')]: old.unlink()
    def add(self, items, build):
        """build(item) returns a note: name, source, x, rate, root, layer and any extra fields."""
        with ThreadPoolExecutor(os.cpu_count()) as pool:
            for n in pool.map(build, items):
                x = write_flac(self.dir / n['name'], n.pop('x'), n['rate'], self.peak)
                n['loud'] = loudness(x, n['rate']) - (0 if len(x) > 1 else 3); n['channels'] = len(x)
                self.notes.append(n)
    def levels(self, taper=lambda root: 0):
        """volume= for every note: one loudness for all, with the middle notes at -12 dBFS for velocity 100."""
        lo, hi = self.middle
        # Peak of a note at velocity 100 once its loudness is brought to 0 dB.
        peaks = [self.peak - (0 if n['channels'] > 1 else 3) - n['loud'] for n in self.notes if lo <= n['root'] <= hi and n['layer'] == self.top]
        aim = -12 - curve(100, self.track) - float(np.median(peaks))
        for n in self.notes: n['volume'] = round(aim + taper(n['root']) - n['loud'], 2)
    @property
    def top(self): return max(n['layer'] for n in self.notes)
    def save(self, keys):
        files = [{'name': n['name'], 'from': n['source'], 'sha256': hashlib.sha256((self.dir / n['name']).read_bytes()).hexdigest()}
                 for n in sorted(self.notes, key=lambda n: n['name'])]
        (self.dir / 'pack.json').write_text(json.dumps({**self.info, 'range': keys, **MAPPINGS.get(self.info['id'], {}), 'files': files}, indent=1, ensure_ascii=False) + '\n')
        size = sum(f.stat().st_size for f in self.dir.glob('*.flac'))
        print(f"{self.info['id']}: {len(files)} files, {size / 1e6:.1f} MB")


def region(n, keys, velocities, **more):
    out = {'lokey': keys[0], 'hikey': keys[1], 'lovel': velocities[0], 'hivel': velocities[1], 'pitch_keycenter': n['root'],
           'tune': round(100 * (n['root'] - n['pitch'])), 'volume': n['volume'], **n.get('extra', {}), **more}
    return {**out, 'sample': n['name']}


def lowpass(pack, note, start, velocity, track):
    """A velocity low-pass that is `start` hertz at a velocity, or higher where that would cost the
    note more than 0.7 dB of loudness."""
    x, rate = decode((pack.dir / note['name']).read_bytes()); x = x[:, :int(1.5 * rate)]
    n = x.shape[1] * 2; s = np.fft.rfft(x, n); f = np.fft.rfftfreq(n, 1 / rate); full = loudness(x, rate)
    while start < 16000 and full - loudness(np.fft.irfft(s / np.sqrt(1 + (f / start) ** 4), n)[:, :x.shape[1]], rate) > .7: start *= 1.15
    return {'cutoff': round(start / 2 ** (track * velocity / 127 / 1200), 1), 'fil_veltrack': track}


def opening(pack, note, lowest):
    """For a louder layer: near 2.5 kHz at its lowest velocity and out of the way by the top, so
    crossing into the layer jumps less in brightness."""
    return lowpass(pack, note, max(2500, 3.5 * hz(note['root'])), lowest, 9600)


# ---- the packs ----

def electric(src, out, cache):
    git = Git(src / 'electric-guitar-fsbs-direct', '4c1d54601836c3e1a262b0bb0f3dea0c0a881ad3', cache)
    pack = Pack(out, {
        'id': 'electric', 'name': 'Electric Guitar', 'family': 'Guitars', 'kind': 'melodic',
        'about': 'Clean direct recording of a bridge pickup, with long sustain, for an amp or a distortion pedal.',
        'author': 'FreePats project', 'license': 'CC0 1.0', 'source': 'https://github.com/freepats/electric-guitar-fsbs-direct',
        'revision': git.revision,
        'changes': 'Two of up to four takes per note, trimmed, faded by 9 seconds, tuned and leveled in the map, 16-bit.'}, -3, 70, (48, 72))
    takes = {}
    for path in git.names('samples/bridge'):
        name, _, take = path.split('/')[-1][:-4].rpartition('_')
        root = NAMES.index(name.split('_')[0][:-1]) + 12 * (int(name.split('_')[0][-1]) + 1)
        takes.setdefault((root, 0 if name.endswith('_soft') else 1), []).append(path)
    def load(path):
        # The pick touches the string up to 45 ms before it lets go. Start at the release.
        x, rate = decode(git.read(path)); y, _ = trim(highpass(x, rate, 12), rate, 14)
        return y, rate
    def choose(item):
        """The two takes nearest the median in brightness and sustain."""
        (root, layer), paths = item; ready = []
        for p in paths:
            y, rate = load(p); e = envelope(y, rate, 50); k = loudness(y, rate)
            ready.append((p, [treble(y, rate) / 2, db(e[20] / e.max()), db(e[60] / e.max()), k]))
        mid = np.median([f for _, f in ready], axis=0)
        ready.sort(key=lambda r: float(np.abs(np.array(r[1]) - mid).sum()))
        return [(root, layer, i, p) for i, (p, _) in enumerate(ready[:2])]
    def build(item):
        root, layer, turn, path = item; y, rate = load(path)
        return {'name': f"{slug(root)}-{['soft', 'hard'][layer]}-{turn + 1}.flac", 'source': path, 'x': finish(y, rate, 9), 'rate': rate,
                'root': root, 'layer': layer, 'turn': turn, 'pitch': pitch(y, rate, root)}
    with ThreadPoolExecutor(os.cpu_count()) as pool: picked = [t for r in pool.map(choose, takes.items()) for t in r]
    pack.add(picked, build); pack.levels()
    hard = {k: [n for n in pack.notes if (n['root'], n['layer']) == (k, 1)] for k in sorted({n['root'] for n in pack.notes})}
    soft = {k: [n for n in pack.notes if (n['root'], n['layer']) == (k, 0)] for k in hard}
    low, high = 33, 88; regions, muted = [], []
    for k, keys in spans(list(hard), low, high).items():
        for velocities, notes, dull in (((1, 84), soft[k] or hard[k], not soft[k]), ((85, 127), hard[k], False)):
            for i, n in enumerate(notes):
                turn = {'seq_length': len(notes), 'seq_position': i + 1} if len(notes) > 1 else {}
                # High notes have no soft takes: a gentle low-pass that opens with velocity stands in.
                tone = lowpass(pack, n, 3800, 20, 2400) if dull else opening(pack, n, 85) if velocities[0] > 1 else {}
                regions.append(region(n, keys, velocities, **turn, **tone))
                r = region(n, keys, velocities, **turn)
                cutoff, decay = int(min(2200, max(420, 3.2 * hz(k)))), round(min(.75, max(.35, .75 - (k - 40) * .012)), 2)
                # Level again after the envelope and filter, 4 dB under the open notes.
                x, rate = decode((pack.dir / n['name']).read_bytes())
                quiet = loudness(mute(x, rate, .012, decay, cutoff * 2 ** (2400 * velocities[1] / 127 / 1200)), rate) - 3
                r['volume'] += n['loud'] - quiet - 4
                # End just before the envelope does, because the sampler fades the last 2 ms of a sample.
                r['end'] = int((.01 + decay) * .98 * rate * 2 ** ((keys[0] - k) / 12))
                muted.append({**r, 'cutoff': cutoff, 'fil_veltrack': 2400, 'ampeg_decay': decay})
    write_sfz(pack.dir / 'electric.sfz', 'Electric Guitar', ['FreePats FSBS Direct, bridge pickup, CC0 1.0. Dry signal: add an amp or a distortion pedal.'],
              {'amp_veltrack': pack.track, 'ampeg_release': .2}, regions)
    write_sfz(pack.dir / 'electric-muted.sfz', 'Electric Guitar, palm muted', ['The same recordings with a short decay and a low-pass, in place of real palm mutes.'],
              {'amp_veltrack': pack.track, 'ampeg_hold': .012, 'ampeg_sustain': 0, 'ampeg_release': .08}, muted)
    pack.save([low, high])


def mute(x, rate, hold, decay, cutoff):
    """What the sampler's envelope and two-pole low-pass do to a palm-muted note."""
    t = np.arange(int(rate * 1.5)) / rate; x = x[:, :len(t)]; t = t[:x.shape[1]]
    f = np.fft.rfftfreq(x.shape[1], 1 / rate); h = 1 / np.sqrt(1 + (f / cutoff) ** 4)
    return np.fft.irfft(np.fft.rfft(x) * h, x.shape[1]) * 1e-3 ** (np.maximum(0, t - hold) / decay)


def upright(src, out, cache):
    sha = '3a66da3b25a2fd9499d90bcf09f1aee4431825796e249361b48af59b1201e703'
    stem = 'UprightPianoKW-SFZ+FLAC-20220221'; box = Archive(src / 'freepats' / f'{stem}.7z', sha)
    pack = Pack(out, {
        'id': 'upright', 'name': 'Upright Piano', 'family': 'Keys', 'kind': 'melodic',
        'about': 'A Kawai upright in a living room, recorded in stereo from the player\'s seat.',
        'author': 'FreePats project', 'license': 'CC0 1.0', 'source': f'https://freepats.zenvoid.org/Piano/UprightPianoKW/{stem}.7z',
        'revision': box.revision,
        'changes': 'Trimmed, tuned and leveled, stereo balance evened, low notes given a new loop seam and a natural decay in the map, 16-bit.'}, -8, 85, (48, 72))
    loops = {}
    for r in box.read(f'{stem}/{stem.replace("SFZ+FLAC-", "")}.sfz').decode().split('<region>')[1:]:
        ops = dict(t.split('=', 1) for t in r.split('<')[0].split() if '=' in t)
        if 'loop_start' in ops: loops[ops['sample']] = int(ops['loop_start']), int(ops['loop_end'])
    def build(path):
        name = path.split('/')[-1][:-5]; note, layer = name.split('v'); root = NAMES.index(note[:-1]) + 12 * (int(note[-1]) + 1)
        x, rate = decode(box.read(path)); x = highpass(x, rate, min(100, max(14, .12 * hz(root))))
        # Even out the image: at most 2 dB to one side, and never more side than middle.
        head = x[:, :2 * rate]; lean = db(math.sqrt((head[0] ** 2).mean() / (head[1] ** 2).mean()))
        turn = (lean - max(-2, min(2, lean))) / 40
        x = x * np.array([[10 ** -turn], [10 ** turn]])
        m, s = (x[0] + x[1]) / 2, (x[0] - x[1]) / 2; wide = math.sqrt((s[:2 * rate] ** 2).mean() / (m[:2 * rate] ** 2).mean())
        s *= min(1, .63 / wide); x = np.stack([m + s, m - s])
        y, at = trim(x, rate); extra = {}; key = f'samples/{name}.flac'
        short = root > 84
        # Below E2 the strings are so stiff that partials 1 and 10 lie half a semitone apart.
        # Partials 4 to 8 are the ones that must agree with the notes above.
        p = pitch(y, rate, root, .05, 2, range(4, 9)) if root < 40 else pitch(y, rate, root, .02 if short else .12, .5 if short else 1.2)
        if key in loops:
            a, b = loops[key][0] - at, loops[key][1] - at + 1
            b = find_loop(y, rate, a, min(b, y.shape[1]), .06); r = seam(y, a, b, rate)
            fall = min(14, max(2.5, slope_of(envelope(y, rate, 50), .05, .8, a / rate)))
            y = np.concatenate([y[:, :b], y[:, a:a + 64]], axis=1)
            # The loop itself is level. The envelope lets it die away at the note's own rate.
            extra = {'loop_mode': 'loop_continuous', 'loop_start': a, 'loop_end': b - 1, 'ampeg_hold': round(a / rate, 2),
                     'ampeg_decay': round(60 / fall, 1), 'ampeg_sustain': 0}
            if VERBOSE: print(f'  {name} loop {(b - a) / rate:.2f} s, match {r:.3f}, decay {fall:.1f} dB/s')
        else: y = finish(y, rate, 9)
        extra['ampeg_release'] = .7 if root < 48 else .5 if root < 90 else 1.5
        return {'name': f"{slug(root)}-{'soft' if layer == 'L' else 'hard'}.flac", 'source': f'{stem}.7z/{path}', 'x': y, 'rate': rate, 'root': root,
                'layer': int(layer == 'H'), 'pitch': p, 'extra': extra}
    # The soft A2 beats by 15 dB, so its neighbors cover it.
    pack.add([n for n in box.names(stem) if n.endswith('.flac') and not n.endswith('A2vL.flac')], build)
    # The top octaves of a real piano are quieter. Two decibels an octave keep them from biting.
    pack.levels(lambda root: -max(0, root - 84) / 6)
    regions = []
    for layer, velocities in ((0, (1, 80)), (1, (81, 127))):
        notes = {n['root']: n for n in pack.notes if n['layer'] == layer}
        regions += [region(notes[k], keys, velocities, **(opening(pack, notes[k], 81) if layer else {})) for k, keys in spans(sorted(notes), 21, 108).items()]
    write_sfz(pack.dir / 'upright.sfz', 'Upright Piano', ['FreePats Upright Piano KW, CC0 1.0.'], {'amp_veltrack': pack.track}, regions)
    pack.save([21, 108])


def nylon(src, out, cache):
    git = Git(src / 'meta-open-sound', 'a35af6ccc89efbb119778d41d12db03ecafb3889', cache); base = 'systems/instruments/meta-nylon-guitar/ogg'
    pack = Pack(out, {
        'id': 'nylon', 'name': 'Nylon Guitar', 'family': 'Guitars', 'kind': 'melodic',
        'about': 'A close, woody classical guitar, played with the fingers when soft and a pick when loud.',
        'author': 'Meta Open Sound', 'license': 'CC0 1.0', 'source': 'https://github.com/facebookincubator/meta-open-sound', 'revision': git.revision,
        'changes': 'A note about every three semitones, decoded from Ogg Vorbis, trimmed, tuned and leveled, noise at the end of each note faded, 16-bit.'}, -4, 85, (52, 72))
    def build(item):
        root, layer = item; string = next(s for top, s in NYLON_STRINGS if root <= top)
        # The highest finger takes are mostly room noise, so light pick takes stand in for them.
        kind = 'Vel02Pick' if layer == 0 and root > NYLON_FINGER_TOP else ['Vel01Finger', 'Vel02Pick', 'Vel03Pick'][layer]
        note = NAMES[root % 12].replace('#', 's') + str(root // 12 - 1); path = f'{base}/INSGuitarNylon_String{string}_{kind}_{note}_01.ogg'
        x, rate = decode(git.read(path)); y, _ = trim(highpass(x, rate, min(200, .3 * hz(root))), rate, 16)
        return {'name': f"{slug(root)}-{['finger', 'light', 'firm'][layer]}.flac", 'source': path, 'x': finish(y, rate, 9), 'rate': rate, 'root': root,
                'layer': layer, 'pitch': pitch(y, rate, root, .08, .9)}
    pack.add([(r, l) for r in NYLON_ROOTS for l in range(3) if l or r <= NYLON_FINGER_TOP], build); pack.levels()
    regions = []
    for layer, velocities in enumerate(((1, 50), (51, 90), (91, 127))):
        for k, keys in spans(NYLON_ROOTS, 38, 86).items():
            n = next((n for n in pack.notes if (n['root'], n['layer']) == (k, layer)), None)
            if n: regions.append(region(n, keys, velocities, **(opening(pack, n, velocities[0]) if layer else {})))
            else:
                n = next(n for n in pack.notes if (n['root'], n['layer']) == (k, 1))
                regions.append(region(n, keys, velocities, **lowpass(pack, n, 3000, 20, 2400)))
    write_sfz(pack.dir / 'nylon.sfz', 'Nylon Guitar', ['Meta Open Sound, Meta Nylon Guitar, CC0 1.0.'], {'amp_veltrack': pack.track, 'ampeg_release': .35}, regions)
    pack.save([38, 86])


NYLON_STRINGS = ((44, 'LowE'), (49, 'A'), (54, 'D'), (58, 'G'), (63, 'B'), (127, 'HighE'))
# F#2 to G2 and F3 to G3 are left out: they sit on the body's resonances and die in under a second.
NYLON_ROOTS = [40, 44, 47, 50, 52, 57, 60, 63, 67, 69, 72, 75, 78, 81, 83]
NYLON_FINGER_TOP = 69


def harp(src, out, cache):
    git = Git(src / 'vcsl', '7f9e4b50cf48d03092cbcb8091c77bc67cd81409', cache)
    pack = Pack(out, {
        'id': 'harp', 'name': 'Folk Harp', 'family': 'Strings', 'kind': 'melodic',
        'about': 'A small lever harp with a long, clear ring.',
        'author': 'Versilian Studios', 'license': 'CC0 1.0', 'source': 'https://github.com/sgossner/VCSL', 'revision': git.revision,
        'changes': 'One microphone of each stereo pair, trimmed, tuned and leveled, noise at the end of each note faded, 16-bit.'}, -6, 85, (55, 79))
    pairs = {}
    for path in git.names('Chordophones/Composite Chordophones/Folk Harp'):
        note, layer = path.split('Normal_')[1].split('_')[:2]
        # The file names sit one octave under the sounding notes.
        pairs.setdefault(NAMES.index(note[:-1]) + 12 * (int(note[-1]) + 2), []).append((int(layer == 'v3'), path))
    def load(item):
        root, takes = item; got = []
        for layer, path in takes:
            x, rate = decode(git.read(path)); got.append((layer, path, highpass(x, rate, min(60, .4 * hz(root))), rate))
        # The two microphones often cancel when mixed. Keep the one that hears this string better, for both layers.
        side = int(sum(loudness(trim(x, r)[0][1:], r) - loudness(trim(x, r)[0][:1], r) for _, _, x, r in got) > 0)
        return [(root, l, p, x[side:side + 1], r) for l, p, x, r in got]
    def build(item):
        root, layer, path, x, rate = item; y, _ = trim(x, rate)
        return {'name': f"{slug(root)}-{['soft', 'hard'][layer]}.flac", 'source': path, 'x': finish(y, rate, 10), 'rate': rate, 'root': root, 'layer': layer,
                'pitch': pitch(y, rate, root, .08, 1.0)}
    with ThreadPoolExecutor(os.cpu_count()) as pool: ready = [n for r in pool.map(load, pairs.items()) for n in r]
    pack.add(ready, build); pack.levels()
    regions = []
    for layer, velocities in ((0, (1, 75)), (1, (76, 127))):
        notes = {n['root']: n for n in pack.notes if n['layer'] == layer}
        regions += [region(notes[k], keys, velocities, **(opening(pack, notes[k], 76) if layer else {})) for k, keys in spans(sorted(notes), 33, 95).items()]
    write_sfz(pack.dir / 'harp.sfz', 'Folk Harp', ['Versilian Community Sample Library, Folk Harp, CC0 1.0.'], {'amp_veltrack': pack.track, 'ampeg_release': 2}, regions)
    pack.save([33, 95])


VERBOSE = False
if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument('sources', nargs='?', default='/home/user/src', type=pathlib.Path)
    args.add_argument('--only', default='electric,upright,nylon,harp')
    args.add_argument('--out', default=HERE / 'Samples' / 'Packs', type=pathlib.Path)
    args.add_argument('--cache', type=pathlib.Path, help='folder that keeps files read from git')
    args.add_argument('--verbose', action='store_true')
    a = args.parse_args(); VERBOSE = a.verbose
    with tempfile.TemporaryDirectory() as tmp:
        cache = a.cache or pathlib.Path(tmp); cache.mkdir(parents=True, exist_ok=True)
        for name in a.only.split(','): globals()[name](a.sources, a.out, cache)
