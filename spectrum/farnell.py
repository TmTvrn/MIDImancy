"""Audition selected Designing Sound graphs with local, headless Pure Data."""
import argparse
import hashlib
from pathlib import Path
import math
import re
import subprocess
import tarfile
import tempfile

SHA = 'cc0ed3ea85ec5e3d54971fda2ff88af447b4e1301ba59985c15455fda2af067a'
ROOT = Path(__file__).resolve().parents[1]
# Only the audio outlet and manual controls are adapted. Pd runs the signal graph.
CAPTURE = r"""#N canvas 0 0 400 300 10;
#X obj 10 10 inlet~;
#X obj 90 10 inlet~;
#X obj 10 200 writesf~ 2;
#X obj 180 10 loadbang;
#X msg 180 40 open -bytes 4 take.wav \, start \; pd dsp 1;
#X obj 180 80 delay DURATION;
#X msg 180 110 stop;
#X obj 180 140 delay 100;
#X msg 180 170 \; pd quit;
#X connect 0 0 2 0;
#X connect 1 0 2 1;
#X connect 3 0 4 0;
#X connect 4 0 2 0;
#X connect 3 0 5 0;
#X connect 5 0 6 0;
#X connect 6 0 2 0;
#X connect 5 0 7 0;
#X connect 7 0 8 0;
"""
PATCHES = {
    'Cricket': ('INSECTS/cricket1', 2900, ''),
    'Cicada': ('INSECTS/cicada1', 4100, ''),
    'Chorus': ('INSECTS/cicada2', 4100, ''),
    'Bird': ('BIRDS/bird2', 1050, 'tweet 670'),
    'Fledgling': ('BIRDS/bird2', 750, 'tweet 295'),
    'Alloy': ('TECHNIQUE/complexfm', 1900, 'depth 0.65; growl 1.4'),
    'Embers': ('FIRE/fire_lapping3', 4000, ''),
    'Steam': ('FIRE/fire_hissing3', 4000, ''),
}


def call(short):
    # Draw an original pitch and breath gesture into the Pd instrument's tables.
    x = [i/1024 for i in range(1025)]
    pitch = [610*(1+.82*t+.08*math.sin(30*t)) if short else
             440*(1+.82*math.sin(math.pi*t)**2+.08*math.sin(43*t)) for t in x]
    amp = [math.sin(math.pi*t)**.75 * (1 if short else .6+.4*math.cos(16*t)) for t in x]
    def table(values):
        return ' '.join(f'{v:.4f}' for v in values)
    return ('mod const 95; rm const 0.17; tf1 const 1380; tf2 const 2660; '
            'bf 0 '+table(pitch)+'; amp 0 '+table(amp[:-1])+'; ')


def take(archive, pd, name, output):
    patch, duration, control = PATCHES[name]
    def read(path):
        return archive.extractfile('BOOK-PUREDATA/'+path+'.pd').read()
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        graph = read(patch).decode().replace(' dac~;', ' capture;')
        if patch.startswith('BIRDS/'):
            for dep in ['avian-syrinx-model', 'trachea', 'vposc', 'lin3', 'articulate']:
                (work/(dep+'.pd')).write_bytes(read('BIRDS/'+dep))
            control = call(name=='Fledgling')+control
            graph = graph.replace('obj 31 -39 loadbang;', 'obj 31 -39 r tweet;')
        if patch.endswith('complexfm'):
            names = iter(['depth', 'growl'])
            graph = re.sub(r'#X floatatom [^;]+;', lambda _: '#X obj 0 0 r '+next(names)+';', graph)
        (work/'capture.pd').write_text(CAPTURE.replace('DURATION', str(duration)))
        (work/'study.pd').write_text(graph)
        args = [pd,'-noprefs','-nostdpath','-batch','-nogui','-noaudio','-nomidi','-r','48000']
        if control:
            args += ['-send',control]
        run = subprocess.run(args+['study.pd'], cwd=tmp, capture_output=True, timeout=12)
        log = run.stderr.decode(errors='replace')
        if run.returncode or 'error:' in log or "couldn't create" in log or 'connection failed' in log:
            raise RuntimeError(name+' '+log)
        # Two passes keep quiet textures audible without clipping the loud ones.
        measure = subprocess.check_output(['ffmpeg','-hide_banner','-i','take.wav',
            '-af','astats','-f','null','-'], cwd=tmp, stderr=subprocess.STDOUT).decode()
        peak = max(map(float,re.findall(r'Peak level dB: ([-.0-9]+)',measure)),default=-100)
        if peak < -85:
            raise ValueError(name+' is silent')
        fx = f'volume={-5-peak}dB,afade=t=in:d=0.003,afade=t=out:st={duration/1000-.06}:d=0.055'
        subprocess.run(['ffmpeg','-v','error','-y','-i','take.wav','-af',fx,
                        '-c:a','pcm_s16le',output/(name+'.wav')],check=True,cwd=tmp)
        print(name,peak,flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive',type=Path,default=ROOT/'references/Farnell/examples.tar.gz')
    parser.add_argument('--pd',default='pd')
    args = parser.parse_args()
    if hashlib.sha256(args.archive.read_bytes()).hexdigest()!=SHA:
        raise ValueError('Use the reviewed MIT Press examples.tar.gz')
    output = ROOT/'renders/Farnell'
    output.mkdir(parents=True,exist_ok=True)
    with tarfile.open(args.archive) as archive:
        for name in PATCHES:
            take(archive,args.pd,name,output)
