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

## Layout and spacing

Distilled in December 2026 from the public layout guides of Apple, Google, Microsoft, IBM, Atlassian and Ant Group. Sources are at the end of this section. `node tests/style.mjs` checks every number here that a script can check.

The instrument stays hardware. Screws, walnut, machined dials, engraved legends and glass are the identity, and nothing below is a reason to flatten them. These rules decide where things sit on the chassis.

### Distance says what belongs together

1. The space inside a group is smaller than the space around it. This is the rule all six guides share, and the first thing to check when a panel looks messy.
2. Equal gaps say equal rank. Change a gap on purpose or keep it the same.
3. Never spread a row edge to edge to fill it. Pack each group tightly, then let one gap between groups take the spare width.
4. The parent sets the gap. Children carry no margins of their own.
5. Group by distance first. An engraved line or a well can support the grouping. It can't replace it.

| Space | Use |
| --- | --- |
| 1, 2 | Hairlines and optical nudges |
| 4 | Between keys of one block, a label and its value |
| 6, 8 | Between controls in a group, a label and its field, neighbouring panels |
| 12 | Padding inside a panel, space around a key block |
| 16 | Between groups, padding inside a dialog |
| 24 | Between sections, dialog edges near the corner screws |
| 32, 48 | Rare. Large open areas |

### Edges line up

6. Everything in a panel starts on one left edge and ends on one right edge. Text aligns to the padding, and a well or a bezel includes its own frame in that measure.
7. An indent says "subordinate". An accidental offset of one pixel says "mistake".
8. Controls in one row share one height: 32 on a desktop, 40 at 990 px and below (`--control`). Secondary keys such as Score may be 24, and nothing you press is smaller.

### One thing leads

9. One filled, lit key per view: Play in the workstation, Play in Produce. Everything else is a dark cap. A switch that is on shows a lamp or a lit legend, so it can't be mistaken for the main action.
10. Show rank with weight, size and light. Weaken the neighbours before making the leader louder. Descriptions are regular weight and quieter than the title above them.
11. One colour has one meaning, and never carries it alone.

### Few sizes

12. Type is 11 for engraved legends, 12 for controls and notes, 13 for reading, 15 for headings, and 18, 22, 26, 32 and 40 for names and nameplates. Nothing is smaller than 11. Text never shrinks to fit a narrow panel. Capitals are for legends of a few words and never for sentences.
13. Corners are 2 for details, 4 for small parts, 6 for keys and fields, 8 for wells and cards, 12 for a chassis. A corner inside another is smaller by about the gap between them. Drawn glass and wood keep their own curves.
14. Light comes from above. Near parts have short, crisp shadows and dialogs have long, soft ones.

### Width changes the arrangement

15. The layout changes at 600, 990, 1280 and 1600 px wide, and at 800 px high. No other widths. At each one, decide what moves, stacks or folds away. A row that wraps by accident is a bug.
16. The work area takes the spare width and the tools beside it stay put. From 991 px the bay sits beside the editor. Below that it follows it. A bigger window shows more and never just stretches. Below 991 px Play stays at the bottom of the screen, and on an upright screen the note keys sit on top of it while the editor is in view.
17. Decoration leaves first. Meters fold away before the project name does, and a feature never disappears.
18. A dialog keeps its size when you change tabs, and Close is always at its top right.
19. If content continues past an edge, show part of the next item.

### Where we differ on purpose

- Google and Apple ask for touch targets of 44 to 48. We use 40, because seven tracks and a piano roll have to share a phone.
- IBM, Google and Atlassian use body text of 14 or more and wide page margins. This is a dense tool for scanning and comparing, so we use 13 and give the room to the notes.
- Most of them favour flat surfaces and space in place of lines. We keep the grooves, wells and bevels.
- Drawn objects such as screws, dials, piano keys and fader caps keep their true proportions. Mark their rules `/*drawn*/` in the CSS and the check skips them.

### Sources

- Apple: [layout](https://developer.apple.com/design/human-interface-guidelines/layout), [typography](https://developer.apple.com/design/human-interface-guidelines/typography), [buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility). Rules 5, 7, 9, 13 and 17. It gives no spacing scale.
- Google: [canonical layouts](https://m3.material.io/foundations/layout/canonical-examples/overview), [spacing](https://m3.material.io/foundations/layout/understanding-layout/spacing), [window sizes](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes). Rules 15 and 16.
- Microsoft: [layout](https://fluent2.microsoft.design/layout), [shapes](https://fluent2.microsoft.design/shapes), [elevation](https://fluent2.microsoft.design/elevation). Rules 2, 13 and 14, and the 4 px steps with 2 and 6 for corrections.
- IBM: [spacing](https://carbondesignsystem.com/building-blocks/foundations/spacing/overview), [2x grid](https://carbondesignsystem.com/building-blocks/foundations/2x-grid/overview). Rules 4, 6 and 8.
- Atlassian: [spacing](https://atlassian.design/foundations/spacing/), [radius](https://atlassian.design/foundations/radius/). The ranges in the table and the corner roles.
- Ant: [proximity](https://ant.design/docs/spec/proximity), [alignment](https://ant.design/docs/spec/alignment), [layout](https://ant.design/docs/spec/layout/). Rule 1 and the 8, 16, 24 rhythm.

## Style cards
Store musical choices as editable data. A style card can change chord voicings, bass motion, articulation, rhythm, accent masks and density independently. An approval lock takes precedence. Preview a diff and allow individual edits to be accepted.

Example • Northern Static, a Canadian post-hardcore starting point
- E minor, 6/8. Verse on Em(add9), Cmaj7, G6 and Dsus4. Keep B ringing where it fits. Split the two guitars between low octave attacks and a high answering line.
- Chorus enters on C instead of E. Widen the voicings. Retain the sung contour. Put the snare on the second dotted beat and let bass anticipate alternate bars.
- Expose clean / heavy balance, syncopation, and open string range. This is one writing prompt, not a definition of a genre.

## Distribution proposal
Keep third-party binaries, patches, banks and samples out of the core page. Sample packs sit beside it in `Samples/Packs`, are fetched only when someone installs one, and must be CC0, public domain or CC BY. A future optional desktop host may use the MIT VST3 SDK with its notices. Mobile and browser projects should have a frozen audio fallback. Check component licenses per revision. Track authorship, source and allowed redistribution for every example. See Roadmap.md for the proposed CC0 policy for original code and cleared assets. No license is granted by this proposal.

References
- https://github.com/steinbergmedia/vst3sdk
- https://github.com/asb2m10/dexed
- https://github.com/surge-synthesizer/surge
- https://opensource.org/license/mit
- https://creativecommons.org/publicdomain/zero/1.0/
