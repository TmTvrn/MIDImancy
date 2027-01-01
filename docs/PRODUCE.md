# Produce

Open [MIDImancy.html](../MIDImancy.html#produce) and choose **Produce**. The four-bar starting sketch, *Under the River*, is editable. **Blank** clears the sequence and slice. Closing the panel keeps edits in memory until the page reloads.

In **Arrange**, percussion, melody and harmony can each play an instrument from **Samples** in place of the synth. The project saves its name only, so install the same pack to hear it elsewhere.

The same three lists offer the [rendered instruments](../README.md): a drum kit for percussion, and an acoustic or modeled instrument for melody and harmony. The sequence's own timing, swing, lengths and velocities set the notes. Each is rendered without its room, because the desk has its own inserts and spaces, and again half a second after an edit. The synth plays until the stem is ready. The first use downloads 4.3 MB. The line under the tools says what a kit or an instrument could not play. Those steps stay in the project. **WAV** renders what is missing first and stops with the reason when it cannot. Kick, bass, voice and slice keep their own engines, and steps carry no pedals, bends or articulations.

## The Tide Library

The finished 40-second study uses Duath V3 and Shpongle’s *Ineffable Mysteries*. See the [score](../Scores/Tide-Library.mjs) and [credits](../CREDITS.md). The four-bar sketch in Produce remains independently editable.

## Earlier reference candidate

Use Shpongle’s [Divine Moments of Truth](https://shponglemusic.bandcamp.com/track/divine-moments-of-truth), track six on the [1998 album](https://shponglemusic.bandcamp.com/album/are-you-shpongled), 10:20. The original release matters because the remixes have different arrangements. A [Sputnikmusic review](https://www.sputnikmusic.com/review/11069/Shpongle-Are-You-Shpongled/) calls the track a possible creative peak for the duo. It also won a [fan vote for the album](https://www.reddit.com/r/shpongle/comments/1kpjk96/what_is_your_favorite_track_from_tales_of_the/).

This first pass draws on published descriptions. No Shpongle recording was available locally for transcription. All pitches, timings and settings in the starting sketch are original choices.

| What to investigate | What to measure in the recording | Original experiment in Produce |
| --- | --- | --- |
| The [opening voice and rhythmic backing](https://www.sputnikmusic.com/review/11069/Shpongle-Are-You-Shpongled/) | Mark the onset of each consonant separately from the first stable vowel. Check which one lands on a drum hit. | Five syllables enter on steps 1, 4, 7, 9 and 14. The first pluck enters under the last syllable. |
| [Throat singing, syncopated percussion and dub vocals](https://www.psynews.org/forums/topic/35646-shpongle-are-you-shpongled/) | Count the distance from a dry syllable to its first repeat. Check whether the repeats move between channels or darken. | Throw the end of the voice into a dotted eighth. Let the pluck answer with its own rhythm and throw the end of that phrase too. |
| [Breakdowns and the transition into the next track](https://www.sputnikmusic.com/review/11069/Shpongle-Are-You-Shpongled/) | Identify the last full bass note, the first pickup and the sound that survives the cut. | The last bar drops one kick and shortens the harmony. The last pluck and delay cross into the next vocal entrance. |

### Next pass with the recording

1. In **Resample**, load the original album cut locally. Set **From** to the first clear rhythmic onset. Choose two bars, then **Loop reference**. Adjust BPM until the downbeats align with the waveform grid. If the pulse drifts, shorten the excerpt.
2. Save a separate working project for the transcription. Record the exact start time, bar length, percussive onsets, vocal pitch contour and first repeat. Mark uncertain pitches. Test the feel by muting everything except kick, percussion and voice.
3. Compare the dry performance with the reference at matched playback levels. Keep a copy. Change the melody, bass movement and words while retaining the timing relationship that made the original phrase work. Compare again before expanding the piece.

## Editing

Click a cell to add or remove a hit. Shift-click to inspect a hit without changing it. **Vel** is MIDI velocity. **Length** is in sixteenths. Click a lane name to mute it. **Copy bar** and **Paste** include notes, timing and sends. Shortening the loop hides later bars and preserves their data.

- **Arrange** picks two Silk instruments. The harmony row plays a root, a fifth and a configurable upper interval. Use **Use current Silk settings** after editing a sound in Synths. Swing, seeded timing variation and the final-bar push leave kick and bass locked. **Step ms** shifts the whole column. Each offset is limited to 45% of a step.
- **Kick & bass** displays a model beat at the current kick pitch. Phase 50 aligns the bass with the kick tail. **Fill bar** replaces the current kick and bass rows with one kick and three bass sixteenths per beat.
- **Voice** accepts simple English or slash-prefixed syllables. Try `/m oo n / l aa iy t`. **Fit notes** spaces syllables across the available steps. Edit the pitches and lengths, then **Voice solo** to check pronunciation. Every hit advances one syllable. The phrase starts over on the next loop.
- **Resample** can loop a local reference or capture up to 30 seconds as a stereo slice. **Hear slice** auditions the edited region with inserts. **Print with inserts** bakes the result into a new slice and keeps the inserts active. Use **Undo sample edit** to recover the previous one. Trigger the slice on its row. MIDI 60 plays the untransposed slice. The selected region controls its duration. Extreme stretches may produce audible chorusing.
- **Inserts** processes the upper mix and sample together. Click modules to reorder the multiband drive, stereo phaser, comb and frequency shifter. Zero bypasses an effect. Kick and bass stay dry.
- **Space** mixes a short room, long hall and filtered stereo delay. **Send** and **Throw** interpolate across steps. Throw feeds the echo independently of the normal send.

The voice uses a periodic source, noise, three moving formants and a consonant filter. See the [Csound formant synthesis overview](https://flossmanual.csound.com/sound-synthesis/subtractive-synthesis) for the underlying idea. The implementation runs locally without a model, sample bank or speech service. The spelling rules are approximate. Use these phonemes for direct control.

| Family | Accepted phones |
| --- | --- |
| Vowels | aa ae ah eh er ih iy oh oo uh ax |
| Resonants | m n ng r l y w |
| Noise and stops | s z sh zh f v th dh h p b t d k g ch j |

**Save** downloads a Produce JSON containing the grid, settings and current slice as stereo 16-bit PCM. Only the captured slice goes in the project. Keep the source recording separately. The MIDI editor’s session file is independent. **WAV** exports the unmuted mix at 48 kHz, 24-bit stereo with a three-second tail. To create a vocal stem, mute every other lane before exporting.

## Checks

Run `python3 build.py` after editing sources, then run the following from the repository root.

```sh
node tests/pocket.mjs
node tests/rework.mjs
node tests/production-space.mjs
node tests/produce.mjs
node tests/panel.mjs
node tests/session.mjs
```

## Eight regions on the Slice row

Shift-click a Slice step to inspect it without toggling it. Choose **Region** to play the whole In–Out selection or one of eight equal pieces. For example, region 3 of an eight-second selection plays seconds 2 through 3 relative to In. MIDI 60 keeps the original pitch. Reverse and Stretch work within that piece. Copy bar and Save retain the choices. Older projects default to Whole. **Hear slice** and **Print with inserts** still process the whole selection.

### Night Garden · local Pure Data study

Open **Produce → Open** and select `renders/Farnell/Night-Garden.json`. The project embeds a 6.4-second stereo sample with eight 800 ms slots. Mute the other rows to hear the cuts alone. Region numbers follow this order.

| Region | Sound | Try |
| --- | --- | --- |
| 1 | Cricket | Pitch two replies a fifth apart |
| 2 | Cicada | Use a quiet offbeat accent |
| 3 | Cicada chorus | Slow the pulse with Stretch |
| 4–5 | Bird and Fledgling | Change MIDI to move the calls down an octave |
| 6 | Alloy | Play the FM strike below C3 |
| 7 | Embers | Use as a short low percussion hit |
| 8 | Steam | Reverse for a pickup |

Rebuild from the [publisher archive](https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/examples.tar.gz) saved as `references/Farnell/examples.tar.gz`. Requires Python 3, FFmpeg, Node and Pure Data. The script verifies the archive digest and reads only the selected patches and supporting abstractions. It writes local audio and project files under `renders/Farnell/`. Run from the repository root.

```sh
python3 build.py
python3 spectrum/farnell.py
node spectrum/farnell-kit.mjs
```

If Pd is outside PATH, pass its absolute path with `--pd`. The local Mac build uses `--pd "$PWD/references/Farnell/pd"`. The patch archive, local Pd executable and generated project stay outside Git. See [credits](../CREDITS.md#night-garden) before sharing material.
