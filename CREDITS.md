# MIDImancy music credits

The per-file [rights manifest](RIGHTS.md) records the status of every tracked file. Duath Maethor, the recording behind the V4 chorus and the Duath studies, is the project owner's own track.

## The Tide Library

A 40-second arrangement at 105 BPM, made for MIDImancy. The [editable score](Scores/Tide-Library.mjs) contains the notes, sample cues, mix and effects. Steven Casteel selected Duath V3 and Shpongle’s “Ineffable Mysteries” and directed the new age jazz-fusion treatment. Codex arranged and rendered this version.

### Musical sources

- **Duath Maethor, transcription V3** supplies the ascending pickup, E–A–B♭–B motif, portions of the melody, bass movement and closing harmony. The [V3 score and player](spectrum/duath/v3) are preserved here. The project files used for study were `Duath-v3/score.py` and `Duath-v3/Duath-v3.wav` in the neighboring `esper-elfy-whittle-girls` checkout. Duath Maethor is the project owner's own track. The performance was programmed again for this arrangement.
- **Shpongle, Simon Posford and Raja Ram**. [Ineffable Mysteries, track 4 on *Ineffable Mysteries from Shpongleland*](https://shponglemusic.bandcamp.com/album/ineffable-mysteries-from-shpongleland) was the production reference. The study focused on the flute phrasing around 3:37, the fill into a new texture around 5:16 and the moving, vowel-like synth timbre around 7:43 in the supplied Opus file. Neither reference recording is sampled in the mix or included in the project archive.

### Recordings used in the mix

The [Glasshouse source ledger](Samples/Glasshouse/Sources.md) links to the exact source recordings and documents pitch, trimming, edits and collection licenses. The IDs below correspond to the filenames in the [local audition browser](Samples/Glasshouse/Audition.html).

| Contributor or collection | Audio used |
| --- | --- |
| [Ben Burnes, Two Hour Track Challenge Vol. 4 and addendum](https://ben-burnes.gumroad.com/l/2htc_v4) | 01, an E minor 7 edit of 03 *Ripples in the Pond*, and 04–07, including *Bioluminescence*, *It Came From the Sky*, *Seafoam* and *Rhodes Tone* |
| [Meta Open Sound, Nylon Guitar](https://github.com/facebookincubator/Meta-open-sound) | 08–09, fingerstyle open E and fretted A |
| [Versilian Studios, VSCO 2 Community Edition](https://versilian-studios.com/vsco-community/) | 10–19, marimbas, harp, flute, pizzicato bass, conga, tumba, shaker and chimes |
| Ben Burnes, *Books, Paper, Writing (Jan 2021)*, via [Lavender’s CC0 collection](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds) | 02, a reversed edit of 20, plus 20–22, page turn, mechanical pencil click and writing |

The CC0 designations above describe the sample sources. They do not establish a license for the underlying Duath composition or the finished arrangement.

### Synthesis and rendering

MIDImancy’s Opal, Nacre, Halo, Mycelium, Tachyon, Pocket, phoneme synthesizer, Rework and OrbitSpace are used alongside custom drums, bass, splices and pitch envelopes. The vocal fragments are synthesized syllables. The score runs offline with Node.js and FFmpeg, outside the Produce panel.

From the repository root or the extracted project folder, run `node Scores/Tide-Library.mjs` with FFmpeg including libmp3lame on the path. This replaces `renders/The-Tide-Library.wav` and `renders/The-Tide-Library.mp3`. The audio sources must be present in `Samples/Glasshouse/WAV`. The repository includes the 22 Glasshouse WAVs and ignores local renders and reference recordings.

## Procedural acoustics

Andy Farnell’s [Designing Sound](https://mitpress.mit.edu/9780262014410/designing-sound/) and the [MIT Press companion collection](https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/index.html) informed the approach to modeling contact, resonance and environmental motion. The specific studies were [rolling tin can](https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/practical08.html), [bubbles](https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/practical12.html) and [wind](https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/practical18.html). Steven shared the recommendation from [木頭](https://x.com/tmutoo).

The Spring, Sirocco and Pewter models in [tones-keys.js](src/engine/silk/tones-keys.js) and [tones-air.js](src/engine/silk/tones-air.js) were implemented independently for MIDImancy. No Pure Data source, patch files or audio from the collection are included.

## Night Garden

This separate, local study runs Andy Farnell’s [Designing Sound examples](https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/index.html) in [Pure Data 0.55-2](https://github.com/pure-data/pure-data/tree/0.55-2). The reviewed publisher tarball has SHA-256 `cc0ed3ea85ec5e3d54971fda2ff88af447b4e1301ba59985c15455fda2af067a`. No blanket redistribution grant was found in the archive. Keep these reference patches, their audio and the project that embeds it local pending permission to distribute.

The [renderer](spectrum/farnell.py) uses the original signal graphs from INSECTS (cricket1, cicada1, cicada2), BIRDS (bird2 with its abstractions), TECHNIQUE (complexfm) and FIRE (fire_lapping3, fire_hissing3). It routes audio to a file, supplies FM settings and draws two new pitch and amplitude gestures for the bird. The [kit builder](spectrum/farnell-kit.mjs) trims and levels the takes and sequences them with Spring and Sirocco. The browser includes only the general region selector. No Pd patches or recordings are embedded in the HTML.

## Foundry

The Foundry instruments are original designs. The ladder filter in `src/engine/silk/tones-foundry.js` follows the published nonlinear model by Antti Huovilainen (Non-linear digital implementation of the Moog ladder filter, DAFx 2004). No patches, wavetables or recordings from other products are used.

## Duath V3, sampled

Duath Maethor at 105 BPM on real instruments, made for MIDImancy. The [score](Scores/Duath-Sampled.mjs) takes the tune, chords, bass, second voice and groove from the V3 transcription. The broken chords, power chords, doubling, fills and hand percussion are new writing on its harmony. Every instrument except the bass is a pack from [Samples/Packs](Samples/Packs/README.md), whose folders record their authors, sources and licences. The guitars run through the workstation's own distortion pedal and the mix comes from the Boost engine.

Run `node Scores/Duath-Sampled.mjs` with Node, Python 3 and FFmpeg on the path. It writes `renders/Duath-V3-Sampled.wav` and `.mp3`.

## Skylight

A 36-bar arrangement of Duath Maethor at 105 BPM, made for MIDImancy. The [score](Scores/Duath-Skylight.mjs) reads the song from its own transcriptions: the verse and closing chord come from V3, the opening hook, both choruses and the break come from V4. The harmony line, the arpeggio, the fills, the clap and shaker layers and the transitions are new writing. The backing chords are thinned: the bass plays the roots and the keys play the notes above them.

Every pitched part is a Silk instrument. The drums and the mix come from [the Boost engine](src/engine/boost/polish.js), with one channel strip per part. The balance was set by comparing third-octave levels with the owner's original recording. It uses no samples. Run `node Scores/Duath-Skylight.mjs` with Python 3 and FFmpeg on the path. The audio goes to `renders/`, which stays out of Git.

## Blood and blood-sound

The modeled pianos, the instrument and drum catalog, the measured rooms, the render measurements and the voice analysis are WebAssembly modules built with [Blood 0.0.29](https://github.com/anomalyco/blood/releases/tag/v0.0.29) from [blood-sound 0.1.0](https://github.com/anomalyco/blood-sound/tree/003677f8ff1ff4ad05efcfe40b01a74fa529e98f) by Anomaly, under the MIT license. Its [license](LICENSES/blood-sound.txt) and [third-party notices](LICENSES/blood-sound-THIRD-PARTY-NOTICES.md) name the recordings behind its tables and rooms. [blood/README.md](blood/README.md) records the pinned versions and how to rebuild each module.
