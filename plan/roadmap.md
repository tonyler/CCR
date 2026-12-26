# Ashen Path · Accepted direction

26 December 2026 · [Plan index](README.md) · [Responsibilities](roster.md)

The first hour should make the player want Kael beside them. The second should make them notice where he used to stand. Keep the hero capable and compassionate. They were raised by the same family. Revenge is Kael's answer to grief. The hero goes along to keep a friend alive and try to change his mind.

All ideas below are accepted for planning. Open tickets track delivery. This page takes precedence over older timing, phone layouts and chapter boundaries. Working names, dialogue, tuning and individual creature selections remain subject to creative review.

## Production order

| When | Lead and result | Ready to advance when |
| --- | --- | --- |
| First, in parallel | Story maps the route and playable friendship beats. Interface compares phone framing. Testing records the unchanged baseline. | The square and smith handoff is agreed, camera measurements are reproducible and the cost of the existing scene is known. |
| First playable revision | Story, Combat and Cutscenes split the opening at the square. Models and Interface support the smith lesson. | Walking, skipping, saving and retrying agree on chapter, party, items and flags. No gear appears twice. |
| First samples in parallel | Models shows three silhouettes and one creature in play. VFX and Audio demonstrate the same confirmed combat events in isolation. | Review tone, portrait readability, actual sound and measured cost before expanding the packs. |
| Midpoint | Combat builds one duel. Cutscenes stages the handoff with Story, Models, Audio and VFX. | A first-time player knows when control returns and can learn the fight. Retry never repeats the loss or pays twice. |
| Full route | Story connects the remaining locations, then pitches the aftermath. Testing runs both halves with first-time players. | Every departure has a reason, both halves meet the pacing target in playtests and the collapse has a playable consequence. |

## The road to Cinder Hall · [#55](https://github.com/tonyler/CCR/issues/55)

Target roughly **60 minutes of active play together and 60 alone**. Track active main-route time separately from optional play, dialogue scenes, menus, idling and loading. Record first-time runs and revise the route instead of adding timed gates. The death is triggered by reaching the border encounter.

| Stop | What the player does and why they leave |
| --- | --- |
| Varnholde, Sequence 1 | Spar, share a family moment, survive the raid and walk to the square. Kael swears revenge. End on the hero's silent hand on his shoulder and fade. No invitation or travel promise. |
| Varnholde, Sequence 2 | Search the empty family home for supplies. Help the village smith prepare both sets of gear. Here Kael first tries to send the hero back. Equip both, learn the route and escape over the hills to the Ashen River. |
| River and Gravewood | Patrols block the toll road. Find a merchant's missing caravan to earn papers or a guide. Help an injured traveler together. Let Kael sacrifice useful supplies without being asked. |
| Trading city and salt frontier | A market and tavern give room for repairs, optional work and conflicting accounts of Varos. A contact leads around checkpoints through abandoned mines. Ruins suggest an older threat. |
| Frostfall gate | Let a familiar camp joke and unfinished plan precede the loss. The commander kills Kael before the solo duel. Evidence at the outpost points into the Mire. |
| Sunken Mire and Under-Road | Seek a witness in the swamp settlement. Follow the records into the drowned archive. Preserve the Pact Envoy, mirror lake and revelation that Kael was the adopted human son of a magical family. He never learns this. |
| Capital and Cinder Hall | Cross inhabited outer districts and defended gates. See whom Varos protects. Keep the hero's vow, the confrontation at his seat inside the capital, and the collapse. |
| Aftermath | Pitch a return to a place the friends helped. Show what failed and who survived. Decide the length of this epilogue separately. The Dark Zone grows from the collapse alongside the story. |

Story supplies a territory map and a scene list with a local relationship, obstacle, optional task, payoff and reason to depart at each stop. Keep lines within 76 characters. Establish a shared object, road banter and a helpful combat warning. After Frostfall leave an empty space at camp, remove the warning and revisit the object. Preserve fair enemy tells. Review the outline before full dialogue and asset production.

## Playable checks

- **[Portrait phones #52](https://github.com/tonyler/CCR/issues/52) · Interface.** Keep desktop landscape. Compare projected hero height, readable attacks and sight distance at 320 px wide, 360×740 and 412×915 against desktop. On phone rotation clear held inputs, block gameplay and prompt rotation back. Restore the view safely. Online simulation continues. Verify keyboard and controller. No extra sight advantage or changes to reach.
- **[Performance #53](https://github.com/tonyler/CCR/issues/53) · Testing.** Compare a real low-end Android and desktop on the same revision, quality and route through woods, water, cave, forge and combat. Log startup bytes/time, memory, median and p95 frame time, stalls, CPU, GPU when available, calls and triangles per pass. Aim for sustained 30 FPS on supported entry devices. Set thresholds from measurements. Profile existing instancing, shadows, reflections, ripples and simulation first. Try the largest measured saving in isolation, including directional prefetch, releasing distant visual chunks, screen-size detail with stable transitions, vegetation or skipping invisible passes. Preserve collision, relevant casters, reflections, attack cues and 120 Hz combat. Check turns, re-entry and cutscenes for popping and leaks. Fog alone saves no drawing work.
- **[Creature roster #54](https://github.com/tonyler/CCR/issues/54) · Models.** Compare front, side and real phone-scale views beside the hero for Wickhorn (ember charge), Keelcrest (crest slash) and Duskwhip (tail wind-up). Select one for a full movement, attack, hit, recovery and death preview with grounded lighting and normals. Keep Briarmote, Slatebrow, Kilnhead, Gildmaul, Hushcowl, Topknock and Packrill for silhouette review. Use original designs, optional regional encounters and later Dark Zone variants. Keep existing major foes and steel-based player combat. Measure a region-loaded atlas before expanding.
- **[Consequences #56](https://github.com/tonyler/CCR/issues/56) · [VFX #58](https://github.com/tonyler/CCR/pull/58).** Compare directional pixel blood on a damaging hit with block, parry and miss. Include one selective finisher, one player death and one Story-placed roadside aftermath prop. Limit particles and stains. Test reduced effects with identical timing and outcomes. Keep gestures and controls visible.
- **[Commander #57](https://github.com/tonyler/CCR/issues/57) · Combat.** Storyboard a sudden scripted decapitation at the gate, a beat of stillness and a clear return of control. Save after the scene before the duel, including on reconnect. Give the commander finite stamina, visible commitment, spacing, roll, guard, parry and punishable recovery. React to patterns with a delay. Document windows at 120 Hz. Test spam, patient attacks, dodge, block and parry with bots and people across touch, keyboard and controller. Preserve the evidence and reward once.
- **[Adaptive sound #59](https://github.com/tonyler/CCR/pull/59) · Audio.** Preview the friends' original camp motif with one voice absent after the loss, an unstable music-box texture and silence in the Pact cave, and layered duel accents. Reuse the Web Audio clock. Deduplicate confirmed events, cap voices and test loops, transitions, mute, resume, speaker/headphones and phone CPU. Never delay a hit, reveal hidden players or depend on an external music service.

## Existing work to carry forward

- **#24 and #27** supply alternate poses, portraits and cast work. Models compares them against the active chapter pack and selects one source per pose. Never load duplicate atlases.
- **#44–48** supply plain English, all-scene tests, the bag design, gear art and playable escape. Split the old combined flow at the square. Reuse each icon once. Bind both friends at the route scene start, face the soldier and hide the repositioning during the fade. Check skip parity. Review revised branches against current main before release.
- **#50** supports local editing and validation. **#51** remains the isolated Blood demo experiment. Compare against a pinned demo revision without replacing the live game.
- The Director integrates reviewed changes. Testing checks the exact revision. Record actual phone evidence separately from emulation. No gameplay, paid work or deployment follows automatically from accepting a design.
