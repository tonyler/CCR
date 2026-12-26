# Ashen Path Studio

**Current priority.** [Agent commands and local map workflow](../studio/README.md) come first. The CLI now covers scene lines, goals, street names and map additions. The local editor moves objects and route points, draws streets and launches the real game. Next expand terrain and vegetation controls with the level owner. Timeline and quest work follows.

Serve the repository root and visit `/studio/` (on Pages, `/CCR/studio/`). No account, write access or game bundle import. Download each changed file before leaving, replace the matching file on a branch and review the diff. JSON whitespace and number formatting may change.

1. **Quick text.** First release edits both Varnholde scenes in `content/scenes/`. Move dialogue within a segment while keeping cue delays in place. Changing speakers clears the old portrait. Unnamed cast members show no name in game. Adding or removing a line changes the input pauses, so replay the scene. The phone preview uses a still and actual portraits. The browser checks dialogue only. Run `node --test studio/lines.test.mjs` and `node src/cutscenes/check.mjs` for the shared limits and full scene checks. The browser still needs story lines and goals (43 characters) in `src/village/story.json`, then street names in `src/village/varnholde.json` with blank, duplicate and phone fit checks.
2. **Timeline.** Group cues by input and wait boundaries. Connect the existing Three.js level, bridge and runner to a Studio-only host. Play from here needs deterministic replay of prior actor, camera and mood changes, simulated input, muted past effects, isolated flags and a reset that releases temporary actors. Compare seek, normal play and skip outcomes.
3. **Map.** Draw streets, people and props from village data in top view. Use existing placement rules and check paths, collisions and triggers before export.
4. **Quests and lighting.** Link quest steps to places with the content validator. Preview existing mood presets and transitions through the game renderer.

## Deployment

The two scenes, story and village JSON are fetched at runtime. Deploy data edits directly, including existing mood cues. Studio files deploy independently and add zero bytes to the game. Quest files need runtime integration before edits affect play. New cue types, hard-coded goals, renderer changes, new preset logic or changes to bundled game code require an owner change and `npm run build`.
