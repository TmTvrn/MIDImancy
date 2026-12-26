"""Write MIDImancy.html: src/index.html with every include filled in.

An include is a comment on a line of its own, in HTML, CSS or JavaScript:
    <!-- @include page/silk/panel.html -->
    /* @include engine/silk/voice.js */
Paths start at src/. Included files may include others.
"""
from pathlib import Path
import re
root=Path(__file__).resolve().parent
def expand(name):
 text=(root/'src'/name).read_text(encoding='utf-8')
 return re.sub(r'^[ \t]*(?:<!--|/\*) @include (\S+) (?:-->|\*/)\n',lambda m:expand(m[1]),text,flags=re.M)
if __name__=='__main__':(root/'MIDImancy.html').write_text(expand('index.html'),encoding='utf-8')
