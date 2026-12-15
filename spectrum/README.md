# Spectrum • from recording to editable MIDI

MIDImancy started with Duath Maethor. The original question was whether we could recover a performance from a mixed recording, identify individual notes visually, then hear where our transcription disagreed with the player. The browser editor grew out of that work.

## Try a recording

Run from the repository root with Python 3.10+ and FFmpeg. No Python packages are required. Put recordings under the ignored `references/` directory or pass their existing local paths.

```sh
python3 spectrum/trace.py references/input.wav --start 0 --length 5 --out renders/study
```

Open `renders/study/Pitch-map.svg`. Each teal dot is a frequency peak converted to a fractional MIDI pitch. Look for a continuous ridge and companions an octave or a twelfth above it. Compare repeated phrases. A loud overtone, a delayed copy or a second player can all masquerade as a new attack. Follow one voice per pass. Use `--range 60 90` to magnify a lead or `--range 28 60` for the low end.

Save your interpretation as `renders/study/lead.txt`. Each row gives onset in seconds **from the start of the excerpt**, MIDI note, end in seconds and an optional asterisk for review. These illustrative notes show the syntax.

```text
0.12 64 0.38
0.43 69 0.82 *
0.84 71 1.20
```

```sh
python3 spectrum/trace.py references/input.wav --start 0 --length 5 --bpm 105 --notes renders/study/lead.txt --out renders/study
```

- `Pitch-map.svg` overlays the proposed notes. Amber means a manual flag or no matching peak.
- `notes.csv` lists absolute recording times and average pitch offsets. Velocity comes from the strongest matching frame. Neither measure is a confidence score.
- `Lead.mid` keeps the timing of your proposals at 480 ticks per quarter. BPM maps time to ticks and does not quantize the line. It records each note's time in the recording. Import it through **Files** in MIDImancy: notes flagged here show a dashed amber edge in the lead editor, with the reason and source time in the note line. Approving a note clears its flag.
- `Review.wav` plays the source, a simple pitched reconstruction and the two together. It contains the input recording. Keep it local.
- `peaks.json` stores peaks at 20 ms intervals from overlapping 1,450-sample windows at 12 kHz, zero-padded to a 4,096-point FFT.

Use separate output directories for different takes. The tool overwrites same-name outputs. First-pass analysis writes just the map and peaks. Use short excerpts up to 60 seconds. The note list is a human or visual interpretation, especially for pitch bends and polyphony.

Trace more voices by giving each its own note file. Repeat `--notes`, or name the parts with `--part NAME=FILE`.

```sh
python3 spectrum/trace.py references/input.wav --length 5 --part Lead=renders/study/lead.txt --part Bass=renders/study/bass.txt --out renders/study
```

With two or more parts the tool writes `Parts.mid` instead of `Lead.mid`: one named track and channel per part. Every note carries its time in the recording, and notes flagged for review carry the reason, so MIDImancy shows them with a dashed amber edge after import. `notes.csv` gains a `part` column. Where the matched peaks sit more than 15 cents from a proposed note, the MIDI follows them with a few pitch bends at a ±2 semitone range. Bends measure the strongest nearby peak, so check them against the map.

## Where the original studies live

These Python sources were preserved from the local Duath work in the neighboring esper-elfy-whittle-girls checkout. No other checkout is needed now.

1. [Sketch](duath/sketch/sketch.py) reconstructs the first arrangement with oscillators, envelopes and separate stems.
2. [V2](duath/v2/README.txt) pairs the [spectrum analyzer](duath/v2/spectrum.py) with a [candidate score](duath/v2/score.py). The fit checks up to 13 partials per candidate. Rendering uses those measurements. The comparison script measures spectral resemblance, so a strong score alone cannot establish note accuracy. Fitting requires a local copy of the original recording.
3. [V3](duath/v3/README.txt) separates the musical decisions from the spectral fit. The score exports a piano reduction and a percussion-inclusive MIDI. The additive piano player lets us hear the transcription independently of the original sound.
4. V4 became the seven-part chorus in [MIDImancy](../README.md). The subsequent test on Shpongle’s *Ineffable Mysteries* used the same V2 analyzer on 03:37.240–03:41.980. It yielded 34 proposed lead notes, 11 marked for review. The recording, note list and comparison stay local.

Rebuild the original MIDI and V3 audio in an ignored folder with these commands.

```sh
mkdir -p renders/duath
cd renders/duath
python3 ../../spectrum/duath/v2/midi.py
python3 ../../spectrum/duath/v3/score.py
python3 ../../spectrum/duath/v3/play.py
```

Run `python3 tests/spectrum.py` from the repository root to compare all three MIDI outputs against their original hashes and test the trace on a generated 440 Hz tone.
