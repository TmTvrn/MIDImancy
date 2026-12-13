Duath Maethor | MIDI transcription, pass 3
105 BPM, 4/4, 480 ticks per quarter. Start all tracks at zero.

Piano.mid and Piano.wav contain only pitched notes.
Duath-v3.mid and Duath-v3.wav add percussion on General MIDI channel 10.
Melody.wav is the aligned melody stem. Its first note is the pickup run at 7.86s.
Melody-excerpt.wav skips the initial silence.
V2-piano.wav is the older MIDI played on the same synthesized piano for comparison.
It is not the older spectral reconstruction.

The music is a waveform-based transcription with approximate
inner voices, voicings and drums. The velocities are interpretive. The final
chord rings beyond the reference, for a total preview length of 31.65 seconds.
No sampled recording or original spectral envelopes are in the playback.

To edit the score, run python3 score.py after changing the note list.
Running python3 play.py in this folder rebuilds Piano.wav, Duath-v3.wav and
Melody.wav from the generated MIDI using Python's standard library. It reads
only the MIDI format emitted by score.py. Use a DAW for general MIDI editing.
The piano timbre is a custom additive synth and will vary in other players.
