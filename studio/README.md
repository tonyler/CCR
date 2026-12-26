# Studio for agents

Run from the repository root with Node 22.18+ and npm ci. Use the CLI for small edits. Read only the segment or layer you need. No account or model calls. Output paths must be new. A dash reads stdin or writes stdout. Errors go to stderr with exit code 1.

```sh
node studio/cli.mjs help
node studio/cli.mjs show yard after_spar
node studio/cli.mjs line yard - after_spar 0 set kael "Watch your left." | node studio/cli.mjs check -
node studio/cli.mjs goal story goals.json well "Return to the well"
node studio/cli.mjs street map streets.json market "Market Row"
node studio/cli.mjs assets
node studio/cli.mjs show map streets
node studio/cli.mjs place map draft.json v_house_b -26 -25
node studio/cli.mjs serve draft.json
```

Open http://127.0.0.1:8276/studio/map.html in a local browser. Without a file, serve starts with Varnholde. Play in 3D opens the existing game in another tab with the latest in-memory map. One local session per server. Save downloads the full JSON. Stop with Ctrl+C. This tool needs the local server. The separate dialogue page still works on Pages.

## A small design file

For multiple additions, write only the relevant native arrays in additions.json. Coordinates are metres east and south, rotation is radians. Existing streets, story anchors and people stay in place.

```json
{
  "buildings": [{"asset":"v_house_b","at":[-26,-25],"rot":0}],
  "props": [{"asset":"v_bench","at":[-31,-24]}],
  "streets": [{"id":"north-court","name":"North Court","from":[-18,-14],"to":[-26,-21],"width":4}]
}
```

```sh
node studio/cli.mjs extend map court.json additions.json
node studio/cli.mjs check court.json
node studio/cli.mjs serve court.json
```

Routes also append via extend. For replacements, edit a complete copy of src/village/varnholde.json and check it. Review changes before replacing any game file. Dialogue indices start at zero within a segment. Changing speaker clears the portrait. Story check covers goal lengths only. Scene check uses the game checker and art files.

Map checks use the game plan for spawn, route points and story locations, plus a half-metre flood fill for story access. House spacing is approximate. Test walking, prop overlap, thin fences, camera occlusion and scripted fights in game. Terrain, vegetation, fixed story actors and the town boundary follow the existing game. This builds Varnholde variants, not independent chapters.

Run node --test studio/*.test.mjs after changes.
