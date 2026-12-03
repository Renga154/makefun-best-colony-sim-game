// Dev tool, not part of the game: run the simulation headless and print one line a day.
// Run: node tools/simcheck.mjs [seed] [days] [pilot]   (pilot = 1 lets the autopilot play)
import { STEP_HOURS } from '../game/src/config.js';
import { dateLabel, tideFor } from '../game/src/sim/almanac.js';
import { createWorld, stepWorld } from '../game/src/sim/world.js';
import { foodDays } from '../game/src/sim/needs.js';

const seed = Number(process.argv[2] ?? 7);
const days = Number(process.argv[3] ?? 20);
const usePilot = process.argv[4] === '1';
const world = createWorld(seed);
let pilot = null;
if (usePilot) pilot = (await import('../game/src/autopilot.js')).createAutopilot(world);
const t0 = performance.now();
let lastDay = -1;
while (world.day < days && !world.over) {
  if (pilot) pilot.think(world);
  stepWorld(world, STEP_HOURS);
  if (world.day !== lastDay) {
    lastDay = world.day;
    const s = world.stock;
    const tide = tideFor(world.seed, world.day);
    const built = world.buildings.filter((b) => b.progress >= 1).length;
    const bp = world.buildings.length - built;
    const spirit = world.colonists.reduce((a, p) => a + p.needs.spirit, 0) / Math.max(1, world.colonists.length);
    console.log(
      `${dateLabel(world.day).padEnd(22)} ${world.weather.padEnd(6)} pop ${world.colonists.length} bld ${built}+${bp} ` +
        `salt ${s.salt} fish ${s.fish} bread ${s.bread} pres ${s.preserves} grain ${s.grain} wood ${s.wood} stone ${s.stone} peat ${s.peat} kelp ${s.kelp} tools ${s.tools} rope ${s.rope} ` +
        `food ${foodDays(world).toFixed(1)}d spirit ${spirit.toFixed(0)} lost ${world.stats.rowsLost} | tonight ${tide.kind}`,
    );
  }
}
if (world.over) console.log('OVER:', world.over);
for (const b of world.buildings) {
  const names = b.workers.map((id) => world.colonists.find((p) => p.id === id)?.name.split(' ')[0]).join(',');
  console.log(`  ${b.type.padEnd(12)} @${b.col},${b.row} prog ${b.progress.toFixed(2)} made ${b.made} workers [${names}] ${b.idleReason}`);
}
for (const p of world.colonists) console.log(`  ${p.name.padEnd(16)} ${p.trait.padEnd(9)} job ${p.job ?? '-'} ${p.activity} ${JSON.stringify(p.needs)}`);
console.log('walls held:', [...world.shore].map((s, c) => `${c}:${s}`).join(' '));
console.log(`ledger (latest first):\n  ${world.ledger.slice(0, 12).map((l) => `d${l.day} ${l.text}`).join('\n  ')}`);
console.log(`ran in ${(performance.now() - t0).toFixed(0)} ms`);
