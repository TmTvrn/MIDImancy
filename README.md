# MIDImancy

A browser music workstation by **Technomancy Tavern**. Play a seven-part synth arrangement, audition four lead instruments and edit individual notes against the original performance. The app fits in one HTML file and runs locally without an account, sample packs or a build step.

**[Play MIDImancy in your browser](https://tmtvrn.github.io/MIDImancy/)** · [Download MIDImancy.html](https://raw.githubusercontent.com/TmTvrn/MIDImancy/main/MIDImancy.html) · [Hear the four cartridges](Studio/Cartridge-tour.mp3) · [Roadmap](Roadmap.md)

![MIDImancy with the cartridge picker open and a proposed melody overlaid on the piano roll](Studio/Workstation.png)

## Play your first loop

Open [the live workstation](https://tmtvrn.github.io/MIDImancy/) or save **MIDImancy.html** and open it in a recent desktop browser. Press **Play** to hear the Duath Maethor V4 chorus at 105 BPM in E minor. If the browser blocks AudioWorklet on local files, run this from the repository directory and open [the local app](http://127.0.0.1:8174/MIDImancy.html).

```sh
python3 -m http.server 8174 --bind 127.0.0.1
```

This prototype edits the lead in the built-in eight-bar chorus. MIDI import, session reopening and live model integration are planned. **Export MIDI** writes the draft for all seven tracks. The synth patches and monitoring choices stay in the app.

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

## Review a variation

1. Click two bars in the arrangement, then choose **Suggest riff** to try a built-in variation.
2. Switch between **Original** and **Draft**. Dashed outlines show old positions and violet notes show changes. **Chords** reveals the keys behind the melody.
3. Drag a note or use the arrows. **Approve** locks its pitch and timing. **Undo** steps back through edits.

**AI handoff** works by copy and paste. Choose a task, copy the prompt into your preferred chat and review the returned JSON before applying it. Audio transcription requires attaching the audio to that chat. MIDImancy sends no project data automatically.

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

`propose([{id: 17, ticks: 342, pitch: 74}])` returns changed IDs. Use stable IDs from `read().lead`, absolute start times at 480 ticks per beat and MIDI pitches 60–84. Locked notes and invalid moves are skipped.

## Tests

Run the offline audio, editing, cartridge and handoff checks with Node.js 22 or later. No package installation is required.

```sh
node test.mjs
node cartridge-test.mjs
node handoff-test.mjs
```

The tests use an offline processor harness and simulated DOM. Check playback in a browser separately. See [design notes](DESIGN.md) for the scope of the next iteration.

## Publishing

Each push to `main` runs all three tests. When they pass, [GitHub Actions](https://github.com/TmTvrn/MIDImancy/actions/workflows/pages.yml) publishes a copy of `MIDImancy.html` as `index.html`. Edit the original file to update both the download and live app.

## License

A public license has not yet been selected.
