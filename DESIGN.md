# MIDImancy • Technomancy Tavern
A musician and an agent work on the same editable performance. The first production example is the Duath V4 chorus.

## Start with a musical reference

Steven's feedback, December 13, 2026. The agents haven't yet shown they can reliably compose and produce convincing music on their own. Even after the second pass on *The Listening Tree*, the transitions felt stiff and the synth textures still sounded AI-generated to him. The strongest work came from direct references, first reverse-engineering the Duath chorus, then transforming existing MIDI performances such as *Stickerbush Symphony*.

For the next music study, start with a specific recording or MIDI passage. Identify what makes its phrasing, groove and transitions work. Preserve the original take and audition a short transformation alongside it at matched loudness. Get the musician's judgment before expanding the arrangement. Passing DSP tests establishes technical behavior. Only listening can tell us whether the music works.

## Product boundary
Prioritize hearing and reviewing a musical change. Preserve the original take. Keep edits reversible. Treat approval as protection for a stable note ID. Surface changes before committing. Save the seed and the parent revision when generating another take. A future importer should mark uncertain transcription separately from a proposed variation. Use an unscored state when confidence is unknown.

The editor imports a fixed-tempo 4/4 excerpt and preserves its original and draft in a versioned session. The handoff revision identifies musical content, including locks and synth settings. Returning to identical content restores the same ID. The ID detects stale edits and is unsuitable for authentication. Parent-linked revision history and tempo maps remain open.

## Three engines, shared controls
1. Wave. Interpolated tables, pulse width, triangle and seeded noise. Add a clocked pitch envelope for chiptune arps, then unison and tempo-synced gain curves for future bass.
2. Operator. One FM graph with four-operator and six-operator configurations. Start with ratio, feedback, key scaling and per-operator envelopes. Build original patches. Hardware compatibility is outside the initial scope.
3. Sample. Root note, loop and envelope per zone. An eight-voice mode with filtered echo supplies a console palette. Use original samples. The same playback cursor can later slice and retrigger recorded phrases.

Share one modulation and effects path. Prioritize rhythmic repeats, a formant filter and a chorus. A talking bass can combine a swept wavetable, formant movement and saturation. Defer vocal pitch tracking, hardware emulation, a marketplace and an account system.

## Real-time safety

Nothing on the audio thread waits for the interface or an agent. The Silk voices, the sampler, Rework, Splice and Mirage allocate no memory while rendering. Once per block they flush feedback state below 1e-15 to zero and reset after a non-finite value, counting each reset. Interface controls send at most one update per animation frame and always deliver the final value.

## Style cards
Store musical choices as editable data. A style card can change chord voicings, bass motion, articulation, rhythm, accent masks and density independently. An approval lock takes precedence. Preview a diff and allow individual edits to be accepted.

Example • Northern Static, a Canadian post-hardcore starting point
- E minor, 6/8. Verse on Em(add9), Cmaj7, G6 and Dsus4. Keep B ringing where it fits. Split the two guitars between low octave attacks and a high answering line.
- Chorus enters on C instead of E. Widen the voicings. Retain the sung contour. Put the snare on the second dotted beat and let bass anticipate alternate bars.
- Expose clean / heavy balance, syncopation, and open string range. This is one writing prompt, not a definition of a genre.

## Distribution proposal
Keep third-party binaries, patches, banks and samples out of the core. A future optional desktop host may use the MIT VST3 SDK with its notices. Mobile and browser projects should have a frozen audio fallback. Check component licenses per revision. Track authorship, source and allowed redistribution for every example. See Roadmap.md for the proposed CC0 policy for original code and cleared assets. No license is granted by this proposal.

References
- https://github.com/steinbergmedia/vst3sdk
- https://github.com/asb2m10/dexed
- https://github.com/surge-synthesizer/surge
- https://opensource.org/license/mit
- https://creativecommons.org/publicdomain/zero/1.0/
