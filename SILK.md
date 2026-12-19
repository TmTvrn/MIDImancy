# Silk 04 · Acoustics

Choose **Synths** in MIDImancy.html. The workstation runs locally. The panel has 23 instruments. Six also work as lead cartridges. Prism Lead, Glass, Starbell and Bitwave are exclusive to the cartridge tray. Use headphones or stereo speakers for the moving parts of the sounds.

## Acoustics

Choose **04 · Acoustics**. Turn off the effects and hold D4 for two seconds. Compare Motion at 0 and 90. Use **Load ensemble** to put Spring, Sirocco and Pewter alongside Mistral, Velour and Atlas.

| Instrument | What makes the sound | What to listen for |
| --- | --- | --- |
| Spring | A pitched cavity starts slightly flat and settles upward. Four smaller oscillators mimic drops of different sizes. | Motion changes the rate and strength of new drops. Release the key to stop new arrivals while the last drops ring out. |
| Sirocco | Slow pressure changes and faster turbulence drive two filtered noise bands around a pitched tone. | Motion raises the gust depth. Hold an open fifth to hear the pipes swell independently. |
| Pewter | Impacts add energy to six ringing modes at different positions on a shell. The impacts slow down and get softer. | Motion at zero gives one strike. Turn it up and hold the note to hear a roll. |

**Pewter bodies** — Set Motion to zero, select Dry and hold D4. Compare the short Wood bar with the longer ring of the Bronze plate and Glass plate. Raise Motion for a roll. Switching bodies affects new notes only. Banks and sessions remember your choice. In Produce, choose **Use current Silk settings** to copy it into an existing project.

The original Pewter shell is the default. The bar and plates use six bending modes of idealized, simply supported shapes. Plate proportions set the overtones and damping shapes the decay. The material names describe the sound by ear. The lowest mode stays on the played note.

Mistral now shares Sirocco’s pressure model. Cedar feeds a brief pick scrape through its soundboard resonance. Lumen uses velocity and brightness to set mallet hardness and adds the sound of contact. These are tuned musical approximations. The oscillators and resonators use no recordings. See [design references](CREDITS.md#procedural-acoustics).

## Acoustic models

In **Synths**, select an instrument and choose a model beside its name. **Original** restores the existing sound. Play a new note after each change. Choose **Dry** for a direct comparison.

| Bank | Instrument | What to try |
| --- | --- | --- |
| 04 · Acoustics | Spring | Hold D4 with Motion high. **Fine mist** scatters small, high drops. **Deep pool** leaves more time between larger, longer ringing drops. The main cavity settles on the played pitch. |
| 04 · Acoustics | Sirocco | Hold an open fifth. **Open pipe** brings in the octave quickly. **Stopped pipe** swells more slowly and emphasizes the third harmonic. Motion varies the gusts. |
| 02 · Resonance | Mistral | Alternate soft and hard notes. **Open pipe** has a breathy attack. **Stopped pipe** favors odd harmonics and takes longer to speak. |
| 02 · Resonance | Lumen | Tap a single key. **Crystal** rings brightly, **Ceramic** gives a short knock and **Metal** spreads the overtones into uneven intervals. |
| 02 · Resonance | Velour | Compare **Soft hammer** and **Hard hammer** at the same velocity. Hold D3 and tap A3 or D4. The held string picks up energy from fifths, octaves and twelfths on the same part. Release D3 to damp it. |

The models are musical approximations. Each uses the existing voice pool. Banks and sessions remember the choices separately. In Produce, **Use current Silk settings** copies them to an existing project.

## The Listening Tree

Press **The Listening Tree** in Synths. The 40-second performance uses the current patch settings and layers. Open a fresh copy for the factory mix. Choose **WAV** to export it. The arrangement leaves the MIDI draft alone.

Mistral plays the opening wind call. Sitara answers on a buzzing string. Terrarium plays short chords over Caldera bass. Listen for the moving vowels of Tachyon and the accented slides of Mycelium at 0:14. Nacre carries the pad and Helix adds short stereo echoes. Vesper slips in under the acid line at 0:21. Listen for the wind pickup just before the bass returns at 0:25.

The score in src/phrases.js uses sixteenths. The Mirage processor in src/mirage.js synthesizes the kit, ducks the melodic voices on kicks and plays fragments of the preceding performance backward or in pitched grains. These parts belong to the showcase. The V4 drum kit is unchanged.

The V2 mix captures Mistral, Sitara, Tachyon and Mycelium before the room send. Each cut in src/phrases.js specifies a lookback in sixteenths and a list of slices. Each slice sets duration, playback ratio, stereo pan, distortion and level. Negative ratios reverse playback. The processor in src/splice.js adds sample rate reduction, a swept comb filter and parallel saturation. Press Dry to bypass the resampling and effects while keeping the timing changes.

Run `node tests/tree.mjs Listening-Tree-V2.wav` from the repository root to render the factory mix at 48 kHz in 24-bit stereo.

## String techniques

Choose **02 · Resonance → Cedar** or **03 · Astral → Sitara**. Select Dry and play D4 twice, first at **Near bridge** and then at **Midpoint**. Listen for the sharper attack near the bridge and fewer even harmonics at the middle. Hold the key with **Palm mute** to hear the string die away early.

**Natural** restores each original instrument. Cedar varies the pluck position with Motion and Sitara responds to velocity. Each instrument remembers its own technique in banks and sessions. Changes apply to new notes, including layers. In Produce, choose **Use current Silk settings** to update an existing project.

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

## Choosing between related sounds

**Originals** has seven instruments. Ember glides between notes and Copper blooms faster under a hard strike. Atlas keeps a steady bass fundamental under a filter sweep. Jet moves two vowel resonances in triplets. For a pad, choose Halo for detuned oscillators or Vesper for vowel motion. Opal puts a bright FM tine on a soft electric piano tone.

**Astral** has five instruments. Mycelium responds to accents and slides. Tachyon breaks up a hard-sync lead with stepped FM. Terrarium sweeps pulse width in time with the beat. Helix folds an FM attack into a short pluck. Sitara plucks closer to the bridge than Cedar. Hard strikes make the string buzz against the bridge and excite two narrow resonances. Brightness changes how long the string grazes the bridge.

**Older banks and sessions** load with the following substitutions. When two saved voices share one replacement, an assigned voice takes priority over an unassigned selection. They now share one set of controls and one layer partner. Expect differences in timbre and balance.

| Retired | Use | How to shape it |
| --- | --- | --- |
| Brook | Cedar | Raise Brightness for a clear pick attack. Move Motion to change the pick position. |
| Kinetik | Caldera | Raise Motion and shorten Release for a fast pitch drop on repeated notes. |
| Aether | Nacre | Raise Motion above 75 to add moving notches and a rhythmic pulse. |
| Zephyr | Mistral | Set Brightness near 24 for breathy flute. Raise it for more reed. |

## Shape a sound

- Brightness adjusts the harmonic balance. Motion controls the movement particular to each instrument.
- Release shapes the fade after key-up. Space sends the voice to the time effects. Dry bypasses those effects across the bank.
- Attack at 50 keeps the original onset. Each 12.5 points doubles the time. Dynamics adjusts the level difference between soft and firm playing. Both affect the next note.
- Drive blends a rounded, saturated signal into the dry voice. Turn on the named partner to enable Layer level. At 50 the partner plays at the factory balance. At 0 it is silent. Both sliders respond to held notes.
- The partner uses its own settings. For example, edit Lumen while shaping Nacre's attack. Layers never trigger extra nested layers.
- Use the on-screen keys or letter keys. Touch sets the keyboard velocity. Hold sustains notes. Escape releases held keys.
- **Use on** assigns one part. **Load ensemble** assigns six parts from the page’s ensemble and leaves drums alone. **Restore** returns to the prior routing. Save bank keeps the sound settings and assignments. It does not save edits to the score.

## Settings files

Load a JSON file from Banks. Resonance is the standard second ensemble. Moon Pool pairs Nacre with Lumen over felt piano and an unlayered reed lead. Canopy puts Cedar and Orbit in the foreground. Below the Archive pairs soft strings with a low Caldera and Atlas layer. Dub Temple, Goa Dawn, Forest Grid and Orbital Drift configure the Astral voices for psybient and Goa textures. Silk Standard, First Snow, Golden Hour and Night Ferry use the original format. Old files supply the first four controls, with neutral defaults for the new controls and factory settings for newer pages. Undo restores the preceding bank in one step.

## Development

Run `python3 build.py` after editing src. The build combines the MIDI editor and Flight arrangement in flight.base with the component sources. Open the resulting MIDImancy.html with the #silk fragment to start on the instrument page.

The JavaScript API is available as window.midimancy.silk. Its set method accepts an instrument ID and either four or eight values in the range 0 through 100. Four values leave the second row alone. The full order is Brightness, Motion, Release, Space, Attack, Dynamics, Drive and Layer level. Use capture and recall for versioned JSON.

Run these checks from the studio folder with Node.js 22 or later.

```sh
node tests/panel.mjs
node tests/acoustics.mjs
node tests/controls.mjs
node tests/contrast.mjs
node tests/tuning.mjs --full
node tests/dsp.mjs
node tests/flight.mjs
```

The panel test simulates browser controls and runs the embedded processor. The controls test exercises held notes, motor speeds and nine ensemble configurations (Resonance, Astral and Acoustics). The tuning test estimates fundamental drift in dry, low-motion conditions. The DSP checks cover velocity, stereo output, tails, limiting, deterministic rendering and voice stealing. Use `node tests/balance.mjs --compare` with FFmpeg to check the shared phrase against −20 LUFS. Omit the flag for additional solo, lane and layer measurements. Run `node tests/resonance.mjs` or `node tests/astral.mjs` only to regenerate the four factory JSON files for that page.
