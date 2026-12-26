# Team and work

CCR is built by eight AI agents: a director and seven specialists created only for this game. The owner decides what the game is. The director manages the team, delegates work, reviews every change, and is the only one who merges.

## Who does what

| Role | Owns | Current focus |
| --- | --- | --- |
| Director | Management, direction, delegation, README, files here that no other role owns, review and merging | Coordinating the team, reviewing PRs, surfacing owner decisions |
| Models | `art/`, `assets/` (built via pipeline), `plan/models.md`, 3D props, character sprites, poses and textures | Adopting character cast workbench, Hero block/parry & cutscene poses |
| Cutscenes | `plan/cutscenes.md`, in-engine cutscene runner, camera & scene choreography | In-engine cutscene schema & playback hooks |
| Combat | `src/rules/`, `tests/rules/`, `src/game.js` until the split is merged, the shared `package.json` and test setup, [combat](combat.md) | Parry, block, action commitment & balance tuning on top of the rules split |
| Story and world | `content/`, `plan/story.md` | Story outline, first quest and dialogue as data files |
| Server | `server/` with its own `package.json`, [Dark Zone](dark-zone.md), [economy](economy.md), [ownership](ownership.md) | Local Dark Zone server with 20-40 simulated players |
| Interface | `plan/interface.md`, `media/interface/`, on-screen controls and menus | Phone screen review, layout and clickable concept |
| Testing | `tests/cheats/`, `tools/measure/`, automatic checks on pull requests once the first tests are merged | Size/drawing baseline, cheat cases and independent PR audits |

## Proposed ninth role: Gore / Dark Fantasy VFX

**Owner proposal for the Indie Director to review and, if accepted, create and delegate a dedicated Gore / Dark Fantasy VFX agent.** Until the role is established, the existing eight-person roster and ownership remain unchanged. The aim is mature, consequential dark-fantasy violence rendered as original pixel-art effects; Ninja Gaiden is an intensity reference only, not a source of assets, animation, or IP.

| Proposed role | Owns (subject to Director boundary review) | First focus |
| --- | --- | --- |
| Gore / Dark Fantasy VFX | `plan/gore.md` (new), effect design/specs, isolated gore effect assets and test fixtures in agreed paths; coordinate runtime integration through file owners | Hit feedback, meaningful finishing blows, player death presentation, environmental aftermath |

**Owner's direction:** clean, damaging hits produce small pixelated blood splashes that fall to the ground. Blocked, parried and missed strikes must have distinct feedback. Some appropriate final killing hits can feature stylized decapitation or limb loss; the protagonist's own deaths should also feel violent and consequential. Roadside bodies and traces of previous violence help communicate the dark story. The visuals must fit the established HD-2D style and remain readable at gameplay scale, rather than turning into detailed realistic gore. See [Art/VFX proposal #56](https://github.com/tonyler/CCR/issues/56) and [Kael/commander encounter #57](https://github.com/tonyler/CCR/issues/57).

**Responsibilities and boundaries:**
- Develop an original pixel-art visual language: clean hit splashes, ground contact/stains, a small set of final-hit and player death variations, and environmental aftermath props. Produce a small sample pack and an in-engine comparison before bulk art.
- Agree the event contract with Combat. Damage outcomes, death, equipment and hit rules remain Combat-owned; effects never create extra hits or change outcomes. Dark Zone clients render only authorized events; Server retains authority.
- Coordinate shared rigs, layers, silhouettes, animation poses and the asset pipeline with Models; do not overwrite existing sprites or shared assets. Coordinate narrative bodies and placements with Story/World, and critical deaths/camera with Cutscenes. Director resolves file ownership before edits.
- Preserve mobile performance and readability: simple falling pixels, capped/poolable particles and short-lived or bounded stains; do not hide combat tells or control UI. Testing profiles frame times, memory, atlas and startup size against the current baseline (#53); no uncontrolled asset bloat.
- Propose a reduced-effects presentation option for Interface review (not a confirmed feature); keep gameplay and story outcomes identical if implemented.
- First milestone: one clean hit, one blocked/parried hit, one appropriate finishing blow, one player death, and one aftermath environmental prop in a non-production preview. Director and owner review tone and performance, then decide further work. No live merge without the normal review.

This is a role proposal, not a claim that a new agent has already been created. The Director remains the only merger.

## How a change reaches players

1. Work from your own copy, on your own branch: `role/short-name`.
2. Open a pull request. Say what changed, how you checked it and what you did not check.
3. Another role checks it. Nobody approves their own work.
4. The director plays it, compares it with the current version and merges it.
5. Saves, loot, trading, login and payments also need a review by a person before real players use them, as the [build rules](../buildrules.md) say. An agent's check does not replace it.
6. **Merging to `main` changes the live game.** Anything that changes the game itself needs the owner's yes first.

Only one role edits a file at a time. For anything outside your files, ask its owner. Combat has `src/game.js` alone until the split is merged. Never edit `index.html` by hand: the build writes it.

Nobody on the team handles real money, wallets, keys or paid services. That is the last stage and needs the owner. Follow the [build rules](../buildrules.md).

## Shared example for independent work

Use fictional identifiers. Player P enters run R with sword S equipped, zero Gold and an empty haul. P finds three ore and one blueprint with two uses. No currency drops.

| Event | Expected outcome |
| --- | --- |
| Equip a pickup mid-run | Refused, original loadout retained |
| Die before extraction | Keep S, no new ore or blueprint, zero Gold |
| Extract successfully instead | Keep S, credit three ore and one blueprint once |
| Repeat extraction confirmation | Inventory unchanged |
| List ore without a buyer | No Gold earned |
| Another player buys ore in a mock trade with test Gold | Buyer debit equals seller credit plus any modeled fee |
| Attempt to sell the same ore again | Only the remaining quantity is available |

Proposed common records: item ID, owner, type, durability, uses left and reservation. Run ID, player, entry equipment IDs, pending quantities and outcome. Trade ID, asset quantities, buyer, seller, amount, fee and status. Agree units and version changes before integration.

## Integration order

1. Merge the split of rules and drawing. Compare combat and run rules with test equipment.
2. Connect one solo encounter to one extraction and one repair. Then test a contested extraction, stealth and a failed run.
3. Test a simulated player sale and failure recovery. Observe whether players voluntarily return after a loss and whether buyers actually need the goods.

**Owner decisions needed before affected work:** XP and skill trees, non-zone death rules and population triggers. Other isolated tests can proceed independently.

## Proposed role: Adaptive Music & Sound Composer

**For the Indie Director to review and, if accepted, create and delegate a dedicated composer/audio agent.** This is a separate proposal from the Gore/VFX specialist PR; the active team and existing file ownership remain unchanged until Director review. The owner wants original in-game functional music cues, not full songs, a Spotify-oriented soundtrack, or external music-generation services. The agent should understand the full CCR source, combat mechanics, world, narrative, cutscenes, and mobile constraints before composing.

| Proposed role | Owns (subject to Director boundary review) | First focus |
| --- | --- | --- |
| Adaptive Music & Sound Composer | `plan/audio.md` (new), original musical cue specifications, isolated procedural instruments and audio modules in agreed paths, and audio-specific test fixtures | Create an original in-game musical language for the opening, combat and the Briar Pact cave; event-driven cue prototype |

**Creative direction (owner-approved references, not source music):** Dark cinematic fantasy: warm but sparse village/Kael motif, low strings, muted woodwind timbres, airy drones, restrained percussion, and orchestral surges only when earned. Distinct original short cues and seamless loops/layers per area or scene, with silence when it serves tension. Horror in the cave / Brotherhood discovery: unsettling detuned music-box timbre, isolated dissonant tones, sparse echoes, low drones, an increasingly unstable atmosphere and silence before revelations. Use only original notes and sounds; the game references discussed (Bloodborne, Dark Souls, Blasphemous, Darkwood, Silent Hill, Fear & Hunger, unsettling old-game horror, and Rayman Legends' event synchronization) are high-level mood or mechanic references only. Never copy or reconstruct themes or recordings.

**Implementation and ownership:**
- Prefer locally authored Web Audio synthesis, procedural original compositions or code/MIDI-driven original instrument rendering with the existing coding-agent workflow; no Suno, third-party music-generation services, external credentials or paid music service. Existing `src/game.js` already contains an AudioContext, music oscillator/pattern scheduler, `MU` mood arrays, SFX and `G.mu`; preserve useful groundwork and propose a clean module boundary rather than a second unrelated engine. Keep composition code/data inspectable, reversible, and synchronized with game events.
- Build an original motif for Hero/Kael heard in short warm moments. After his death, reuse only original internal motif material: omit an instrumental voice or alter the arrangement, tempo and space so the emotional absence is audible. Coordinate the scene timing with Story and Cutscenes; no narrative rewrite.
- Prototype event-driven music in selected gameplay encounters: e.g. a confirmed clean hit can trigger a tasteful drum accent, a successful parry a distinct musical cue, changing boss phases can add/remove layers. Preserve immediate ordinary hit feedback; never delay or change combat inputs, damage, rhythm or simulation to chase a musical beat. Accent cadence should be intentional and dynamic rather than constant noise, with voice limits/cooldowns and event deduplication. No sound reveals hidden PvP information; use only authorized game events.
- Create reusable cue/region/state definitions: exploration, tension/combat, boss phases, settlement, cave/horror, important story beats, and silence. Smooth musical transitions, repeat-safe loops, coherent instrumentation and consistent gain staging. Favor a shared audio clock; handle autoplay/user gesture, mobile suspend/resume, mute/volume, headphones and speaker playback, and cleanup when leaving areas. Keep device CPU and initial load low; coordinate with Interface, Combat, Cutscenes, Server (event contract only) and Testing. No other role's files without the owner's coordination.
- Original synthesized or code-composed assets preferred; if a third-party library/sample is ever needed, stop for owner approval and check rights before using it. Do not copy existing tracks, recognizable hooks or protected samples. No music service subscription needed for the planned approach.

**Model/selection recommendation (not a requirement or purchase):** Try Gemini 4 Neon via the owner's Antigravity subscription first, with GPT-6.3 Astra as an alternative if available in their existing agent environment. No verified head-to-head composer benchmark. Director can compare the same cave/duel cue brief with equal time, actual playback in the game and equivalent constraints. Claude or open coding models are acceptable alternatives. The model is used during development only; the player's game must not call a live LLM or generation service.

**First milestone:** produce a small editable in-game audio preview covering (A) warm Hero/Kael camp motif, (B) creepy Brotherhood cave with changing cues, and (C) a short combat/duel with event-triggered drum/parry accents. Include actual-playback evidence, event/loop transition tests for duplicate/stuck sounds, volume and CPU observations on a real phone, and a silent mode. Owner/Director reviews these three examples before expanding to all maps or commissioning other roles. Music must reinforce gameplay, not overpower the mix; UI, render and combat rules stay unchanged. No live merge without normal review.
