// Dupe Troop levels. Units are tiles (48px). y grows downward.
// Tiles: '#' ground  '~' deadly liquid  'I' cracking tile  'V' falling spike
//        'B' bouncer  'F' flame jet  'X' anti-clone field  '1'-'9' button  'a'-'f' door
//        '^' floor spikes (locked clones cover them)
//        'R' 'L' conveyor belt (right, left)
//        'Y' clone gate (clones pass, players do not)  'M' floor that melts away in party games
//        'C' checkpoint  'E' exit  'S' spawn  'K' jelly wall (dash through)
// gems: three per level. crush: [x, y, to] slams from y to floor row to. lasers: d is the direction r l u d.
// balls: patrolling spike balls. par: seconds to beat for a star.
const AREAS = [
  { key: 'goo',  name: 'Slime Works' },
  { key: 'ice',  name: 'Frostbite' },
  { key: 'hot',  name: 'Hot Sauce' },
  { key: 'sky',  name: 'Cloud Nine' },
  { key: 'works', name: 'The Dupe Works' },
  { key: 'swap', name: 'The Swap Shop' },
];
// Boss arena: 28 tiles wide, two ledges to hide on
const arena = ({ r, p }) => { r(0, 12, 28, 4, '#'); r(0, 0, 1, 12, '#'); r(27, 0, 1, 12, '#'); r(0, 0, 28, 1, '#'); r(4, 10, 4, 1, '#'); r(20, 10, 4, 1, '#'); p(2, 11, 'S'); p(14, 11, 'E'); };
const arenaIce = h => { arena(h); h.p(5, 9, '1'); h.p(22, 9, '2'); }, arenaWorks = h => { arena(h); h.p(5, 9, '1'); h.p(11, 11, '2'); h.p(22, 9, '3'); };
function L(o, build) {
  const g = Array.from({ length: o.h }, () => Array(o.w).fill(' '));
  const r = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j] && i >= 0 && i < o.w) g[j][i] = c; };
  const p = (x, y, c) => r(x, y, 1, 1, c);
  // pit(x,w): cut the floor (row 12) and fill the bottom with liquid
  const pit = (x, w, row = 12) => { r(x, row, w, o.h - row, ' '); r(x, o.h - 2, w, 2, '~'); };
  build({ r, p, pit });
  return Object.assign({ mp: [], wind: [], signs: [], doors: {}, need: {}, clones: 4, gems: [], par: 60 }, o, { g });
}
const LEVELS = [
  L({ area: 0, name: 'Split Decision', gems: [[11, 7.2], [33.5, 9], [59.5, 4.5]], w: 80, h: 16, clones: 3, par: 45, doors: { a: [1] },
      signs: [[5, 'Run and jump'], [15, 'Clone (E), park it by the wall, then lock it (E)'], [25.5, 'Clones can lock in mid air too'], [45, 'Buttons need a body. Any body.'], [57.5, 'Q pops your last clone. Hold Q for all.'], [63.3, 'Dash (S) through the jelly'], [71.5, 'Hold F to grab a clone or friend. Let go to throw!']] },
    ({ r, p, pit }) => { r(0, 12, 80, 4, '#'); p(3, 11, 'S'); r(10, 10, 2, 2, '#'); r(20, 9, 3, 3, '#'); pit(30, 8); p(42, 11, 'C'); p(50, 11, '1'); r(56, 0, 1, 9, '#'); r(56, 9, 1, 3, 'a'); r(66, 0, 1, 8, '#'); r(66, 8, 1, 4, 'K'); p(74, 11, 'E'); }),

  L({ area: 0, name: 'Heavy Meddling', gems: [[16, 8], [48, 4], [64.5, 6]], par: 80, balls: [{ x: 16, y: 6.5, dy: 4.8, t: 4.4 }, { x: 73, y: 5.55, dx: 4, t: 2.8 }], w: 86, h: 16, clones: 4, doors: { a: [1], b: [2, 3] }, need: { 1: 3 },
      mp: [{ x: 10.5, y: 12, w: 3, dx: 8, dy: 0, t: 7 }],
      signs: [[27, 'This plate wants 3 blobs. Clones count. Stacking counts.'], [43, 'Two buttons, one door']] },
    ({ r, p, pit }) => { r(0, 12, 86, 4, '#'); p(3, 11, 'S'); pit(10, 12); p(24, 11, 'C'); r(30, 11, 3, 1, '1'); r(38, 0, 1, 9, '#'); r(38, 9, 1, 3, 'a'); p(41, 11, 'C'); r(47, 7, 4, 5, '#'); p(49, 6, '2'); p(55, 11, '3'); r(60, 0, 1, 9, '#'); r(60, 9, 1, 3, 'b'); p(63, 11, 'C'); p(67, 12, 'B'); r(70, 6, 16, 6, '#'); p(80, 5, 'E'); }),

  L({ area: 0, name: 'Sticky Situation', gems: [[17, 8.5], [38, 9.2], [62, 5.5]], w: 84, h: 16, par: 75, doors: { a: [1] }, need: { 1: 2 },
      balls: [{ x: 14.5, y: 6, dy: 6, t: 2.8 }, { x: 20.5, y: 6, dy: 6, t: 2.4, ph: .5 }, { x: 34, y: 11.55, dx: 9, t: 4.4 }, { x: 60, y: 11.55, dx: 5, t: 2.6 }],
      signs: [[6, 'Jump, then dash (S) in the air'], [30.5, 'Dash through, then watch your toes'], [48, 'Two on the plate up there']] },
    ({ r, p, pit }) => { r(0, 12, 84, 4, '#'); p(3, 11, 'S'); pit(10, 14); p(27, 11, 'C'); r(32, 0, 13, 8, '#'); r(32, 8, 1, 4, 'K'); p(46, 11, 'C'); r(53, 7, 5, 5, '#'); r(54, 6, 2, 1, '1'); r(67, 0, 1, 9, '#'); r(67, 9, 1, 3, 'a'); p(70, 11, 'C'); r(73, 0, 1, 8, '#'); r(73, 8, 1, 4, 'K'); p(79, 11, 'E'); }),

  L({ area: 0, name: 'Bounce House', w: 22, h: 35, par: 55, gems: [[11, 27], [4, 16.6], [19, 9]],
      balls: [{ x: 12.6, y: 15.55, dx: 3.6, t: 3 }],
      signs: [[4, 'Boing', 29], [17.5, 'You will need yourself', 24]] },
    ({ r, p }) => { r(0, 0, 1, 35, '#'); r(21, 0, 1, 35, '#'); r(0, 32, 22, 3, '#'); p(3, 31, 'S'); p(10, 32, 'B'); r(13, 26, 8, 1, '#'); p(18, 25, 'C'); r(1, 22, 8, 1, '#'); p(3, 21, 'C'); p(7, 22, 'B'); r(11, 16, 10, 1, '#'); p(19, 15, 'C'); r(1, 12, 12, 1, '#'); r(6, 0, 1, 8, '#'); r(6, 8, 1, 4, 'K'); p(3, 11, 'E'); }),

  L({ area: 0, name: 'Go Big or Goo Home', w: 90, h: 16, par: 90, doors: { a: [1, 2] }, need: { 2: 2 }, gems: [[14, 8.5], [41, 3.2], [70.5, 8]],
      balls: [{ x: 25, y: 6, dy: 6, t: 2.6 }, { x: 44.5, y: 7, dy: 4.4, t: 2.4 }, { x: 70.5, y: 5.5, dy: 6, t: 2.8 }],
      signs: [[5, 'Big gap. Bring friends. Or be them.'], [34, 'One up high, two down low'], [59.5, 'Smash and fly']] },
    ({ r, p, pit }) => { r(0, 12, 90, 4, '#'); p(3, 11, 'S'); pit(9, 21); r(19, 12, 2, 4, '#'); p(31, 11, 'C'); p(37, 12, 'B'); r(40, 6, 3, 6, '#'); p(41, 5, '1'); r(47, 11, 2, 1, '2'); r(54, 0, 1, 9, '#'); r(54, 9, 1, 3, 'a'); p(57, 11, 'C'); r(62, 0, 1, 8, '#'); r(62, 8, 1, 4, 'K'); pit(66, 9); p(77, 11, 'C'); p(84, 11, 'E'); }),

  L({ area: 0, name: 'Big Glorp', w: 28, h: 16, par: 90, boss: 'goo', signs: [[14, 'Feed it a clone when its mouth is open', 5]] }, arena),

  L({ area: 1, name: 'Thin Ice', gems: [[13, 9.4], [56, 3], [66, 8]], par: 70, balls: [{ x: 67, y: 7, dy: 6, t: 2.8 }], w: 104, h: 16, clones: 4, doors: { a: [1] },
      signs: [[5, 'Cracked ice will not wait for you'], [19, 'Look up'], [58, 'A locked clone never cracks'], [82.5, 'Locked clones make great umbrellas']] },
    ({ r, p, pit }) => { r(0, 12, 104, 4, '#'); p(3, 11, 'S'); pit(9, 9); r(9, 12, 9, 1, 'I'); r(21, 0, 14, 8, '#'); [23, 26, 29, 32].forEach(x => p(x, 8, 'V')); p(36, 11, 'C');
      pit(39, 14); r(40, 11, 3, 1, 'I'); r(44, 9, 3, 1, 'I'); r(48, 7, 3, 1, 'I'); r(52, 6, 9, 10, '#'); p(54, 5, 'C'); pit(61, 18); r(69, 12, 4, 1, 'I'); p(80, 11, 'C');
      r(84, 0, 10, 7, '#'); [85, 86, 88, 90].forEach(x => p(x, 7, 'V')); p(88, 11, '1'); r(93, 7, 1, 2, '#'); r(93, 9, 1, 3, 'a'); p(99, 11, 'E'); }),

  L({ area: 1, name: 'Cold Shoulders', gems: [[19, 23.3], [2, 19.4], [19, 7.2]], par: 65, balls: [{ x: 14, y: 17.55, dx: 2.4, t: 3 }], w: 22, h: 32, clones: 4,
      signs: [[7, 'Going up. Stand on yourself.', 27]] },
    ({ r, p }) => { r(0, 0, 1, 32, '#'); r(21, 0, 1, 32, '#'); r(0, 30, 22, 2, '#'); p(3, 29, 'S'); r(12, 26, 9, 1, '#'); r(1, 22, 8, 1, 'I'); r(1, 22, 5, 1, '#'); r(10, 18, 11, 1, '#'); p(18, 17, 'C');
      r(1, 14, 12, 1, '#'); [4, 7].forEach(x => p(x, 15, 'V')); p(3, 13, 'C'); r(15, 10, 6, 1, 'I'); r(17, 10, 4, 1, '#'); r(1, 7, 12, 1, '#'); p(4, 6, 'E'); }),

  L({ area: 1, name: 'Snow Way Out', gems: [[12, 9.4], [42, 9], [73, 9.4]], w: 88, h: 16, par: 45,
      balls: [{ x: 21, y: 6, dy: 6, t: 2.6 }, { x: 43, y: 6.5, dy: 6, t: 3 }],
      signs: [[5, 'Jump and dash. Do not stop.'], [35.5, 'This one needs a clone'], [60, 'Dash!']] },
    ({ r, p, pit }) => { r(0, 12, 88, 4, '#'); p(3, 11, 'S'); pit(9, 25); r(15, 12, 3, 1, 'I'); r(24, 12, 3, 1, 'I'); r(33, 12, 5, 4, '#'); p(35, 11, 'C'); pit(38, 19); r(47, 12, 4, 1, 'I'); p(58, 11, 'C'); r(62, 0, 14, 8, '#'); [64, 66, 68, 71, 73, 75].forEach(x => p(x, 8, 'V')); r(70, 8, 1, 4, 'K'); p(82, 11, 'E'); }),

  L({ area: 1, name: 'Slip and Slide', w: 74, h: 16, par: 65, gems: [[14, 9.5], [30, 8], [51, 7.5]],
      balls: [{ x: 30, y: 5.5, dy: 6.5, t: 2.8 }],
      signs: [[5, 'Thin floor, sharp ceiling'], [38.5, 'Up, then a rough landing'], [60.5, 'Told you']] },
    ({ r, p, pit }) => { r(0, 12, 74, 4, '#'); p(3, 11, 'S'); pit(9, 12); r(9, 12, 12, 1, 'I'); r(8, 0, 14, 8, '#'); [11, 14, 17, 20].forEach(x => p(x, 8, 'V')); p(23, 11, 'C'); pit(27, 6); p(35, 11, 'C'); r(42, 7, 5, 5, '#'); p(44, 6, 'C'); r(47, 11, 7, 1, '^'); p(58, 11, 'C'); p(67, 11, 'E'); }),

  L({ area: 1, name: 'Whiteout', w: 82, h: 16, par: 80, doors: { a: [1] }, gems: [[20, 10], [43.5, 8], [61, 4.5]],
      wind: [{ x: 12, y: 9, w: 16, h: 3, fx: -5000, fy: 0, on: 2.2, off: 2.3 }], balls: [{ x: 43.5, y: 6.5, dy: 6, t: 2.8 }],
      signs: [[6, 'Blizzard! Clones make good walls'], [31, 'No standing around'], [57, 'One more wall']] },
    ({ r, p, pit }) => { r(0, 12, 82, 4, '#'); p(3, 11, 'S'); r(12, 0, 16, 9, '#'); p(30, 11, 'C'); pit(34, 18); r(38, 12, 3, 1, 'I'); r(46, 12, 3, 1, 'I'); p(54, 11, 'C'); r(60, 8, 3, 4, '#'); p(65, 11, 'C'); p(68, 11, '1'); r(66, 0, 5, 7, '#'); p(67, 7, 'V'); p(69, 7, 'V'); r(73, 0, 1, 9, '#'); r(73, 9, 1, 3, 'a'); p(78, 11, 'E'); }),

  L({ area: 1, name: 'Old Man Frost', w: 28, h: 16, par: 90, boss: 'ice', signs: [[14, 'When he naps, press the button on the far ledge', 5]] }, arenaIce),

  L({ area: 2, name: 'Hot Feet', gems: [[14.5, 9.4], [32, 8.5], [58, 9.3]], par: 70, balls: [{ x: 41.3, y: 7, dy: 5.5, t: 2.6 }], w: 78, h: 16, clones: 4, jet: { on: 1.6, off: 1.5 }, jets2: { from: 52, on: 2.4, off: 1.35 },
      mp: [{ x: 27, y: 12, w: 3, dx: 6, dy: 0, t: 6 }],
      signs: [[5, 'Wait for the burp, then go'], [50, 'Park a clone on a burner to plug it']] },
    ({ r, p, pit }) => { r(0, 12, 78, 4, '#'); p(3, 11, 'S'); r(8, 0, 12, 9, '#'); [10, 13, 16].forEach(x => p(x, 12, 'F')); p(22, 11, 'C'); pit(26, 21); r(37, 12, 3, 4, '#'); p(48, 11, 'C'); r(52, 0, 12, 9, '#'); r(54, 12, 8, 1, 'F'); p(66, 11, 'C'); p(72, 11, 'E'); }),

  L({ area: 2, name: 'High Tide', gems: [[16, 9.5], [37.5, 7.5], [64, 8.5]], par: 100, w: 92, h: 16, clones: 4, tide: { lo: 13.6, hi: 9, t: 18 }, doors: { a: [1] },
      signs: [[4, 'The sauce comes and goes. Mostly comes.', 7], [53, 'Locked clones do not mind the sauce', 7]] },
    ({ r, p }) => { r(0, 12, 92, 4, '#'); r(0, 8, 8, 4, '#'); p(3, 7, 'S'); r(24, 8, 6, 4, '#'); p(27, 7, 'C'); r(37, 10, 2, 2, '#'); r(46, 8, 10, 4, '#'); p(50, 7, 'C'); p(64, 11, '1'); r(72, 8, 20, 4, '#'); p(74, 7, 'C'); r(78, 0, 1, 5, '#'); r(78, 5, 1, 3, 'a'); p(86, 7, 'E'); }),

  L({ area: 2, name: 'Extra Spicy', gems: [[22, 9.5], [36.5, 5.5], [58, 5.2]], w: 74, h: 16, par: 90, tide: { lo: 13.6, hi: 9, t: 18 }, jet: { on: 1.3, off: 1.7 }, doors: { a: [1] }, need: { 1: 3 },
      mp: [{ x: 31.5, y: 8.4, w: 3, dx: 5.5, dy: 0, t: 5 }], balls: [{ x: 43.8, y: 3.5, dy: 5.5, t: 2.6 }, { x: 56.5, y: 7.55, dx: 2.6, t: 2 }],
      signs: [[4, 'Go when the sauce goes', 5], [51.5, 'Three on the plate', 5]] },
    ({ r, p }) => { r(0, 12, 74, 4, '#'); r(0, 8, 8, 4, '#'); p(3, 7, 'S'); r(13, 0, 1, 8, '#'); r(13, 8, 1, 4, 'K'); p(18, 12, 'F'); r(25, 8, 6, 4, '#'); p(27, 7, 'C'); r(31, 12, 17, 2, ' '); r(31, 14, 17, 2, '~'); r(48, 8, 26, 4, '#'); p(49, 7, 'C'); r(52, 7, 3, 1, '1'); r(61, 0, 1, 5, '#'); r(61, 5, 1, 3, 'a'); p(63, 7, 'C'); p(68, 7, 'E'); }),

  L({ area: 2, name: 'Plug and Play', w: 74, h: 16, par: 85, jet: { on: 2, off: 1.5 }, jets2: { from: 0, on: 2, off: 1.5 }, doors: { a: [1] }, need: { 1: 2 }, gems: [[16.5, 9.3], [37, 7.5], [62, 5]],
      mp: [{ x: 29, y: 12, w: 3, dx: 4, dy: 0, t: 5 }], balls: [{ x: 57, y: 11.55, dx: 2.6, t: 2.4 }],
      signs: [[5, 'So many burners, so few of you'], [26, 'Hot landing'], [49.5, 'Two on the plate']] },
    ({ r, p, pit }) => { r(0, 12, 74, 4, '#'); p(3, 11, 'S'); r(8, 0, 18, 9, '#'); r(10, 12, 14, 1, 'F'); p(27, 11, 'C'); pit(29, 17); r(36, 12, 4, 4, '#'); p(37, 12, 'F'); p(38, 12, 'F'); p(47, 11, 'C'); r(52, 11, 2, 1, '1'); r(61, 0, 1, 4, '#'); r(64, 0, 1, 9, '#'); r(64, 9, 1, 3, 'a'); p(69, 11, 'E'); }),

  L({ area: 2, name: 'Rising Sauce', w: 22, h: 38, par: 50, tide: { lo: 37.4, hi: 17.6, t: 40 }, gems: [[19, 29], [2.5, 20.5], [19.5, 12]],
      signs: [[6, 'Climb. The sauce is climbing too.', 32]] },
    ({ r, p }) => { r(0, 0, 1, 38, '#'); r(21, 0, 1, 38, '#'); r(0, 35, 22, 3, '#'); p(3, 34, 'S'); r(12, 31, 9, 1, '#'); r(1, 27, 9, 1, '#'); r(12, 23, 9, 1, '#'); r(1, 19, 9, 1, '#'); r(12, 15, 9, 1, '#'); p(18, 14, 'C'); r(1, 11, 9, 1, '#'); p(4, 10, 'E'); }),

  L({ area: 2, name: 'Chef Scorch', w: 28, h: 16, par: 90, boss: 'hot', signs: [[14, 'Throw clones at his back. The pan blocks the front!', 5]] }, arena),

  L({ area: 3, name: 'Blown Away', gems: [[15, 5.4], [31, 5.4], [59, 3]], par: 75, balls: [{ x: 76.5, y: 3, dy: 5, t: 2.8 }], w: 92, h: 18, clones: 4,
      wind: [{ x: 25, y: 5, w: 16, h: 3, fx: -5200, fy: 0, on: 2.6, off: 2.4 }, { x: 58, y: 2, w: 3, h: 14, fx: 0, fy: -3600, on: 1, off: 0 }],
      signs: [[4, 'Bounce'], [21.5, 'Hide from the wind behind a locked clone', 5], [55, 'Updraft']] },
    ({ r, p }) => { r(0, 13, 9, 5, '#'); p(3, 12, 'S'); p(8, 13, 'B'); r(12, 8, 13, 3, '#'); p(18, 7, 'C'); r(25, 8, 20, 3, '#'); r(25, 0, 16, 5, '#'); p(43, 7, 'C'); r(46, 10, 3, 1, 'I'); r(50, 12, 6, 2, '#'); p(52, 11, 'C'); r(62, 4, 8, 3, '#'); p(64, 3, 'C'); r(72, 6, 3, 1, 'I'); r(82, 7, 10, 3, '#'); p(88, 6, 'E'); }),

  L({ area: 3, name: 'Head in the Clouds', gems: [[20.5, 10], [41, 8.4], [80.5, 4.5]], w: 98, h: 18, par: 65,
      wind: [{ x: 33, y: 8, w: 17, h: 3, fx: -5200, fy: 0, on: 2.4, off: 1.9 }], balls: [{ x: 21, y: 6, dy: 7, t: 2.6 }, { x: 63.5, y: 4.55, dx: 3.4, t: 2.4 }],
      signs: [[4, 'Leap of faith. Plus a dash.', 9], [29.5, 'Two gusts, one hiding spot', 8], [67.5, 'No clones past the fizz', 1]] },
    ({ r, p }) => { r(0, 13, 9, 5, '#'); p(3, 12, 'S'); r(15, 13, 3, 1, 'I'); r(24, 12, 2, 1, 'I'); r(26, 11, 28, 3, '#'); p(28, 10, 'C'); r(33, 0, 17, 8, '#'); p(51, 10, 'C'); p(53, 11, 'B'); r(57, 5, 12, 3, '#'); p(60, 4, 'C'); r(70, 0, 1, 18, 'X'); r(75, 6, 3, 1, 'I'); r(84, 7, 14, 3, '#'); p(93, 6, 'E'); }),

  L({ area: 3, name: 'Clutch or Crash', gems: [[16, 11], [2.5, 22], [21, 33]], w: 24, h: 46, down: true, par: 45,
      balls: [{ x: 12, y: 26.55, dx: 2.6, t: 2.6 }],
      signs: [[4.5, 'Fall, then press E before you hit', 5], [6.5, 'The clone will not hold for long', 15], [14, 'Clutch, jump, dash', 27]] },
    ({ r, p }) => { r(0, 0, 1, 46, '#'); r(23, 0, 1, 46, '#'); r(1, 6, 9, 1, '#'); p(3, 5, 'S'); r(6, 17, 17, 1, '#'); r(10, 16, 13, 1, '^'); p(7, 16, 'C'); r(1, 27, 17, 1, '#'); r(1, 26, 8, 1, '^'); p(10, 26, 'C'); r(1, 40, 22, 6, '#'); r(14, 39, 9, 1, '^'); p(5, 39, 'E'); }),

  L({ area: 3, name: 'All Together Now', gems: [[26, 8.5], [52, 3], [86, 5.5]], par: 95, balls: [{ x: 36.3, y: 7.5, dy: 5, t: 2.6 }, { x: 60, y: 6.5, dy: 5, t: 2.4 }], w: 104, h: 18, clones: 5, doors: { a: [1], b: [2, 3] }, need: { 1: 4 },
      mp: [{ x: 73, y: 11, w: 3, dx: 0, dy: -5, t: 6 }, { x: 82, y: 9, w: 3, dx: 6, dy: 0, t: 5 }],
      signs: [[6, 'Four on the plate'], [31, 'Mind the gap, then the button'], [69, 'No clones past the fizz']] },
    ({ r, p }) => { r(0, 12, 22, 4, '#'); p(3, 11, 'S'); r(10, 11, 4, 1, '1'); r(18, 0, 1, 9, '#'); r(18, 9, 1, 3, 'a'); p(20, 11, 'C'); r(24, 11, 3, 1, 'I'); r(28, 12, 6, 4, '#'); p(29, 11, 'C'); r(43, 12, 27, 4, '#'); p(45, 11, 'C'); p(48, 12, 'B'); r(50, 6, 5, 1, '#'); p(53, 5, '2'); p(57, 11, '3'); r(62, 0, 1, 9, '#'); r(62, 9, 1, 3, 'b'); p(65, 11, 'C'); r(68, 0, 1, 12, 'X'); r(77, 7, 4, 2, '#'); p(78, 6, 'C'); r(92, 8, 12, 4, '#'); p(98, 7, 'E'); }),

  L({ area: 3, name: 'Jet Stream', w: 90, h: 20, par: 60, gems: [[12.5, 2.4], [38.5, 6], [66.5, 2.6]],
      wind: [{ x: 11, y: 3, w: 4, h: 16, fx: 0, fy: -3600, on: 1, off: 0 }, { x: 22, y: 0, w: 20, h: 13, fx: 1000, fy: 0, on: 1, off: 0 }],
      balls: [{ x: 66, y: 5.5, dy: 6, t: 2.8 }],
      signs: [[5, 'Catch the draft', 10], [19.5, 'Wind at your back. Leap.', 4], [54, 'Goodbye, clones', 1.2]] },
    ({ r, p }) => { r(0, 14, 9, 6, '#'); p(3, 13, 'S'); r(17, 6, 5, 2, '#'); p(19, 5, 'C'); r(28, 9, 10, 2, '#'); r(43, 9, 6, 2, '#'); p(44, 8, 'C'); p(47, 9, 'B'); r(51, 3, 6, 2, '#'); p(53, 2, 'C'); r(58, 0, 1, 20, 'X'); r(61, 5, 3, 1, 'I'); r(69, 6, 3, 1, 'I'); r(76, 7, 14, 3, '#'); p(84, 6, 'E'); }),

  L({ area: 3, name: 'Sir Puffs', w: 28, h: 16, par: 90, boss: 'sky', signs: [[14, 'Jump on his head, but not when he sparks', 5]] }, arena),

  L({ area: 4, name: 'Assembly Required', w: 88, h: 16, par: 75, doors: { a: [1] }, gems: [[14.9, 9.4], [36, 8.7], [58, 8.7]],
      crush: [{ x: 12, y: 7, to: 12, w: 2, t: 2.6 }, { x: 17, y: 7, to: 12, w: 2, t: 2.6, ph: .5 }, { x: 68, y: 6, to: 12, w: 3, t: 2.4 }],
      lasers: [{ x: 44, y: 11, d: 'l', on: 2, off: 2 }],
      signs: [[5, 'A locked clone will prop up a crusher'], [25.5, 'Clones stop lasers. You do not.'], [65, 'Lock it quick']] },
    ({ r, p, pit }) => { r(0, 12, 88, 4, '#'); p(3, 11, 'S'); r(8, 0, 15, 7, '#'); r(10, 12, 11, 1, 'L'); p(24, 11, 'C'); r(27, 11, 1, 1, '#'); r(28, 0, 16, 8, '#'); r(44, 11, 1, 1, '#'); p(47, 11, 'C'); pit(49, 13); r(52, 12, 3, 1, 'R'); r(57, 12, 3, 1, 'L'); p(63, 11, 'C'); r(66, 0, 7, 6, '#'); p(69, 11, '1'); r(76, 0, 1, 9, '#'); r(76, 9, 1, 3, 'a'); p(82, 11, 'E'); }),

  L({ area: 4, name: 'Under Pressure', w: 92, h: 16, par: 80, doors: { a: [1] }, need: { 1: 3 }, gems: [[20.5, 9], [44, 6], [61, 8]],
      crush: [{ x: 37, y: 5, to: 12, w: 5, t: 3.2 }], mp: [{ x: 52.5, y: 12, w: 3, dx: 13, dy: 0, t: 8 }],
      lasers: [{ x: 13, y: 6, d: 'd', on: 1.2, off: 1.4 }, { x: 18, y: 6, d: 'd', on: 1.2, off: 1.4, ph: 2 }, { x: 23, y: 6, d: 'd', on: 1.2, off: 1.4, ph: 1.4 }, { x: 58, y: 3, d: 'd', on: 1.1, off: 1.9, ph: 1.8 }, { x: 64, y: 3, d: 'd', on: 1.1, off: 1.9, ph: .6 }],
      signs: [[5.5, 'The belt is not on your side'], [34, 'Three on the plate, one big problem'], [50, 'Pick your ride carefully']] },
    ({ r, p, pit }) => { r(0, 12, 92, 4, '#'); p(3, 11, 'S'); r(9, 0, 20, 6, '#'); r(9, 12, 18, 1, 'R'); p(31, 11, 'C'); r(37, 0, 5, 5, '#'); r(38, 11, 3, 1, '1'); r(46, 0, 1, 9, '#'); r(46, 9, 1, 3, 'a'); p(48, 11, 'C'); pit(52, 18); r(56, 0, 10, 3, '#'); p(72, 11, 'C'); r(77, 0, 1, 8, '#'); r(77, 8, 1, 4, 'K'); p(85, 11, 'E'); }),

  L({ area: 4, name: 'Quality Control', w: 84, h: 30, par: 90, gems: [[16.5, 15], [34.5, 21.3], [60, 11.5]],
      crush: [{ x: 28, y: 19, to: 24, w: 2, t: 2.5 }, { x: 32, y: 19, to: 24, w: 2, t: 2.5, ph: .33 }, { x: 36, y: 19, to: 24, w: 2, t: 2.5, ph: .66 }],
      lasers: [{ x: 49, y: 18, d: 'l', on: 1.4, off: 2.2 }], balls: [{ x: 64.8, y: 9, dy: 6, t: 2.6 }],
      signs: [[6, 'You know what to do', 7], [25, 'Keep moving', 22.5], [45.5, 'Up and over', 17]] },
    ({ r, p }) => { r(0, 8, 12, 3, '#'); r(0, 11, 12, 19, '#'); p(3, 7, 'S'); r(12, 24, 42, 6, '#'); r(12, 23, 8, 1, '^'); r(22, 0, 1, 20, '#'); r(23, 0, 18, 19, '#'); p(24, 23, 'C'); r(27, 24, 12, 1, 'L'); p(42, 23, 'C'); r(50, 15, 4, 15, '#'); p(51, 14, 'C'); r(54, 28, 14, 2, '~'); r(57, 15, 3, 1, 'R'); r(67, 16, 17, 14, '#'); p(70, 15, 'C'); p(78, 15, 'E'); }),

  L({ area: 4, name: 'Overtime', w: 92, h: 16, par: 95, doors: { a: [1] }, need: { 1: 2 }, gems: [[18, 8.8], [44, 9.4], [74, 7]],
      crush: [{ x: 37, y: 7, to: 12, w: 2, t: 2.4 }, { x: 40, y: 7, to: 12, w: 2, t: 2.4, ph: .8 }, { x: 43, y: 7, to: 12, w: 2, t: 2.4, ph: .6 }],
      lasers: [{ x: 53, y: 5, d: 'd', on: 1.5, off: 1.7 }, { x: 54, y: 5, d: 'd', on: 1.5, off: 1.7 }],
      signs: [[6, 'Belts do not care what you want'], [33.5, 'Follow the wave'], [49.5, 'Locked clones can take the heat'], [65, 'Up, down, ouch']] },
    ({ r, p, pit }) => { r(0, 12, 92, 4, '#'); p(3, 11, 'S'); pit(9, 22); r(13, 12, 4, 1, 'R'); r(20, 12, 4, 1, 'L'); r(27, 12, 2, 1, 'R'); p(33, 11, 'C'); r(36, 0, 10, 7, '#'); p(48, 11, 'C'); r(51, 0, 6, 5, '#'); r(53, 11, 2, 1, '1'); r(60, 0, 1, 9, '#'); r(60, 9, 1, 3, 'a'); p(62, 11, 'C'); r(68, 7, 4, 5, '#'); r(72, 11, 7, 1, '^'); p(81, 11, 'C'); p(87, 11, 'E'); }),

  L({ area: 4, name: 'The Big Shift', w: 104, h: 24, par: 120, doors: { a: [1] }, need: { 1: 3 }, gems: [[13.5, 7.4], [44, 13], [76, 14.5]],
      jet: { on: 1.8, off: 1.4 }, jets2: { from: 0, on: 1.8, off: 1.4 }, crush: [{ x: 54, y: 13, to: 20, w: 5, t: 3.2 }], mp: [{ x: 68.5, y: 20, w: 3, dx: 10.5, dy: 0, t: 7 }],
      lasers: [{ x: 11, y: 4, d: 'd', on: 1.1, off: 1.5 }, { x: 17, y: 4, d: 'd', on: 1.1, off: 1.5, ph: 1.3 }], balls: [{ x: 76, y: 13, dy: 6.4, t: 2.8 }],
      signs: [[5, 'Last shift. Everything is on.', 7], [38, 'Mind the drop', 7], [51, 'Three on the plate', 16.6], [86.5, 'Smash your way out', 16.6]] },
    ({ r, p }) => { r(0, 10, 40, 14, '#'); p(3, 9, 'S'); r(8, 0, 14, 4, '#'); r(8, 10, 13, 1, 'L'); p(23, 9, 'C'); r(25, 0, 8, 7, '#'); r(26, 10, 5, 1, 'F'); p(35, 9, 'C'); r(40, 20, 64, 4, '#'); r(40, 19, 8, 1, '^'); p(50, 19, 'C'); r(54, 8, 5, 5, '#'); r(55, 19, 3, 1, '1'); r(62, 0, 1, 17, '#'); r(62, 17, 1, 3, 'a'); p(65, 19, 'C'); r(68, 20, 14, 4, ' '); r(68, 22, 14, 2, '~'); p(84, 19, 'C'); r(90, 0, 1, 16, '#'); r(90, 16, 1, 4, 'K'); p(97, 19, 'E'); }),

  L({ area: 4, name: 'The Foreman', w: 28, h: 16, par: 90, boss: 'works', signs: [[14, 'Hold all three buttons at once to short him out', 5]] }, arenaWorks),

  L({ area: 5, name: 'Trading Places', w: 64, h: 16, par: 45, swap: true, doors: { a: [1] }, gems: [[16, 8.6], [27, 9], [43, 8]],
      signs: [[7, 'Only clones fit through a clone gate'], [15.6, 'Lock one, then press T to swap'], [33.5, 'You can swap in mid air. Then jump!']] },
    ({ r, p, pit }) => { r(0, 12, 64, 4, '#'); p(3, 11, 'S'); r(12, 0, 1, 9, '#'); r(12, 9, 1, 3, 'Y'); r(20, 0, 1, 9, '#'); r(20, 9, 1, 3, 'Y'); p(22, 11, 'C'); p(25, 11, '1'); r(30, 0, 1, 9, '#'); r(30, 9, 1, 3, 'a'); p(35, 11, 'C'); pit(38, 7); r(40, 0, 1, 14, 'Y'); p(50, 11, 'C'); p(57, 11, 'E'); }),

  L({ area: 5, name: 'Bait and Switch', w: 74, h: 16, par: 70, swap: true, gems: [[10, 2.6], [37, 8.5], [60, 6.5]],
      lasers: [{ x: 35, y: 5, d: 'd', on: 1.3, off: 1.6 }, { x: 39, y: 5, d: 'd', on: 1.3, off: 1.6, ph: 1 }], balls: [{ x: 59, y: 11.55, dx: 4, t: 2.6 }],
      signs: [[4, 'Clones can bounce too', 10], [30, 'Send the clone. Keep yourself safe.'], [49.5, 'Something is waiting on the other side']] },
    ({ r, p, pit }) => { r(0, 12, 74, 4, '#'); p(3, 11, 'S'); p(10, 12, 'B'); r(0, 6, 8, 1, '#'); r(8, 6, 5, 1, 'Y'); r(13, 6, 11, 1, '#'); r(16, 7, 1, 5, '#'); p(20, 5, 'C'); p(27, 11, 'C'); pit(33, 8); r(34, 0, 7, 5, '#'); p(47, 11, 'C'); r(52, 0, 3, 9, '#'); r(52, 9, 3, 3, 'Y'); p(66, 11, 'E'); }),

  // ---- party games
  L({ area: 0, name: 'Clone Tag', w: 30, h: 17, party: 'tag', starts: [2, 26] },
    ({ r, p }) => { r(0, 14, 30, 3, '#'); r(0, 0, 1, 14, '#'); r(29, 0, 1, 14, '#'); p(3, 13, 'S'); r(4, 11, 5, 1, '#'); r(21, 11, 5, 1, '#'); r(11, 9, 8, 1, '#'); r(1, 7, 6, 1, '#'); r(23, 7, 6, 1, '#'); r(11, 4, 8, 1, '#'); p(14, 14, 'B'); p(15, 14, 'B'); }),
  L({ area: 3, name: 'King of the Goo', w: 32, h: 17, party: 'king', starts: [6, 24.5], melt: { cx: 16, r: 12, cy: 9 } },
    ({ r, p }) => { r(4, 12, 24, 1, 'M'); r(11, 8, 10, 1, 'M'); p(8, 11, 'S'); }),
  L({ area: 4, name: 'Sabotage Race', w: 120, h: 16, party: 'race', starts: [1.5, 7.5], balls: [{ x: 34, y: 11.55, dx: 5, t: 2.4 }, { x: 74, y: 6, dy: 6, t: 2.4 }],
      crush: [{ x: 90, y: 6, to: 12, w: 2, t: 2.2 }, { x: 95, y: 6, to: 12, w: 2, t: 2.2, ph: .5 }] },
    ({ r, p, pit }) => { r(0, 12, 120, 4, '#'); p(2, 11, 'S'); r(12, 10, 2, 2, '#'); pit(18, 4); pit(26, 5); p(33, 11, 'C'); r(42, 12, 8, 1, 'L'); r(45, 10, 2, 1, '#'); r(54, 9, 3, 3, '#'); p(52, 12, 'B'); p(60, 11, 'C'); r(63, 0, 1, 8, '#'); r(63, 8, 1, 4, 'K'); pit(70, 7); r(73, 12, 2, 4, '#'); p(81, 11, 'C'); r(84, 12, 6, 1, 'R'); r(88, 0, 11, 6, '#'); pit(102, 5); p(110, 11, 'E'); }),
  // ---- filled in by the level maker
  L({ area: 0, name: 'My level', w: 20, h: 16, par: 60, custom: true }, ({ r, p }) => { r(0, 12, 20, 4, '#'); p(3, 11, 'S'); p(16, 11, 'E'); }),
];
if (typeof module !== 'undefined') module.exports = { LEVELS, AREAS, L };
