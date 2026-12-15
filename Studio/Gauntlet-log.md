# Gauntlet log

Scores come from a fresh Blind Critic that sees only the round's screenshots, spectrograms and telemetry. The capture harness is described in [GAUNTLET.md](../GAUNTLET.md). Round evidence stays local under `renders/gauntlet/`.

Listening verdicts are written by the musician only. Agents leave the verdict column empty.

## Phase 0 · December 15, 2026

- CI was red on main because the four Resonance-family banks predated Silk 04. Regenerated with `node tests/resonance.mjs`; only Spring, Sirocco and Pewter were added.
- `tests/gate.sh` now holds the CI check list, and the workflow calls it. `tests/tree.mjs` joined the gate.
- Added the `?qa=1` bridge (`src/qa.js`), the capture harness (`tests/gauntlet/`) and original MIDI fixtures (`tests/fixtures/midi/make.mjs`).
- Moved the main stylesheet to `src/studio.css`. The build output is byte-identical.
- Open question for the owner: the composer and rights holder of the Duath Maethor chorus are not recorded, yet the V4 chorus ships as the default session on Pages. CREDITS.md has no V4 entry.

## Round 0 · baseline · commit f38edd1

Blind Critic: **39 / 100, FAIL.** Gate green. 0 console and page errors.

| Dimension | Score | % |
| --- | --- | --- |
| Interchange and transcription | 6 / 20 | 30 % |
| Sound integrity and mix translation | 12 / 20 | 60 % |
| Real-time performance and devices | 5 / 15 | 33 % |
| Sampling and library | 3 / 15 | 20 % |
| Review flow, UI and accessibility | 6 / 15 | 40 % |
| Stability, provenance and tests | 7 / 15 | 47 % |

Top 5 defects:
1. The MIDI round trip keeps all 169 notes but drops every bend, pedal, modulation, expression and meter event, rewrites programs, loses track names and refuses a tempo change.
2. There is no sampler or library view.
3. With 4× CPU throttling, Moon Pool and Below the Archive miss the 2.67 ms block budget on more than 90 % of blocks.
4. Comparison loudness, velocity order and tail decay were not measured. The critic read the −14 LUFS full mixes against the −20 LUFS comparison target; the harness now measures comparison renders separately.
5. On phones, the Silk keys and track buttons are below 24 px, `#brand` has a serious axe violation, and the import dialog's controls overlap. The clipped-text check missed the overlap.

Measured highlights: notes 169/169 exact on both importable fixtures; live and exported renders null bit-identical; mono fold-down loss 0.2–0.5 LU; loop seams under 0.025; Moon Pool warmed p99 0.7 ms unthrottled, 7.6 ms with 4× throttling.

| # | Listening pair | Verdict (musician) |
| --- | --- | --- |
| 1 | V4 factory mix against Moon Pool | |
| 2 | Moon Pool stereo against mono | |
| 3 | Dub Temple stereo against mono | |
