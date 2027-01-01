// Shared by the audio processor and the instrument panel. Settings are normalized
// brightness, movement, release and space. Level is calibrated per patch.
// Pair, transpose in semitones, secondary amplitude, composite trim.
// A layer never spawns a third voice. Bass layers stay centered.
const silkPairs={
 ember:['copper',-12,.57,0.932],atlas:['jet',12,.46,0.941],
 halo:['opal',0,.54,0.939],opal:['halo',0,.58,0.821],
 copper:['opal',0,.60,0.922],
 vesper:['halo',0,.83,0.591],jet:['atlas',-12,.40,0.804]
};
const silkI=[
 {id:'ember',name:'Ember',family:'Lead',voice:'Soaring unison saws',ink:'#ffa86b',home:0,oct:4,gm:81,level:0.202,attack:.006,release:.31,glide:.075,settings:[56,48,45,37],description:'A saw and pulse in the centre with seven detuned saws around them. Connect the notes to glide, then hold one until the vibrato arrives.'},
 {id:'atlas',name:'Atlas',family:'Bass',voice:'Three-oscillator bass',ink:'#f3c270',home:2,oct:2,gm:38,level:0.374,attack:.003,release:.16,glide:.045,settings:[47,51,39,0],description:'Saw, square and sub through a saturating ladder. Keep Motion low for a tight pluck. Raise it for a long growl.'},
 {id:'halo',name:'Halo',family:'Pad',voice:'Drifting ensemble',ink:'#91e2cc',home:4,oct:3,gm:89,level:0.354,attack:.1,release:2.75,settings:[54,71,57,68],description:'A bright edge opens into seven drifting saws over a low octave. Hold a chord for eight seconds. An upper octave rises late while the two sides sweep apart.'},
 {id:'opal',name:'Opal',family:'Keys',voice:'FM tines',ink:'#9ccdfd',home:1,oct:3,gm:4,level:0.248,attack:.0028,release:.58,settings:[54,39,51,38],description:'An electric piano with a glassy tine. Play gently for a round, dark tone and hard for bark. Motion adds a tremolo that pans.'},
 {id:'copper',name:'Copper',family:'Brass',voice:'Film-score brass',ink:'#f59e8e',home:0,oct:3,gm:62,level:0.233,attack:.03,release:.55,settings:[58,46,44,27],description:'Two brass sections scoop into each note and swell for seconds. Play a wide chord hard and hold it.'},
 {id:'vesper',name:'Vesper',family:'Choir',voice:'Cathedral choir',ink:'#c2a3ff',home:4,oct:3,gm:91,level:0.291,attack:.15,release:2.3,settings:[42,64,59,65],description:'Ten singers enter one by one, each with their own vibrato. Sweep Brightness through oo, ah and ee. Motion lets the two halves of the choir drift between vowels.'},
 {id:'jet',name:'Jet',family:'Bass',voice:'Talking bass',ink:'#c9e785',home:2,oct:2,gm:39,level:0.319,attack:.003,release:.17,settings:[58,72,38,0],description:'Detuned saws speak through three moving formants over a clean sub. Motion locks the vowel sweep to a triplet pulse.'}
];

// Silk 02. The phrase field reuses an existing audition pattern. No extra scores.
const silkII=[
 {id:'nacre',name:'Nacre',family:'Pad',voice:'Wavetable glass',ink:'#80dbef',home:4,oct:3,gm:92,level:0.25,attack:.055,release:3.12,settings:[52,76,54,69],phrase:'halo',description:'Voices travel through eight glass spectra while high partials light up at random on each side. Push Motion past 75 for sweeping notches and a pulse locked to the beat.'},
 {id:'moire',name:'Moiré',family:'Strings',voice:'Cinematic strings',ink:'#e7b7ee',home:4,oct:3,gm:50,level:0.33,attack:.085,release:1.74,settings:[49,61,50,57],phrase:'vesper',description:'Seven players with celli below and violins above. Play harder for more bow. Motion adds vibrato, then breaks into tremolo above 55. Brightness brings in the violins.'},
 {id:'mistral',name:'Mistral',family:'Lead',voice:'Flute to duduk',ink:'#adeddc',home:0,oct:4,gm:85,level:0.254,attack:.018,release:.315,glide:.09,settings:[48,60,43,48],phrase:'ember',mono:true,forms:[['Reed',1],['Hollow',1.11]],description:'Breath bends pitch, level and tone together. Overlap notes to slide. Raise Brightness to turn the wooden flute into a double reed.'},
 {id:'cedar',name:'Cedar',family:'Pluck',voice:'Resonant string',ink:'#f7bb79',home:5,oct:4,gm:46,level:0.254,attack:.0024,release:.94,settings:[58,53,43,44],phrase:'pluck',forms:[['Natural',1],['Bridge',1],['Middle',1.04],['Mute',2.27]],description:'Two plucked strings over a wooden body, with a harp-like octave that blooms after the pluck. Motion shifts the pick position. Brightness changes how long the upper harmonics ring.'},
 {id:'velour',name:'Velour',family:'Keys',voice:'Felt piano',ink:'#f3a89f',home:1,oct:3,gm:0,level:0.289,attack:.004,release:.43,settings:[45,37,54,41],phrase:'opal',description:'A felt piano heard from inside. Pairs of strings beat across the image and others ring on in sympathy. Harder strikes bring out the hammer.'},
 {id:'lumen',name:'Lumen',family:'Bell',voice:'Crystal bell',ink:'#ecd17f',home:3,oct:4,gm:10,level:0.173,attack:.0025,release:1.15,settings:[46,38,54,52],phrase:'pluck',forms:[['Crystal',1],['Ceramic',1.9],['Metal',0.841]],description:'Fourteen crystal modes that beat across the stereo field. Play softly for a music box and hard for a full bell. Raise Motion to widen the beating.'},
 {id:'orbit',name:'Orbit',family:'Organ',voice:'Rotary wheels',ink:'#b6c6fc',home:1,oct:3,gm:17,level:0.177,attack:.005,release:.145,settings:[54,43,35,30],phrase:'opal',description:'Nine tone wheels through a tube amplifier and a rotating speaker. Move Motion through the middle to speed up the horn. Play harder for growl.'},
 {id:'caldera',name:'Caldera',family:'Bass',voice:'Falling sub',ink:'#ff9d70',home:2,oct:2,gm:39,level:0.307,attack:.0035,release:.28,settings:[55,45,42,0],phrase:'atlas',description:'A pure sub that drops into its note, with grit on top. Motion sets how far and how fast it falls. Shorten Release for tight repeats.'}
];

Object.assign(silkPairs,{
 nacre:['lumen',0,.49,0.9],moire:['nacre',0,.60,0.89],mistral:['velour',-12,.42,0.939],
 cedar:['lumen',12,.26,1.05],velour:['moire',0,.54,0.828],lumen:['nacre',-12,.56,0.83],
 orbit:['velour',0,.52,0.85],caldera:['atlas',12,.36,0.897]
});

// Silk 03 · Astral. Psytrance and psybient voices with tempo-synced motion and dub space.
const silkIII=[
 {id:'mycelium',name:'Mycelium',family:'Acid',voice:'Screaming acid ladder',ink:'#b8f26a',home:3,oct:3,gm:81,level:0.247,attack:.003,release:.22,mono:true,glide:.06,settings:[52,58,36,44],phrase:'mycelium',astral:true,description:'A ladder filter on the edge of whistling, then distortion. Hit hard for accents and overlap notes to slide. Raise Motion for a long liquid squelch.'},
 {id:'tachyon',name:'Tachyon',family:'Lead',voice:'Stereo hard sync',ink:'#ff70d9',home:0,oct:4,gm:82,level:0.369,attack:.004,release:.24,mono:true,glide:.05,settings:[56,54,34,48],phrase:'tachyon',astral:true,description:'Two sync sweeps pull apart around an FM core. Raise Motion to clock the vowels and gate to sixteenth notes.'},
 {id:'helix',name:'Helix',family:'Arp',voice:'Snapping digital pluck',ink:'#66e8ff',home:3,oct:4,gm:98,level:0.254,attack:.002,release:.36,settings:[55,52,42,56],phrase:'helix',astral:true,description:'Seven voices snap from bright to hollow around a bell-like strike. Motion deepens the pitch dive and moves the tail across the stereo field.'},
 {id:'sitara',name:'Sitara',family:'Pluck',voice:'Buzzing bridge',ink:'#ffcf6e',home:5,oct:4,gm:104,level:0.246,attack:.0022,release:1.05,settings:[58,56,52,48],phrase:'sitara',astral:true,forms:[['Natural',1],['Middle',0.922],['Mute',1.68]],description:'A string that grazes its curved bridge and climbs through its harmonics as it rings. Seven more answer in sympathy. Brightness sets the buzz.'},
 {id:'terrarium',name:'Terrarium',family:'Keys',voice:'Resonant dub chord',ink:'#5ce6b8',home:1,oct:3,gm:5,level:0.307,attack:.004,release:.38,settings:[50,54,40,62],phrase:'terrarium',astral:true,description:'Detuned saws squeezed through a moving resonant band and driven hard. Play short chords and let the echoes work.'},
];
const silkIV=[
 {id:'spring',name:'Spring',family:'Pluck',voice:'Tuned water',ink:'#70e4e4',home:5,oct:4,gm:98,level:0.187,attack:.0017,release:.61,settings:[58,64,46,53],phrase:'spring',acoustic:true,forms:[['Drop',1],['Mist',1.51],['Pool',0.831]],description:'A tuned drop over a soft wooden body. Hold a note and raise Motion to scatter smaller drops around it. Brightness emphasizes their splash.'},
 {id:'sirocco',name:'Sirocco',family:'Pad',voice:'Singing wind',ink:'#c7dc98',home:4,oct:3,gm:76,level:0.259,attack:.12,release:1.83,settings:[47,71,55,66],phrase:'sirocco',acoustic:true,forms:[['Wind',1],['Hollow',0.441]],description:'Separate gusts on each side sing through openings tuned to your chord. Hold an open fifth. Motion drives the gusts and Brightness brings out the whistling overtones.'},
 {id:'pewter',name:'Pewter',family:'Bell',voice:'Steel pan',ink:'#eab896',home:3,oct:4,gm:14,level:0.183,attack:.0018,release:.8,settings:[57,60,49,36],phrase:'pewter',acoustic:true,forms:[['Pan',1],['Wood',1.8],['Bronze',1.26],['Glass',1.11]],description:'A warm tuned steel pan with a shimmer that blooms after the strike. Set Motion to zero for a single strike. Turn it up and hold a note for a roll that slows and softens.'}
];
// Silk 05 · Foundry.
const silkV=[
 {id:'monolith',name:'Monolith',family:'Bass',voice:'Fat analog bass',ink:'#ffb45e',home:2,oct:2,gm:38,level:0.337,attack:.0025,release:.2,settings:[56,44,38,0],phrase:'atlas',foundry:true,forms:[['Round',0.998],['Growl',0.822],['Knock',1.09],['Deep',0.812]],description:'Three drifting oscillators pushed into a ladder that growls. Brightness opens the filter. Motion slows its fall and loosens the tuning.'},
 {id:'comet',name:'Comet',family:'Lead',voice:'Fat analog lead',ink:'#ff8f7a',home:0,oct:4,gm:81,level:0.333,attack:.004,release:.26,mono:true,glide:.07,settings:[54,46,40,38],phrase:'ember',foundry:true,forms:[['Solo',0.999],['Hollow',0.851],['Fifth',0.911],['Edge',0.821]],description:'Three oscillators and a ladder on each side. Overlap notes to slide. Hold one and the vibrato arrives. Play harder for bite.'},
 {id:'aurora',name:'Aurora',family:'Poly',voice:'Warm analog poly',ink:'#f7a8d8',home:1,oct:3,gm:90,level:0.242,attack:.004,release:.6,settings:[54,48,46,46],phrase:'opal',foundry:true,forms:[['Chorus',0.998],['Brass',1.19],['Glass',0.749],['Velvet',1.05]],description:'Saws and two moving pulses through one soft filter, then a wide chorus. Made for full chords. Motion widens and speeds up the movement.'},
 {id:'talon',name:'Talon',family:'Wavetable',voice:'Bending wavetable',ink:'#a48bff',home:3,oct:4,gm:87,level:0.353,attack:.002,release:.34,settings:[54,52,40,42],phrase:'helix',foundry:true,forms:[['Pluck',0.999],['Growl',0.833],['Future',0.716],['Sweep',0.742]],description:'Eight drawn waves that bend and move. Motion locks the movement to the beat on Growl and Future. Brightness reaches for the sharper waves.'},
 {id:'reverie',name:'Reverie',family:'Texture',voice:'Living grain cloud',ink:'#8fe8d6',home:4,oct:3,gm:97,level:0.154,attack:.16,release:1.9,settings:[48,46,58,56],phrase:'sirocco',foundry:true,forms:[['Glass',1],['Breath',0.842],['Voices',0.944],['Sparks',0.892]],description:'Hundreds of tiny grains from a sound made here, never in the same order twice. Hold one note and wait. Motion spreads the cloud.'}
];
const silkPages=[silkI,silkII,silkIII,silkIV,silkV];
const silkBank=silkPages.flat();
// forms are an instrument's versions: a name and a loudness trim. The engine and saved
// files choose one by number, and the first is used when nothing is said.
const validForms=forms=>!!forms&&typeof forms==='object'&&!Array.isArray(forms)&&Object.entries(forms).every(([id,n])=>Number.isInteger(n)&&n>=0&&n<(silkBank.find(p=>p.id===id)?.forms?.length??0));
Object.assign(silkPairs,{
 mycelium:['helix',12,.38,0.889],tachyon:['mycelium',-12,.44,0.921],
 helix:['sitara',0,.48,0.87],sitara:['nacre',-12,.52,0.793],
 terrarium:['nacre',0,.50,0.723],
 monolith:['caldera',0,.4,.85],comet:['nacre',0,.4,.88],aurora:['lumen',12,.26,.95],talon:['opal',0,.45,.86],reverie:['halo',0,.45,.86],
 spring:['opal',-12,.4,0.848],sirocco:['moire',0,.49,1.01],pewter:['cedar',0,.53,1.27]
});

// Attack, velocity sensitivity, parallel saturation and paired voice level.
for(const p of silkBank)p.settings.push(50,50,0,50);
// The modeled pianos, in the order the Blood module numbers them. Sessions keep these
// ids, so never rename one. The grands are heavy to play live, the electric ones are not.
const pianoBank=[
 {id:'jazz_grand',name:'Jazz Grand',preset:1,heavy:true,description:'A close, warm grand for a small club. Quick to answer.'},
 {id:'felt_upright',name:'Felt Upright',preset:3,heavy:true,description:'A small upright with felt over its strings. The action is part of the sound.'},
 {id:'modal_grand',name:'Modal Grand',preset:2,heavy:true,description:'A concert grand made from the measured modes of its strings.'},
 {id:'waveguide_grand',name:'Waveguide Grand',preset:2,heavy:true,description:'A concert grand whose strings are traveling waves. Strong in the bass.'},
 {id:'rhodes_mk1',name:'Tine Electric',preset:7,heavy:false,description:'Bells when played softly, bark when struck hard.'},
 {id:'wurlitzer_200',name:'Reed Electric',preset:8,heavy:false,description:'A reed piano with a slow tremolo.'}
];
// The module's controls: [name, unit, lowest, highest, normal].
const pianoKnobs=[['Hammer','',0,1,.5],['Felt','',0,1,0],['Lid','',0,1,1],['Body','',0,1,.5],['Unison','',0,1.2,.5],['Stretch','',0,3,1],['Strings','×',.3,4,1],['Age','',0,1,0],
 ['Action','',0,1,.5],['Sympathy','',0,1.2,.5],['Width','',0,1.5,1],['Room','',0,.85,0],['Drive','',0,1,0],['Tremolo','',0,1,0],['Rate','Hz',.2,14,4.2],['Tuning','Hz',415,466,440]];
// The module's voicings: a name, and the controls each one moves, so a dial shows where it stands.
const pianoPresets=[['Even',{}],['Jazz club',{8:.6,9:.6,11:.13}],['Concert',{9:.65,10:1.05,11:.16}],['Felt, close',{0:.32,1:.78,2:.55,3:.7,4:.62,8:.72,9:.55,10:1.15,11:.16}],
 ['Felt, midnight',{0:.18,1:.96,2:.35,3:.8,4:.68,7:.25,8:.85,9:.6,10:1.25,11:.24}],['Twenty-foot',{0:.48,3:.85,4:.38,5:.14,6:2.6,8:.55,9:.9,10:1.25,11:.28}],
 ['Suitcase',{12:.22,13:.42,14:3.6,10:1.15,11:.14}],['Jazz electric',{0:.42,2:.9,12:.14,13:.2,14:4.4,11:.16}],['Reed vibrato',{12:.28,13:.36,14:5.4,10:.9,11:.12}]];
const pianoRooms=['Dry','Its own room','Maida Vale','St Margaret’s','Guildhall','Heslington'];
// A part's piano: {id, preset, room, mix, gain, touch, knobs:{number: value}}. mix is how much
// room, 0 to 1, or null for the voicing's own. gain is in decibels. touch bends the velocity
// curve: above 1 takes a firmer hand.
const validPiano=r=>{
 const span=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b,whole=(x,n)=>Number.isInteger(x)&&x>=0&&x<n;
 return !!r&&typeof r==='object'&&pianoBank.some(p=>p.id===r.id)&&whole(r.preset,pianoPresets.length)&&whole(r.room,pianoRooms.length)&&(r.mix===null||span(r.mix,0,1))&&
  span(r.gain,-24,12)&&span(r.touch,.25,4)&&!!r.knobs&&typeof r.knobs==='object'&&!Array.isArray(r.knobs)&&
  Object.entries(r.knobs).every(([k,x])=>String(+k)===k&&whole(+k,pianoKnobs.length)&&span(x,pianoKnobs[k][2],pianoKnobs[k][3]))
};
