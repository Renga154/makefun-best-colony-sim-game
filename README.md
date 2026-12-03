[![make.fun · best-colony-sim-game-20261203-0200](https://make.fun/badge/best-colony-sim-game-20261203-0200.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)
[![rank](https://make.fun/badge/best-colony-sim-game-20261203-0200/Renga154/makefun-best-colony-sim-game/rank.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)
[![reward](https://make.fun/badge/best-colony-sim-game-20261203-0200/Renga154/makefun-best-colony-sim-game/reward.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)

# Saltmarrow

**The sea takes a row every night, unless the wall is paid in salt.**

A colony sim on a shrinking estuary. Eight founders raise the Hall of Tallies above the tidal flats. On
every spring tide the sea takes the edge row of each column that no paid Seawall holds, and a storm surge
takes two. Whatever stands there drowns. A wall holds only while it is paid in salt: 2 salt on a spring
tide, 4 on a surge. Salt is made on the very flats the sea is taking. A pan in front of a wall is safe.
A pan on open coast makes free salt until the next spring tide drowns it.

Every building, colonist, tile and icon is drawn in code on a canvas. There are no image files.

![cover](screenshots/1-cover.jpg)

## Run it

No build step and no dependencies: run `node serve.ts`, then open http://localhost:8080 in desktop Chrome.

`?seed=N` fixes the estuary. `?shot=cover|storm|rime|year2` shows the staged screenshot scenes: the real
rules played forward by a rule-abiding autopilot (`game/src/autopilot.js`). `MAKEFUN_OUTPUT_DIR=out node main.ts`
builds the dossier.

## How to play

- **B** opens the build menu: 26 buildings in five categories (Coast, Food, Industry, Homes, Civic). Click
  the map to place a blueprint, which costs its materials at once. Free hands walk over and build it.
- **Click** a building to see its recipe, cycle, workers and output, and to add or remove hands. On a
  Seawall you can stop paying salt and let the column go. Click a colonist to see their needs and trait,
  then click a workplace to send them there.
- **Space** pauses. **1–4** set the speed to 1x, 2x, 4x or 8x. **T** shows or hides tonight's tide line.
  **Tab** cycles through the panel tabs. **H** shows the rules card.
- The **tide almanac** (top right) shows tonight's tide, the salt due, how many columns lie open and what
  will drown. Build a Tide Clock to read four nights ahead. On the map, the tiles the sea takes tonight are
  hatched red, and each paid wall shows its salt.

## The colony

- **Seasons**: Thaw, High Sun, Gale and Rime, each 10 days. Weather (sun, cloud, sea fog, rain, gale, snow,
  hard frost) sets salt yield, work pace and spirit. The moon gives two spring tides every 8 nights.
  Storms come in Gale and Rime.
- **Production chains**: fish + salt → preserves (the Smokehouse competes with the walls for salt);
  grain + peat → bread; kelp + peat → salt (the Boiling House works in any weather); bog iron + peat →
  tools; kelp → rope; rope + wood + tools → Windpump, which drains a flat into polder and gives a row
  back from the sea.
- **Needs**: food (fish spoils fastest; a Granary halves spoilage), warmth (each home burns peat on cold
  nights), rest and spirit (Chapel, ale, weather, homelessness, drownings). A colonist whose spirit stays
  at zero leaves on the next cog. Settlers arrive when there are free beds and spirits are high.
- **People**: every colonist is named and has one of 12 traits (Saltwise, Strong, Swift, Hardy, Devout,
  Cook, Mason, Gloomy, Fisher, Tinker, Sleepy, Farmer) that changes real numbers.
- **Events**: 30 dawn events (wrecks, herring runs, brine blight, salt cogs, the reeve's tithe and more).
  Some of them make you choose.
- **Failure you can see coming**: the hatched tide line, salt due against salt in store, walls that will go
  unpaid, peat nights in hand and food days left are always on screen. Lose the Hall of Tallies and
  Saltmarrow ends.

## Layout

`game/src/sim/` holds the rules (map, almanac, tide, structures, pathing, colonists, production, needs,
world clock). `game/src/data/` holds the tables (buildings, colonists, events). `game/src/render/` holds the
drawing (terrain, building art, colonists, map view, HUD, panel, build menu). `game/src/input.js`,
`main.js`, `shots.js` and `autopilot.js` handle input, the loop and the screenshot scenes. `tools/` holds dev
tools that are not part of the game.

MIT licensed.
