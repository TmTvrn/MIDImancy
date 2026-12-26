"""Builds the wind and new age packs: whistle, ocarina, kalimba, hang, choir.

    python3 -I tools/packs/air.py [source folder] [pack id ...]

The source folder (default /home/user/src) holds a clone of each GitHub source,
blobless is enough, and freepats/ with the FreePats archives. Recordings are
read from pinned commits and from archives with a pinned SHA-256.
drums.py imports the helpers here. Needs numpy and the ffmpeg command.
"""
import hashlib, json, lzma, re, struct, subprocess, sys, zlib
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parents[2] / 'Samples' / 'Packs'
RATE = 48000
REPOS = {
    'vcsl': ('https://github.com/sgossner/vcsl', '7f9e4b50cf48d03092cbcb8091c77bc67cd81409'),
    'virtuosity_drums': ('https://github.com/sfzinstruments/virtuosity_drums', '9f04cf9a734527edfbb0a4eee1f674e45bbf71bc'),
}


# Sources

class Repo:
    """Files of one pinned commit, read from git objects so the checkout is never touched."""
    def __init__(self, root, name):
        self.dir = str(Path(root) / name)
        self.url, self.rev = REPOS[name]
        out = self.git('ls-tree', '-r', '-z', self.rev).decode()
        self.ids = {p: meta.split()[2] for meta, p in (row.split('\t', 1) for row in out.split('\0') if row)}

    def git(self, *args, data=None):
        return subprocess.run(['git', '-C', self.dir, *args], input=data, capture_output=True, check=True).stdout

    def fetch(self, paths):
        """Downloads the missing blobs in one request."""
        want = '\n'.join(sorted({self.ids[p] for p in paths})) + '\n'
        have = subprocess.run(['git', '-C', self.dir, 'cat-file', '--batch-check=%(objectname) %(objecttype)'],
                              input=want.encode(), capture_output=True, env={'GIT_NO_LAZY_FETCH': '1', 'PATH': '/usr/bin:/bin'}).stdout.decode()
        missing = [i for i in want.split() if i + ' blob' not in have]
        if missing:
            self.git('-c', 'fetch.negotiationAlgorithm=noop', 'fetch', 'origin', '--no-tags', '--no-write-fetch-head',
                     '--recurse-submodules=no', '--filter=blob:none', '--stdin', data='\n'.join(missing).encode())

    def read(self, path):
        return self.git('cat-file', 'blob', self.ids[path])


def read7z(blob):
    """{name: bytes} of a .7z archive that uses plain copy, Deflate, LZMA or LZMA2."""
    if blob[:6] != b"7z\xbc\xaf'\x1c":
        raise ValueError('not a 7z archive')

    class Reader:
        def __init__(self, b):
            self.b, self.p = b, 0

        def u8(self):
            self.p += 1
            return self.b[self.p - 1]

        def take(self, n):
            self.p += n
            return self.b[self.p - n:self.p]

        def num(self):
            first, mask, v = self.u8(), 128, 0
            for i in range(8):
                if not first & mask:
                    return v + ((first & (mask - 1)) << (8 * i))
                v |= self.u8() << (8 * i)
                mask >>= 1
            return v

        def bits(self, n):
            out, b, m = [], 0, 0
            for _ in range(n):
                if not m:
                    b, m = self.u8(), 128
                out.append(bool(b & m))
                m >>= 1
            return out

        def digests(self, n):
            self.take(4 * (n if self.u8() else sum(self.bits(n))))

    def unpack(method, prop, data, size):
        if method == b'\x00':
            return data
        if method == b'\x04\x01\x08':
            return zlib.decompress(data, -15)
        if method == b'\x21':
            f = {'id': lzma.FILTER_LZMA2, 'dict_size': (2 | prop[0] & 1) << (prop[0] // 2 + 11)}
        elif method == b'\x03\x01\x01':
            v = prop[0]
            f = {'id': lzma.FILTER_LZMA1, 'dict_size': max(4096, struct.unpack('<I', prop[1:5])[0]),
                 'lc': v % 9, 'lp': v // 9 % 5, 'pb': v // 45}
        else:
            raise ValueError('unsupported 7z method ' + method.hex())
        return lzma.LZMADecompressor(lzma.FORMAT_RAW, filters=[f]).decompress(data, size)

    def folders(r):
        at, sizes, coders, counts, parts = 0, [], [], None, None
        while (t := r.u8()):
            if t == 6:
                at, n = r.num(), r.num()
                while (k := r.u8()):
                    if k == 9:
                        sizes = [r.num() for _ in range(n)]
                    else:
                        r.digests(n)
            elif t == 7:
                r.u8()
                n = r.num()
                r.u8()
                for _ in range(n):
                    if r.num() != 1:
                        raise ValueError('only 7z folders with one coder are read')
                    flag = r.u8()
                    method = r.take(flag & 15)
                    coders.append([method, r.take(r.num()) if flag & 32 else b'', 0])
                r.u8()
                for c in coders:
                    c[2] = r.num()
                while r.u8():
                    r.digests(n)
            elif t == 8:
                counts, k = [1] * len(coders), r.u8()
                if k == 13:
                    counts, k = [r.num() for _ in coders], r.u8()
                parts = []
                for c, count in zip(coders, counts):
                    own = [r.num() for _ in range(count - 1)] if k == 9 else []
                    parts.append(own + [c[2] - sum(own)] if count else [])
                if k == 9:
                    k = r.u8()
                if k == 10:
                    r.digests(sum(counts))
                    r.u8()
        p, out = 32 + at, []
        for size, (method, prop, n), own in zip(sizes, coders, parts or [[c[2]] for c in coders]):
            data = unpack(method, prop, blob[p:p + size], n)
            if len(data) != n:
                raise ValueError('short 7z folder')
            p, q = p + size, 0
            for k in own:
                out.append(data[q:q + k])
                q += k
        return out

    off, size = struct.unpack('<QQ', blob[12:28])
    r = Reader(blob[32 + off:32 + off + size])
    t = r.u8()
    while t == 23:
        r = Reader(folders(r)[0])
        t = r.u8()
    data, t = [], r.u8()
    if t == 4:
        data, t = folders(r), r.u8()
    n, empty, names = r.num(), None, []
    while (t := r.u8()):
        part = Reader(r.take(r.num()))
        if t == 14:
            empty = part.bits(n)
        elif t == 17:
            names = part.b[1:].decode('utf-16-le').split('\0')[:n]
    files = iter(data)
    return {a: next(files) for a, e in zip(names, empty or [False] * n) if not e}


def freepats(root, name, sha):
    """A FreePats archive as {path below its top folder: bytes}. Nothing is written to disk."""
    blob = (Path(root) / 'freepats' / name).read_bytes()
    if hashlib.sha256(blob).hexdigest() != sha:
        raise SystemExit(name + ' is not the pinned archive')
    return {k.split('/', 1)[-1]: v for k, v in read7z(blob).items()}


# Audio

def decode(blob):
    """(float array [frames, channels], rate)."""
    out = subprocess.run(['ffmpeg', '-v', 'error', '-i', 'pipe:0', '-map', '0:a:0', '-map_metadata', '-1',
                          '-f', 'wav', '-c:a', 'pcm_f32le', 'pipe:1'], input=blob, capture_output=True, check=True).stdout
    p, channels, rate = 12, 1, RATE
    while p < len(out):
        tag, size = out[p:p + 4], struct.unpack('<I', out[p + 4:p + 8])[0]
        if tag == b'fmt ':
            channels, rate = struct.unpack('<HI', out[p + 10:p + 16])
        if tag == b'data':
            x = np.frombuffer(out[p + 8:p + 8 + (len(out) - p - 8) // 4 // channels * 4 * channels], '<f4')
            return x.reshape(-1, channels).astype(float), rate
        p += 8 + size + (size & 1)
    raise ValueError('no audio')


def spectral(x, gain):
    """Applies gain(frequency), a function of Hz, with zero phase. Padded so nothing wraps."""
    n = len(x) + 2 * RATE
    s = np.fft.rfft(x, n, axis=0) * gain(np.fft.rfftfreq(n, 1 / RATE))[:, None]
    return np.fft.irfft(s, n, axis=0)[:len(x)]


def resample(x, rate):
    """To 48 kHz through the spectrum, exact below the Nyquist limit."""
    if rate == RATE:
        return x
    m = int(np.ceil(len(x) / rate)) + 1
    s = np.fft.rfft(x, m * rate, axis=0)
    t = np.zeros((m * RATE // 2 + 1, x.shape[1]), complex)
    k = min(len(s), len(t))
    t[:k] = s[:k]
    return np.fft.irfft(t, m * RATE, axis=0)[:int(len(x) * RATE / rate)] * RATE / rate


def highpass(x, hz):
    """Removes DC and rumble, 12 dB per octave below hz."""
    return spectral(x, lambda f: f**2 / (f**2 + hz**2))


def level(x, ms=5):
    """RMS envelope over ms, all channels, one value per sample."""
    n = max(1, int(ms * RATE / 1000))
    p = np.concatenate([[0], np.cumsum(np.mean(np.atleast_2d(x.T).T**2, axis=1))])
    a = np.arange(len(p) - 1)
    lo, hi = np.maximum(a - n // 2, 0), np.minimum(a + n // 2 + 1, len(p) - 1)
    return np.sqrt(np.maximum((p[hi] - p[lo]) / (hi - lo), 0))


def db(x):
    return 20 * np.log10(np.maximum(x, 1e-9))


def attack(x, below=36):
    """First sample whose 1 ms level passes `below` dB under the loudest 1 ms of the hit."""
    e = level(x, 1)
    top = e[:int(np.argmax(e)) + 1]
    quiet = np.nonzero(top < e.max() * 10**(-below / 20))[0]
    return int(quiet[-1]) + 1 if len(quiet) else 0


def fade(x, seconds, start=.0005):
    """Raised cosine in over `start` and out over `seconds`."""
    x = x.copy()
    a, b = max(2, int(start * RATE)), min(len(x), int(seconds * RATE))
    x[:a] *= (.5 - .5 * np.cos(np.pi * np.arange(a) / a))[:, None]
    if b:
        x[-b:] *= (.5 + .5 * np.cos(np.pi * np.arange(1, b + 1) / b))[:, None]
    return x


def trim(x, cap, floor=60, lead=.002, out=.3, below=36):
    """From `lead` seconds before the attack to where the tail is `floor` dB down or sinks into
    the hiss of the recording, whichever comes first, and never past `cap`."""
    x = x[max(0, attack(x, below) - int(lead * RATE)):]
    e = level(x, 40)
    # Hiss: the quietest stretch near the end, if the take was not already faded to nothing.
    hiss = np.percentile(e[len(e) // 2:-int(.02 * RATE)], 5)
    n = int(np.nonzero(e > max(e.max() * 10**(-floor / 20), 1.6 * hiss))[0][-1]) + 1
    n = min(len(x), int(cap * RATE), n + int(.05 * RATE))
    return fade(x[:n], out if n / RATE > 2 * out else n / RATE * .4)


def partial(x, guess, span=.6):
    """Strongest partial within `span` semitones of `guess`: (Hz, amplitude), by a parabola on the log spectrum."""
    x = x.mean(axis=1) if x.ndim > 1 else x
    n = 1 << 18
    s = np.abs(np.fft.rfft(x[:n] * np.hanning(min(len(x), n)), n))
    a, b = int(guess * 2**(-span / 12) * n / RATE), int(guess * 2**(span / 12) * n / RATE) + 2
    k = a + int(np.argmax(s[a:b]))
    l, c, r = np.log(s[k - 1:k + 2] + 1e-12)
    return (k + (l - r) / (2 * (l - 2 * c + r))) * RATE / n, s[k]


def cents(f, midi):
    return 1200 * np.log2(f / 440) - 100 * (midi - 69)


def hz(midi):
    return 440 * 2**((midi - 69) / 12)


def aweight(x):
    """A-weighted copy, a fair stand-in for loudness across the keyboard."""
    def g(f):
        f2 = f**2
        return 1.2589 * 12194**2 * f2**2 / ((f2 + 20.6**2) * (f2 + 12194**2) * np.sqrt((f2 + 107.7**2) * (f2 + 737.9**2)) + 1e-9)
    return spectral(np.atleast_2d(x.T).T, g)


def loudness(x, a=0, b=None):
    """A-weighted level in dB, the loudest 100 ms of the span."""
    y = aweight(x)
    return float(db(level(y, 100)[int(a * RATE):None if b is None else int(b * RATE)].max()))


# Packs

class Pack:
    def __init__(self, id, **meta):
        self.dir, self.meta, self.files, self.regions = OUT / id, {'id': id, **meta}, [], []
        self.dir.mkdir(parents=True, exist_ok=True)
        for old in self.dir.iterdir():
            if old.suffix in ('.flac', '.sfz', '.json'):
                old.unlink()

    def add(self, name, x, source, peak=.89, rate=RATE):
        """Writes one FLAC and returns the gain in dB that restores the level of x."""
        x = np.atleast_2d(x.T).T
        g = peak / np.abs(x).max()
        rng = np.random.default_rng(zlib.crc32(name.encode()))
        y = np.round(x * g * 32767 + rng.random(x.shape) - rng.random(x.shape))
        pcm = np.clip(y, -32768, 32767).astype('<i2').tobytes()
        path = self.dir / (name + '.flac')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(rate), '-ac', str(x.shape[1]), '-i', 'pipe:0',
                        '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'flac',
                        '-compression_level', '12', str(path)], input=pcm, check=True)
        self.files.append({'name': path.name, 'from': source, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
        self.gain = -float(db(g))
        return self.gain

    def region(self, name, **op):
        self.regions.append((name, op))

    def write(self, head, **extra):
        lines = [f'// {self.meta["name"]}. {self.meta["license"]}. Built by tools/packs.', '<global>', *(f'{k}={v}' for k, v in head.items())]
        for name, op in self.regions:
            row = ' '.join(f'{k}={round(v, 2) if isinstance(v, float) else v}' for k, v in op.items())
            lines.append(f'<region> sample={name}.flac {row}')
        (self.dir / (self.meta['id'] + '.sfz')).write_text('\n'.join(lines) + '\n')
        meta = {**self.meta, **extra}
        rows = [f' {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in meta.items()]
        rows.append(' "files": [\n' + ',\n'.join('  ' + json.dumps(f, ensure_ascii=False) for f in self.files) + '\n ]')
        (self.dir / 'pack.json').write_text('{\n' + ',\n'.join(rows) + '\n}\n')
        size = sum(f.stat().st_size for f in self.dir.glob('*.flac'))
        print(f'{self.meta["id"]}: {len(self.files)} files, {len(self.regions)} regions, {size / 1e6:.2f} MB')


def strong(x):
    """One microphone, the stronger. The pairs are far apart and cancel when summed."""
    return x[:, [int(np.argmax(np.std(x, axis=0)))]]


def even(x, start, window, limit=9):
    """Holds a sustained note at one level from `start` seconds on, at most `limit` dB of change."""
    e = level(aweight(x), window * 1000)
    a = int(start * RATE)
    goal = np.median(e[a:])
    g = np.clip(goal / np.maximum(e, 1e-9), 10**(-limit / 20), 10**(limit / 20))
    ramp = np.clip((np.arange(len(x)) - a / 3) / (a * 2 / 3), 0, 1)
    return x * (g**ramp)[:, None]


def glide(x, f, width=15):
    """Cents of the partial near f Hz over time, one value per sample."""
    n = len(x) + RATE
    s = np.fft.fft(x[:, 0], n)
    z = np.fft.ifft(s * (np.fft.fftfreq(n, 1 / RATE) > 0) * np.exp(-((np.fft.fftfreq(n, 1 / RATE) - f) / width)**2 / 2))[:len(x)]
    turn = np.diff(np.unwrap(np.angle(z)), prepend=np.angle(z[0]))
    turn[0] = turn[1]
    return 1200 * np.log2(np.clip(turn * RATE / 2 / np.pi / f, .9, 1.1))


def steady(x, f, start, window):
    """Removes slow pitch drift from `start` on by reading the note at a varying speed.
    Changes faster than `window` seconds, vibrato among them, stay."""
    w = int(window * RATE) | 1
    c = smooth(smooth(np.clip(glide(x, f), -60, 60), w), w)
    a = int(start * RATE)
    c = c - np.median(c[a:])
    c *= np.clip((np.arange(len(c)) - a / 3) / (a * 2 / 3), 0, 1)
    at = np.concatenate([[0], np.cumsum(2**(-c / 1200))])
    at = at[at < len(x) - 3]
    k, t = at.astype(int), at - at.astype(int)
    m = np.pad(x[:, 0], (16, 17))
    # Windowed sinc over 32 points: transparent at these small shifts.
    out = np.zeros(len(at))
    for i in range(-15, 17):
        d = t - i
        out += m[k + i + 16] * np.sinc(d) * np.cos(np.pi * np.clip(d / 33, -.5, .5))**2
    return out[:, None]


def smooth(c, w):
    """Moving average over w samples, edges held."""
    p = np.concatenate([[0], np.cumsum(np.pad(c, w // 2, mode='edge'))])
    return (p[w:] - p[:-w]) / w


def looped(x, first, last, shortest, longest, blend=.25):
    """Finds the loop in one channel whose ends match best, blends its end into the sound before
    its start and cuts the file there. Returns (audio, loop start, loop end, correlation)."""
    m, w = x[:, 0], int(blend * RATE)
    best = (-9,)
    for a in np.arange(int(first * RATE) + w, int((last - shortest) * RATE), int(.05 * RATE)):
        lo, hi = a + int(shortest * RATE), min(int(last * RATE), a + int(longest * RATE))
        if hi <= lo:
            continue
        ref, seg = m[a - w:a], m[lo - w:hi]
        n = 1 << int(np.ceil(np.log2(len(seg) + w)))
        c = np.fft.irfft(np.fft.rfft(seg, n) * np.conj(np.fft.rfft(ref, n)), n)[:hi - lo]
        p = np.concatenate([[0], np.cumsum(seg**2)])
        c = c / np.sqrt(np.sum(ref**2) * (p[w:w + hi - lo] - p[:hi - lo]) + 1e-12)
        # A longer loop is worth a little, a late one costs a little.
        c, bonus = c[:hi - lo], .01 * np.arange(hi - lo) / RATE - .004 * a / RATE
        k = int(np.argmax(c + bonus))
        if c[k] + bonus[k] > best[0]:
            best = (c[k] + bonus[k], a, lo + k, float(c[k]))
    _, a, b, c = best
    y = x[:b].copy()
    t = np.linspace(0, 1, w)
    g, h = np.cos(t * np.pi / 2)**2, np.sin(t * np.pi / 2)**2
    norm = np.sqrt(g**2 + h**2 + 2 * g * h * c)
    y[b - w:b, 0] = (g * m[b - w:b] + h * m[a - w:a]) / norm
    return y, int(a), b - 1, c


def zones(notes, low, high):
    """(note, lowest key, highest key) with each gap shared."""
    notes = sorted(notes)
    for i, n in enumerate(notes):
        yield n, low if i == 0 else (notes[i - 1] + n) // 2 + 1, high if i == len(notes) - 1 else (n + notes[i + 1]) // 2


def wind(pack, repo, layers, low, high, want, loop):
    """A looped wind instrument. layers: (label, file pattern, notes by file label, velocities, smoothing)."""
    for label, pattern, notes, (lo, hi), window in layers:
        spans = {n: (a, b) for n, a, b in zones(notes.values(), low, high)}
        for tag, note in sorted(notes.items(), key=lambda q: q[1]):
            path = pattern.format(tag)
            x, rate = decode(repo.read(path))
            x = strong(highpass(resample(x, rate), 150))
            x = x[max(0, attack(x, 30) - int(.002 * RATE)):]
            stop = np.nonzero(level(x, 100) > level(x, 100).max() / 8)[0][-1] / RATE - .5
            x = x[:int((stop + .4) * RATE)]
            x = even(steady(x, partial(x[RATE:3 * RATE], hz(note))[0], .5, window), .5, window)
            stop = min(stop, len(x) / RATE)
            x, a, b, c = looped(x, .5, stop, *loop)
            f, _ = partial(np.tile(x[a:b + 1], (4, 1)), hz(note))
            x = fade(np.concatenate([x, x[a:a + 8]]), 0)
            name = f'{label}-{tag.lower().replace("#", "s")}'
            g = want - loudness(x, a / RATE) + pack.add(name, x, path)
            pack.region(name, lokey=spans[note][0], hikey=spans[note][1], lovel=lo, hivel=hi, pitch_keycenter=note,
                        tune=-float(cents(f, note)), volume=g, loop_start=a, loop_end=b)
            print(f'  {name}: loop {a / RATE:.2f} to {b / RATE:.2f} s, match {c:.3f}, {cents(f, note):+.1f} cents')


VCSL = dict(author='Versilian Community Sample Library', license='CC0 1.0', source=REPOS['vcsl'][0], revision=REPOS['vcsl'][1])


def vcsl(root, paths):
    repo = Repo(root, 'vcsl')
    repo.fetch(paths)
    assert 'CC0 1.0 Universal' in repo.read('LICENSE').decode()
    return repo


def recorder(root):
    pattern = 'Aerophones/Edge-blown Aerophones/Baroque Soprano Recorder/Sustain/SopRecorder_Sus_{}_rr1_Main.wav'
    # The file names are an octave below the sound. The C6 take is mostly breath, so the note under it covers the top.
    notes = {'C4': 72, 'D4': 74, 'E4': 76, 'F#4': 78, 'G#4': 80, 'A#4': 82, 'C5': 84, 'D5': 86, 'E5': 88, 'F#5': 90, 'G5': 91, 'A#5': 94}
    repo = vcsl(root, [pattern.format(t) for t in notes])
    pack = Pack('whistle', name='Soprano Recorder', family='Winds', kind='melodic', **VCSL,
                about='A baroque soprano recorder, sweet and breathy, in the range of a tin whistle.',
                changes='One microphone kept, trimmed, held at an even level and pitch, looped with a blended seam, tuned and matched in loudness.', range=[69, 97])
    wind(pack, repo, [('sus', pattern, notes, (1, 127), .3)], 69, 97, -13, (1.5, 4))
    pack.write(dict(loop_mode='loop_continuous', amp_veltrack=70, ampeg_attack=.005, ampeg_release=.18))


def ocarina(root):
    base = 'Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/'
    plain = {'A3': 69, 'B3': 71, 'C#4': 73, 'D4': 74, 'E4': 76, 'F#4': 78, 'G#4': 80, 'A4': 81, 'A#4': 82, 'C5': 84, 'C#5': 85}
    # The vibrato F#4 wavers twice as far as its neighbours, so they cover it.
    vibrato = {'A3': 69, 'C4': 72, 'C#4': 73, 'D#4': 75, 'E4': 76, 'G#4': 80, 'A4': 81, 'A#4': 82, 'C5': 84}
    a, b = base + 'Sus/StdOcarina_Sus_{}.wav', base + 'SusVib/StdOcarina_SusVib_{}.wav'
    repo = vcsl(root, [a.format(t) for t in plain] + [b.format(t) for t in vibrato])
    pack = Pack('ocarina', name='Ocarina', family='Winds', kind='melodic', **VCSL,
                about='A round clay ocarina. Play harder for a gentle vibrato.',
                changes='One microphone kept, resampled to 48 kHz, trimmed, held at an even level and pitch, looped with a blended seam, tuned and matched in loudness.', range=[66, 88])
    wind(pack, repo, [('sus', a, plain, (1, 95), .3), ('vib', b, vibrato, (96, 127), .7)], 66, 88, -13, (1.5, 3.5))
    pack.write(dict(loop_mode='loop_continuous', amp_veltrack=70, ampeg_attack=.005, ampeg_release=.2))


def kalimba(root):
    base = 'Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_{}_vl3_rr2.wav'
    # Two tines share a pitch here and there. They take turns.
    tines = {59: ['B2_k8'], 61: ['C#3_k7'], 63: ['D#3_k9', 'D#3_k6'], 66: ['F#3_k10', 'F#3_k5'], 68: ['G#3_k11', 'G#3_k4'],
             71: ['B3_k12', 'B3_k3'], 73: ['C#4_k2'], 75: ['D#4_k13'], 78: ['F#4_k14'], 81: ['A4_k1']}
    repo = vcsl(root, [base.format(t) for row in tines.values() for t in row])
    pack = Pack('kalimba', name='Kalimba', family='Mallets', kind='melodic', **VCSL,
                about='A Kenyan thumb piano with plucked metal tines and a soft wooden body.',
                changes='One microphone kept, trimmed, faded, tuned and matched in loudness. The buzz of the metal rings is softened on the noisy tines. Soft notes are darkened with a filter.', range=[55, 88])
    for note, lo, hi in zones(tines, 55, 88):
        hits = {}
        for tag in tines[note]:
            x, rate = decode(repo.read(base.format(tag)))
            # The thump of the box under the note would overload the low keys.
            hits[tag] = trim(strong(highpass(resample(x, rate), .55 * hz(note))), 6, out=1)
        # Metal rings on some tines buzz as loud as the note. A shelf over 2.5 kHz brings them down to the clean ones.
        for t, x in hits.items():
            for _ in range(3):
                over = loudness(spectral(x, lambda f: f > 3000)) - loudness(x) + 14
                if over > 0:
                    x = spectral(x, lambda f: 10**(-over * 1.2 / 20 / (1 + (2500 / np.maximum(f, 1))**4)))
            hits[t] = fade(x, .5)
        keep = list(hits)
        for i, tag in enumerate(keep):
            x = hits[tag]
            f, _ = partial(x[int(.05 * RATE):int(1.5 * RATE)], hz(note))
            name = tag.lower().replace('#', 's').replace('_', '-')
            # Even to the ear, but no pluck peaks over -4 dB before velocity.
            g = min(-17 - loudness(x), -4 - float(db(np.abs(x).max()))) + pack.add(name, x, base.format(tag))
            op = dict(lokey=lo, hikey=hi, pitch_keycenter=note, tune=-float(cents(f, note)), volume=g)
            if len(keep) > 1:
                op.update(seq_length=len(keep), seq_position=i + 1)
            pack.region(name, **op)
            print(f'  {name}: {cents(f, note):+.1f} cents, {len(x) / RATE:.1f} s, {loudness(x) + op["volume"] - pack.gain:.1f} dB')
    pack.write(dict(loop_mode='no_loop', ampeg_release=.6, cutoff=2500, fil_veltrack=5000))


def hang(root):
    name, sha = 'Hang-D-minor-SFZ+FLAC-20220330.7z', 'dea56a898c88b838e37f92967fe0edfe41b1bd2aa16ed9a240e3f44efb525a5c'
    files = freepats(root, name, sha)
    assert 'Creative Commons CC0' in files['README.txt'].decode()
    pack = Pack('hang', name='Hang', family='Mallets', kind='melodic', license='CC0 1.0', author='FreePats project: Gonzalo and Roberto, recordings; Mar, performer',
                about='A steel hang in D minor, warm and humming. Keys between its nine notes borrow the nearest one.',
                source='https://freepats.zenvoid.org/ChromaticPercussion/hang.html', revision=sha,
                changes='Four takes a note, resampled to 48 kHz, trimmed, faded, tuned, matched in loudness and stretched to the keys between. Soft notes are darkened with a filter.', range=[54, 78])
    notes = {57: 'A3', 62: 'D4', 64: 'E4', 65: 'F4', 67: 'G4', 69: 'A4', 70: 'Bb4', 72: 'C5', 74: 'D5'}
    for note, lo, hi in zones(notes, 54, 78):
        takes = {}
        for path in sorted(p for p in files if p.startswith(f'samples/{notes[note]}_')):
            x, rate = decode(files[path])
            takes[path] = trim(highpass(resample(x, rate), 60), 6, out=1)
        # The four takes closest in brightness, so a repeated note does not change colour.
        tone = {p: loudness(spectral(x, lambda f: f > 1500)) - loudness(x) for p, x in takes.items()}
        middle = np.median(list(tone.values()))
        keep = sorted(sorted(takes, key=lambda p: abs(tone[p] - middle))[:4])
        # The first two partials disagree by up to 30 cents, so the tuning follows how loud each is to the ear.
        found = []
        for p in keep:
            y = aweight(takes[p][int(.05 * RATE):int(2 * RATE)])
            (f, u), (h, v) = partial(y, hz(note), .5), partial(y, hz(note + 12), .5)
            found.append((cents(f, note) * u + cents(h, note + 12) * v) / (u + v))
        off = float(np.median(found))
        for i, p in enumerate(keep):
            file = p[8:-5].lower().replace('_', '-')
            g = -20 - loudness(takes[p]) + pack.add(file, takes[p], p)
            pack.region(file, lokey=lo, hikey=hi, pitch_keycenter=note, tune=-off, volume=g, seq_length=4, seq_position=i + 1)
        print(f'  {notes[note]}: {off:+.1f} cents, brightness ' + ' '.join(f'{tone[p]:.0f}' for p in keep))
    pack.write(dict(loop_mode='no_loop', ampeg_release=2.5, cutoff=2500, fil_veltrack=5000))


def choir(root):
    name, sha = 'SynthPadChoir-SFZ+FLAC-20200516.7z', '703ef30fad4861f85b319f8d549fbeeb0af0860929165c7066410dcbb03da0a3'
    files = freepats(root, name, sha)
    assert 'Creative Commons CC0' in files['README.txt'].decode()
    pack = Pack('choir', name='Choir Pad', family='Pads', kind='melodic', license='CC0 1.0', author='Elf of Happy and Love, for the FreePats project',
                about='A slow, wide synthesizer choir for long chords.', source='https://freepats.zenvoid.org/Synthesizer/synth-pad.html', revision=sha,
                changes='Levels matched and tuned. The author\'s loop, one frame shorter so that its ends meet.', range=[33, 98])
    notes = {36: 'C2', 42: 'F#2', 48: 'C3', 54: 'F#3', 60: 'C4', 66: 'F#4', 72: 'C5', 78: 'F#5', 84: 'C6', 90: 'F#6', 96: 'C7'}
    # The author's loop end counts one frame past the last one that is played.
    a, b = 119520, 299518
    for note, lo, hi in zones(notes, 33, 98):
        path = f'samples/{notes[note]}.flac'
        x, rate = decode(files[path])
        x = x - x[a:b + 1].mean(axis=0)
        body = resample(x[a:b + 1], rate)
        off = chorus_pitch(body, note)
        # Halfway between the ear curve and plain level. The ear curve alone makes the lowest chords overload.
        loud = np.mean([db(np.sqrt(np.mean(y**2))) for y in (body, aweight(body))])
        g = -22.5 - float(loud) + pack.add(notes[note].lower().replace('#', 's'), x, path, rate=rate)
        pack.region(notes[note].lower().replace('#', 's'), lokey=lo, hikey=hi, pitch_keycenter=note, tune=-off, volume=g, loop_start=a, loop_end=b)
        print(f'  {notes[note]}: {off:+.1f} cents')
    pack.write(dict(loop_mode='loop_continuous', ampeg_attack=.25, ampeg_release=1.6))


def chorus_pitch(x, note):
    """Cents of a detuned chorus: the power centre of its first four harmonics."""
    s = np.sum(np.abs(np.fft.rfft(x * np.hanning(len(x))[:, None], 1 << 19, axis=0))**2, axis=1)
    top, weight = 0, 0
    for h in range(1, 5):
        f = np.arange(int(hz(note) * h * .965 * (1 << 19) / RATE), int(hz(note) * h * 1.035 * (1 << 19) / RATE))
        p = s[f]
        c = 1200 * np.log2(f * RATE / (1 << 19) / (hz(note) * h))
        top, weight = top + np.sum(c * p), weight + np.sum(p)
    return float(top / weight)


if __name__ == '__main__':
    root, ids = (sys.argv[1] if len(sys.argv) > 1 else '/home/user/src'), sys.argv[2:]
    for id, build in {'whistle': recorder, 'ocarina': ocarina, 'kalimba': kalimba, 'hang': hang, 'choir': choir}.items():
        if not ids or id in ids:
            build(root)
