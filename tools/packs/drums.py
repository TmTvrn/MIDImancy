"""Builds the drum packs: kit and hands.

    python3 -I tools/packs/drums.py [source folder] [pack id ...]

Sources and helpers are described in air.py.
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from air import *


def low(x):
    return spectral(np.atleast_2d(x.T).T, lambda f: (f > 40) * (f < 250.)).ravel()


# Studio Kit. Each voice: folder, take name, layers of round robins from soft to
# loud, close microphones added to the overheads, longest length in seconds.
KIT = {
    'kick': ('kick', 'kick_snon_vl{}_rr{}', [[(v, r) for r in (1, 2, 3)] for v in (1, 2, 3, 4)], {'kickmic': 1.}, 2.),
    'stick': ('snare', 'snare_crossstick_vl{}', [[4, 5], [9, 10], [15, 16]], {'snaremic': .8}, 1.6),
    'snare': ('snare', 'snare_center_vl{}', [[4, 5], [10, 11], [17, 18], [23, 24], [29, 30], [35, 36]], {'snaremic': 1.}, 1.6),
    'rim': ('snare', 'snare_rimshot_vl{}', [[3, 4], [8, 9], [11, 12]], {'snaremic': .8}, 1.8),
    'low-tom': ('ltom', 'ltom_center_vl{}', [[5, 6], [9, 10], [15, 16]], {'kickmic': 1.}, 3.),
    'high-tom': ('htom', 'htom_center_vl{}', [[5, 6], [9, 10], [15, 16]], {'snaremic': 1.}, 2.2),
    'closed-hat': ('hh', 'hh_closed_vl{}_rr{}', [[(v, r) for r in (1, 2, 3)] for v in (1, 2, 3, 4)], {}, .8),
    'pedal-hat': ('hh', 'hh_pedal_vl{}_rr{}', [[(v, r) for r in (1, 2, 3)] for v in (1, 3)], {}, .8),
    'open-hat': ('hh', 'hh_open_vl{}_rr{}', [[(v, r) for r in (1, 2)] for v in (2, 3, 4)], {}, 5.),
    'crash': ('crash', 'crash_crash_vl{}_rr{}', [[(v, r) for r in (1, 2)] for v in (1, 2, 3)], {}, 6.),
    'sizzle': ('crash', 'crash_sizzle_vl{}_rr{}', [[(v, r) for r in (1, 2)] for v in (2, 3)], {}, 6.),
    'ride': ('ride', 'ride_ride_vl{}_rr{}', [[(v, r) for r in (1, 2, 3)] for v in (1, 2, 3)], {}, 6.),
    'bell': ('ride', 'ride_bell_vl{}_rr{}', [[(v, r) for r in (1, 2)] for v in (2, 3)], {}, 5.),
    'flat-ride': ('flatride', 'flatride_ride_vl{}_rr{}', [[(v, r) for r in (1, 2)] for v in (1, 3)], {}, 5.),
    'flat-crash': ('flatride', 'flatride_crash_vl{}', [[1, 2], [3, 4]], {}, 6.),
}
# Lowest velocity of each layer, by number of layers.
SPLITS = {1: [1], 2: [1, 75], 3: [1, 55, 95], 4: [1, 35, 65, 100], 6: [1, 34, 50, 70, 90, 110]}
# Key: name, voice, semitones.
KIT_KEYS = {
    35: ('Kick, lower', 'kick', -1), 36: ('Kick', 'kick', 0), 37: ('Side stick', 'stick', 0), 38: ('Snare', 'snare', 0),
    40: ('Snare rimshot', 'rim', 0), 41: ('Low floor tom', 'low-tom', -2), 42: ('Closed hi-hat', 'closed-hat', 0),
    43: ('High floor tom', 'low-tom', 0), 44: ('Pedal hi-hat', 'pedal-hat', 0), 45: ('Low tom', 'low-tom', 3),
    46: ('Open hi-hat', 'open-hat', 0), 47: ('Low-mid tom', 'high-tom', -3), 48: ('High-mid tom', 'high-tom', 0),
    49: ('Crash cymbal', 'crash', 0), 50: ('High tom', 'high-tom', 3), 51: ('Ride cymbal', 'ride', 0),
    53: ('Ride bell', 'bell', 0), 55: ('Flat ride, crashed', 'flat-crash', 0), 57: ('Sizzle crash cymbal', 'sizzle', 0), 59: ('Flat ride cymbal', 'flat-ride', 0),
}
# Loudness in dB against the snare.
KIT_LEVEL = {'kick': None, 'stick': -5, 'snare': 0, 'rim': 0, 'low-tom': -3, 'high-tom': -2, 'closed-hat': -11, 'pedal-hat': -13,
             'open-hat': -8, 'crash': -4, 'sizzle': -5, 'ride': -11, 'bell': -8, 'flat-ride': -11, 'flat-crash': -5}
# How far under the loudest moment the attack begins. The pedal hat has a quiet foot noise first.
BELOW = {'pedal-hat': 14}


def studio_kit(root):
    repo = Repo(root, 'virtuosity_drums')
    path = lambda mic, folder, name: f'Samples/{mic}/{folder}/{mic}_{name}.flac'
    names = {v: [[k[1].format(*(t if isinstance(t, tuple) else (t,))) for t in layer] for layer in k[2]] for v, k in KIT.items()}
    repo.fetch([path(m, KIT[v][0], n) for v in KIT for layer in names[v] for n in layer for m in ('oh', *KIT[v][3])])
    assert 'CC0 1.0 Universal' in repo.read('LICENSE').decode()
    pack = Pack('kit', name='Studio Kit', family='Drums', kind='drums',
                about='A jazz drum kit played with sticks, close and natural, with a full set of cymbals.',
                author='Virtuosity Drums by Versilian Studios, played by Austin McMahon', license='CC0 1.0', source=repo.url, revision=repo.rev)

    def load(mic, folder, name):
        x, rate = decode(repo.read(path(mic, folder, name)))
        return highpass(resample(x, rate), 25)

    gains, target = {}, None
    for voice in ['snare', *(v for v in KIT if v != 'snare')]:
        folder, _, _, close, cap = KIT[voice]
        # Polarity that adds up best under 250 Hz, taken from the loudest take and kept for the voice.
        top, sign = names[voice][-1][-1], {}
        for mic in close:
            a, b = load('oh', folder, top), load(mic, folder, top)
            n = min(len(a), len(b))
            a, b = low(a[:n].mean(axis=1)), low(b[:n].mean(axis=1))
            plus, minus = db(np.std(a + b)), db(np.std(a - b))
            sign[mic] = 1 if plus >= minus else -1
            print(f'  {voice}: overheads with {mic} {plus:.1f} dB, flipped {minus:.1f} dB')

        def mix(name):
            x = load('oh', folder, name)
            for mic, g in close.items():
                y = load(mic, folder, name)
                n = min(len(x), len(y))
                x = x[:n] + sign[mic] * g * y[:n]
            return trim(x, cap, out=min(3., cap * .5), below=BELOW.get(voice, 36))

        flat = [n for layer in names[voice] for n in layer]
        with ThreadPoolExecutor(4) as pool:
            hits = dict(zip(flat, pool.map(mix, flat)))
        if voice == 'snare':
            target = -8 + 4.15 - np.mean([db(np.abs(hits[n]).max()) - loudness(hits[n]) for n in names[voice][-2]])
        gains[voice] = {}
        for i, layer in enumerate(names[voice]):
            for j, n in enumerate(layer):
                x, file = hits[n], f'{voice}-{i + 1}-{j + 1}'
                if voice == 'kick':
                    # The kick is set by peak, because its weight sits below what the ear curve counts.
                    top = [db(np.abs(hits[m]).max()) - loudness(hits[m]) for m in names[voice][2]]
                    want = -8 + 4.15 - np.mean(top)
                else:
                    want = target + KIT_LEVEL[voice]
                mics = ' + '.join(path(m, folder, n) for m in ('oh', *close))
                gains[voice][file] = want - loudness(x) + pack.add(file, x, mics)
    for key, (label, voice, shift) in KIT_KEYS.items():
        layers = names[voice]
        for i, layer in enumerate(layers):
            lo, hi = SPLITS[len(layers)][i], (SPLITS[len(layers)] + [128])[i + 1] - 1
            for j in range(len(layer)):
                file = f'{voice}-{i + 1}-{j + 1}'
                op = dict(key=key, lovel=lo, hivel=hi, volume=gains[voice][file])
                if shift:
                    op['tune'] = 100 * shift
                op.update(seq_length=len(layer), seq_position=j + 1)
                if voice.endswith('hat'):
                    op.update(group=1, off_by=1)
                pack.region(file, **op)
    pack.write({'loop_mode': 'one_shot'}, keys={str(k): v[0] for k, v in KIT_KEYS.items()}, range=[35, 59],
               changes='Overhead, kick and snare microphones summed to one stereo file per hit, close microphones set to the polarity that '
                       'adds best, rumble removed, trimmed, faded, levels matched. Low and high toms are retuned from two drums.')


# World Percussion. Key: name, folder, layers of round robins, loudness, longest length, options.
I, M = 'Idiophones/Struck Idiophones/', 'Membranophones/Struck Membranophones/'
def takes(pattern, layers, robins=(1, 2)):
    return [[pattern.format(v=v, r=r) for r in robins] for v in layers]
FD, DB, CG, BG, TR = M + 'Frame Drum/HDrum', M + 'Darbuka/Darbuka_', M + 'Conga/', M + 'Bongos/Bongo', I + 'Triangles/Triangle'
HANDS = {
    24: ('Large frame drum', takes(FD + 'L_Hit_v{v}_rr{r}_Sum', (2, 3)), 0, 3.5, {}),
    25: ('Large frame drum, muted', takes(FD + 'L_HitMuted_v{v}_rr{r}_Sum', (2, 3)), -1, 2, {}),
    26: ('Small frame drum', takes(FD + 'S_Hit_v{v}_rr{r}_Sum', (2, 3)), 0, 2.5, {}),
    27: ('Small frame drum, muted', takes(FD + 'S_HitMuted_v{v}_rr{r}_Sum', (3,)), -2, 1, {}),
    28: ('Darbuka, open low', takes(DB + '1_hit_vl{v}_rr{r}', (1, 2)), 0, 1.3, {}),
    29: ('Darbuka, open rim', takes(DB + '2_hit_vl{v}_rr{r}', (1, 2)), 0, 1, {}),
    30: ('Darbuka, short rim', takes(DB + '3_hit_vl{v}_rr{r}', (1, 2)), -1, 1, {}),
    31: ('Darbuka, light', takes(DB + '4_hit_vl{v}_rr{r}', (1, 2)), -2, 1, {}),
    32: ('Cajon, low', [[I + f'Cajon/Cajon_hit1_{v}_rr{r}' for r in (1, 2)] for v in ('mp', 'f')], 0, 1.2, {}),
    33: ('Cajon, slap', [[I + f'Cajon/Cajon_hit3_{v}_rr{r}' for r in (1, 2)] for v in ('p', 'f')], -4, 1.2, {}),
    34: ('Gong', [[I + 'Gong 1/gong_mf'], [I + 'Gong 1/gong_f']], 2, 9, {}),
    39: ('Hand clap', [[I + f'Claps/Clap_rr{r}' for r in (2, 4, 5, 6)]], 0, .7, {}),
    54: ('Tambourine', [[I + 'Tambourine 1/Tamb1_Hit_v1_rr1_Mid'], [I + 'Tambourine 1/Tamb1_Hit_v2_rr1_Mid']], -5, 1.2, {'below': 18, 'hp': 200}),
    56: ('Cowbell', [[I + f'Cowbells/Cowbell2_Normal_v{v}_rr1_Mid'] for v in (2, 3)], -3, 1.2, {}),
    58: ('Vibraslap', [[I + f'Vibraslap/Legacy/vibraslap_rr{r}' for r in (1, 3)]], -5, 2.6, {'hp': 80}),
    60: ('High bongo', takes(BG + 'H_Hit1_v{v}_rr{r}_Mid', (1, 2, 3)), 0, 1, {}),
    61: ('Low bongo', takes(BG + 'L_Hit1_v{v}_rr{r}_Mid', (1, 2, 3)), 0, 1, {}),
    62: ('Muted high conga', takes(CG + 'Quinto_HitFM1_v{v}_rr{r}_Sum', (1, 2)), -2, .9, {}),
    63: ('Open high conga', takes(CG + 'Quinto_HitN_v{v}_rr{r}_Sum', (1, 2, 3)), 0, 1.2, {}),
    64: ('Low conga', takes(CG + 'Conga_HitN_v{v}_rr{r}_Sum', (1, 2, 3)), 0, 1.3, {}),
    66: ('Tumba', takes(CG + 'Tumba_HitN_v{v}_rr{r}_Sum', (2, 3, 4)), 0, 1.2, {}),
    67: ('High agogo', [[I + f'Agogo Bells/Agogo_High_v{v}_rr1_Mid'] for v in (1, 2, 3)], -4, 1, {'hp': 200}),
    68: ('Low agogo', [[I + f'Agogo Bells/Agogo_Low_v{v}_rr1_Mid'] for v in (1, 2)], -4, 1.8, {'hp': 200}),
    69: ('Cabasa', takes(I + 'Cabasa/Cabasa1_Rub_v{v}_rr{r}_Mid', (1, 2)), -7, .8, {'hp': 200}),
    70: ('Shaker, down', [[I + f'Shaker, Small/Mid_ShakerDouble_Down_rr{r}' for r in (1, 2)]], -9, .3, {'below': 14, 'hp': 200}),
    73: ('Short guiro', [[I + f'Guiro/Guiro_Hit_rr{r}_Mid' for r in (1, 2)]], -8, 1, {'hp': 150}),
    74: ('Long guiro', [[I + 'Guiro/Guiro_Med_rr1_Mid']], -8, 1.6, {'hp': 150}),
    75: ('Claves', [[I + f'Claves/Claves1_Hit_v{v}_rr1_Mid'] for v in (1, 2, 3)], -4, .9, {'hp': 300}),
    76: ('High wood block', [[I + 'Woodblock/wood_click_pp_rr1', I + 'Woodblock/wood_click_pp_rr3'], [I + 'Woodblock/wood_click_f_rr1', I + 'Woodblock/wood_click_f_rr2']], -4, .6, {'below': 18, 'hp': 200}),
    77: ('Low wood block', 76, -4, .6, {'tune': -500}),
    80: ('Muted triangle', takes(TR + '3_HitM_v{v}_rr{r}_Mid', (1, 2)), -9, 1.4, {'choke': 2, 'hp': 300}),
    81: ('Open triangle', takes(TR + '3_Hit_v{v}_rr{r}_Mid', (1, 2)), -9, 7, {'choke': 2, 'hp': 300}),
    82: ('Shaker, up', [[I + f'Shaker, Small/Mid_ShakerHighFaster_Up_rr{r}' for r in (1, 2)]], -9, .3, {'below': 14, 'hp': 200}),
    83: ('Sleigh bells', takes(I + 'Sleigh Bells/Sleighbells_Hit_rr{r}_Mid', (1,)), -7, 2, {'below': 18, 'hp': 300}),
    84: ('Bell tree', [[I + 'Bell Tree/Stroke/BellTree_Stroke_6_Mid', I + 'Bell Tree/Stroke/BellTree_Stroke_3_Mid']], -9, 5, {'stereo': 1, 'hp': 500}),
    86: ('Finger cymbals', [[I + 'Finger Cymbals/Fing_Cymb']], -9, 4.5, {'hp': 400}),
    87: ('Nepalese hand bell, low', [[I + 'Hand Bells, Nepalese/HB_1']], -7, 3, {'hp': 200}),
    88: ('Nepalese hand bell, middle', [[I + 'Hand Bells, Nepalese/HB_3']], -8, 2.3, {'hp': 300}),
    89: ('Nepalese hand bell, high', [[I + 'Hand Bells, Nepalese/HB_2']], -8, 1.3, {'hp': 300}),
    90: ('Ocean drum swell', [['Membranophones/Other Membranophones/Ocean Drum/OceanDrum_Sus_2_Mid']], -6, 9, {'stereo': 1, 'swell': 1, 'hp': 60}),
    91: ('Mark tree, rising', [[I + 'Mark Trees/Legacy/windchimes_fastAsc1']], -9, 7, {'stereo': 1, 'hp': 500}),
    92: ('Mark tree, falling', [[I + 'Mark Trees/Legacy/windchimes_desc1']], -9, 7, {'stereo': 1, 'hp': 500}),
    93: ('Cymbal swell', [[I + 'Suspended Cymbal 1/susCymb1_cresc_2s']], -3, 8, {'swell': 1, 'hp': 60}),
}


def world_percussion(root):
    repo = Repo(root, 'vcsl')
    paths = [n + '.wav' for h in HANDS.values() if isinstance(h[1], list) for layer in h[1] for n in layer]
    repo.fetch(paths)
    assert 'CC0 1.0 Universal' in repo.read('LICENSE').decode()
    pack = Pack('hands', name='World Percussion', family='Drums', kind='drums',
                about='Frame drums, darbuka, congas and bongos with bells, chimes, shakers and an ocean drum.',
                author='Versilian Community Sample Library', license='CC0 1.0', source=repo.url, revision=repo.rev)
    done = {}

    def cut(name, cap, op):
        x, rate = decode(repo.read(name + '.wav'))
        x = highpass(resample(x, rate), op.get('hp', 25))
        if not op.get('stereo'):
            # One microphone, the stronger one. The pairs are far apart and cancel when summed.
            x = x[:, [int(np.argmax(np.std(x, axis=0)))]]
        if op.get('swell'):
            # Centred on the loudest moment, so the swell rises and falls inside the cap.
            e = level(x, 400)
            at = max(0, int(np.argmax(e)) - int(.4 * cap * RATE))
            x = x[at:]
            n = min(len(x), int(cap * RATE))
            return fade(x[:n], .4 * cap, .5)
        return trim(x, cap, out=min(1.5, cap * .4), below=op.get('below', 36))

    for key, (label, layers, rel, cap, op) in HANDS.items():
        if isinstance(layers, int):
            rows = done[layers]
        else:
            slug, rows = re.sub('[^a-z]+', '-', label.lower()), []
            for i, layer in enumerate(layers):
                hits = [cut(n, cap, op) for n in layer]
                files = [f'{slug}-{i + 1}-{j + 1}' for j in range(len(hits))]
                rows.append([(f, -22 - loudness(x) + pack.add(f, x, n + '.wav')) for f, x, n in zip(files, hits, layer)])
            done[key] = rows
        for i, row in enumerate(rows):
            split = SPLITS[len(rows)]
            for j, (f, g) in enumerate(row):
                r = dict(key=key, lovel=split[i], hivel=(split + [128])[i + 1] - 1, volume=g + rel)
                if op.get('tune'):
                    r['tune'] = op['tune']
                if len(row) > 1:
                    r.update(seq_length=len(row), seq_position=j + 1)
                if op.get('choke'):
                    r.update(group=op['choke'], off_by=op['choke'])
                pack.region(f, **r)
    pack.write({'loop_mode': 'one_shot'}, keys={str(k): v[0] for k, v in HANDS.items()}, range=[min(HANDS), max(HANDS)],
               changes='One microphone kept unless the stereo picture matters, resampled to 48 kHz, rumble removed, trimmed, faded, levels matched. '
                       'The low wood block is the high one tuned down.')


if __name__ == '__main__':
    root, ids = (sys.argv[1] if len(sys.argv) > 1 else '/home/user/src'), sys.argv[2:]
    for id, build in {'kit': studio_kit, 'hands': world_percussion}.items():
        if not ids or id in ids:
            build(root)
