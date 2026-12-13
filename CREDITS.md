# MIDImancy music credits

## The Tide Library

A 40-second arrangement at 105 BPM, made for MIDImancy. The [editable score](Scores/Tide-Library.mjs) contains the notes, sample cues, mix and effects. Steven Casteel selected Duath V3 and Shpongle’s “Ineffable Mysteries” and directed the new age jazz-fusion treatment. Codex arranged and rendered this version.

### Musical sources

- **Duath Maethor, transcription V3** supplies the ascending pickup, E–A–B♭–B motif, portions of the melody, bass movement and closing harmony. The [V3 score and player](spectrum/duath/v3/) are preserved here. The project files used for study were `Duath-v3/score.py` and `Duath-v3/Duath-v3.wav` in the neighboring `esper-elfy-whittle-girls` checkout. The original composer credit was not established from those files. The performance was programmed again for this arrangement.
- **Shpongle, Simon Posford and Raja Ram**. [Ineffable Mysteries, track 4 on *Ineffable Mysteries from Shpongleland*](https://shponglemusic.bandcamp.com/album/ineffable-mysteries-from-shpongleland) was the production reference. The study focused on the flute phrasing around 3:37, the fill into a new texture around 5:16 and the moving, vowel-like synth timbre around 7:43 in the supplied Opus file. Neither reference recording is sampled in the mix or included in the project archive.

### Recordings used in the mix

The [Glasshouse source ledger](Samples/Glasshouse/Sources.md) links to the exact source recordings and documents pitch, trimming, edits and collection licenses. The IDs below correspond to the filenames in the [local audition browser](Samples/Glasshouse/Audition.html).

| Contributor or collection | Audio used |
| --- | --- |
| [Ben Burnes, Two Hour Track Challenge Vol. 4 and addendum](https://ben-burnes.gumroad.com/l/2htc_v4) | 01, an E minor 7 edit of 03 *Ripples in the Pond*, and 04–07, including *Bioluminescence*, *It Came From the Sky*, *Seafoam* and *Rhodes Tone* |
| [Meta Open Sound, Nylon Guitar](https://github.com/facebookincubator/Meta-open-sound) | 08–09, fingerstyle open E and fretted A |
| [Versilian Studios, VSCO 2 Community Edition](https://versilian-studios.com/vsco-community/) | 10–19, marimbas, harp, flute, pizzicato bass, conga, tumba, shaker and chimes |
| Books Paper Writing via [Lavender’s CC0 collection](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds) | 02, a reversed edit of 20, plus 20–22, page turn, mechanical pencil click and writing |

The CC0 designations above describe the sample sources. They do not establish a license for the underlying Duath composition or the finished arrangement.

### Synthesis and rendering

MIDImancy’s Opal, Nacre, Halo, Mycelium, Tachyon, Pocket, phoneme synthesizer, Rework and OrbitSpace are used alongside custom drums, bass, splices and pitch envelopes. The vocal fragments are synthesized syllables. The score runs offline with Node.js and FFmpeg, outside the Produce panel.

From the repository root or the extracted project folder, run `node Scores/Tide-Library.mjs` with FFmpeg including libmp3lame on the path. This replaces `renders/The-Tide-Library.wav` and `renders/The-Tide-Library.mp3`. The audio sources must be present in `Samples/Glasshouse/WAV`. The repository includes the 22 Glasshouse WAVs and ignores local renders and reference recordings.
