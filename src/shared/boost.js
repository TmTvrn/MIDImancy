// The parts Boost mixes and the drum versions it offers. The engine and the page share
// this list with bank.js. A drum row is [version, punch, body, click, tail].
const mixLanes=['lead','keys','bass','reply','pad','pluck','drums'];
const kitForms={kick:['Studio','Deep','Tight','Dusty'],snare:['Studio','Crack','Gate','Snap'],clap:['Studio','Wide','Tight','Hall'],hats:['Studio','Crisp','Soft','Digital']};
// A pedal row is [circuit, drive, tone, level, cabinet].
const pedalForms=['Off','Overdrive','Distortion','Fuzz'],pedalRow=()=>[0,50,50,50,1];
const kitFamilies=Object.keys(kitForms),kitRow=(version=0)=>[version,50,50,50,50];
const kitDefault=()=>Object.fromEntries(kitFamilies.map(f=>[f,kitRow()]));
