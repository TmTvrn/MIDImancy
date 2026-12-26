# Sample packs

Small instruments cut from openly licensed libraries. MIDImancy installs them from **Samples**; the main page contains none of this audio.

Each pack is a folder named by its id.

- `<id>.sfz` maps the sounds, using only opcodes that `src/page/samples/sfz.js` lists.
- `*.flac` holds the recordings: 16-bit, mono unless the stereo image matters, at the source rate or 48 kHz.
- `pack.json` names the pack and records where every file came from.

`tools/packs/*.py` rebuilds the packs from the pinned sources. `node tools/packs.mjs` checks them and writes `index.json`, which the app reads.

## pack.json

```json
{
 "id": "nylon", "name": "Nylon Guitar", "family": "Strings", "kind": "melodic",
 "about": "One plain sentence about the sound.",
 "author": "…", "license": "CC0 1.0", "source": "https://…", "revision": "commit or archive SHA-256",
 "changes": "What was trimmed, resampled, faded or tuned.",
 "range": [40, 84],
 "files": [{"name": "e4-loud.flac", "from": "path/in/source.wav", "sha256": "of the FLAC"}]
}
```

`kind` is `melodic` or `drums`. Drum packs use General MIDI keys.
