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
 {id:'ember',name:'Ember',family:'Lead',voice:'Soaring unison saws',ink:'#ffa86b',home:0,oct:4,gm:81,level:0.204,attack:.006,release:.31,glide:.075,settings:[62,50,48,42],description:'A saw and pulse in the centre with seven detuned saws around them. Connect the notes to glide, then hold one until the vibrato arrives.'},
 {id:'atlas',name:'Atlas',family:'Bass',voice:'Three-oscillator bass',ink:'#f3c270',home:2,oct:2,gm:38,level:0.378,attack:.003,release:.16,glide:.045,settings:[50,46,40,0],description:'Saw, square and sub through a saturating ladder. Keep Motion low for a tight pluck. Raise it for a long growl.'},
 {id:'halo',name:'Halo',family:'Pad',voice:'Drifting ensemble',ink:'#91e2cc',home:4,oct:3,gm:89,level:0.323,attack:.41,release:2.75,settings:[54,71,57,68],description:'Five drifting voices and an octave of soft light. Hold a chord as the stereo image unfolds.'},
 {id:'opal',name:'Opal',family:'Keys',voice:'FM tines',ink:'#9ccdfd',home:1,oct:3,gm:4,level:0.148,attack:.0028,release:.58,settings:[54,39,51,38],description:'A felt-soft fundamental with a glassy tine and slow tremolo. Play gently for a darker tone.'},
 {id:'copper',name:'Copper',family:'Brass',voice:'Film-score brass',ink:'#f59e8e',home:0,oct:3,gm:62,level:0.233,attack:.03,release:.5,settings:[62,52,50,46],description:'Two brass sections scoop into each note and swell for seconds. Play a wide chord hard and hold it.'},
 {id:'vesper',name:'Vesper',family:'Choir',voice:'Vowel ensemble',ink:'#c2a3ff',home:4,oct:3,gm:91,level:0.208,attack:.32,release:2.3,settings:[42,64,59,65],description:'Sweep Brightness through oo, ah and ee. Motion lets the choir drift between vowels.'},
 {id:'jet',name:'Jet',family:'Bass',voice:'Talking bass',ink:'#c9e785',home:2,oct:2,gm:39,level:0.319,attack:.003,release:.17,settings:[60,72,38,0],description:'Detuned saws speak through three moving formants over a clean sub. Motion locks the vowel sweep to a triplet pulse.'}
];

// Silk 02. The phrase field reuses an existing audition pattern. No extra scores.
const silkII=[
 {id:'nacre',name:'Nacre',family:'Pad',voice:'Vector glass',ink:'#80dbef',home:4,oct:3,gm:92,level:0.192,attack:.37,release:3.12,settings:[52,76,54,69],phrase:'halo',description:'Four moving spectra. Push Motion past 75 for sweeping notches and a pulse locked to the beat.'},
 {id:'moire',name:'Moiré',family:'Strings',voice:'Bowed ensemble',ink:'#e7b7ee',home:4,oct:3,gm:50,level:0.172,attack:.225,release:1.74,settings:[49,61,50,57],phrase:'vesper',description:'A soft bow catches before the string section opens up. Brightness draws out the upper strings.'},
 {id:'mistral',name:'Mistral',family:'Lead',voice:'Flute to duduk',ink:'#adeddc',home:0,oct:4,gm:85,level:0.245,attack:.018,release:.29,glide:.09,settings:[46,62,48,54],phrase:'ember',mono:true,description:'Breath bends pitch, level and tone together. Overlap notes to slide. Raise Brightness to turn the wooden flute into a double reed.'},
 {id:'cedar',name:'Cedar',family:'Pluck',voice:'Resonant string',ink:'#f7bb79',home:5,oct:4,gm:46,level:0.257,attack:.0024,release:.94,settings:[58,53,43,44],phrase:'pluck',description:'A plucked string with a resonant wooden body. Motion shifts the pick position. Brightness changes how long the upper harmonics ring.'},
 {id:'velour',name:'Velour',family:'Keys',voice:'Felt piano',ink:'#f3a89f',home:1,oct:3,gm:0,level:0.222,attack:.004,release:.43,settings:[45,37,54,41],phrase:'opal',description:'A felt hammer strikes three beating strings. Low notes linger. Harder strikes reveal stretched upper partials.'},
 {id:'lumen',name:'Lumen',family:'Bell',voice:'Crystal bars',ink:'#ecd17f',home:3,oct:4,gm:10,level:0.22,attack:.0025,release:1.15,settings:[46,38,54,52],phrase:'pluck',description:'Six independently decaying partials over a warm fundamental. Motion changes the beating of the paired bars.'},
 {id:'orbit',name:'Orbit',family:'Organ',voice:'Rotary wheels',ink:'#b6c6fc',home:1,oct:3,gm:17,level:0.217,attack:.008,release:.145,settings:[54,43,35,30],phrase:'opal',description:'Drawbar harmonics with slow and fast rotating bands. Move Motion through the middle to accelerate the horn.'},
 {id:'caldera',name:'Caldera',family:'Bass',voice:'Falling sub',ink:'#ff9d70',home:2,oct:2,gm:39,level:0.311,attack:.0035,release:.28,settings:[52,50,42,0],phrase:'atlas',description:'A pure sub that drops into its note, with grit on top. Motion sets how far and how fast it falls. Shorten Release for tight repeats.'}
];

Object.assign(silkPairs,{
 nacre:['lumen',0,.49,0.921],moire:['nacre',0,.60,0.85],mistral:['velour',-12,.42,0.95],
 cedar:['lumen',12,.26,.94],velour:['moire',0,.54,0.819],lumen:['nacre',-12,.56,0.859],
 orbit:['velour',0,.52,0.987],caldera:['atlas',12,.36,0.972]
});

// Silk 03 · Astral. Psytrance and psybient voices with tempo-synced motion and dub space.
const silkIII=[
 {id:'mycelium',name:'Mycelium',family:'Acid',voice:'Screaming acid ladder',ink:'#b8f26a',home:3,oct:3,gm:81,level:0.247,attack:.003,release:.22,mono:true,glide:.06,settings:[54,60,38,46],phrase:'mycelium',astral:true,description:'A ladder filter on the edge of whistling, then distortion. Hit hard for accents and overlap notes to slide. Raise Motion for a long liquid squelch.'},
 {id:'tachyon',name:'Tachyon',family:'Lead',voice:'Stereo hard sync',ink:'#ff70d9',home:0,oct:4,gm:82,level:0.373,attack:.004,release:.24,mono:true,glide:.05,settings:[60,56,38,46],phrase:'tachyon',astral:true,description:'Two sync sweeps pull apart around an FM core. Raise Motion to clock the vowels and gate to sixteenth notes.'},
 {id:'helix',name:'Helix',family:'Arp',voice:'Folded FM pluck',ink:'#66e8ff',home:3,oct:4,gm:98,level:0.229,attack:.002,release:.36,settings:[55,52,42,56],phrase:'helix',astral:true,description:'Short metallic pluck. Motion deepens the pitch dive and moves the attack across the stereo field.'},
 {id:'sitara',name:'Sitara',family:'Pluck',voice:'Buzzing bridge',ink:'#ffcf6e',home:5,oct:4,gm:104,level:0.279,attack:.0022,release:1.05,settings:[58,56,52,48],phrase:'sitara',astral:true,description:'Brightness sets when the string buzzes against the bridge. Motion brings out the octave and twelfth.'},
 {id:'terrarium',name:'Terrarium',family:'Keys',voice:'Resonant dub chord',ink:'#5ce6b8',home:1,oct:3,gm:5,level:0.217,attack:.004,release:.38,settings:[50,54,40,62],phrase:'terrarium',astral:true,description:'Play short chords for resonant echoes. Motion sweeps the pulse width in time with the beat.'},
];
const silkIV=[
 {id:'spring',name:'Spring',family:'Pluck',voice:'Water cavities',ink:'#70e4e4',home:5,oct:4,gm:98,level:0.245,attack:.0017,release:.61,settings:[58,64,46,53],phrase:'spring',acoustic:true,description:'Each drop rises into pitch. Hold a note and raise Motion for a stream of smaller drops. Brightness emphasizes their splash.'},
 {id:'sirocco',name:'Sirocco',family:'Pad',voice:'Wind pipes',ink:'#c7dc98',home:4,oct:3,gm:76,level:0.208,attack:.23,release:1.83,settings:[47,71,55,66],phrase:'sirocco',acoustic:true,description:'Noise whistles across two tuned openings. Motion drives gusts and eddies. Brightness brings out the upper pipe.'},
 {id:'pewter',name:'Pewter',family:'Bell',voice:'Rolling metal',ink:'#eab896',home:3,oct:4,gm:14,level:0.21,attack:.0018,release:.8,settings:[57,60,49,36],phrase:'pewter',acoustic:true,description:'A hollow shell rolls to a stop. Set Motion to zero for a single strike or turn it up for a tumbling fill. Brightness hardens the contact.'}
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
