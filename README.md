# On the Other Hand

A game about an octopus with a breakfast counter, eight arms, and attention for one of them.
You record a shift as one arm, rewind, and record the next arm working alongside it.

**Play it: https://daysanew.github.io/on-the-other-hand/**

Or open `index.html` in a browser. There is no build step and nothing to install.

| File | What it does |
| --- | --- |
| `sim.js` | The kitchen. Fixed 60 ticks a second, fully deterministic, no drawing. The world is always recomputed from tick 0, which is what makes scrubbing and re-recording possible. |
| `days.js` | The seven days, and the generator for random kitchens. |
| `dolores.js` | A solver that plays by the player's rules. It runs the title screen and "Watch Dolores do it", and throws out random kitchens it can't finish. |
| `audio.js` | The band. Each arm is an instrument that plays only while that arm is working. |
| `draw.js` | Every picture, drawn on a canvas. |
| `main.js` | Recording, the timeline, coaching and saves (in the browser's local storage). |
| `test.js` | `node test.js` checks the rules, that every day can be finished, and that takes replay exactly. `node test.js par` finds the fewest arms each day needs. |

To add a day, add an entry to `DAYS` in `days.js` (stations and seats are angles around the counter), then a waiting target and a tip in `main.js`.
