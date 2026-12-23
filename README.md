# Dupe Troop

A 2D co-op platformer where you clone yourself to get through. 1 to 8 players, each a different shape.

**Play:** https://henryonpoint.github.io/dupe-troop/

## How to play

| Move | Player 1 | Player 2 | Player 3 | Gamepad |
|---|---|---|---|---|
| Run | A, D | Left, Right | J, L | Stick or D-pad |
| Jump | W or Space | Up | I | A |
| Clone, then lock it | E | / or Enter | O | X |
| Pop a clone (hold for all) | Q | . | U | B |
| Dash | S or Left Shift | Down | K | LB or RB |
| Back to checkpoint | R | , | P | Y |

- **Clutch:** press the clone key while falling and a clone drops ahead of you to break the fall.
- **Stars:** one for finishing, one for beating the time, one for no splats.
- **Gems:** three per level. They unlock hats.
- **Quick chat:** keys 1 to 4.

## Playing online

One person taps **Host online** and shares the 4 letter code. Everyone else opens the same link, types the code and taps **Join**. The host has to keep the game open.

## Files

There is no build step. Open `index.html` through any web server.

| File | What it does |
|---|---|
| `levels.js` | All 25 levels |
| `sim.js` | Physics, clones, hazards |
| `render.js` | Drawing |
| `net.js` | Online play |
| `audio.js` | Music and sound effects |
| `main.js` | Menus, controls, game loop |
| `test/bot.js` | A robot that plays every level to prove it can be beaten |
| `test/gems.js` | Checks that every gem can be reached |

Run the tests with `node test/bot.js` and `node test/gems.js`.

Fonts: Chango and Baloo 2, both under the SIL Open Font License. Online play uses PeerJS.
