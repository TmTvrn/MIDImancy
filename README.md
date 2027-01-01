# MIDImancy

A browser music workstation by **Technomancy Tavern**. Play a seven-part synth arrangement, audition eleven lead cartridges and edit individual notes in every part against the original performance. The app fits in one HTML file and runs locally without an account, sample packs or a build step.

**[Play MIDImancy in your browser](https://tmtvrn.github.io/MIDImancy/)** · [Download MIDImancy.html](https://raw.githubusercontent.com/TmTvrn/MIDImancy/main/MIDImancy.html) · [Hear the four cartridges](Studio/Cartridge-tour.mp3) · [Roadmap](docs/Roadmap.md)

![MIDImancy with the cartridge picker open and a proposed melody overlaid on the piano roll](Studio/Workstation.png)

## Start with a recording

MIDImancy began with the Duath Maethor waveform study. [Spectrum](spectrum/README.md) preserves the original Python work and takes a recording through a visual pitch map, an editable note list, MIDI export and an audible comparison.

| Area | Start here |
| --- | --- |
| Trace a performance | [Spectrum guide](spectrum/README.md) · [Original Duath V3 score](spectrum/duath/v3/score.py) |
| Play and edit | [Standalone workstation](MIDImancy.html) · [Silk instruments](docs/SILK.md) · [Production tools](docs/PRODUCE.md) · [Blood instruments](docs/BLOOD.md) |
| Explore sounds | [Glasshouse audition page](Samples/Glasshouse/Audition.html) · [Music credits](CREDITS.md) |
| Build and plan | [Design principles](DESIGN.md) · [Roadmap](docs/Roadmap.md) · [Tests](#tests) |

## Play your first loop

Open [the live workstation](https://tmtvrn.github.io/MIDImancy/) or save **MIDImancy.html** and open it in a recent desktop browser. Press **Play** to hear the Duath Maethor V4 chorus at 105 BPM in E minor. If the browser blocks AudioWorklet on local files, run this from the repository directory and open [the local app](http://127.0.0.1:8174/MIDImancy.html).

```sh
python3 -m http.server 8174 --bind 127.0.0.1
```

## Produce

[Music credits and sources](CREDITS.md) · [The Tide Library score](Scores/Tide-Library.mjs) · [Skylight score](Scores/Duath-Skylight.mjs) · [Sampled Duath V3 score](Scores/Duath-Sampled.mjs) · [Glasshouse sample ledger](Samples/Glasshouse/Sources.md)

Choose **Produce** for the [production workspace and first reference study](docs/PRODUCE.md). Edit up to eight bars of kick, bass, percussion, Silk melody and harmony, synthetic vocals and stereo samples. Save Produce projects separately from MIDI sessions. They have no recovery copy, so the browser asks before you leave with unsaved changes.

## Boost

Choose **Boost** for the mix engine. It is on by default and has five switches you can flip while the song plays:

| Switch | What it does |
| --- | --- |
| Carve | Gives each part its own frequency range and dips the backing while the lead plays |
| Pump | Sidechain: each kick pushes the other parts down for a moment |
| Punch | Layered synthesized drums, compression and saturation |
| Wide | Stereo width and a shared room, with the bass kept in the centre |
| Master | Glue compression, tone and a limiter at release loudness |

The same panel holds a ready-made set and two sound tools:

- **Load the Skylight set** puts the clearest Foundry versions and matching drums on the song in one press. **Restore V4** in Synths undoes it.
- **Drum designer** has four versions each of the kick, snare, clap and hats, with dials for punch, body, click and tail.
- **Character** adds bite, tape wobble, vinyl dust and stutter to one part or the whole mix. At zero it changes nothing.

**Pedal**, next to Character, puts a guitar pedal on one part, synth or sampled. Choose Overdrive, Distortion or Fuzz, then set Drive, Tone and Level. **Cabinet** adds a closed guitar speaker. A noise gate closes between notes. Like the rest of this panel, it works with Boost on.

With Boost off, the sound is exactly the plain mix. That mix is also about 4 dB quieter. Turn on **Match loudness** to compare them fairly. It measures both mixes, turns the louder one down while the panel is open and never touches exports or saved sessions.

## Instruments and title music

**Synths** opens the [Silk instrument panel](docs/SILK.md). Choose Originals, Resonance, Astral, Acoustics or Foundry to reach all 28 Silk instruments. Twelve of them have up to four versions each. Try Acoustics for water drops, singing wind and a steel pan. Press **The Listening Tree** for the 40-second Astral showcase. Load an ensemble to assign six parts. Save session stores the project and sounds together. Save bank exports only the sound settings and assignments. Twelve [bank files](Banks) are included.

**Title theme** opens Flight with chapter controls, wildlife and an optional Silk backing. The player has its own transport and leaves the MIDI draft intact. The [original score](Scores/Thirteenth-Room.mjs) preserves the longer composition.

## Samples

**Instruments** holds sounds that are computed. Six pianos play live on any melodic part. Another 68 instruments and nine drum kits are rendered in the background: strings, guitars, winds, brass, organs, mallets and more. The first one downloads 4.3 MB. **Whole band** gives every part an instrument at once, and **As it was before** takes it back. The synth plays a part until its render is ready, and again after each edit. Renders follow the tempo map, pedals, expression and bends. Set an articulation for the whole part in the panel, or for one note in the note editor. The panel lists whatever an instrument cannot play, and those notes and controllers stay in the project. A WAV export renders what is missing first, and stops with the reason if it cannot.

**Samples** holds instruments made of recordings. The page itself includes none, so it stays small. Install a pack from the list, or import your own.

**Sample packs** are kept in [Samples/Packs](Samples/Packs/README.md), 1 to 21 MB each. All are CC0.

| Pack | What it is |
| --- | --- |
| Electric Guitar, and Palm-muted | Clean direct guitar, made for the pedal |
| Upright Piano | A Kawai upright in a living room |
| Nylon Guitar | Close classical guitar |
| Folk Harp | Small lever harp |
| Soprano Recorder | The nearest free match to a tin whistle |
| Ocarina, Kalimba, Hang, Choir Pad | Airy and ambient colours. The hang is safest in D minor |
| Studio Kit | Acoustic drums with choking hats |
| World Percussion, and Hand Drums | Frame drum, darbuka, congas, shakers, bells, chimes and ocean drum. Hand Drums puts them on normal drum keys |

Each button shows its download size and licence. A pack is checked against its checksums, stored in this browser and then works offline.

**Play on** gives the selected instrument to a part: Lead, Keys, Bass, Reply, Pad, Pluck or Drums. Press the part again to return to its synth. **Level** sets its volume. Sampled parts go through the same mix, Boost and exports as the synths. The session saves which instrument each part uses, not the recordings. If one is missing on another device, the synth plays until you install it.

**Import files** takes an .sfz file with its WAV or FLAC files, an .sf2 SoundFont, or loose WAV or FLAC files named by their root note. Files stay in this browser and nothing is uploaded. Each instrument shows its zones, installed size, download size, measured memory, source and license, and plays only after a source and license are filled in. Audition it from the on-screen keys and see which zone each note used. **Uninstall** deletes its files and frees its memory. The import report lists every SFZ opcode or SF2 generator the sampler does not apply. Files are limited to 64 MB each and 256 MB per instrument, and free browser storage is checked before each import.

The sampler plays key and velocity ranges, root and tuning, gain, pan, offsets, loops, an amplitude envelope, round robins, choke groups and a two-pole low-pass filter.

## Render files

**Render** makes audio files of the take you hear and measures them. Choose the mix, the stems, the room or all three, at 44.1 or 48 kHz. **Once, with its tail** plays the song and lets it die away. **Seamless loop** is one exact pass, with the end of the pass before it still ringing at the start. Each file shows its loudness, range, true peak, samples over full scale, loop seam, possible clicks and a picture. Download one file, or everything in a zip with `report.json`.

- Every file starts at the same sample and is equally long, so stems line up in any program.
- **Mix** is what Play gives, with Mute, Solo, Boost and the room. It is a 24-bit WAV.
- **Stems** are the parts as they enter the mixer: with their level, automation and the synth's own effects, and without Boost, its pedals or the room. They are 32-bit float, so nothing is cut off. A muted part is left out.
- **Room** is what the room gives back, and nothing else.

The stems and the room add up to the sum inside the mixer. With Boost off, the mix is 0.92·tanh of that sum. With Boost on, its stages shape each part and the whole, so no sum of files gives the mix. A song that needs more sampled voices than the engine has loses some quiet tails in the mix, and the stems keep them.

**Room** places the song in one of seven rooms. Raise a part to send it there. The room is rendered from the dry parts, plays along with the song, and is made again half a second after an edit. Mute and Solo take a part's share of the room with it. **Listen to** switches between both, the dry parts and the room alone. It changes only what you hear now. The session saves the room and its sends. Rooms need a connection the first time. Until one arrives, the song plays dry and the panel says so.

### From the command line

An agent or a script can do the same without a browser. It needs Node.js 22 and no packages.

```sh
node tools/render.mjs song.midimancy.json --out renders/song --stems --room --rate 44100
```

It writes `mix.wav`, `stems/`, `room.wav`, a `.png` sheet beside each and `report.json`. `--form loop`, `--lead 1` and `--tail 12` match the choices in the panel. It runs the script inside `MIDImancy.html`, so after a change in `src/` run `python3 build.py` first. The same session, options, revision and Node.js version give the same bytes.

To use it in a review loop, save a session, render it, and read `report.json`. `files[].notes` says in plain words what needs a look, and an empty list means nothing was found. The numbers beside it are the full measurements. `input`, `git`, `page` and `modules` identify what made the files, and `git.changed` is true when tracked files differ from the revision. `sum.residualPeakDb` says how closely the stems add up. Listen before you decide: the report can find a click, not a dull chorus.

Rendering into the same folder again replaces the files of the earlier render and leaves any others alone. The command stops and writes nothing when something is missing. It installs the sample packs of this repository by itself. Instruments you imported into a browser stay there, so only that browser can render them.

## Turn a recording into notes

**Files** also opens recordings: WAV, MP3, FLAC and whatever else your browser can decode. Choose one file for each instrument, up to six and one of drums, each up to eight minutes. MIDImancy finds the notes, tempo and first beat on your device and nothing is uploaded. An 18-second file takes about six seconds.

Check **Tempo** and **Bar 1 starts at**, then choose the lead and the first bar as for MIDI. Slow or fast songs can read as half or double tempo, so type the right one if needed. **Leave out likely echoes and overtones** drops repeats of a louder note and harmonics that sit on one. Turn it off to keep them, marked for review. **Snap to sixteenths** tidies the timing.

After you load the draft, each part shows its recording as a green trace behind the notes. **Recording** plays the recordings in place of the synths at the same playhead, so you can switch back and forth. Mute and Solo work on both. The recordings stay in memory until you close the page or open something else, and sessions do not store them.

How well it hears depends on the recording. On eight bars of our own V4, where every note is known, separated lead, reply and pluck parts scored 0.90 to 0.96 (F1), keys and bass about 0.8 to 0.9. The soft pad was mostly missed, and the full mix reached only about 0.4. So separate a song into stems first. File and track names such as vocals, bass, piano or guitar choose the part, and you can change each one before loading. Name the drum file with “drums” to have it read as kick, snare, toms and hats: on V4 it found every kick and 35 of 38 snares, but only half the hats, because a hat that lands with a snare or kick is hidden.

Listen cannot pull instruments apart. One recording of a whole band is an experiment: all its notes land on one part, and you have to check each one.

**Second opinion** checks a part against its recording with another listener, which follows one sung, hummed or played line. It runs when you press it, takes a second or two, and **Cancel** stops it. Differences appear as dashed mint frames over the notes, and nothing changes until you say so.

- **Recording**, **Draft** and **Proposal** play that place alone at one level, once or looped. The line beside them gives the time in the recording, how sure the listener was, and why it differs. The four arrows adjust the proposal.
- **Accept** and **Reject** settle one proposal. **Accept all** appears only for a part that sounds like a single voice and that the listener followed surely. On made-up singing that mended drafts in which up to two notes in three were wrong. On our own instruments more than half of the changes were wrong, so there it asks you to go one by one.
- **Approve the agreed** locks the notes both listeners heard. Approved notes are never changed. Undo takes back any step, and Original still plays the first draft.
- A slide into a note becomes a pitch bend if the part has a Silk sound, the slide is two semitones or less and no other note sounds there. Otherwise it stays in the proposal. Our synths play the start of a bend and let it settle. MIDI export carries the whole curve.
- It refuses parts with chords and drums. Sessions and the AI handoff keep the open proposals, but not the recording.

**Repair a vocal**, under Files, cleans one voice and lets you compare before and after at the same place and loudness. It reads your file again at its own sample rate, shows what was taken out, and saves a separate WAV with one channel. Your file stays as it is. It takes up to 5:33 at 48 kHz at once, or 2:05 on a device with 4 GB of memory or less.

Both use a 167 KB module that sits beside the page. A downloaded page fetches it from the published site on first use, so they need a connection once. Your recording never leaves the device.

The model is [Basic Pitch](https://github.com/spotify/basic-pitch) by Spotify, under the [Apache License 2.0](LICENSES/Basic-Pitch.txt). The [Spectrum](spectrum/README.md) tools remain the way to check doubtful notes against the sound.

## Bring in a song

1. Choose **Files** and select a .mid or .midi file. Pick a lead track and the first bar of an eight-bar excerpt. The editor expands its pitch range to fit the melody.
2. Check the backing assignments. The first five other melodic parts and first drum part are selected by default. Choose a different track for any slot or choose **Silent**. Unselected parts stay in the original file.
3. Save any current work, then choose **Replace current session**. Press **Play**. The arrangement retains the source bar numbers. Click a two-bar region to see its notes, and a part's name to choose which part you edit. **Suggest riff** is specific to the V4 demo.
4. Use **Save session** to keep both takes, approvals, the installed cartridge, Silk bank and routing, mixer, manual holds and all six automation lanes. Reopen the .midimancy.json file through **Files**. Playback starts paused at the first bar. Unsaved edits are also copied to this browser as you work, and the page offers them back the next time it opens. The copy never leaves the browser and goes once you save, so a session file is still the one to keep. Undo history, temporary cartridge previews and unsaved text fields are excluded. Older read-only JSON snapshots lack the source notes required to reopen.
5. **Export MIDI** writes the draft at 480 ticks per quarter as format 1: a conductor track with the tempo map and 4/4, then one track per part with its source track name, program, pedal, modulation, expression and bends. A clip imported from a format 0 file exports as format 0. Use a session for the full editing state. **Select V4 demo** followed by **Replace current session** returns to the original example.

The importer accepts Standard MIDI formats 0 and 1 with tick-based timing and skips unknown chunks. The eight bars must be in 4/4. Bar numbers follow meters elsewhere in the file. Tempo changes from 20 to 400 BPM inside the excerpt are kept and played. Track/channel pairs are separate parts. Channel 10 is percussion. Each part keeps its source track name, program, sustain pedal, modulation, expression and pitch bends. The import panel counts everything else, such as SysEx, aftertouch and other controllers, and drops it. Bends act as an attack scoop on Silk voices; a bend that starts mid-note is kept for export but not heard. Notes crossing either boundary are trimmed and timings are rounded to the nearest 480-PPQ tick. Short excerpts loop with trailing silence. Separate overlapping copies of a pitch on the same channel before importing. Limits are 8 MiB, 256 tracks, 100,000 notes per file, and 4,096 notes, 1,024 tempo changes and 16,384 controller events per selection.

## Swap the lead

<img src="Studio/Cartridge-swap.gif" alt="Prism Lead ejects, revealing four cartridges. Starbell slides into the socket." width="270" align="right">

Click **Release** under the cartridge. Pick a card to try its sound on the next lead notes during playback. When paused, **Preview** plays the first bar of the visible phrase. **Insert** keeps the instrument. **Back** or Escape in the bay restores the previous one.

| Instrument | Synthesis | First dial |
| --- | --- | --- |
| Prism Lead | Seven detuned saws | Detune |
| Glass | Wavetable | Shape |
| Starbell | FM chime | Index |
| Bitwave | Arcade pulse | Width |

Drag dials vertically to take control. Hold Shift for fine adjustments or double-click to resume automation. Click the MIDImancy logo to change the panel finish.

<br clear="right">

Six Silk instruments also fit in the cartridge tray. Choose Ember, Opal, Copper, Cedar, Mistral or Tachyon. Scroll the tray to reach the additional sounds.

## Correct notes in any part

Click a part's name in the arrangement, or pick it at the top left of the note editor. The rows fit the notes of that part. The drum part shows drum names instead of piano keys. **Original** and **Draft**, **Approve**, **Revert** and 64 steps of **Undo** cover every part, and edited notes turn violet in the editor and the arrangement.

| To | With the mouse or a finger | Key, while a note is selected |
| --- | --- | --- |
| Choose a note | Click it | Alt+← and Alt+→, Home, End |
| Move it | Drag it, or use the arrow buttons | ← → ↑ ↓ |
| Change its length | Drag its right edge | Shift+← and Shift+→ |
| Change its velocity | Drag up or down in the Vel lane | Shift+↑ and Shift+↓ |
| Shift it an octave | **8va ↑** and **8va ↓** | O and L |
| Add a note | Double-click the grid, or **Add** | N |
| Delete it | **Delete** | Delete or Backspace |
| Move it to another part | **Move to…** | |
| Approve it | **Approve** | A |
| Go to the next flagged note | **Next flag** | F |

The menu beside the arrow buttons sets the step for moves and lengths. **Add** puts a note after the chosen one at the same pitch. A deleted note stays as a dashed outline. Choose it and press **Revert** to bring it back, however long ago it was deleted. One part can't hold two overlapping notes of the same pitch, so an edit that would cause that is refused with a message.

Notes that [Spectrum](spectrum/README.md) was unsure about have a dashed amber frame, in every part of `Parts.mid`. **Next flag** goes through them part by part and shows the reason and the time in the recording. **Approve** settles a flag, and so does deleting the note.

## Review a variation

1. Click two bars in the arrangement, then choose **Suggest riff** to try a built-in variation.
2. Switch between **Original** and **Draft**. Dashed outlines show old positions and violet notes show changes. **Chords** reveals the keyboard part behind the notes.
3. Drag a note or use the arrows. **Approve** protects it from every edit. **Undo** steps back through edits. Changed notes also show violet and thicker in the arrangement.

**Space** plays and pauses, and **Ctrl+Z** or **⌘Z** undoes. Press **Tab** once after the page opens for a link straight to the notes.

**AI handoff** works by copy and paste. Choose a task, copy the prompt into your preferred chat and paste the reply. A code block or a sentence around the JSON is fine. Select **Preview changes** to inspect each pitch and tick change or the previous and proposed automation points. **Apply to draft** rechecks the revision and all edits together. An invalid or stale reply leaves the draft intact. Copy a new prompt if the take has changed. **Undo** also reverses a complete dial drag, a hold or a score update. Audio transcription requires attaching the audio to that chat. MIDImancy sends no project data automatically.

## Control the app from JavaScript

Open the browser console with the app running.

```js
const studio = window.midimancy
studio.cartridges()
studio.insert('bell')
studio.set('Morph', 35)
studio.set('Morph', null) // Release the dial back to automation.
const state = studio.read()
console.table(state.lead)
```

The first dial always uses the automation key `Morph`. The other keys are `Lead`, `Bass`, `Bells`, `Cutoff` and `Delay`. Pass all six lanes to `apply(score)` as ascending [beat, value] pairs spanning beats 0–32 with values from 0 to 100.

`propose([{id: 17, ticks: 342, pitch: 74}])` returns changed IDs. Use stable IDs from `read().lead`, absolute start times at 480 ticks per beat and MIDI pitches 60–84 for V4. Imported clips use the range of the source lead, plus three semitones. Locked notes and invalid moves are skipped.

Use `session()` and `restoreSession(object)` for versioned project data. The handoff dialog accepts an object containing the current `revision()` string and either `edits` or `score`. The direct JavaScript methods above remain available for manual scripting.

## How the code is organized

`src/index.html` holds the page markup and lists every source file in order. `python3 build.py` puts them together into `MIDImancy.html`. A file goes in with a line such as `/* @include engine/silk/rack.js */`.

| Place | What it holds |
| --- | --- |
| `src/shared/` | The instruments, the drum versions and the lanes of the mix. The engine and the page both read these. |
| `src/engine/` | Everything that makes sound. `studio/` keeps time, joins the parts and plays the V4 tones and Flight. `silk/`, `samples/`, `boost/` and `produce/` hold the synths, sampled parts, mixer and Produce. |
| `src/page/` | One folder per part of the app: `studio/` (the main screen), `editor/` (the note grid), `session/` (files and autosave), `silk/`, `samples/`, `boost/`, `produce/`, `midi/`, `listen/` (recordings to notes) and `museum/` (the title theme). `studio/audio.js` is the only place that starts the engine. |
| `tests/` | One file per subject. `lib/` holds what they share. |
| `tools/` | The sample pack builders and checks. `source.mjs` finds a source file by name for scores and tests. `render.mjs` renders a session without a browser. |
| `docs/` | Guides to Silk and Produce, the roadmap and the review loop. |

The engine never touches the page, and the page reaches the engine only through its options and messages.

## Tests

Run the offline audio, editing, cartridge and handoff checks with Node.js 22 or later. The JavaScript checks use no npm packages. Spectrum also uses Python 3 and FFmpeg.

```sh
bash tests/gate.sh
```

This runs every CI check, using all available cores and finishing with the block-timing test on its own. Each file in `tests/` also runs alone, for example `node tests/session.mjs`. The tests use an offline processor harness and simulated DOM. Pass local MIDI paths to `node tests/session.mjs` to import the first eight bars using the default assignments, reopen the selection and check the MIDI export. Check playback in a browser separately. See [design notes](DESIGN.md) for the scope of the next iteration.

## Publishing

Each push to `main` runs the workstation and instrument checks. When they pass, [GitHub Actions](https://github.com/TmTvrn/MIDImancy/actions/workflows/pages.yml) publishes a copy of `MIDImancy.html` as `index.html`. Edit the files in `src`, then run `python3 build.py` and commit MIDImancy.html with them. The build check compares the generated file with the committed download.

## License

A public license has not yet been selected. [RIGHTS.md](RIGHTS.md) lists the author, source, license and status of every tracked file, including the questions that remain open.
