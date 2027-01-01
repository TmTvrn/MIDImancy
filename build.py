"""Write MIDImancy.html: src/index.html with every include filled in.

An include is a comment on a line of its own, in HTML, CSS or JavaScript:
    <!-- @include page/silk/panel.html -->
    /* @include engine/silk/voice.js */
Paths start at src/. Included files may include others.

A module or its list comes from the repository root. A module is stored as text:
    <!-- @base64 blood/modules/piano.wasm.gz -->
    const list=/* @data blood/modules/manifest.json */;
"""
from base64 import b64encode
from pathlib import Path
import re
root=Path(__file__).resolve().parent
def expand(name):
 text=(root/'src'/name).read_text(encoding='utf-8')
 text=re.sub(r'/\* @data (\S+) \*/',lambda m:(root/m[1]).read_text(encoding='utf-8').strip(),text)
 text=re.sub(r'^<!-- @base64 (\S+) -->',lambda m:b64encode((root/m[1]).read_bytes()).decode(),text,flags=re.M)
 return re.sub(r'^[ \t]*(?:<!--|/\*) @include (\S+) (?:-->|\*/)\n',lambda m:expand(m[1]),text,flags=re.M)
if __name__=='__main__':(root/'MIDImancy.html').write_text(expand('index.html'),encoding='utf-8')
