// What the sea and the world bring at dawn. Each morning one event may be drawn by weight, among those
// whose season and condition fit. An event either happens (apply) or asks the player to choose; the
// choice waits on screen, and the autopilot used for the screenshots chooses the first option.
//
// Flags set here last for the day: herring (weirs x2), blight (barley x0.5), workBoost, feast (spirit).

const has = (w, type) => w.has(type);
const add = (w, res, n) => {
  w.stock[res] = Math.max(0, (w.stock[res] ?? 0) + n);
};

export const EVENTS = [
  { id: 'wreck', title: 'Wreck on the Flats', weight: 4, seasons: ['gale', 'rime'], text: 'A broken cog lies on the flats at dawn.', apply: (w) => { add(w, 'wood', 14); add(w, 'rope', 2); return '+14 wood, +2 rope salvaged.'; } },
  { id: 'herring', title: 'Herring Run', weight: 4, seasons: ['thaw', 'highsun'], when: (w) => has(w, 'weir'), text: 'Silver in every channel.', apply: (w) => { w.flags.herring = true; return 'Weirs catch double today.'; } },
  { id: 'blight', title: 'Brine Blight', weight: 2, seasons: ['highsun', 'gale'], when: (w) => has(w, 'barley'), text: 'Salt spray has burned the barley tips.', apply: (w) => { w.flags.blight = true; return 'Barley grows at half pace today.'; } },
  { id: 'seals', title: 'Seals in the Weirs', weight: 2, when: (w) => w.stock.fish > 6, text: 'Grey seals got into the fish store.', apply: (w) => { const n = Math.ceil(w.stock.fish * 0.3); add(w, 'fish', -n); return `-${n} fish.`; } },
  { id: 'amber', title: 'Amber on the Strand', weight: 2, text: 'The ebb left a lump of sea-amber.', apply: (w) => { add(w, 'tools', 1); w.flags.feast = 4; return 'Traded inland for 1 tools; spirits lift.'; } },
  { id: 'kelpstorm', title: 'Kelp Thrown Ashore', weight: 3, seasons: ['gale', 'rime', 'thaw'], text: 'The night storm piled kelp along the sand.', apply: (w) => { add(w, 'kelp', 10); return '+10 kelp.'; } },
  { id: 'saltcrust', title: 'Salt Crust', weight: 3, seasons: ['highsun'], text: 'A dry wind left a white crust on the sand.', apply: (w) => { add(w, 'salt', 6); return '+6 salt raked up.'; } },
  { id: 'fog', title: 'The Long Fog', weight: 2, seasons: ['thaw', 'gale'], text: 'Nobody can see the next house.', apply: (w) => { w.flags.workBoost = 0.85; return 'All work 15% slower today.'; } },
  { id: 'brightday', title: 'A Bright Morning', weight: 3, seasons: ['thaw', 'highsun'], text: 'Larks over the meadow.', apply: (w) => { w.flags.workBoost = 1.15; w.flags.feast = 3; return 'All work 15% faster today.'; } },
  { id: 'rats', title: 'Rats in the Grain', weight: 2, when: (w) => w.stock.grain > 8 && !has(w, 'granary'), text: 'The grain sacks are chewed through.', apply: (w) => { const n = Math.ceil(w.stock.grain * 0.4); add(w, 'grain', -n); return `-${n} grain. A Granary would keep them out.`; } },
  { id: 'peatfire', title: 'Peat Smoulder', weight: 1, seasons: ['highsun'], when: (w) => w.stock.peat > 10, text: 'A dry peat stack caught fire.', apply: (w) => { const n = Math.ceil(w.stock.peat * 0.35); add(w, 'peat', -n); return `-${n} peat.`; } },
  { id: 'driftwood', title: 'Driftwood Tide', weight: 3, text: 'Bleached logs along the tide line.', apply: (w) => { add(w, 'wood', 8); return '+8 wood.'; } },
  { id: 'cold', title: 'Ice in the Pans', weight: 3, seasons: ['rime'], when: (w) => has(w, 'saltpan'), text: 'The pans froze over in the night.', apply: (w) => { w.flags.workBoost = 0.8; return 'Work 20% slower today; salt is scarce.'; } },
  { id: 'feastday', title: 'Feast of the Low Water', weight: 2, seasons: ['highsun'], text: 'The lowest ebb of the year: the whole colony walks the flats.', apply: (w) => { w.flags.feast = 10; return 'Spirit +10 for all.'; } },
  { id: 'illness', title: 'Marsh Ague', weight: 2, seasons: ['gale', 'rime'], when: (w) => w.colonists.length > 6, text: 'A fever from the bog water.', apply: (w, r) => { const p = w.colonists[Math.floor(r() * w.colonists.length)]; p.sick = 1; return `${p.name} is sick for a day.`; } },
  { id: 'gull', title: 'Gull Eggs', weight: 2, seasons: ['thaw'], text: 'The cliffs are full of nests.', apply: (w) => { add(w, 'preserves', 6); return '+6 preserves.'; } },
  { id: 'oreseam', title: 'Red Seam', weight: 1, when: (w) => has(w, 'orepit'), text: 'The bog-iron pit hit a rich red seam.', apply: (w) => { add(w, 'ore', 6); return '+6 bog iron.'; } },
  { id: 'trader', title: 'The Salt Cog', weight: 3, when: (w) => w.stock.salt >= 12, text: 'A trader offers tools for salt.', choice: [
    { label: 'Sell 12 salt for 3 tools', apply: (w) => { add(w, 'salt', -12); add(w, 'tools', 3); return 'Sold 12 salt for 3 tools.'; } },
    { label: 'Keep the salt for the walls', apply: () => 'The cog sails on.' },
  ] },
  { id: 'grainship', title: 'Grain Barge', weight: 3, when: (w) => w.stock.salt >= 10, text: 'A barge from upriver wants salt for grain.', choice: [
    { label: 'Trade 10 salt for 18 grain', apply: (w) => { add(w, 'salt', -10); add(w, 'grain', 18); return 'Traded 10 salt for 18 grain.'; } },
    { label: 'Send it away', apply: () => 'The barge turns back upriver.' },
  ] },
  { id: 'stonemason', title: 'A Wandering Mason', weight: 2, when: (w) => w.stock.preserves >= 6, text: 'A mason will cut stone for a week of food.', choice: [
    { label: 'Pay 6 preserves for 20 stone', apply: (w) => { add(w, 'preserves', -6); add(w, 'stone', 20); return 'The mason cut 20 stone.'; } },
    { label: 'No food to spare', apply: () => 'The mason walks on.' },
  ] },
  { id: 'tithe', title: 'The Reeve\'s Tithe', weight: 2, seasons: ['gale'], when: (w) => w.stock.salt >= 8, text: 'The river reeve demands his salt tithe.', choice: [
    { label: 'Pay 8 salt', apply: (w) => { add(w, 'salt', -8); return 'Paid 8 salt to the reeve.'; } },
    { label: 'Refuse (spirit -8)', apply: (w) => { w.flags.feast = -8; return 'The reeve leaves cursing; the colony is uneasy.'; } },
  ] },
  { id: 'pilgrims', title: 'Pilgrims of the Ebb', weight: 2, when: (w) => has(w, 'chapel'), text: 'Pilgrims pray at the chapel and leave gifts.', apply: (w) => { add(w, 'bread', 6); w.flags.feast = 5; return '+6 bread, spirit +5.'; } },
  { id: 'pupseason', title: 'Seal Pups', weight: 2, seasons: ['rime'], text: 'Pups on the sandbar: nobody will touch the weirs.', apply: (w) => { w.flags.feast = 3; return 'A quiet, kind morning.'; } },
  { id: 'eels', title: 'Eel Glut', weight: 2, seasons: ['gale'], when: (w) => has(w, 'smokehouse'), text: 'Eels thick in the ditches.', apply: (w) => { add(w, 'fish', 10); return '+10 fish for the smokehouse.'; } },
  { id: 'brokenrake', title: 'Broken Tools', weight: 2, when: (w) => w.stock.tools > 2, text: 'A cold snap cracked the iron.', apply: (w) => { add(w, 'tools', -1); return '-1 tools.'; } },
  { id: 'rainbarrel', title: 'Sweet Rain', weight: 2, seasons: ['thaw'], when: (w) => has(w, 'barley'), text: 'Soft rain on the meadow.', apply: (w) => { add(w, 'grain', 6); return '+6 grain.'; } },
  { id: 'nightwatch', title: 'Lantern on the Water', weight: 1, when: (w) => has(w, 'lighthouse'), text: 'The light brought a lost boat home.', apply: (w) => { add(w, 'salt', 5); add(w, 'fish', 6); return '+5 salt, +6 fish as thanks.'; } },
  { id: 'mudslide', title: 'Bog Slump', weight: 1, seasons: ['gale', 'thaw'], when: (w) => has(w, 'peatcut'), text: 'The cut bank slumped in the rain.', apply: (w) => { add(w, 'peat', -4); return '-4 peat.'; } },
  { id: 'songs', title: 'Songs at the Hall', weight: 2, when: (w) => w.stock.ale > 2, text: 'Ale and old songs late into the night.', apply: (w) => { w.flags.feast = 6; return 'Spirit +6.'; } },
  { id: 'surveyor', title: 'The Surveyor', weight: 1, text: 'A surveyor charts the shoreline: "It was ten rows further out in my father\'s day."', apply: (w) => { w.flags.feast = 2; return 'The colony looks at the sea differently.'; } },
];
