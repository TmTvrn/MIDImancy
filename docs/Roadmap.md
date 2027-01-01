# MIDImancy roadmap

## Spectrum and transcription

The [Duath studies and Spectrum tool](../spectrum/README.md) are the foundation. `spectrum/trace.py` preserves the recording, plots spectral peaks, checks a hand-picked monophonic note list into `notes.csv` (with source offsets and review flags), exports `Lead.mid` and renders a side-by-side comparison WAV. Next, import those review flags and source offsets directly into the editor, then support multiple independent parts and pitch bends.

## Current prototype

The standalone HTML app plays the V4 chorus and supports eleven lead cartridges, track monitoring, note editing, locks, MIDI export and JSON handoff. It imports eight bars of fixed-tempo 4/4 MIDI with selectable lead and backing assignments. Version 1 sessions preserve the original, draft, approved notes, cartridge, mixer, Silk bank and automation. Handoff previews check revisions and show timing, pitch and automation changes. The offline suite verifies all 518 V4 notes through MIDI export and reimport. The separate [Produce workspace](PRODUCE.md) adds local audio slicing with eight per-step regions, a seven-lane sequencer, phoneme singing, kick and bass phase alignment, reorderable inserts and stereo sends. Outside the browser bundle, the [Glasshouse CC0 shelf](../Samples/Glasshouse/Sources.md) and editable [The Tide Library score](../Scores/Tide-Library.mjs) provide verified reference audio and an offline arrangement.

## Completed in the combined workstation

- [x] Keep the MIDI file picker, track assignments, eight-bar excerpt, tempo, automation pause, locks, undo and revision checks alongside the title theme and synth panel.
- [x] Add Flight, the two-minute edit of The Thirteenth Room, with synthesized wildlife and optional Silk backing. Keep the earlier five-minute score in the source archive.
- [x] Ship [Silk 01 through 05](SILK.md) (Originals, Resonance, Astral, Acoustics and Foundry) with 28 instruments, a playable keyboard, paired layers, eight controls per instrument, twelve bank files, retired-voice migration and 24-bit WAV export.
- [x] Add the [Produce workspace](PRODUCE.md) with a seven-lane sequencer, kick/bass alignment, phoneme singing, stereo sample slicing with eight per-step regions, reorderable inserts, stereo sends and standalone JSON/WAV export.
- [x] Preserve the Duath V2/V3 studies, ship the portable [Spectrum transcription tool](../spectrum/README.md) and verify the [Glasshouse CC0 sample shelf](../Samples/Glasshouse/Sources.md) checksums in CI.
- [x] Save the entire bank in session v1, restore older sessions with stock backing and reject inconsistent instrument assignments before changing the open project.
- [x] Match all 28 Silk instruments within 0.3 LU of −20 LUFS on the shared comparison phrase (verified in CI). Check the Resonance, Astral and Acoustics ensembles at 48 kHz over one V4 loop each with zero voice stealing.
- [x] Rebuild all 23 Silk instruments on a stereo block engine with unison, stereo filters and a longer shared hall, shimmer and chorus. Every instrument keeps its factory knob positions and its loudness in the mix, so saved sessions and banks load unchanged. The sounds still need a listening verdict from the owner.
- [x] Add the Foundry instruments (four versions each), the drum designer and the character box. The Skylight set loads the versions that measured clearest against each other. Next, the owner checks that set by ear.
- [x] Give seven older instruments versions on the same keys: other bodies for Pewter, pluck positions and palm muting, mist and pool drops, ceramic and metal bells, and closed pipes. Next, the owner checks them by ear.
- [x] Check tuning, procedural acoustics, shared rotary motion and held-note control changes offline at 44.1, 48 and 96 kHz.
- [x] Add installable [sample packs](../Samples/Packs/README.md), sampled instruments on any part and on three Produce lanes, FLAC import, choke groups and the guitar pedal. Next, the owner checks each pack by ear.
- [x] Turn recordings into an editable draft on the device, with tempo, first beat and marks on doubtful notes. Next, separate stems before listening, and find the hats hidden under other drums.
- [x] Bring in [Blood](BLOOD.md): six live pianos, 68 rendered instruments, nine drum kits, seven rooms, a renderer with measurements, a second opinion on recordings and vocal repair. Next, the owner checks them by ear and on an M2 MacBook Air.

## Next three milestones

1. MIDI and Spectrum round trip. Import Spectrum `notes.csv` review flags and source offsets into the editor so transcribed notes stay distinct from proposed variations. Verify file controls, cartridge changes and playback in desktop and mobile browsers. Extend MIDI interchange to tempo maps, pedal and expressive controllers, and preserve track identities through remapping. Add a parent-linked revision history with seeds, plus exact envelope comparisons when envelopes are editable. Keep automated writes disabled until reviewed.
2. Sound and Produce polish. Verify Silk, Produce, headphone balance and sustained layers on phones and desktops. Profile 32-voice playback under load (especially Moon Pool and Acoustics) and compare exported vs. live mixes in mono, checking quiet attacks and transitions. Bring the remaining legacy cartridges and drum kit into shared patch controls, and test note-specific expression on imported tracks.
3. More from samples. Add loops to sustained instruments that lack them, a second velocity layer where a pack has one, and a tin whistle if a free or newly recorded one turns up. No Kontakt dependency.

## Sound shelf • targets, not measured downloads
| Pack | Target | Audition first |
| --- | --- | --- |
| Core | 0 MB of samples | Synths only. No raw audio in browser runtime. |
| Tavern winds | 35 MB | One alto recorder with sustain and short attacks, one small ocarina |
| Tavern strings | 30 MB | Folk harp and free community Strumstick |
| Keys | 50 MB | Choose one of Kawai or Steinway B by blind comparison with YDP. Keep YDP external |
| Acoustic kit | 65 MB | One purpose-mixed stereo perspective from Virtuosity, with expressive snare, closed/open hats and cymbal tails |
| Chamber colors | 40 MB | Selected pizzicato and mallet attacks. Defer ensemble sustains |
The optional set targets 220 MB combined. If a target harms playability, ship fewer instruments or a larger opt-in file. Keep the full Virtuosity kit separate. At 48 kHz, 16-bit stereo PCM costs 192 kB per second. A 20-zone instrument with two layers and five seconds per sample costs 38.4 MB before lossless compression. Load only the current patch and stream long tails. Measure storage and peak memory independently.

Acceptance test: render a rising velocity sweep, a repeated note at constant velocity, legato notes, long sustain under pedal and sudden release, exposed cymbal decay and a full mix at matched loudness. Inspect edits and DC offsets. A fade can remove a click but cannot restore a missing decay. Compare dry, solo and bypassed at matched level. Avoid the Big Rusty set until the source files pass the tail test. Prioritize full tails, then velocity, then round robins, then extra microphone positions.

## Sources and release policy
- [Glasshouse](../Samples/Glasshouse/Sources.md) adds Meta Open Sound nylon guitar, Ben Burnes electric piano and water textures, paper foley and Versilian instruments. Compare the Meta piano and steel guitar alongside the earlier candidates before extending the shelf. The standalone HTML build embeds no Glasshouse recordings.
- Versilian Community Sample Library, CC0. https://versilian-studios.com/vcsl/ and https://github.com/sgossner/VCSL . The inventory includes SATB recorders, two ocarinas, Strumstick, folk harp, Kawai and Steinway. The separate commercial Recorder and Strumstick products are outside the plan.
- Virtuosity Drums https://versilian-studios.com/virtuosity-drums/ and VSCO community original WAVs https://versilian-studios.com/vsco-community/ are optional CC0 sources. Verify the exact revision, provenance, mapping license and checksums at import. Third-party mashups can have different terms.
- FreePats https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html lists YDP Grand Piano under CC BY 3.0. Preserve attribution, source, license and modification notice. Upright Piano KW is a separate CC0 alternative.
- Yukinisuzume https://yukinisuzume.seesaa.net/article/111511992.html offers shamisen and koto. Link only. https://yukinisuzume.seesaa.net/article/37455059.html permits commercial compositions and specifies conditional redistribution. Begin with low monitor gain.
- Proposed CC0 for wholly controlled original work. Keep a per-file rights manifest. No blanket dedication of externally supplied content. CC0 does not grant patents or trademarks. https://wiki.creativecommons.org/CC0_FAQ
- Optional independent desktop host with the MIT VST3 SDK and retained notices. https://github.com/steinbergmedia/vst3sdk . Defer until importing MIDI and freezing tracks work. Licensing is still under review.

## Agent handoff
A short skill can teach listening tests, note IDs, protected ranges, expressive intent and the JSON contract. A later local MCP adapter can offer read-only inspection, proposals against a revision, isolated render previews and explicit commit or undo. Keep agent requests out of the real-time thread. Give the human priority on touched knobs. Show what moved, when and why. No arbitrary code execution in proposals.
Prompt for musicianship: find the one note, transient or rest doing the most work. Shape the attack, space, reply and tail around it. Keep the low end centered. Introduce tiny phrase-specific bends, changing note lengths, alternate articulation and a single automation throw on a meaningful rest. Compare at matched loudness and explain what to listen for. Preserve approved notes and silence. Avoid equally random humanization everywhere.

## Backlog, not extra engines
- Wave and modulation: vector crossfades, step-sequenced waves, phase distortion, FM, pulse and noise. Original 1980s-style glass keys, chorused analog brass, digital attack with a slow pad, polymetric shimmer textures and lush evolving soundscapes. No copied patches or commercial ROMs.
- Effects: slices and stutters, moving formants, harmonized voices, tempo gates, tape drift, resonant delays, later physical modeling and spectral resynthesis.
- Style cards are independent data for harmony, groove, orchestration and dynamics. Explore new age ambient, psybient, psytrance, liquid DnB, folktronica, darkwave, chopped samples, vaporwave, melodic dubstep, future bass, drift phonk, outrun, hyperpop, future funk, math rock, math pop, J-pop, anime opening, shimmer pop, Merseybeat, acid rock, psychedelic pop / neo-psychedelia and Canadian post-hardcore. Keep only a few hand-auditioned cards visible at once. Afterburn is its own arrangement, not a mashup of this backlog.
