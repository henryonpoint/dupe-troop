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
| Dash | S or Left Shift | Down | K | RB or RT |
| Throw (hold to aim, let go) | F | M | H | LB |
| Swap with a clone (Swap Shop and player made levels) | T | N | B | LT |
| Back to checkpoint | R | , | P | Y |

- **Clutch:** press the clone key while falling and a clone drops ahead of you to break the fall.
- **Stars:** one for finishing, one for beating the time, one for no splats.
- **Gems:** three per level. They unlock hats.
- **Throwing:** grab a clone or a friend. Hold Jump to aim high or Dash to aim low. Tap Jump three times to wriggle free.
- **Quick chat:** keys 1 to 4.

## Shape powers

| Shape | Power |
|---|---|
| Square | Wind pushes it half as hard, belts cannot move it, and it counts as two on plates |
| Circle | Rolls faster, and its dash sends friends flying |
| Triangle | Clings to walls and jumps off them |
| Oval | Hold Clone while locking to stretch the clone into a bridge |
| Pentagon | Hold Jump while falling to glide |
| Star | Double jump |
| Hexagon | Carries one extra clone |
| Diamond | Shrugs off one hit, then recharges in ten seconds |

## More ways to play

- **Bosses:** one at the end of each of the first five areas. Each is beaten differently: feed Big Glorp clones when he opens wide, drop icicles on Old Man Frost while he naps, throw clones at Chef Scorch's back, stomp on Sir Puffs when he is not sparking, and hold all three buttons to short out The Foreman.
- **Party games** (two or more players): Clone Tag, King of the Goo and Sabotage Race, under Levels.
- **Goo rope:** ties everyone together on any level. Switch it on under Levels.
- **Level maker:** tap Make a level on the title screen. Share copies a link that opens your level.

## Playing online

One person taps **Host online** and shares the 4 letter code. Everyone else opens the same link, types the code and taps **Join**. The host has to keep the game open.

## Files

There is no build step. Open `index.html` through any web server.

| File | What it does |
|---|---|
| `levels.js` | All the levels, bosses and party arenas |
| `sim.js` | Physics, clones, hazards |
| `modes.js` | Throwing, shape powers, swap, rope, party games, bosses |
| `render.js`, `modes-draw.js` | Drawing |
| `maker.js` | Level maker and share codes |
| `net.js` | Online play |
| `audio.js` | Music and sound effects |
| `main.js` | Menus, controls, game loop |
| `test/bot.js` | A robot that plays every level to prove it can be beaten |
| `test/gems.js` | Checks that every gem can be reached |
| `test/boss.js` | A robot that fights every boss |
| `test/net.js` | Two simulated computers playing every mode together |
| `test/lava.js` | Checks that nobody waits for lava to respawn |
| `test/maker.js` | Checks level codes |

Run any test with `node`, for example `node test/bot.js`.

Fonts: Chango and Baloo 2, both under the SIL Open Font License. Online play uses PeerJS.
