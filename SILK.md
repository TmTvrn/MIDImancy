# Silk 02 · Resonance

Choose **Synths** in MIDImancy.html. The workstation runs locally. All sixteen instruments are synthesized in the app. Use headphones or stereo speakers for the moving parts of the sounds.

## Resonance

| Instrument | Character | What to play with |
| --- | --- | --- |
| Nacre | Four harmonic spectra fade into one another over a held note. | Turn on Lumen for a crystal attack. Keep Layer level near 30 for a softer entrance. |
| Moiré | A bowed ensemble with a short burst of friction and two body resonances | Shorten Attack to bring out the bow. Increase Motion for wider beating between players. |
| Mistral | Breath and reed with delayed vibrato | Overlap notes to glide. Lower Motion to hold a straighter pitch. |
| Cedar | A displaced string recirculates through a damped bridge and three body resonances. | Motion varies the pick position on new notes. Brightness lets upper partials ring longer. |
| Velour | A felt hammer and three slightly detuned strings | Play quiet chords, then accent a single high note to bring out the hammer. |
| Lumen | Six crystal modes decay at different speeds. | Use Motion to separate the beating tones. Lower Brightness for a rounder strike. |
| Orbit | Drawbar organ through one shared rotary cabinet | Hold a chord and raise Motion from 40 to 80. The horn reaches speed before the drum. |
| Caldera | A centered, saturated sub with a short pitch descent | Set Motion low for a steady bass, then raise it for a harder attack. |

**01 · Originals** retains Ember, Atlas, Halo, Opal, Copper, Brook, Vesper and Jet. The switch at the top of the instrument list changes pages. Selecting an instrument leaves the editor's assignments alone.

## Shape a sound

- Brightness adjusts the harmonic balance. Motion controls the movement particular to each instrument.
- Release shapes the fade after key-up. Space sends the voice to the time effects. Dry bypasses those effects across the bank.
- Attack at 50 keeps the original onset. Each 12.5 points doubles the time. Dynamics adjusts the level difference between soft and firm playing. Both affect the next note.
- Drive blends a rounded, saturated signal into the dry voice. Turn on the named partner to enable Layer level. At 50 the partner plays at the factory balance. At 0 it is silent. Both sliders respond to held notes.
- The partner uses its own settings. For example, edit Lumen while shaping Nacre's attack. Layers never trigger extra nested layers.
- Use the on-screen keys or letter keys. Touch sets the keyboard velocity. Hold sustains notes. Escape releases held keys.
- **Use on** assigns one part. **Load ensemble** assigns the selected page's six instruments and leaves drums alone. **Restore** returns to the prior routing. Save bank keeps the sound settings and assignments. It does not save edits to the score.

## Settings files

Load a JSON file from Banks. Resonance is the standard second ensemble. Moon Pool pairs Nacre with Lumen over felt piano and an unlayered reed lead. Canopy puts Cedar and Orbit in the foreground. Below the Archive pairs soft strings with a low Caldera and Atlas layer. Silk Standard, First Snow, Golden Hour and Night Ferry use the original format. Old files supply the first four controls, with neutral defaults for the new controls and factory settings for the new page. Undo restores the preceding bank in one step.

## Development

Run `python3 build.py` after editing src. The build combines the MIDI editor and Flight arrangement in flight.base with the component sources. Open the resulting MIDImancy.html with the #silk fragment to start on the instrument page.

The JavaScript API is available as window.midimancy.silk. Its set method accepts an instrument ID and either four or eight values in the range 0 through 100. Four values leave the second row alone. The full order is Brightness, Motion, Release, Space, Attack, Dynamics, Drive and Layer level. Use capture and recall for versioned JSON.

Run these checks from the studio folder with Node.js 22 or later.

```sh
node tests/panel.mjs
node tests/controls.mjs
node tests/tuning.mjs --full
node tests/dsp.mjs
node tests/flight.mjs
```

The panel test simulates browser controls and runs the embedded processor. The controls test exercises held notes, motor speeds and four ensemble configurations. The tuning test estimates fundamental drift in dry, low-motion conditions. The DSP checks cover velocity, stereo output, tails, limiting, deterministic rendering and voice stealing. Use node tests/balance.mjs with FFmpeg for integrated loudness measurements. Run node tests/resonance.mjs only to regenerate the four factory JSON files.
