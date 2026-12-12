// Shared by the audio processor and the instrument panel. Settings are normalized
// brightness, movement, release and space. Level is calibrated per patch.
// Pair, transpose in semitones, secondary amplitude, composite trim.
// A layer never spawns a third voice. Bass layers stay centered.
const silkPairs={
 ember:['copper',-12,.57,.90],atlas:['jet',12,.46,.93],
 halo:['opal',0,.54,.95],opal:['halo',0,.58,.90],
 copper:['opal',0,.60,.87],brook:['opal',12,.45,.85],
 vesper:['halo',0,.83,.77],jet:['atlas',-12,.40,1.00]
};
const silkBank=[
 {id:'ember',name:'Ember',family:'Lead',voice:'Twin oscillators',ink:'#ffa86b',home:0,oct:4,gm:81,level:.35,attack:.009,release:.31,settings:[56,48,45,37],description:'A rounded singing lead. Connect the notes for a glide, then hold one to bring in vibrato.'},
 {id:'atlas',name:'Atlas',family:'Bass',voice:'Ladder bass',ink:'#f3c270',home:2,oct:2,gm:38,level:.31,attack:.004,release:.145,settings:[47,51,39,0],description:'A centered, weighty fundamental under a resonant sweep. Hit harder to open the filter.'},
 {id:'halo',name:'Halo',family:'Pad',voice:'Drifting ensemble',ink:'#91e2cc',home:4,oct:3,gm:89,level:.16,attack:.41,release:2.75,settings:[54,71,57,68],description:'Five drifting voices and an octave of soft light. Hold a chord as the stereo image unfolds.'},
 {id:'opal',name:'Opal',family:'Keys',voice:'FM tines',ink:'#9ccdfd',home:1,oct:3,gm:4,level:.155,attack:.0028,release:.58,settings:[54,39,51,38],description:'A felt-soft fundamental with a glassy tine and slow tremolo. Play gently for a darker tone.'},
 {id:'copper',name:'Copper',family:'Brass',voice:'Poly brass',ink:'#f59e8e',home:0,oct:3,gm:62,level:.265,attack:.056,release:.38,settings:[58,46,44,27],description:'Detuned saws bloom into a bright brass accent. Try open fifths or short syncopated chords.'},
 {id:'brook',name:'Brook',family:'Pluck',voice:'Tuned strings',ink:'#80dceb',home:5,oct:4,gm:15,level:.25,attack:.002,release:.59,settings:[55,43,47,48],description:'A tiny pick attack with a second string slightly out of tune. Let the echoes answer short phrases.'},
 {id:'vesper',name:'Vesper',family:'Choir',voice:'Vowel ensemble',ink:'#c2a3ff',home:4,oct:3,gm:91,level:.228,attack:.32,release:2.3,settings:[42,64,59,65],description:'An airy vowel that moves from rounded to open. Try a spread triad in the middle register.'},
 {id:'jet',name:'Jet',family:'Bass',voice:'Talking bass',ink:'#c9e785',home:2,oct:2,gm:39,level:.349,attack:.004,release:.17,settings:[58,72,38,0],description:'A rubbery pulse with two sliding resonances. Leave space between the notes to hear the consonants.'}
];

// Silk 02. The phrase field reuses an existing audition pattern. No extra scores.
const silkII=[
 {id:'nacre',name:'Nacre',family:'Pad',voice:'Vector glass',ink:'#80dbef',home:4,oct:3,gm:92,level:.19,attack:.37,release:3.12,settings:[52,76,54,69],phrase:'halo',description:'Four moving harmonic colors, from dark reeds to translucent glass. Sustain a low open chord and let the top notes drift.'},
 {id:'moire',name:'Moiré',family:'Strings',voice:'Bowed ensemble',ink:'#e7b7ee',home:4,oct:3,gm:50,level:.18,attack:.225,release:1.74,settings:[49,61,50,57],phrase:'vesper',description:'A soft bow catches before the string section opens up. Brightness draws out the upper strings.'},
 {id:'mistral',name:'Mistral',family:'Lead',voice:'Air reed',ink:'#adeddc',home:0,oct:4,gm:85,level:.245,attack:.032,release:.29,settings:[48,60,43,48],phrase:'ember',mono:true,description:'Breath noise gives way to a rounded reed. Overlap notes for a gentle slide and stay on one for vibrato.'},
 {id:'cedar',name:'Cedar',family:'Pluck',voice:'Resonant string',ink:'#f7bb79',home:5,oct:4,gm:46,level:.26,attack:.0024,release:.94,settings:[58,53,43,44],phrase:'brook',description:'A plucked string with a resonant wooden body. Motion shifts the pick position. Brightness changes how long the upper harmonics ring.'},
 {id:'velour',name:'Velour',family:'Keys',voice:'Felt piano',ink:'#f3a89f',home:1,oct:3,gm:0,level:.23,attack:.004,release:.43,settings:[45,37,54,41],phrase:'opal',description:'A muted hammer strike and three gently beating strings. Play softly for felt, firmly for the ringing upper notes.'},
 {id:'lumen',name:'Lumen',family:'Bell',voice:'Crystal bars',ink:'#ecd17f',home:3,oct:4,gm:10,level:.225,attack:.0025,release:1.15,settings:[46,38,54,52],phrase:'brook',description:'Six independently decaying partials over a warm fundamental. Motion changes the beating of the paired bars.'},
 {id:'orbit',name:'Orbit',family:'Organ',voice:'Rotary wheels',ink:'#b6c6fc',home:1,oct:3,gm:17,level:.22,attack:.008,release:.145,settings:[54,43,35,30],phrase:'opal',description:'Drawbar harmonics with slow and fast rotating bands. Move Motion through the middle to accelerate the horn.'},
 {id:'caldera',name:'Caldera',family:'Bass',voice:'Saturated sub',ink:'#ff9d70',home:2,oct:2,gm:39,level:.31,attack:.0035,release:.28,settings:[55,45,42,0],phrase:'atlas',description:'A deep, centered bass with a quick pitch drop and a warm overdriven edge. Raise Motion for a more percussive attack.'}
];
silkBank.push(...silkII);
Object.assign(silkPairs,{
 nacre:['lumen',0,.49,0.921],moire:['nacre',0,.60,0.85],mistral:['velour',-12,.42,0.95],
 cedar:['brook',12,.36,0.909],velour:['moire',0,.54,0.819],lumen:['nacre',-12,.56,0.859],
 orbit:['velour',0,.52,0.987],caldera:['atlas',12,.36,0.972]
});

// Attack, velocity sensitivity, parallel saturation and paired voice level.
for(const p of silkBank)p.settings.push(50,50,0,50);
