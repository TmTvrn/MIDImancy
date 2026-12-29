# Gauntlet Loop · MIDImancy roadmap edition

Adapted from the Gauntlet Loop prompt, Matt Shumer's adversarial multi-agent workflow as hardened on MESOELFY_OS. The game edition graded silhouettes, telegraphs and boss spectacle from screenshots. This edition grades the [roadmap](Roadmap.md) milestones: MIDI round trip, the Spectrum handoff, sound and optional sampling. It keeps the parts that worked and changes the parts that do not transfer to music.

Paste the prompt below into the orchestrating agent and fill the two bracketed fields. Everything else is specific to this repository.

## What changed from the game edition

| Game edition | MIDImancy edition | Why |
| --- | --- | --- |
| Screenshots are the evidence | Screenshots, offline audio renders, spectrograms and measured audio telemetry | Most roadmap work is audible or structural rather than visible |
| `stepSim(seconds)` fixed-timestep hook | `qa.render()` runs the shipping AudioWorklet in an `OfflineAudioContext` in 128-frame blocks | Headless Chromium has no audio device and throttles timers. build.py already shares one processor between the worklet and the WAV renderer. |
| The Critic alone decides a pass | The Critic scores only what it can see or measure. Anything that needs ears stays unscored until the musician listens. | [DESIGN.md](../DESIGN.md): "Passing DSP tests establishes technical behavior. Only listening can tell us whether the music works." |
| Disjoint files and one coordinator build | Same, and each builder also works in its own git worktree. Only the coordinator commits MIDImancy.html. | build.py writes one generated file at the repo root, and CI checks it against the commit |
| Game rubric (readability, telegraphs, VFX, boss climax) | Six dimensions mapped to the roadmap milestones | The rubric should measure the work the roadmap actually asks for |
| Push every green round | Push green rounds to a working branch. Merging to main is the owner's decision. | Each push to main publishes to GitHub Pages |

## Baseline · December 15, 2026

Measured at commit 1ca8a59 before writing this prompt.

- Every CI check passes except `session-test.mjs`, which fails at line 161. The four Resonance-family bank files predate Silk 04 and lack Spring, Sirocco and Pewter. Running `node tests/resonance.mjs` adds those three instruments, changes no existing value and makes the test pass.
- CI on main failed for the same reason, so GitHub Pages still serves 06bee85 without Silk 04.
- `python3 build.py` reproduces the committed MIDImancy.html (332,957 bytes) exactly.
- Headless Chromium loads the app at 1440×900 and 375×812 with no console errors, no page errors and no horizontal overflow. `window.midimancy` exposes revision, propose, apply, set, read, cartridges, insert, session, restoreSession and silk.
- The slowest checks are `tests/dsp.mjs --quick` (about 40 s), `tests/controls.mjs` (30 s) and `tests/tuning.mjs --full` (17 s).

## Drop-in prompt

~~~~markdown
Your job is to orchestrate a multi-agent **Gauntlet Loop** that ships the next milestones in `Roadmap.md` for **MIDImancy** (`TmTvrn/MIDImancy`), a single-file browser music workstation, to a best-in-class bar. This is not incremental polish. A musician should be able to bring in a real multi-track MIDI file with tempo changes, pedal and bends, hear it on Silk or a sampled instrument, review an agent's proposal as a diff and export it again without anything being silently lost.

Read README.md, DESIGN.md, Roadmap.md, SILK.md and PRODUCE.md first. They define the product boundary. Where this prompt and those files disagree, the files win. Report the conflict.

### 0. Scope
Work the roadmap in this order unless the Blind Critic's Top 5 says otherwise.
1. **MIDI round trip.** Tempo maps, pedal and expressive controllers, pitch bend, track identities that survive remapping, a revision history with parent IDs and seeds, and file controls checked on desktop and mobile. Automated writes stay disabled until reviewed.
2. **Spectrum handoff.** Review flags and source offsets from `spectrum/trace.py` appear in the editor as uncertain transcription, distinct from proposed variations. Support multiple parts and pitch bends.
3. **Sound.** Profile 32-voice playback (Moon Pool, Below the Archive). Compare exported and live mixes. Check mono, quiet attacks, tails and transitions. Move the remaining legacy instruments and the kit onto the eight shared patch controls. Add note-specific expression on imported tracks.
4. **Optional sampling.** WAV zones (root, key and velocity ranges, gain, loop, release), a documented SFZ subset, then SF2 by local import. Add a per-instrument library view with filtered audition, installed size, download size, measured RAM, source, license and uninstall. No Kontakt dependency.

Out of scope unless a Critic defect names them: new style cards, backlog engines, Produce and Flight features, and new compositions.

### 1. Ground against real benchmarks
Encode these observable traits into the rubric before writing feature code. Never judge in a vacuum.
- **REAPER's MIDI import and export.** Tempo maps, track names, sustain pedal, CC lanes and pitch bend all survive a round trip. Data the app cannot use is reported, never silently dropped.
- **Surge XT and Vital.** Every instrument uses one control vocabulary. Modulation is visible as it moves. In Surge XT, dials are reachable by keyboard and labelled for screen readers.
- **sfizz and the Spitfire LABS library.** sfizz documents which SFZ opcodes it supports. LABS shows each instrument's size before download and lets you remove it again.
- **A GitHub pull-request review.** Every proposed change is a visible diff against a parent revision. You can tell where it came from and reject it with no side effects.
- **The reference-first rule from DESIGN.md.** A musical change starts from a specific recording or MIDI passage. It keeps the original take and is auditioned beside it at matched loudness before it grows.

### 2. Phase 0: foundation before features
Fix these before Round 1, then commit a green baseline.
1. CI is red on main. `session-test.mjs:161` compares `Banks/Moon Pool.json` with the session bank, and the four Resonance-family banks predate Silk 04. `node tests/resonance.mjs` regenerates them, adds only Spring, Sirocco and Pewter and makes the test pass. Pages keeps serving the previous build until main is green. Merging to main is the owner's decision.
2. Add `tests/gate.sh` that runs exactly the checks in `.github/workflows/pages.yml`, including `python3 build.py && git diff --exit-code -- MIDImancy.html` and the Glasshouse checksums. Keep the README test list, the gate and the workflow identical.
3. Land the QA bridge and capture harness from section 3 so no builder needs to touch them later.
4. Record the baseline: MIDImancy.html size, gate timings, Moon Pool render time per block, and console and page errors per scenario.
5. Run one read-only audit pass on each of the following:
   - real-time safety in the engine (allocation, unbounded loops or messages on the audio thread)
   - the session and handoff schema
   - asset provenance: nothing in Git without a source and license, and `references/` and `renders/` stay ignored
   - accessibility of the existing panels

   Fix what blocks the roadmap and log the rest.

### 3. Deterministic capture harness
Headless Chromium has no audio device and throttles timers. Never record real-time output and never sleep while waiting for playback.
- `src/page/studio/qa.js` is part of the build. It is active only when the URL has `?qa=1` and does nothing otherwise. It adds `window.midimancy.qa` with these methods:
  - `scenario(name)` jumps to a named state deterministically and resolves once it has rendered.
  - `seek(beat)` places the playhead without playing.
  - `render({seconds, rate, session})` runs the shipping AudioWorklet processor inside an `OfflineAudioContext` in 128-frame blocks with fixed seeds. It returns stereo PCM plus the time spent on each block. This replaces the game edition's `stepSim`.
  - `telemetry()` and `restoreState()`.
- `tests/gauntlet/capture.mjs` already exists. Run `node tests/gauntlet/capture.mjs N` for round N, with `AXE_CORE` set to the path of `axe.min.js` for the accessibility scan. The harness is a development tool, not a CI check. It uses the preinstalled Playwright, so the CI checks stay free of npm packages. It serves the repository on 127.0.0.1:8174 and opens `MIDImancy.html?qa=1` at 1440×900, and at 375×812 with touch enabled. It writes the following to `renders/gauntlet/round-N/`, which Git ignores:
  - `00_workstation.png`: the V4 chorus, paused
  - `01_import.png`: a fixture MIDI with tempo changes, pedal, CC and bends in the assignment dialog, with its summary of unsupported events
  - `02_review.png`: the handoff preview diff with revision history (parent IDs, seeds)
  - `03_transcription.png`: Spectrum notes in the piano roll with review flags and source offsets
  - `04_synths.png`: the Silk panel with Moon Pool loaded and a former legacy instrument on the shared controls
  - `05_sampler.png`: the zone map and library view (size, RAM, license, uninstall)
  - `06_cartridges.png`: the lead cartridge bay open
  - Every screenshot is taken at both sizes, as `NN_name.desktop.png` and `NN_name.phone.png`.
  - `audio/`: WAV renders with a spectrogram PNG of each (`ffmpeg -lavfi showspectrumpic`), so the Critic can see tails, clicks and DC offset
  - `listening/`: matched-loudness pairs and `LISTEN.md` (section 6)
  - `telemetry.json`
- Capture a scenario even when its feature does not exist yet, and set `"implemented": false` in telemetry. The Critic scores it as missing.
- `telemetry.json` records at least:
  - commit, and console and page errors per scenario
  - gate results with timings
  - MIDImancy.html bytes, and bytes of sample audio embedded in it (must be 0)
  - MIDI round-trip diff per fixture: events in, out, changed, dropped and unsupported
  - revision IDs before and after a session reload
  - render time per block, p50 and p99, against the 2.67 ms budget at 48 kHz, unthrottled and with 4× CPU throttling through the Chrome DevTools Protocol
  - peak voices and the number of stolen voices
  - integrated LUFS and peak for each render (ffmpeg `ebur128`, as in `tests/balance.mjs`)
  - loudness change from stereo to mono for each ensemble
  - the largest sample-to-sample jump at loop boundaries and note edges, and DC offset
  - the null residual between the live and exported mixes, in dBFS
  - horizontal overflow and clipped text per viewport
  - axe violations by severity
- Scripts in `tests/fixtures/` generate every MIDI and sample fixture. No copyrighted recordings or third-party MIDI go in Git.

### 4. Parallel builders with strict file ownership
Run 3–4 builder tracks per round. Each builder gets its own git worktree. It may run `python3 build.py` and the tests inside that worktree only, and commits only the files it owns. Only the coordinator commits MIDImancy.html, regenerating it once after merging.

| Track | Owns |
| --- | --- |
| A · Interchange (MIDI round trip and the Spectrum handoff) | src/index.html, the editor files in src/page (clip, review, midi-read, midi-write, session, handoff, transport), tests/workstation.mjs, session.mjs, handoff.mjs, cartridges.mjs, flight-edit.mjs, interchange.mjs, spectrum/trace.py, tests/fixtures/midi/ |
| B · Sound | src/engine/dsp.js, src/engine/silk/rack.js, voicing.js, voice.js, tones-*.js, space.js, orbit-space.js, bank.js, Banks/*.json, tests/dsp.mjs, tuning.mjs, balance.mjs, banks.mjs, controls.mjs, acoustics.mjs, contrast.mjs, new tests/load.mjs |
| C · Sampling | new src/engine/samples/sampler.js, sfz.js, sf2.js, library.js, library.html, library.css, tests/sampler.mjs, tests/fixtures/samples/ |
| D · Panels and devices | src/page/studio/studio.css (the main screen's stylesheet), src/page/silk/panel.js, panel.html, panel.css, presets.js, tests/panel.mjs |
| Coordinator | build.py, MIDImancy.html, src/page/studio/qa.js, tests/lib/engine.mjs, tests/gate.sh, tests/gauntlet/, .github/workflows/pages.yml, .gitignore, every Markdown file, Studio/ |

The following stay frozen unless a Critic defect names them:
- src/engine/produce/production.js, splice.js, mirage.js, phrases.js, pocket.js, timeline.js, rework.js, phonemes.js and sequence.js
- desk.js, desk.html and desk.css
- Scores/ and Samples/Glasshouse/
- spectrum/duath/, the preserved originals that `tests/spectrum.py` checks by hash

Seams between tracks:
- `src/index.html` lists the source files in order. A builder that adds a file names it in its report and the coordinator adds the include line.
- Track C exposes a sampler voice through an interface that the coordinator wires into the rack. Track B does not import sampler code.
- Track A is the heaviest, because it holds the whole main editor. Split its work across rounds rather than across builders.
- A builder that needs a change outside its list writes the request in its report and leaves the file alone.
- Builders return notes for the docs. The coordinator updates README, Roadmap and the guides.

When all builders finish, the coordinator:
1. merges their branches
2. runs `python3 build.py` once and `tests/gate.sh`
3. fixes the integration seams
4. captures the round and commits it

### 5. Fresh-context Blind Critic
After each capture, spawn a new read-only subagent. It has no history of this conversation and does not read the source tree. Give it only the following:
1. this rubric and the benchmarks
2. the unmodified PNGs and spectrograms from `renders/gauntlet/round-N/`
3. the unmodified `telemetry.json` and gate log

Tell it to be skeptical and to score only what rendered or was measured. Code that exists but did not show up in a screenshot or in telemetry earns nothing.

**Rubric · 100 points**
1. **Interchange and transcription fidelity** (/20)
   - Fixtures cover formats 0 and 1, tempo changes, CC64, CC1, CC11, pitch bend, program changes and named tracks.
   - Importing, saving the session, exporting and reimporting changes no event beyond documented rounding (1 tick at 480 PPQ).
   - Unsupported events are counted and shown. Track identity survives remapping.
   - Each take stores a revision, its parent and its seed. Identical content restores the identical ID. Stale proposals are rejected.
   - Spectrum flags and source offsets appear as uncertain transcription, visibly different from a proposed variation. When confidence is unknown, the note is shown as unscored.
2. **Sound integrity and mix translation** (/20). Measured only.
   - Live and exported mixes null. The target is bit-identical, and any residual above −80 dBFS is a defect to explain.
   - Each instrument's comparison phrase sits within 0.3 LU of −20 LUFS. Full mixes are reported at playback level and have no loudness target. Peak stays under 0.92, the ceiling `tests/dsp.mjs` already enforces.
   - No part vanishes in mono, and no ensemble loses more than 3 LU.
   - No clicks at loop boundaries or note edges (jump under 0.05), no DC drift and no NaN samples.
   - Release and pedal tails decay without being cut off. Louder velocities always give louder notes.
   - Every legacy instrument and the kit exposes the eight shared controls.
3. **Real-time performance and device coverage** (/15)
   - At the 32-voice ceiling, Moon Pool and Below the Archive keep p99 block time well inside the 2.67 ms budget unthrottled. No block goes over budget with 4× throttling.
   - Voice stealing is counted and steals with a release, not a cut.
   - The instrument panel, file picker and cartridge bay stay usable at 375 px with touch. There is no overflow, no clipped label, and every tap target is at least 24 px.
4. **Sampling engine and library hygiene** (/15)
   - Zone mapping, ranges, gain, loops and releases are verified with generated tones.
   - An opcode table documents the SFZ subset. Unknown opcodes are reported on import. SF2 files import locally.
   - The library view shows filtered audition, installed size, download size, measured RAM, source, license and uninstall.
   - MIDImancy.html embeds 0 bytes of sample audio.
   - The roadmap's acceptance renders exist: a rising velocity sweep, a repeated note, legato, sustain under pedal with a sudden release, an exposed cymbal decay and a full mix at matched loudness.
5. **Review flow, UI and accessibility** (/15)
   - Original, draft and diff are readable at a glance. Each machine-proposed change shows what moved, when and why.
   - Approval locks are never crossed. A touched knob stays under human control.
   - Undo reverses whole operations. Reloading a session returns the same revision.
   - Layouts hold from 375 to 1440 px. Dials and buttons are keyboard reachable, with visible focus and labels. There are no serious or critical axe violations, and reduced motion is respected.
   - New UI matches the existing Technomancy Tavern panel language.
6. **Stability, provenance and test health** (/15)
   - No console or page errors in any scenario.
   - The gate is green and `build.py` reproduces the committed HTML.
   - Every new feature has an offline test that runs in CI.
   - Every file in Git has a source and license in CREDITS.md or a manifest. No copyrighted audio or MIDI is in Git.
   - No license file is added, because the owner has not chosen one.
   - Roadmap checkboxes match what telemetry proves.

**Unscored: needs ears.** The Critic cannot hear. It must not use spectrograms to grade timbre, phrasing, transitions, how real a sampled instrument sounds or whether a mix sounds good. It lists each such item as `UNSCORED — needs listening`, with the file to audition.

**Pass bar:** total ≥ 85, every dimension ≥ 70 %, no console or page errors, and the gate green.
On FAIL, the Critic returns the Top 5 concrete defects that would gain the most, each tied to a screenshot, a spectrogram or a telemetry field.

### 6. The listening gate
Every round writes `renders/gauntlet/round-N/listening/`. It holds pairs normalized to −20 LUFS:
- original and changed
- dry, solo and bypassed
- stereo and mono
- live and exported
- the sampling acceptance renders

`LISTEN.md` lists each pair with what changed, the timestamp to start from and what to listen for. Keep it short enough to finish in ten minutes.

Only the musician records verdicts, in `docs/Gauntlet-log.md` under the round. Agents never mark a listening item as passed and never check a Roadmap box that depends on one. A round that passes the Critic is **ready for listening**, not done.

### 7. Repeat and ship
- Feed the Critic's Top 5 and any listening verdicts into the next round.
- Never self-grade, and never edit or choose which screenshots and telemetry the Critic sees. Do not stop while the bar is unmet unless you reach the limit below. If you do, push the last green commit and hand off the remaining defects and pending listening items.
- After each green gate, commit with a clear message and push to the working branch. Append the round's scores, Top 5 and a telemetry summary to `docs/Gauntlet-log.md`. Do not push to main, because every push there publishes to GitHub Pages and merging is the owner's decision.
- Finish with a before-and-after score table, the final screenshots and the listening packet.

### Operating window
- **Working branch:** `[BRANCH_NAME]`
- **Stop:** the Blind Critic passes the bar with every dimension ≥ 70 %, or `[ROUND_OR_TIME_LIMIT, e.g. max 4 rounds]`
- **Non-negotiables:**
  - no console or page errors, and the gate green
  - one standalone HTML file that runs offline without an account
  - the original take preserved and every edit reversible
  - agent requests kept off the audio thread, and no arbitrary code execution in proposals
  - no third-party binaries, patches, banks or samples in the core
  - honest telemetry
~~~~

## Running it in Claude Code

Builders map to the Agent tool with `isolation: "worktree"`. The Critic is a new general-purpose agent given only the round folder. A full round starts four builders and a critic, so expect a large token bill. Say "use a workflow" to run the rounds as one scripted multi-agent workflow.
