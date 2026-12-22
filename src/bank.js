// Shared by the audio processor and the instrument panel. Settings are normalized
// brightness, movement, release and space. Level is calibrated per patch.
// Pair, transpose in semitones, secondary amplitude, composite trim.
// A layer never spawns a third voice. Bass layers stay centered.
const silkPairs={
 ember:['copper',-12,.57,.90],atlas:['jet',12,.46,.93],
 halo:['opal',0,.54,.95],opal:['halo',0,.58,.90],
 copper:['opal',0,.60,.87],
 vesper:['halo',0,.83,.77],jet:['atlas',-12,.40,1.00]
};
const silkI=[
 {id:'ember',name:'Ember',family:'Lead',voice:'Gliding saw and pulse',ink:'#ffa86b',home:0,oct:4,gm:81,level:0.338,attack:.009,release:.31,settings:[56,48,45,37],description:'A rounded singing lead. Connect the notes for a glide, then hold one to bring in vibrato.'},
 {id:'atlas',name:'Atlas',family:'Bass',voice:'Ladder bass',ink:'#f3c270',home:2,oct:2,gm:38,level:0.276,attack:.004,release:.145,settings:[47,51,39,0],description:'A centered, weighty fundamental under a resonant sweep. Hit harder to open the filter.'},
 {id:'halo',name:'Halo',family:'Pad',voice:'Drifting ensemble',ink:'#91e2cc',home:4,oct:3,gm:89,level:0.354,attack:.1,release:2.75,settings:[54,71,57,68],description:'A bright edge opens into seven drifting saws over a low octave. Hold a chord for eight seconds. An upper octave rises late while the two sides sweep apart.'},
 {id:'opal',name:'Opal',family:'Keys',voice:'FM tines',ink:'#9ccdfd',home:1,oct:3,gm:4,level:0.148,attack:.0028,release:.58,settings:[54,39,51,38],description:'A felt-soft fundamental with a glassy tine and slow tremolo. Play gently for a darker tone.'},
 {id:'copper',name:'Copper',family:'Brass',voice:'Poly brass',ink:'#f59e8e',home:0,oct:3,gm:62,level:0.256,attack:.056,release:.38,settings:[58,46,44,27],description:'Detuned saws bloom into a bright brass accent. Try open fifths or short syncopated chords.'},
 {id:'vesper',name:'Vesper',family:'Choir',voice:'Cathedral choir',ink:'#c2a3ff',home:4,oct:3,gm:91,level:0.291,attack:.15,release:2.3,settings:[42,64,59,65],description:'Ten singers enter one by one, each with their own vibrato. Sweep Brightness through oo, ah and ee. Motion lets the two halves of the choir drift between vowels.'},
 {id:'jet',name:'Jet',family:'Bass',voice:'Talking bass',ink:'#c9e785',home:2,oct:2,gm:39,level:0.349,attack:.004,release:.17,settings:[58,72,38,0],description:'A rubbery pulse with two sliding resonances. Motion locks the vowel sweep to a triplet pulse.'}
];

// Silk 02. The phrase field reuses an existing audition pattern. No extra scores.
const silkII=[
 {id:'nacre',name:'Nacre',family:'Pad',voice:'Wavetable glass',ink:'#80dbef',home:4,oct:3,gm:92,level:0.25,attack:.055,release:3.12,settings:[52,76,54,69],phrase:'halo',description:'Voices travel through eight glass spectra while high partials light up at random on each side. Push Motion past 75 for sweeping notches and a pulse locked to the beat.'},
 {id:'moire',name:'Moiré',family:'Strings',voice:'Cinematic strings',ink:'#e7b7ee',home:4,oct:3,gm:50,level:0.327,attack:.085,release:1.74,settings:[58,53,50,60],phrase:'vesper',description:'Seven players with celli below and violins above. Play harder for more bow. Motion adds vibrato, then breaks into tremolo above 55. Brightness brings in the violins.'},
 {id:'mistral',name:'Mistral',family:'Lead',voice:'Flute to reed',ink:'#adeddc',home:0,oct:4,gm:85,level:0.234,attack:.032,release:.29,settings:[48,60,43,48],phrase:'ember',mono:true,description:'Breath noise gives way to a rounded reed. Overlap notes for a gentle slide and stay on one for vibrato.'},
 {id:'cedar',name:'Cedar',family:'Pluck',voice:'Resonant string',ink:'#f7bb79',home:5,oct:4,gm:46,level:0.257,attack:.0024,release:.94,settings:[58,53,43,44],phrase:'pluck',description:'A plucked string with a resonant wooden body. Motion shifts the pick position. Brightness changes how long the upper harmonics ring.'},
 {id:'velour',name:'Velour',family:'Keys',voice:'Felt piano',ink:'#f3a89f',home:1,oct:3,gm:0,level:0.222,attack:.004,release:.43,settings:[45,37,54,41],phrase:'opal',description:'A felt hammer strikes three beating strings. Low notes linger. Harder strikes reveal stretched upper partials.'},
 {id:'lumen',name:'Lumen',family:'Bell',voice:'Crystal bell',ink:'#ecd17f',home:3,oct:4,gm:10,level:0.173,attack:.0025,release:1.15,settings:[46,38,54,52],phrase:'pluck',description:'Fourteen crystal modes that beat across the stereo field. Play softly for a music box and hard for a full bell. Raise Motion to widen the beating.'},
 {id:'orbit',name:'Orbit',family:'Organ',voice:'Rotary wheels',ink:'#b6c6fc',home:1,oct:3,gm:17,level:0.177,attack:.005,release:.145,settings:[58,64,35,30],phrase:'opal',description:'Nine tone wheels through a tube amplifier and a rotating speaker. Move Motion through the middle to speed up the horn. Play harder for growl.'},
 {id:'caldera',name:'Caldera',family:'Bass',voice:'Saturated sub',ink:'#ff9d70',home:2,oct:2,gm:39,level:0.31,attack:.0035,release:.28,settings:[55,45,42,0],phrase:'atlas',description:'Centered sub with a falling attack. Raise Motion and shorten Release for tight repeating bass.'}
];

Object.assign(silkPairs,{
 nacre:['lumen',0,.49,0.921],moire:['nacre',0,.60,0.85],mistral:['velour',-12,.42,0.95],
 cedar:['lumen',12,.26,.94],velour:['moire',0,.54,0.819],lumen:['nacre',-12,.56,0.859],
 orbit:['velour',0,.52,0.987],caldera:['atlas',12,.36,0.972]
});

// Silk 03 · Astral. Psytrance and psybient voices with tempo-synced motion and dub space.
const silkIII=[
 {id:'mycelium',name:'Mycelium',family:'Acid',voice:'Acid ladder',ink:'#b8f26a',home:3,oct:3,gm:81,level:0.236,attack:.003,release:.22,mono:true,settings:[52,58,36,44],phrase:'mycelium',astral:true,description:'High-resonance acid ladder with velocity accent and slide. Push Motion into liquid Goa squelch.'},
 {id:'tachyon',name:'Tachyon',family:'Lead',voice:'Sync FM chatter',ink:'#ff70d9',home:0,oct:4,gm:82,level:0.217,attack:.005,release:.24,mono:true,settings:[56,54,34,48],phrase:'tachyon',astral:true,description:'Hard-sync and feedback FM with tempo-locked stepped modulation. Morphs from Goa lead to forest chatter.'},
 {id:'helix',name:'Helix',family:'Arp',voice:'Folded FM pluck',ink:'#66e8ff',home:3,oct:4,gm:98,level:0.229,attack:.002,release:.36,settings:[55,52,42,56],phrase:'helix',astral:true,description:'Short metallic pluck. Motion deepens the pitch dive and moves the attack across the stereo field.'},
 {id:'sitara',name:'Sitara',family:'Pluck',voice:'Buzzing bridge',ink:'#ffcf6e',home:5,oct:4,gm:104,level:0.279,attack:.0022,release:1.05,settings:[58,56,52,48],phrase:'sitara',astral:true,description:'Brightness sets when the string buzzes against the bridge. Motion brings out the octave and twelfth.'},
 {id:'terrarium',name:'Terrarium',family:'Keys',voice:'Resonant dub chord',ink:'#5ce6b8',home:1,oct:3,gm:5,level:0.217,attack:.004,release:.38,settings:[50,54,40,62],phrase:'terrarium',astral:true,description:'Play short chords for resonant echoes. Motion sweeps the pulse width in time with the beat.'},
];
const silkIV=[
 {id:'spring',name:'Spring',family:'Pluck',voice:'Water cavities',ink:'#70e4e4',home:5,oct:4,gm:98,level:0.245,attack:.0017,release:.61,settings:[58,64,46,53],phrase:'spring',acoustic:true,description:'Each drop rises into pitch. Hold a note and raise Motion for a stream of smaller drops. Brightness emphasizes their splash.'},
 {id:'sirocco',name:'Sirocco',family:'Pad',voice:'Singing wind',ink:'#c7dc98',home:4,oct:3,gm:76,level:0.259,attack:.12,release:1.83,settings:[47,71,55,66],phrase:'sirocco',acoustic:true,description:'Separate gusts on each side sing through openings tuned to your chord. Hold an open fifth. Motion drives the gusts and Brightness brings out the whistling overtones.'},
 {id:'pewter',name:'Pewter',family:'Bell',voice:'Steel pan',ink:'#eab896',home:3,oct:4,gm:14,level:0.183,attack:.0018,release:.8,settings:[57,60,49,36],phrase:'pewter',acoustic:true,description:'A warm tuned steel pan with a shimmer that blooms after the strike. Set Motion to zero for a single strike. Turn it up and hold a note for a roll that slows and softens.'}
];
const silkPages=[silkI,silkII,silkIII,silkIV];
const silkBank=silkPages.flat();
Object.assign(silkPairs,{
 mycelium:['helix',12,.38,.92],tachyon:['mycelium',-12,.44,.91],
 helix:['sitara',0,.48,.88],sitara:['nacre',-12,.52,.88],
 terrarium:['nacre',0,.50,.86],
 spring:['opal',-12,.4,.93],sirocco:['moire',0,.49,.91],pewter:['cedar',0,.53,.91]
});

// Attack, velocity sensitivity, parallel saturation and paired voice level.
for(const p of silkBank)p.settings.push(50,50,0,50);
