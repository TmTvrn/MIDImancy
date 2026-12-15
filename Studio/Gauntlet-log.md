# Gauntlet log

Scores come from a fresh Blind Critic that sees only the round's screenshots, spectrograms and telemetry. The capture harness is described in [GAUNTLET.md](../GAUNTLET.md). Round evidence stays local under `renders/gauntlet/`.

Listening verdicts are written by the musician only. Agents leave the verdict column empty.

## Phase 0 · December 15, 2026

- CI was red on main because the four Resonance-family banks predated Silk 04. Regenerated with `node tests/resonance.mjs`; only Spring, Sirocco and Pewter were added.
- `tests/gate.sh` now holds the CI check list, and the workflow calls it. `tests/tree.mjs` joined the gate.
- Added the `?qa=1` bridge (`src/qa.js`), the capture harness (`tests/gauntlet/`) and original MIDI fixtures (`tests/fixtures/midi/make.mjs`).
- Moved the main stylesheet to `src/studio.css`. The build output is byte-identical.
- Open question for the owner: the composer and rights holder of the Duath Maethor chorus are not recorded, yet the V4 chorus ships as the default session on Pages. CREDITS.md has no V4 entry.
