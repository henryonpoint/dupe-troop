// A simple fighter: dodge until the mouth opens, then feed it a clone.
const { World } = require('../modes.js'), { SHAPES } = require('../sim.js'), { LEVELS } = require('../levels.js'), T = 48;
for (const [li, lv] of LEVELS.entries()) if (lv.boss) for (const sh of [0, 1, 3]) {
  const w = new World(LEVELS), s = w.addSlot({ shape: sh }); w.load(li, 1); const i = s.inp, B = w.boss; let n = 0;
  while (!s.inside && n++ < 60 * 400) { for (const k of 'lrjcdqgv') i[k] = false; const p = s.p, a = s.active || p, x = a.x + a.w / 2, q = w.bossAt(w.lt), L = v => { i.l = v < 0; i.r = v > 0; };
    if (B.dead) { L(14.5 * T - x); if (s.active) i.c = n % 2; }
    else if (s.active) { if (B.open) { L(B.x - x); if (n % 20 < 2 && Math.abs(B.x - x) > 150) i.d = true; } else { const d = x - B.x; L(Math.abs(d) < 230 ? d : 0); if (Math.abs(d) < 200 && n % 30 < 10) i.j = true; } }
    else { let away = 0; const to = q.to ?? B.x; if (Math.abs(x - to) < 170) away = x > to ? 1 : -1; if (x < 90) away = 1; if (x > 27 * T - 60) away = -1; for (const c of B.shots || []) if (Math.abs(c.x - x) < (B.kind === 'sky' ? 105 : 55) && (c.k !== 'ball' || c.y > p.y - 120)) { if (c.k === 'ball') i.j = true; else away = x >= c.x ? 1 : -1; } L(away); if (Math.abs(x - B.x) < 150 && p.gnd) i.j = true; if (B.kind === 'sky') { const g = Math.abs(to - 6 * T) > Math.abs(to - 22 * T) ? 6 * T : 22 * T, up = p.y + p.h < 10.2 * T; i.l = i.r = false; if (!(up && Math.abs(x - g) < 60)) L(g - x); const wall = !up && Math.abs(x - g) < 170 && Math.abs(x - g) > 80; const near = (B.shots || []).some(c => c.y > p.y - 60 && Math.abs(c.x - x) < 125); i.j = p.gnd ? (wall || (near && !up)) : true; } if (B.warn && p.gnd && n % 2 && s.clones.length < 4) i.c = true; if (s.clones.length > 2 && n % 50 === 0) i.q = true; }
    w.step(); w.fx = []; }
  console.log(lv.name.padEnd(16), SHAPES[sh].key.padEnd(8), s.inside ? 'beaten in ' + w.lt.toFixed(0) + 's' : 'NOT beaten, hits ' + B.hits, 'splats', w.stats.splats);
}
