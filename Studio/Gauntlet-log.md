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

## Round 1 · commit 821978e

Four builders (interchange, sound, sampling, panels), a 20-agent swarm with eleven writers and nine reviewers, and two fix builders for the bugs the reviewers confirmed.

Blind Critic: **67 / 100, FAIL** (up from 39). Gate green with 27 checks. 0 console and page errors across 23 pages.

| Dimension | Round 0 | Round 1 |
| --- | --- | --- |
| Interchange and transcription | 6 / 20 | 13 / 20 |
| Sound integrity and mix translation | 12 / 20 | 16 / 20 |
| Real-time performance and devices | 5 / 15 | 8 / 15 |
| Sampling and library | 3 / 15 | 10 / 15 |
| Review flow, UI and accessibility | 6 / 15 | 10 / 15 |
| Stability, provenance and tests | 7 / 15 | 10 / 15 |

Measured: all three fixtures round-trip every note and event; tempo maps import and play; review flags and source times reach the editor; live and exported renders null bit-identical for the factory mix, Moon Pool and a tempo-map clip; all 23 instruments sit within 0.3 LU of −20 LUFS, respond in velocity order and decay below −60 dB; Silk allocation fell from about 2.5 GB to 4 MB per loop; axe reports 0 violations in every scene; locks, stale replies, undo and session reloads behave in the review probe.

Top 5 defects for round 2:
1. A pickup bar in another meter loses notes and meter events while the import summary reports nothing dropped, and the interchange check still passes.
2. With 4× CPU throttling, Moon Pool and Below the Archive still miss the block budget on 600–700 blocks; voice stealing is only exercised by the builder's own test.
3. The library screenshot shows no uninstall, no unsupported-opcode list and no valid SF2 import; the raw pedal-release render peaks at 1.13.
4. The review diff gives no reason, source or parent revision; takes show no parent or seed; candidate transcription notes have no unscored marker.
5. The original cartridges and the kit still use their own six dials rather than the eight shared controls; the Silk and Samples panels differ from the metal panel style; the header's "4/4" is clipped and the check misses it.

| # | Listening pair | Verdict (musician) |
| --- | --- | --- |
| 1 | V4 factory mix against Moon Pool | |
| 2 | Moon Pool stereo against mono | |
| 3 | Dub Temple stereo against mono | |
| 4 | Sampler acceptance renders (listening/sampler/) | |
