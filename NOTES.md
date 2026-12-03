# SALTMARROW — design notes (internal deliberation, 2026-12-03)

Bounty: best-colony-sim-game-20261203-0200 (deadline 2026-12-04 11:00 JST). The judge sees one contact sheet
(cover fitted in 768x480, the other three small) plus a short outline of file and function names.

## Deliberation
Two sub-agents pitched independently: (A) a designer, four concepts (candle-lit moor, a noise-woken hill, a
sinking bog, a tide colony); (B) a critic, three concepts that each had to show the rule in a still image, plus a list
of the pitfalls that lose pairwise judging. The lead picked one:
- A's favourite, a colony that lives inside one candle's light, reads well at 300px. But it is a dark frame where
  names and numbers get lost, and a radius around a central fire is too close to a known commercial survival
  city-builder.
- B's favourite, a coast where the tide takes a row every night unless the wall is paid in salt, is bright. The rule is
  drawn on the map (sea band, tonight's dashed tide line, red unpaid columns). Its paradox ("salt only comes from the
  flats the sea is about to take") makes the economy pull against itself. The lead took it and tightened the rule.

## The one rule (banner)
**"The sea takes a row every night, unless the wall is paid in salt."**

- Every column of the coast has a shoreline. On a spring-tide night every unwalled column loses its edge row, and a
  storm surge takes two. Anything standing there drowns.
- A Seawall holds its column, but every tide it must be paid salt (2 a spring tide, 4 a surge, nothing at neap).
- Salt is made on the tidal flats, the shallow row in front of the shore. A pan in front of a paid wall is safe for
  good. A pan in front of an open column makes salt for free until the next spring tide drowns it.
- So the player chooses which columns to hold (the town core) and which to let the sea eat (cheap salt now, land
  lost later). Summer salt is stockpiled for the winter surges. Failure is always visible a night ahead: the dashed
  tide line, the "salt due" readout and red unpaid walls.

## World
A salt-making hamlet on a grey-green northern estuary. North: rock and pine on the hill, bog for peat. Middle:
meadow for barley. South: a sand strip, the flats and the sea. Names are invented (Orla Penhallow, Teodric Vane,
Wren Abbot...). Palette: sea-glass green, slate blue, salt white, kelp brown, rust roofs.

## Layout (1280x720 logical canvas, scaled to the window)
- Top bar (0-56): name, ten resources with icons and counts, the date, season, time of day, speed buttons.
- Map (8,60)-(936,700): 29x20 tiles of 32 px.
- Right panel (944-1272): tide almanac (next nights and salt due), then tabs: Colonists, Stores, Ledger.
- Build menu: a parchment window over the map's top-left (the hill and the woods, never the coast).

## Systems
- Day: 06:00-20:00 work, dusk, night. The tide resolves at high water (02:00) with an animation.
- Colonists walk tile paths (BFS), work at their building, carry each batch to the Hall or a Storehouse, go home at
  dusk and sleep. Builders raise blueprints. Needs: food, warmth (peat at home in the cold seasons), rest, spirit.
- Production chains: fish + salt -> preserves; grain + peat -> bread; kelp + peat -> salt (inland boiling);
  ore + peat -> tools; kelp -> rope; rope + wood + tools -> windpump -> polder (land reclaimed from the sea).
- Seasons of 10 days: Thaw, High Sun, Gale, Rime. The tide pattern follows an 8-night moon cycle; storms come in Gale
  and Rime.
- Events from a data table, a few of them with a choice.
