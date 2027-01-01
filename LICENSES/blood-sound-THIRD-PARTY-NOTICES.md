# Third-Party Notices and Data Provenance

`blood-sound` itself is licensed under the MIT License (see `LICENSE`).

## Summary of Embedded Audio Data

**Zero raw PCM note samples are shipped in `pkg/sounds`.** All acoustic instrument tables under
`pkg/sounds/phys/data/`, `pkg/sounds/synth/data/`, and `pkg/sounds/synth/harmonic_tables.blood`
store strictly fitted parametric numbers
(frequencies, modal decays, partial levels, relative phases, bandwidth-enhancement coefficients,
noise-band envelopes, and pickup curves) extracted offline from the openly licensed recordings
listed below.

The only embedded acoustic filter or impulse-response data in `pkg/sounds` are:

1. One 2-layer, 512-tap (10.7 ms at 48 kHz) minimum-phase Harmon stem-out mute transfer FIR pair in
   `pkg/sounds/synth/data/horn_harmon.blood`.
2. Four short, direct-stripped measured stereo room and chamber impulse responses (0.60 to 1.60 s
   at 48 kHz, packed as 128-frame block-floating-point `i16` stereo) in `pkg/sounds/dsp/data/ir_*.blood`.

Zero WAV or other standalone audio files are bundled anywhere in this repository. The 13-slot
foley kit used by `examples/runner.blood` and the `examples/scores/` demos is synthesized
deterministically at runtime by `KitBank.procedural()` (`pkg/sounds/score/rack.blood`) from the
procedural foley engines in `pkg/sounds/phys/foley/`.

## 1. Recordings Used to Fit Parametric Instrument Tables

All tables were fitted from `train`-split recordings only; none of the source recordings are
redistributed in this repository.

| Instrument / Table | File(s) | Source & Attribution | License |
| --- | --- | --- | --- |
| Concert grand (`ModalGrand`, `WaveguideGrand`) | `pkg/sounds/phys/data/concert_{low,high}.blood`, `loops.blood` | [Salamander Grand Piano V3](https://github.com/sfzinstruments/SalamanderGrandPiano) by Alexander Holm; reduced to modal and string-loop loss tables | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Jazz grand (`JazzGrand`) | `pkg/sounds/phys/data/jazz_grand_{0..4}.blood`, `pkg/sounds/phys/piano/jazz_{table,action}.blood` | [University of Iowa Electronic Music Studios](https://theremin.music.uiowa.edu/MISpiano.html) (Lawrence Fritts), MIS Steinway B; parametric touch-law and action calibration also draws on [Salamander Grand Piano V3](https://github.com/sfzinstruments/SalamanderGrandPiano) by Alexander Holm | Unrestricted (UIowa MIS); [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) (Salamander) |
| Studio grand (`PianoBook.steinway`) | `pkg/sounds/phys/data/studio_grand_{low,high}.blood` | [University of Iowa Electronic Music Studios](https://theremin.music.uiowa.edu/MISpiano.html) (Lawrence Fritts), MIS Steinway B | Unrestricted |
| Felt upright (`FeltUpright`) | `pkg/sounds/phys/data/upright_{low,high}.blood` | [Upright Piano KW](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html#UprightKW), FreePats | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `RhodesMk1` | `pkg/sounds/phys/data/electric_rhodes.blood` | [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d) by Jeff Learman; reduced to tine and pickup parameters | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `Wurlitzer200` | `pkg/sounds/phys/data/electric_wurli.blood` | [Wurlitzer EP200](https://github.com/sfzinstruments/GregSullivan.E-Pianos) by Greg Sullivan (SFZ/FLAC packaging by kinwie); reduced to reed and pickup parameters | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Trumpet | `pkg/sounds/synth/data/horn_trumpet.blood` | [University of Iowa MIS Bb Trumpet](https://theremin.music.uiowa.edu/MISBbtrumpet.html) (pre-2012 mono, non-vibrato, pp/mf/ff), Electronic Music Studios, Lawrence Fritts. Brass breath (`HT2_TPT_BREATH`) and valve click (`HT2_TPT_CLICK`): [Karoryfer War Tuba](https://github.com/sfzinstruments/karoryfer.war-tuba), Karoryfer Lecolds / Drogomir Smolken, performed by Jakub Lewicki | Unrestricted (UIowa MIS); [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (War Tuba) |
| Muted trumpet + 2-layer Harmon mute FIR | `pkg/sounds/synth/data/horn_harmon.blood` | [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) trumpet sustain and Harmon stem-out mute (Versilian Studios, Sam Hebert; dedicated 10-row train-only Harmon-muted v4 table `HT4_HRM_ROWS` plus both 512-tap minimum-phase FIR layers retained via `h4_model_mute_ir_pair`, fitted from VSCO 2 CE). Brass breath (`HT4_HRM_BREATH`) and valve click: [Karoryfer War Tuba](https://github.com/sfzinstruments/karoryfer.war-tuba), as above | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Tenor sax | `pkg/sounds/synth/data/horn_tenor.blood` | [VCSL](https://github.com/sgossner/VCSL) BrettTenor Non-Vibrato and Vibrato, Versilian Studios; [MTG Solo Saxophones](https://github.com/sfzinstruments/MTG.SoloSax) (tenor, plus key clicks and breaths), Music Technology Group, Universitat Pompeu Fabra; SFZ/FLAC packaging by kinwie | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (VCSL); [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (MTG) |
| Alto sax | `pkg/sounds/synth/data/horn_alto.blood` | [Karoryfer Weresax](https://github.com/sfzinstruments/karoryfer.weresax) (condenser mic), Karoryfer Samples; [University of Iowa MIS Eb Alto Sax](https://theremin.music.uiowa.edu/MIS.html) (pre-2012 `mf`, Lawrence Fritts); [TinySOL v6.0](https://zenodo.org/records/3685367) (DOI: `10.5281/zenodo.3685367`, `ASax` `mf`, Cella et al. 2020). Key clicks and breaths: MTG Solo Saxophones, as above | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (Weresax); Unrestricted (UIowa MIS); [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (TinySOL, MTG) |
| French horn | `pkg/sounds/synth/data/horn_french_horn.blood` | [TinySOL v6.0](https://zenodo.org/records/3685367) (DOI: `10.5281/zenodo.3685367`), Carmine-Emanuele Cella, Daniele Ghisi, Vincent Lostanlen, Fabien Lévy, Joshua Fineberg, and Yan Maresz (2020), derived from IRCAM Studio On Line (`Hn` `ord` pp/mf/ff, `train` split). Brass breath (`LBD_FH_BREATH`) and valve click (`LBD_FH_CLICK`): [Karoryfer War Tuba](https://github.com/sfzinstruments/karoryfer.war-tuba) (`mono_cnd`, `train` split), Karoryfer Lecolds / Drogomir Smolken, performed by Jakub Lewicki | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (TinySOL); [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (War Tuba) |
| Tenor trombone | `pkg/sounds/synth/data/horn_trombone.blood` | [TinySOL v6.0](https://zenodo.org/records/3685367) (DOI: `10.5281/zenodo.3685367`), Cella et al. (2020), as above (`Tbn` `ord` pp/mf/ff, `train` split). Brass breath (`LBD_TB_BREATH`) and unused stored click envelope (`LBD_TB_CLICK`): [Karoryfer War Tuba](https://github.com/sfzinstruments/karoryfer.war-tuba) (`mono_cnd`, `train` split), as above (resonant valve-click modes zeroed and click noise muted at runtime for slide trombone) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (TinySOL); [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (War Tuba) |
| Bass tuba | `pkg/sounds/synth/data/horn_tuba.blood` | [TinySOL v6.0](https://zenodo.org/records/3685367) (DOI: `10.5281/zenodo.3685367`), Cella et al. (2020), as above (`BTb` `ord` pp/mf/ff, `train` split); [Karoryfer War Tuba](https://github.com/sfzinstruments/karoryfer.war-tuba) (`mono_cnd` sustain `v=0.75` layer, plus breath `LBD_TU_BREATH` and valve click `LBD_TU_CLICK`, `train` split), Karoryfer Lecolds / Drogomir Smolken, performed by Jakub Lewicki | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (TinySOL); [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (War Tuba) |
| Baritone sax | `pkg/sounds/synth/data/horn_bari_sax.blood` | [MTG Solo Saxophones](https://github.com/sfzinstruments/MTG.SoloSax) (baritone sax `sustain_{p,m,f}`, plus `train`-split breath `LBD_BS_BREATH` and key click `LBD_BS_CLICK`), Music Technology Group, Universitat Pompeu Fabra; SFZ/FLAC packaging by kinwie | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Harmonic brass envelopes (trumpet, trombone, horn, tuba, Harmon) | `pkg/sounds/synth/data/harmonic_brass.blood` | [University of Iowa MIS](https://theremin.music.uiowa.edu/MIS.html) (trumpet, trombone, French horn, tuba) and [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (Harmon-muted trumpet) | Unrestricted (UIowa MIS); [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (VSCO 2 CE) |
| Harmonic tenor sax envelope (`HT_TENOR`) | `pkg/sounds/synth/harmonic_tables.blood` | [MTG Solo Saxophones](https://github.com/sfzinstruments/MTG.SoloSax) ([Freesound](https://freesound.org/people/MTG/)), Music Technology Group, Universitat Pompeu Fabra; SFZ/FLAC packaging by kinwie | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Harmonic sax envelopes (`scream_sax`, baritone sax) | `pkg/sounds/synth/data/harmonic_sax.blood` | [Weresax](https://github.com/sfzinstruments/karoryfer.weresax) and [Bear Sax](https://github.com/sfzinstruments/karoryfer.bear-sax), Karoryfer Samples | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Harmonic bowed cello (`HarmonicModel.Cello`) | `pkg/sounds/synth/data/harmonic_strings.blood` | [Karoryfer x bigcat Cello](https://github.com/sfzinstruments/karoryfer-bigcat.cello), Karoryfer Samples and bigcat instruments | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Solo violin (`solo_violin`, `chamber_strings`) | `pkg/sounds/synth/data/bw_violin.blood` | [TinySOL v6.0](https://zenodo.org/records/3685367) (DOI: `10.5281/zenodo.3685367`), Carmine-Emanuele Cella, Daniele Ghisi, Vincent Lostanlen, Fabien Lévy, Joshua Fineberg, and Yan Maresz (2020), derived from IRCAM Studio On Line; `Vn` `train` split | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Viola (`viola`, `chamber_strings`) | `pkg/sounds/synth/data/bw_viola.blood` | [TinySOL v6.0](https://zenodo.org/records/3685367) (DOI: `10.5281/zenodo.3685367`), Cella et al. (2020), as above; `Va` `train` split | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Bowed cello (`bowed_cello`, `chamber_strings`) | `pkg/sounds/synth/data/bw_cello.blood` | [TinySOL v6.0](https://zenodo.org/records/3685367) (DOI: `10.5281/zenodo.3685367`), Cella et al. (2020), as above; `Vc` `train` split | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Concert harp, folk harp, harpsichord, psaltery | `pkg/sounds/synth/data/struck_{concert_harp,folk_harp,harpsichord,psaltery}.blood` | [Versilian Community Sample Library (VCSL)](https://github.com/sgossner/VCSL) (Concert Harp `KSHarp`, Folk Harp `EWHarp`, Flemish Harpsichord, Plucked Psaltery; `train` splits), Versilian Studios and VCSL contributors | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Pizzicato strings | `pkg/sounds/synth/data/struck_pizzicato.blood` | [Karoryfer x bigcat Cello](https://github.com/sfzinstruments/karoryfer-bigcat.cello) (Karoryfer Lecolds and bigcat instruments; performed by Kamila Borowiak; pizzicato C2–C4 plus C5 / MIDI 72) and [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) Solo Violin (Versilian Studios; pizzicato E4–A6); `train` splits | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Upright bass (4-string + 40-mode body) | `pkg/sounds/synth/data/upright_bass.blood`, `upright_bass_body.blood`, `struck_upright.blood` | [D. Smolken 1958 Rubner Double Bass](https://github.com/sfzinstruments/dsmolken.double-bass) (pizzicato notes and body-slap/thump/finger/mute/slap noises); [UIowa MIS Double Bass](https://theremin.music.uiowa.edu/MIS.html) (2012 stereo pizzicato, Lawrence Fritts); [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) Solo Contrabass Pizzicato (Versilian Studios) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (Smolken, VSCO 2 CE); Unrestricted (UIowa MIS) |
| Electric bass | `pkg/sounds/synth/data/struck_bass.blood` | [Karoryfer Pastabass](https://github.com/sfzinstruments/karoryfer.pastabass) (D. Smolken), flat-wound direct signal | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Archtop guitar | `pkg/sounds/synth/data/struck_archtop.blood` | [Karoryfer Shinyguitar](https://github.com/sfzinstruments/karoryfer.shinyguitar) (D. Smolken), magnetic pickup signal | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Steel-string acoustic guitar | `pkg/sounds/synth/data/struck_acoustic.blood` | [Meta Open Sound - Meta Steel Guitar v1.0.1](https://github.com/facebookincubator/Meta-open-sound/releases/tag/meta-steel-guitar-v1.0.1), Meta Creative Audio | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Nylon-string classical guitar | `pkg/sounds/synth/data/struck_nylon.blood` | [Meta Open Sound - Meta Nylon Guitar v1.0.1](https://github.com/facebookincubator/Meta-open-sound/releases/tag/meta-nylon-guitar-v1.0.1), Meta Creative Audio | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Acoustic mandolin | `pkg/sounds/synth/data/struck_mandolin.blood` | [ferrosintesis mandolin-src](https://github.com/0x4D44/ferrosintesis/blob/3a928e5af71259a9aaa672280f3867e039bb15c3/crates/ferrosintesis-samples-mandolin/PROVENANCE.md) (owner-recorded; path-local `LICENSE-CC0` at commit `3a928e5`) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Vibraphone | `pkg/sounds/synth/data/struck_vibraphone.blood` | [University of Iowa MIS](https://theremin.music.uiowa.edu/MIS.html) | Unrestricted |
| Marimba (17 anchors) | `pkg/sounds/synth/data/struck_marimba.blood` | [University of Iowa MIS - Marimba (2012)](https://theremin.music.uiowa.edu/MIS-Pitches-2012/MISMarimba2012.html) (Lawrence Fritts, anechoic stereo yarn, rubber, and cord mallets) | Unrestricted |
| Celesta | `pkg/sounds/synth/data/struck_celesta.blood` | [Neil Bickford, *A Sampled Celesta* (2020)](https://gitlab.com/Nbickford/a-sampled-celesta) (via [copyist-celesta](https://github.com/Digital-Defiance/copyist-celesta) whole-tone subset) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Glockenspiel, xylophone, hand chimes | `pkg/sounds/synth/data/struck_{glockenspiel,xylophone,hand_chimes}.blood` | [Versilian Community Sample Library (VCSL)](https://github.com/sgossner/VCSL) (Versilian Studios and VCSL contributors) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Tubular bells, timpani | `pkg/sounds/synth/data/struck_{tubular_bells,timpani}.blood` | [Versilian Community Sample Library (VCSL)](https://github.com/sgossner/VCSL); [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (Versilian Studios) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Kalimba, composed felt grand; decay of the rubbed and brushed bodies | `pkg/sounds/synth/data/struck_{kalimba,grand}.blood`, `pkg/sounds/synth/friction.blood`, `pkg/sounds/synth/exciter/{rub,wire}.blood` | [Versilian Community Sample Library (VCSL)](https://github.com/sgossner/VCSL) (Tanzanian kalimba; close-mic Steinway B; decay of the rubbed and brushed bodies) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Jazz drums & cymbals | `pkg/sounds/synth/data/drum_hits_jazz{,_shells,_cym}.blood` | [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums) (Virtuosity Musical Instruments, Boston, MA; drummer Austin McMahon; Versilian Studios / SFZ community); brushed ride from [Karoryfer Swirly Drums](https://github.com/sfzinstruments/karoryfer.swirly-drums) (Karoryfer Samples) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Jazz wire brushes (snare, crash, hi-hat, toms) | `pkg/sounds/synth/data/drum_hits_jazz_brush{,_cym}.blood` | [Karoryfer Swirly Drums](https://github.com/sfzinstruments/karoryfer.swirly-drums), Karoryfer Samples (dry samples only) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Orchestral & folk percussion | `pkg/sounds/synth/data/drum_hits_{orch,folk}.blood` | [Versilian Community Sample Library (VCSL)](https://github.com/sgossner/VCSL) (concert bass drum, rope-tension snare, triangles, gong, anvil, finger cymbals, bell tree, mark trees, sleigh bells, ratchet, frame drum, darbuka, conga, bongos, tambourine, woodblock, claves, small shaker); [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (concert bass drum v1/v6 layers, Versilian Studios) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Concert flute, oboe, clarinet, bassoon | `pkg/sounds/synth/data/ww_{flute,oboe,clarinet,bassoon}.blood` | [TinySOL v6.0](https://zenodo.org/records/3685367) (DOI: `10.5281/zenodo.3685367`), Carmine-Emanuele Cella, Daniele Ghisi, Vincent Lostanlen, Fabien Lévy, Joshua Fineberg, and Yan Maresz (2020), *TinySOL: an audio dataset of isolated musical notes* (derived from IRCAM Studio On Line); `Fl`, `Ob`, `ClBb`, `Bn` `train` splits | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Piccolo | `pkg/sounds/synth/data/ww_piccolo.blood` | [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) Piccolo sustain, Versilian Studios | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Ocarina, recorder, harmonica | `pkg/sounds/synth/data/ww_{ocarina,recorder,harmonica}.blood` | [Versilian Community Sample Library (VCSL)](https://github.com/sgossner/VCSL) (Ocarina Typical & Small, Baroque Bass/Tenor/Alto/Soprano Recorder, Harmonica Hohner Special 20 C), Versilian Studios and VCSL contributors | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Accordion | `pkg/sounds/synth/data/rd_accordion.blood` | [TinySOL v6.0](https://zenodo.org/records/3685367) (DOI: `10.5281/zenodo.3685367`), Cella et al. (2020), as above; `Acc` canonical (`-N-`) `train` split | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Barrel organ & pipe organ | `pkg/sounds/synth/data/rd_{renaissance_organ,pipe_organ}.blood` | [Versilian Community Sample Library (VCSL)](https://github.com/sgossner/VCSL) (Renaissance Organ 8'/4'/Full; Pipe Organ quiet/loud manual and quiet 8'/loud 16' pedal), Versilian Studios and VCSL contributors | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Studio, stage & hand percussion | `pkg/sounds/synth/data/drum_hits_{studio,stage,hand}.blood` | [Unruly Drums](https://github.com/sfzinstruments/karoryfer.unruly-drums), [Big Rusty Drums](https://github.com/sfzinstruments/karoryfer.big-rusty-drums), [Swirly Drums](https://github.com/sfzinstruments/karoryfer.swirly-drums), and [The Frankensnare](https://github.com/sfzinstruments/karoryfer.frankensnare) (Karoryfer Samples); [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

Note: `MechKeyboard`, `WhooshSynth`, and `TactileSynth` (`pkg/sounds/phys/foley/`) store only compact scalar synthesis parameter presets (36 to 48 floats each, zero PCM or embedded data tables).

## 2. Embedded Measured Room and Chamber Impulse Responses

All four IRs are DC-removed, high-pass filtered at 30 Hz, stripped of their direct arrival with a
short `sin^2` fade-in, trimmed with a `cos^2` tail fade to exact `0.0`, and stored as 128-frame
block-floating-point `i16` stereo at 48 kHz.

| `MeasuredIr` ID | File | Space & Processing | Source & Attribution | License |
| --- | --- | --- | --- | --- |
| `maida_vale_5` | `pkg/sounds/dsp/data/ir_maida_vale_5.blood` | BBC Maida Vale Studio MV5 Live Room (0.60 s, AS1 `PA-01 -> PA-7B N`, 4.19 m, 16-ch TOA ACN/SN3D decoded to XY-90 cardioid) | [BBC Maida Vale Impulse Response Dataset](https://zenodo.org/records/10020866) (Zenodo 10020866); Kearney, G., Daffern, H., Cairns, P., Hunt, A., Lee, B., Cooper, J., Tsagkarakis, P., Rudzki, T. and Johnston, D. (2022), *Measuring the Acoustical Properties of the BBC Maida Vale Recording Studios for Virtual Reality*, Acoustics 4(3), 783–799, MDPI; University of York & BBC R&D | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `st_margarets` | `pkg/sounds/dsp/data/ir_st_margarets.blood` | St. Margaret's Church (NCEM), York (1.56 s, pos 3, native stereo Rode NT1 room pair, resampled from 44.1 kHz to 48 kHz) | [OpenAIR](https://webfiles.york.ac.uk/OPENAIR/IRs/) (www.openairlib.net), AudioLab, University of York; measurement by Jack Hallybone (`page_id=702`) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `guildhall` | `pkg/sounds/dsp/data/ir_guildhall.blood` | York Guildhall Council Chamber (1.08 s, `s1r1`, FuMa B-format decoded to XY-90 cardioid, resampled from 96 kHz to 48 kHz) | [OpenAIR](https://webfiles.york.ac.uk/OPENAIR/IRs/) (www.openairlib.net), AudioLab, University of York (`page_id=790`) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `heslington` | `pkg/sounds/dsp/data/ir_heslington.blood` | Heslington Church, York (1.60 s, VAA Group 2 impulse `003`, FuMa B-format decoded to XY-90 cardioid, resampled from 96 kHz to 48 kHz) | [OpenAIR](https://webfiles.york.ac.uk/OPENAIR/IRs/) (www.openairlib.net), AudioLab, University of York; measurement by Marc Ciufo Green, Michael Lovedee-Turner, and Yuchen Gong (`page_id=508`) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

## 3. Bundled Web Fonts (`studio/web/fonts/`)

### OpenMono (`openmono-cond-500.woff2`, `openmono-kinky-400.woff2`, `openmono-kinky-400i.woff2`)

Subsets of OpenMono (built on Iosevka by Renzhi Li / Belleve Invis):

- Copyright (c) 2015-2026, Renzhi Li (aka. Belleve Invis, belleve@typeof.net)
- Copyright (c) 2025, Ahmed Hatem (https://github.com/ahatem)
- Copyright (c) 2026, Anomaly
- License: [SIL Open Font License, Version 1.1](https://openfontlicense.org)

## 4. SIL Open Font License 1.1 (Applies to `studio/web/fonts/*.woff2`)

```text
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this License and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```
