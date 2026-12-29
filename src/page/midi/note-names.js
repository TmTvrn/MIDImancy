// Names for MIDI notes. Middle C, 60, is C4.
const pitchNames=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const pname=p=>pitchNames[p%12]+(Math.floor(p/12)-1);
// General MIDI drum keys 35 to 81, short enough for the key column. The common ones are always shown.
const drumNames='Kick 2,Kick,Rim,Snare,Clap,Snare 2,Floor tom,Closed hat,Floor tom 2,Pedal hat,Low tom,Open hat,Mid tom,Mid tom 2,Crash,High tom,Ride,China,Ride bell,Tambourine,Splash,Cowbell,Crash 2,Vibraslap,Ride 2,High bongo,Low bongo,Mute conga,High conga,Low conga,High timbale,Low timbale,High agogo,Low agogo,Cabasa,Maracas,Whistle,Long whistle,Guiro,Long guiro,Claves,High block,Low block,Mute cuica,Open cuica,Mute triangle,Triangle'.split(',');
const commonDrums=[36,37,38,39,42,44,45,46,48,49,50,51];
const drumName=n=>drumNames[n-35]??'Key '+n;
// The name of a note row: a drum in the kit, a pitch elsewhere.
const noteName=n=>n[4]===6?drumName(n[2]):pname(n[2]);
