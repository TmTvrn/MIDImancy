Duath Maethor | second waveform study
Duath-v2.wav is the full mono mix. The eight WAV stems start together at zero.
Duath-v2.mid contains five pitched parts at 105 BPM. The MIDI file is a
simplified transcription. Some pitches overlap across parts, and the synth
uses measured dynamics that may mute or accent particular notes.

From this folder run python3 render.py to rebuild the WAV files with Python 3.
dynamics.json holds fitted harmonic amplitudes and frequencies, no audio samples.
To edit pitches in score.py and refit, first decode the original with
ffmpeg -i "duath maethor snippet.mp3" -ar 12000 -ac 2 -f s16le reference.raw
then run python3 fit.py reference.raw followed by python3 render.py and python3 midi.py.
The fit only reconstructs pitch components supported by the reference.
compare.py accepts three 12 kHz mono signed 16-bit little-endian raw files
in order (reference, first mix, second mix). It averages cosine similarity
of semitone-band magnitudes from roughly 47 Hz to 3 kHz at sixteenth-note
midpoints. This measures spectral resemblance on the same recording used
for fitting. It is not a percentage of notes correctly transcribed.
