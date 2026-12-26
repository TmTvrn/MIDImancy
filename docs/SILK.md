# Silk instruments

Choose **Synths** in MIDImancy.html. The workstation runs locally. The panel has 28 instruments. Seven also work as lead cartridges. Prism Lead, Glass, Starbell and Bitwave are exclusive to the cartridge tray. Use headphones or stereo speakers for the moving parts of the sounds.

## Foundry

Choose **05 · Foundry**. Each instrument has four versions on the keys under its picture. All versions of an instrument share its dials and are matched in loudness. A saved bank or session keeps the version.

| Instrument | Versions | What makes the sound |
| --- | --- | --- |
| Monolith | Round, Growl, Knock, Deep | Three oscillators that drift out of tune feed a ladder filter in which every stage saturates. The low end stays in the centre. |
| Comet | Solo, Hollow, Fifth, Edge | The same oscillators with a ladder on each side. Overlap notes to slide. |
| Aurora | Chorus, Brass, Glass, Velvet | Saws and two pulses whose widths move in opposite directions, through one soft filter. Play full chords. |
| Talon | Pluck, Growl, Future, Sweep | Eight drawn waves, bent and swept by a contour or by the beat. |
| Reverie | Glass, Breath, Voices, Sparks | Short grains scattered from a sound synthesized in the app. No recordings. |

## Versions of older instruments

Seven more instruments have versions on the same keys. The first is always the original sound. A change reaches new notes only.

| Instrument | Versions | What to listen for |
| --- | --- | --- |
| Pewter | Pan, Wood, Bronze, Glass | Set Motion to zero for a single strike. Wood is a short bar. Bronze and Glass are plates that ring longer. |
| Cedar | Natural, Bridge, Middle, Mute | Bridge is thin and bright. Middle is round, almost without the octave. Mute is a palm on the strings, for short chords. |
| Sitara | Natural, Middle, Mute | Mute turns the buzz into a dry tick. |
| Spring | Drop, Mist, Pool | Mist scatters small, quick drops an octave up. Pool is slow, low and rings longer. |
| Lumen | Crystal, Ceramic, Metal | Ceramic is a dry tap. Metal keeps ringing. |
| Mistral, Sirocco | Reed or Wind, Hollow | Hollow closes the end of the pipe, which leaves only the odd harmonics. |

In **Produce**, choose **Use current Silk settings** to copy the versions into the project.

## Acoustics

Choose **04 · Acoustics**. Turn off the effects and hold D4 for two seconds. Compare Motion at 0 and 90. Use **Load ensemble** to put Spring, Sirocco and Pewter alongside Mistral, Velour and Atlas.

| Instrument | What makes the sound | What to listen for |
| --- | --- | --- |
| Spring | A round drop rises into pitch over a soft wooden body. Smaller drops scatter around it on notes of the same harmonic series. | Motion changes the rate and strength of new drops. Release the key to stop new arrivals while the last drops ring out. |
| Sirocco | Separate turbulence on the left and right excites narrow openings tuned to the note and its overtones. A bottle tone keeps chords clear. | Hold an open fifth. Motion raises the gusts. Brightness brings out two wandering whistles. |
| Pewter | A tuned steel pan. Root, octave and twelfth ring clearly and the rest of the shell answers a moment later. Each blow lands in a new place. | Motion at zero gives one strike. Turn it up and hold the note to hear a roll that slows and softens. |

These are tuned musical approximations. The oscillators and resonators use no recordings. See [design references](../CREDITS.md#procedural-acoustics).

## The Listening Tree

Press **The Listening Tree** in Synths. The 40-second performance uses the current patch settings and layers. Open a fresh copy for the factory mix. Choose **WAV** to export it. The arrangement leaves the MIDI draft alone.

Mistral plays the opening wind call. Sitara answers on a buzzing string. Terrarium plays short chords over Caldera bass. Listen for the moving vowels of Tachyon and the accented slides of Mycelium at 0:14. Nacre carries the pad and Helix adds short stereo echoes. Vesper slips in under the acid line at 0:21. Listen for the wind pickup just before the bass returns at 0:25.

The score in src/page/silk/phrases.js uses sixteenths. The Mirage processor in src/engine/silk/mirage.js synthesizes the kit, ducks the melodic voices on kicks and plays fragments of the preceding performance backward or in pitched grains. These parts belong to the showcase. The V4 drum kit is unchanged.

The V2 mix captures Mistral, Sitara, Tachyon and Mycelium before the room send. Each cut in src/page/silk/phrases.js specifies a lookback in sixteenths and a list of slices. Each slice sets duration, playback ratio, stereo pan, distortion and level. Negative ratios reverse playback. The processor in src/engine/silk/splice.js adds sample rate reduction, a swept comb filter and parallel saturation. Press Dry to bypass the resampling and effects while keeping the timing changes.

Run `node tests/tree.mjs Listening-Tree-V2.wav` from the repository root to render the factory mix at 48 kHz in 24-bit stereo.

## Resonance

| Instrument | Character | What to play with |
| --- | --- | --- |
| Nacre | Voices travel through eight drawn spectra while single high partials light up on either side. | Hold a chord and sweep Brightness. Push Motion past 75 for moving notches and a pulse on the beat. |
| Moiré | Seven string players, celli below and violins above, in a fixed wooden body | Play harder for more bow. Motion goes from still, through vibrato, to tremolo. |
| Mistral | Breath drives a pipe that turns from wooden flute to double reed. | Overlap notes to glide. Raise Brightness for more reed and lower Motion for a straighter pitch. |
| Cedar | Two strings per note over a wooden soundboard, with a harp-like octave that blooms after the pluck | Motion varies the pick position on new notes. Brightness lets upper partials ring longer. |
| Velour | A felt piano heard from inside. Pairs of stretched strings beat across the image. | Play quiet chords, then accent a single high note to bring out the hammer and the ringing strings. |
| Lumen | Fourteen crystal modes that beat across the stereo field | Play softly for a music box and hard for a full bell. Motion widens the beating. |
| Orbit | Nine tone wheels, a tube stage and one shared rotary cabinet heard by two microphones | Hold a chord and raise Motion from 20 to 80. The horn reaches speed before the drum. Play harder for growl. |
| Caldera | A pure sub that drops into its note, with grit and a torn stereo layer on top | Set Motion low for a steady bass, then raise it for a longer fall. |

## Originals

| Instrument | Character | What to play with |
| --- | --- | --- |
| Ember | A saw and pulse in the centre with seven detuned saws around them | Connect notes to glide, then hold one until the vibrato arrives. |
| Atlas | Saw, square and sub through a saturating ladder. Wide only above the low end. | Low Motion is a tight pluck. High Motion lets the octave below growl through the filter. |
| Halo | A bright edge opens into seven drifting saws over a low octave. | Hold a chord for eight seconds. An upper octave rises late while the two sides sweep apart. |
| Opal | An electric piano with a struck tine and a pickup that barks on hard notes | Play softly, then dig in. Motion adds a panning tremolo. |
| Copper | Two brass sections that scoop into each note and swell for seconds | Play a wide chord hard and hold it. |
| Vesper | Ten singers with their own entry, vibrato and drift | Sweep Brightness through oo, ah and ee. Motion lets the two halves of the choir drift between vowels. |
| Jet | Detuned saws through three moving formants over a clean sub | Motion locks the vowel sweep to a triplet pulse. |

## Astral

| Instrument | Character | What to play with |
| --- | --- | --- |
| Mycelium | A ladder on the edge of whistling, its two sides tuned slightly apart, then distortion | Hit hard for accents and overlap notes to slide. |
| Tachyon | A separate hard-sync sweep on each side around an FM core | Raise Motion to clock the sweep, vowels and gate to sixteenth notes. |
| Helix | Seven wavetable voices that snap from bright to hollow around an FM strike | Motion deepens the pitch dive and pans the tail. |
| Sitara | A curved bridge that buzzes harder as the string swings, and seven strings that answer in sympathy | Brightness sets how much the string grazes the bridge. |
| Terrarium | A dub chord squeezed through a moving resonant band and driven | Play short chords and let the echoes work. |

## Older banks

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
- Use the on-screen keys or letter keys. Touch sets the keyboard velocity. Hold sustains notes. Escape releases held keys. The keyboard is one Tab stop: arrow keys, Home and End move between keys, and Enter or Space plays the focused key. On phones the two octaves stack into an upper and a lower row.
- **Use on** assigns one part. **Load ensemble** assigns six parts from the page’s ensemble and leaves drums alone. **Restore** returns to the prior routing. Save bank keeps the sound settings and assignments. It does not save edits to the score.

## Real-time behavior

The Silk engine warms itself up when it starts, so the first notes play without dropouts. Voices render in stereo blocks of 16 samples without allocating memory, and filters and reverbs stay out of subnormal numbers during silence. When all 32 voices are busy, a stolen voice fades out over 6 ms instead of cutting off.

The first time you press a key or Play, the page times a short passage. A slow device gets fewer unison voices and no shimmer. WAV export always uses the full engine. `node tests/load.mjs` measures each bank's block times against the speed of the machine, forces voice steals and checks the guards.

## Settings files

Load a JSON file from Banks. Resonance is the standard second ensemble. Moon Pool pairs Nacre with Lumen over felt piano and an unlayered reed lead. Canopy puts Cedar and Orbit in the foreground. Below the Archive pairs soft strings with a low Caldera and Atlas layer. Dub Temple, Goa Dawn, Forest Grid and Orbital Drift configure the Astral voices for psybient and Goa textures. Silk Standard, First Snow, Golden Hour and Night Ferry use the original format. Old files supply the first four controls, with neutral defaults for the new controls and factory settings for newer pages. Undo restores the preceding bank in one step.

## Development

Run `python3 build.py` after editing src. The [README](../README.md#how-the-code-is-organized) describes the layout. Open the resulting MIDImancy.html with the #silk fragment to start on the instrument page.

| File | What it holds |
| --- | --- |
| src/engine/silk/voicing.js | Unison saws, pulses and wavetables, filters and saturation shared by every instrument |
| src/engine/silk/voice.js | One voice: pitch, envelopes, drift, sends and Drive. The comment at the top describes a patch. |
| src/engine/silk/tones-keys.js | Opal, Velour, Terrarium, Helix, Cedar, Sitara and Spring |
| src/engine/silk/tones-air.js | Halo, Nacre, Vesper, Moiré, Sirocco, Orbit, Lumen and Pewter |
| src/engine/silk/tones-low.js | Atlas, Jet, Caldera, Mycelium, Ember, Tachyon, Copper and Mistral |
| src/engine/silk/tones-foundry.js | Monolith, Comet, Aurora, Talon and Reverie, with four versions each |
| src/engine/silk/space.js | The shared hall, shimmer, chorus, echo and dub delay |

Three tools help when you change a sound. Each accepts a list of instrument IDs.

- `node tests/timbre.mjs --id halo,atlas --save mine` measures level, tone, width and movement, and keeps the audio in renders/timbre.
- `node tests/picture.mjs out.png before,mine halo atlas` draws saved renders side by side. Up is pitch and orange is wide.
- `node tests/levels.mjs --write --id halo` matches the shared phrase to −20 LUFS. Add `--mix old.html` to match an earlier build's place in the mix.

The JavaScript API is available as window.midimancy.silk. Its set method accepts an instrument ID and either four or eight values in the range 0 through 100. Four values leave the second row alone. The full order is Brightness, Motion, Release, Space, Attack, Dynamics, Drive and Layer level. Use capture and recall for versioned JSON.

Run these checks from the repository root with Node.js 22 or later.

```sh
node tests/panel.mjs
node tests/acoustics.mjs
node tests/controls.mjs
node tests/contrast.mjs
node tests/tuning.mjs --full
node tests/dsp.mjs
node tests/flight.mjs
```

The panel test simulates browser controls and runs the embedded processor. The controls test exercises held notes, motor speeds and nine ensemble configurations (Resonance, Astral and Acoustics). The tuning test estimates fundamental drift in dry, low-motion conditions. The DSP checks cover velocity, stereo output, tails, limiting, deterministic rendering and voice stealing. Use `node tests/balance.mjs --compare` with FFmpeg to check the shared phrase against −20 LUFS. Omit the flag for additional solo, lane and layer measurements. After adding or changing an instrument, run `node tests/banks.mjs --write` to bring the factory files in Banks up to date. Without the flag it only checks them.
