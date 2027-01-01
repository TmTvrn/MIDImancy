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

## Which listener to trust

Three things in this project can hear notes. [`compare.mjs`](compare.mjs) scores them on material whose notes we know: parts rendered by our engine, and a singer and speaker made from harmonics and formants.

```sh
node spectrum/compare.mjs             # every case, about three minutes
node spectrum/compare.mjs glide       # the cases whose name contains a word
node spectrum/compare.mjs --file references/hum.wav    # set the listeners against each other on your recording
```

- **Voice** is the Blood module in [`blood/voice/`](../blood/voice). It follows one pitch at a time and gives each note a bend, a confidence and a reason when it is doubtful.
- **Model** is the note model the page already uses. It hears chords.
- **trace.py** proposes nothing. It says whether a note you propose has a peak within half a key.

A note is right when its key matches and it starts within 50 ms. The table leaves out notes a listener marked doubtful.

| Case | Voice precision / recall | Model precision / recall |
| --- | --- | --- |
| Plain tune, engine lead | 92% / 80% | 100% / 100% |
| Plain tune, staccato with echoes | 100% / 93% | 93% / 87% |
| V4 lead | 78% / 66% | 97% / 100% |
| V4 reply | 36% / 24% | 94% / 100% |
| V4 pad, chords | 0% / 0% | 87% / 90% |
| V4 mix, lead wanted | 0% / 0% | 25% / 91% |
| Sung, steady | 100% / 100% | 100% / 100% |
| Sung, ±60 cent vibrato and scoops | 100% / 100% | 36% / 80% |
| Sung, 120 ms slides between notes | 50% / 47% | 19% / 20% |
| Sung, noise 20 dB below | 100% / 100% | 59% / 87% |
| Sung, noise 6 dB below | 100% / 93% | 50% / 100% |

Typical starts were within 11 ms for voice and 5 ms for the model, except 29 ms for the model on vibrato. Voice took about 0.2 to 0.9 s for 8 to 13 s of sound in Node, the model 2.5 to 5.7 s. Speech analysis slows down on long takes: 1.2 s for half a minute of sound, 8 s for two minutes and 35 s for four, so give it a passage at a time.

**Pitch.** On the sung cases the voice line sat within 4 cents of the truth, and within 11 cents for nine tenths of the time at the noisiest. It made no octave slips there and heard nothing in rests. At 6 dB of noise it missed 6% of the sounding time. An octave glide was followed to under a cent. Taking trace.py's lowest strong peak instead was 0 to 12 cents off, but slipped an octave in up to 7% of sung frames, 29% of the glide and 25% of speech.

**Where each one fails**

- Voice hears two ringing notes as one low note. Echo and release in our own lead and reply are enough to cause it, and chords or a mix defeat it completely. It marked 33 of 39 wrong pad notes as doubtful, but only 5 of 11 in the V4 lead.
- Slides into a note make both listeners start it early or on the wrong key. The bend stays right when the note does not. A long slide becomes a stair of keys, marked “part of a slide”.
- The model splits vibrato and breathy notes into extra notes, and in a mix it cannot say which note is the lead.
- trace.py found a peak for every true note, but also for 54 of 63 wrong voice notes in the mix and for 12 of 12 in the slides. A peak rules a note out. It does not prove one.

So the model suits our instruments and anything with chords, and voice suits singing, humming and bends. Where both agreed on a single line, 70 ms allowed, 12 of 12, 12 of 12, 15 of 15, 13 of 13 and 14 of 14 notes were true in five cases, and 23 of 24 in the V4 lead. Agreement was weaker on slides (8 of 13) and the V4 reply (4 of 5), and meant nothing in the mix (0 of 2). [`compare-notes.js`](../src/page/listen/compare-notes.js) lists agreements, disagreements and gaps with their times.

**In the editor.** Second opinion puts this to work: the model makes the draft, voice hears the same recording, and [`opinion.js`](../src/page/listen/opinion.js) turns their differences into proposals. Notes voice doubts itself propose nothing. [`second.mjs`](second.mjs) scores it on random tunes.

```sh
node spectrum/second.mjs        # tunes 1 to 3 and the V4 parts, about three minutes
node spectrum/second.mjs 7 8    # the tunes below, which played no part in choosing the limits
```

| Tunes 7 and 8 | Parts | Wrong draft notes pointed at | Right notes touched | Proposals that helped | Agreed notes that are right |
| --- | --- | --- | --- | --- | --- |
| Sung plainly, with vibrato or in noise | 6 | 64 of 64 | 0 of 73 | 71 of 71 | 73 of 73 |
| Engine parts, and singing with 100 ms slides | 10 | 15 of 36 | 28 of 116 | 19 of 48 | 73 of 89 |

Accepting everything raised F1 from 0.47–0.92 to 1.00 on the six sung parts and lowered it on six of the other ten, once from 0.86 to 0.40. So **Accept all** is offered only where voice was sure of nine notes in ten, half the notes agree, and few notes ring over the next one. Those limits put every part of both tunes on the right side. An engine keys part had slipped through before the last of them was added. Chords and mixes are refused outright. Slides are less certain: plainly sung tunes without any got up to five each. They are never part of Accept all.

Its prosody and beat are not used. Syllables and words propose no notes, and the page's own beat finder was better.

**Beat.** Three drum grooves at 72, 105, 128 and 170 BPM. The page's beat finder named the tempo in 9 of 12 and twice the tempo in the other three, all at 72. Voice named 6, was half or double in 2, found none in 3 of the busy or fast ones, and was wrong once, 96 for 72, without doubting it. Voice heard 63 to 77% of hits in grooves with hi-hats, against 78 to 100% for the page. Keep the page's finder. The voice beat is for knocks and beatboxing.

**Speech.** Voice found all 10 syllables of a made-up sentence within 50 ms, clean and with noise 12 dB below, and told the question from the statement. Words started within 29 ms. In the question it heard 7 syllables for 6, which moved the words by about 0.23 s. It marks the text doubtful whenever the two counts differ. Words are spread over syllables. It does not recognize them.

**Not covered.** No human voice with known notes was available, so real singing and speech are unscored, and so is the second opinion on them. Three separated stems of unknown origin were only set against each other: voice and model agreed on 46 notes of a vocal and 45 of a bass, and on 40 of a guitar that plays chords. Separating several parts from one recording is experimental. Nothing here does it, and a note list from a mix needs a listener for every note.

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
