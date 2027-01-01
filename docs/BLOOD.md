# Blood in MIDImancy

What runs in [Blood](https://github.com/anomalyco/blood), how to hear it, what was measured and what is still open. It records the work of [BLOOD-HANDOFF.md](../BLOOD-HANDOFF.md). The modules, pins and rebuild commands are in [blood/README.md](../blood/README.md).

## How to hear it

| What | How |
| --- | --- |
| A whole band | **Instruments**, then **Whole band**. Choose Tavern, Jazz club, Concert hall, Engine room or Toy box. **As it was before** brings your sounds back. |
| One instrument | **Instruments**, pick one, then a part under **Play on**. **Hear a phrase** plays it without touching a part. Six pianos play live, also from a MIDI keyboard. |
| Produce | **Produce**, **Arrange**. Perc takes a drum kit. Melody and Harmony take an instrument. |
| A room, stems and measurements | **Render**, or `node tools/render.mjs SESSION.json --out DIR --stems --room` |
| A second opinion on a transcription | Open a recording in **Files**, choose a part, then **Second opinion** |
| A vocal repair | **Files**, **Repair a vocal**. It saves a new file and never changes the original. |
| Everything in turn | `node demos/blood/render.mjs`, which makes the song *Six Rooms* and a page with every instrument and kit |

## The queue

1. **Piano in the workstation.** Done. Six live pianos in the same engine, transport and export as the synths.
2. **Playable.** Done. Velocity, release, half pedal, sostenuto, soft pedal, level, room, live keys, imported MIDI, looping and seeking into held notes.
3. **Produce and the catalog.** Done for parts and for three Produce lanes: 68 rendered instruments, nine kits, freeze, stems and full mix. Produce steps have no fields for pedals, bends or articulations, so its lanes carry none.
4. **Silk's voice.** Silk's hall, Boost's filters and its saturation run in Blood and give the same samples as the JavaScript, which stays as the fallback. These were the largest costs that could move without changing the sound. The gain is small: 2 to 4 % with Boost on, none that could be measured without it. Oscillators and resonators stay in JavaScript.
5. **Spectrum to the editor.** Done for one voice at a time. Proposals carry pitch, timing, slides, confidence and review flags, and each one can be heard and then accepted or rejected. Speech and beat comparison was left out: it gave no note changes, and the page's own beat finder did better. MIDImancy cannot separate instruments and says so.
6. **Production path.** Done. Sends from each part to a shared room, dry and wet audition, vocal repair, loudness, true peak, seam and click checks, separate files and the command for agents.

Overstrung had no Blood module in use on 1 January 2027, so the two projects' event formats are not compared yet.

## Measured

On a shared 4-core Linux machine with headless Chromium. Nobody has judged any of it by ear.

| Check | Result |
| --- | --- |
| The V4 song in the new page against the last published one | Same bytes in the WAV export, at 44.1 and 48 kHz |
| A session from the last published page | Opens, and saves again unchanged |
| Live playback against the export, 3 to 4 s of each band | Every sample equal: Tavern, Jazz club and Engine room at 48 kHz, Concert hall and Toy box at 44.1 kHz. No gaps. Peaks −1.4 to −1.9 dBFS |
| Live playback against the export, one full pass at both rates | Every sample equal for the V4 song, a modeled grand with a room, and a Wurlitzer with pedals |
| Stems and room against the sum in the mixer | Within −140 dBFS. With two sampled packs at once −62 dBFS, because the live engine shares its sampled voices |
| Until a whole band is rendered | 10 to 44 s. The synths play meanwhile. Chamber strings are the slowest |
| Page size | 2.97 MB, 1.80 MB compressed. It was 0.86 and 0.33 MB. The live pianos are 1.27 MB of it |
| Downloaded on first use | Catalog and rooms 4.3 MB, voice 0.17 MB |
| Memory | Renderer process 191 MB, and 356 MB with five rendered parts |
| Audio thread | A busy modeled grand used 0.94 to 1.00 of the time available while the machine did other work. MIDImancy freezes such a part by itself |
| A vocal repair | 7.8 s in about 1 s. The limit of 5:33 took 33 s and 2 GB. Devices with 4 GB or less stop at 2:05 |

## Open

- **Listening.** Levels, rooms, bands and the mapping of the modulation wheel were set from measurements.
- **Hardware.** M2 MacBook Air, phones, Safari, Firefox and a real sound card are untested.
- **Real voices.** The second opinion and the repair were tried on made-up singers only.
- **From disk.** A page opened as a file fetches the catalog, rooms and voice module from the published site. Until this version is published there, those report that they could not be downloaded, and the synths play. The pianos and everything else work offline.
- **Late attacks.** Brass and chamber strings speak up to 6 ms after the note, as played instruments do. They were not moved.
- **Long pads.** A synth note that is sounding when its stem arrives runs to its end beside it.
- **Single-note articulations** are saved only while their part has a rendered instrument.
- **Renders are not saved**, so a session that is opened again renders again.

## Going back

Sessions without these instruments keep the older form. An older page opens newer sessions too: it plays the synths, without the instruments and the room, and drops them when it saves. Keep the newer file if you go back.

To return the site to the version before, revert the merge on `main`. The last version without Blood is `05a9a85`. Choosing a synth for a part turns off its instrument, and a module that fails to load leaves the synths playing.
