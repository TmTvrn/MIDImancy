// The repair panel's own arithmetic: a file's sample rate, the WAV it writes and the level of the rests.
// tests/voice.mjs covers the repair itself.
import assert from 'node:assert/strict';
import {openPage} from './lib/page.mjs';
import {execFileSync} from 'node:child_process';
const {run,ids}=openPage({Float32Array,Uint8Array,ArrayBuffer,DataView}),fileRate=run('fileRate'),monoWave=run('monoWave'),restLevel=run('restLevel');
const tone=Float32Array.from({length:24000},(_,i)=>i<12000?.5*Math.sin(i*.05):.001*Math.sin(i*.05)),bytes=new Uint8Array(monoWave(tone,48000)),make=(type,rate,...args)=>new Uint8Array(execFileSync('ffmpeg',['-v','error','-i','-','-ar',rate,...args,'-f',type,'-'],{input:bytes}));
assert.equal(fileRate(bytes),48000);assert.equal(bytes.length,44+72000);
// 24 bits lose next to nothing.
const pcm=execFileSync('ffmpeg',['-v','error','-i','-','-f','f32le','-'],{input:bytes}),back=new Float32Array(pcm.buffer.slice(pcm.byteOffset,pcm.byteOffset+pcm.length));assert.equal(back.length,tone.length);assert(back.every((x,i)=>Math.abs(x-tone[i])<2e-7));
for(const [type,rate,...args] of [['wav',44100],['wav',96000,'-c:a','pcm_f32le'],['flac',88200],['aiff',22050],['mp3',44100],['mp3',48000],['mp3',22050],['ogg',44100,'-c:a','libvorbis'],['ogg',48000,'-c:a','libopus'],['ipod',32000,'-movflags','frag_keyframe+empty_moov']])assert.equal(fileRate(make(type,rate,...args)),rate,type+' '+rate);
assert.equal(fileRate(new Uint8Array(9000)),null);assert.equal(fileRate(new Uint8Array(9)),null);
assert(Math.abs(restLevel([tone],48000)+63)<1);
assert(!ids.repair.open);console.log('Repair panel passed.');
