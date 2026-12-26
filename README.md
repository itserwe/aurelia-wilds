# Aurelia Wilds

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/itserwe/aurelia-wilds/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/itserwe/aurelia-wilds/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open-world courier adventure that plays offline in a desktop
browser from its own static files. You are Wren, courier of the island of
Aurelia: one hand-shaped landmass holding five biomes — Frostspire's snow,
the Elder Pinewood, heartland meadows, the Ember Desert and Lantern Port —
joined by a road network you cross on foot or by rover.

## The world

- **12 landmarks** to discover: Lantern Port, Brass Market, Aurelia Castle,
  Millbrook Mill, Elder Pine Grove, Frostspire Peak, Mirror Lake, Ember
  Oasis, Sunstep Pyramid, Cindercone, Gullwing Light and Ribbon Falls.
- **The Courier's Road**: an 8-stop delivery quest chain whose gold route
  beacon leads you across the whole island, port to sun shrine.
- **12 star shards** hidden off the road, NPCs with local gossip, wandering
  deer, rabbits, goats, a camel and a fox.
- **Living systems**: day/night cycle with lamp-lit nights, weather, birds,
  drifting pollen and fireflies, boats bobbing in the harbour, a turning
  windmill, a sweeping lighthouse beam and a smoking volcano.
- **A dressed island**: golden wheat fields around the mill, market stalls
  with striped awnings, festival bunting and lantern arches over the
  courier road, a crowded market square, a fountain plaza, lamp-lit roads, signposts,
  orchards, chimney smoke, foam on the shore and cloud shadows drifting
  over the heartland at golden hour.
- **Full HUD**: vitals and explorer level, compass strip with quest tick,
  circular minimap with route, quest tracker, hotbar, region banner, and a
  parchment world map (**M**) whose pins match the world.

## Controls

WASD / arrows move · Shift sprint or rover boost · F ride the rover ·
E talk / collect / deliver · M world map · N day-night · L lamp ·
Q eat a snack · +/− zoom · mouse leans the camera.

## Run it

Serve `game/` with any static HTTP server and open `game/index.html`.
The hand-in program is `main.ts` (Node 22, standard library only): it
copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library in `vendor/`.

Source is split by job under `game/src/`: `world.js` (island, biomes,
landmarks, quests), `render.js` (isometric renderer and props), `hud.js`
(HUD, minimap, world map), `main.js` (game loop and systems),
`input.js`, `audio.js` (synth music and effects) and `config.js`.
