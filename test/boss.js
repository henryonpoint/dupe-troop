// A simple fighter with a plan for each boss. Proves every boss can be beaten, and that no boss falls to another boss's trick.
const { World } = require('../modes.js'), { SHAPES } = require('../sim.js'), { LEVELS } = require('../levels.js'), T = 48;
function fight(li, sh, plan) {
  const w = new World(LEVELS), s = w.addSlot({ shape: sh }); w.load(li, 1); const i = s.inp, B = w.boss; let n = 0; const M = {};
  while (!s.inside && n++ < 60 * 400) {
    for (const k of 'lrjcdqgv') i[k] = false; const p = s.p, a = s.active || p, x = a.x + a.w / 2, q = w.bossAt(w.lt), L = v => { i.l = v < 0; i.r = v > 0; }, to = q.to ?? B.x, up = a.y + a.h < 10.2 * T;
    // walk to a tile, hopping onto the ledges when it is up there
    const walk = (tx, hi) => { const d = tx * T - x; if (Math.abs(d) > 10) L(d); const edge = tx < 14 ? (x > tx * T ? 8 : 4) : (x > tx * T ? 24 : 20); if (hi && !up && Math.abs(x - edge * T) < 75) i.j = true; if (!a.gnd && a.vy < 0) i.j = true; return Math.abs(d) < 14 && (!hi || up) && a.gnd; };
    const dodge = () => { let away = 0; if (Math.abs(x - to) < 170) away = x > to ? 1 : -1; if (x < 90) away = 1; if (x > 27 * T - 60) away = -1; let j = false; for (const c of B.shots || []) if (Math.abs(c.x - x) < (B.kind === 'sky' ? 105 : 55) && (c.k !== 'ball' || c.y > a.y - 120)) { if (c.k === 'ball') j = true; else away = x >= c.x ? 1 : -1; } if (!away && !j) return false; L(away); if (j || (Math.abs(x - B.x) < 150 && a.gnd)) i.j = true; return true; };
    if (B.dead) { L(14.5 * T - x); if (s.active) i.c = n % 2; } else plan({ w, s, i, B, p, a, x, q, L, n, M, to, up, walk, dodge });
    w.step(); w.fx = [];
  }
  return { ok: s.inside, w, B };
}
const PLAN = {
  goo: ({ s, i, B, p, a, x, L, n, dodge }) => { if (s.active) { if (B.open) { L(B.x - x); if (n % 20 < 2 && Math.abs(B.x - x) > 150) i.d = true; } else { const d = x - B.x; L(Math.abs(d) < 230 ? d : 0); if (Math.abs(d) < 200 && n % 30 < 10) i.j = true; } } else { dodge(); if (B.warn && p.gnd && n % 2 && s.clones.length < 4) i.c = true; if (s.clones.length > 2 && n % 50 === 0) i.q = true; } },
  ice: ({ i, B, q, w, x, M, walk, dodge }) => { const nap = w.bossAt(w.lt + 1.4), side = (B.open ? B.x : nap.x) > 14 * 48 ? 0 : 1, tx = side ? 22.5 : 5.5; if (B.open && Math.abs(B.x - (side ? 9.5 : 18.5) * 48) < 20) { walk(tx, true); return; } if (dodge()) return; walk(side ? 20.5 : 7.4, true); },
  hot: ({ s, i, B, p, x, n, L, dodge }) => { const d = Math.sign(B.x - x), D = Math.abs(B.x - x); if (s.carry) { i.g = i.d = true; if (!B.air && !B.stun && B.face === d && D < 440 && D > 110) { if (p.face !== d) L(d); else if (s.pw > .5) i.g = false; } else if (!dodge() && D > 400) L(d); return; } if (s.active) { if (!(s.active.thrown > 0)) i.c = n % 2; return; } if (dodge()) return; if (s.clones.length > 3) { i.q = n % 2; return; } if (p.gnd) i.g = n % 8 > 0; },
  sky: ({ i, B, p, x, L, dodge }) => { const d = B.x - x, roll = p.gnd && (B.shots || []).some(c => Math.abs(c.x - x) < 100 && c.y > p.y - 60); if (B.open || B.warn || B.air || B.stun) { if (p.inv > 0 && !p.gnd) L(d > 0 ? -1 : 1); else dodge(); return; } if (!p.gnd) { i.j = true; L(Math.abs(d) > 8 ? d : 0); return; } if (roll) { i.j = true; if (Math.abs(d) < 200) L(d); return; } L(Math.abs(d) > 130 ? d : -d); if (Math.abs(d) < 165 && Math.abs(d) > 110) { L(d); i.j = true; } },
  works: ({ w, s, i, B, p, x, n, L, M, walk, dodge }) => { const own = k => s.clones.some(c => c.locked && Math.abs(c.x + c.w / 2 - k * 48) < 40), K = [[22.5, 1], [5.5, 1], [11.5, 0]], miss = K.filter(k => !own(k[0])); if (s.active) { i.c = n % 2; return; } if (n % 3 === 0 && s.clones.length > 3) i.q = true; if (dodge()) return; const g = miss[0]; if (!g) return; if (walk(g[0], g[1]) && miss.length > 1) M.t = (M.t || 0) + 1; if (M.t > 4) { M.t = 0; i.c = true; } },
};
if (require.main === module) {
  for (const [li, lv] of LEVELS.entries()) if (lv.boss) for (const sh of [0, 1, 3]) { const r = fight(li, sh, PLAN[lv.boss]); console.log(lv.name.padEnd(16), SHAPES[sh].key.padEnd(8), r.ok ? 'beaten in ' + r.w.lt.toFixed(0) + 's' : 'NOT beaten, hits ' + r.B.hits, 'splats', r.w.stats.splats); }
  for (const [li, lv] of LEVELS.entries()) if (lv.boss && lv.boss !== 'goo') console.log(lv.name, 'fed clones like Big Glorp:', fight(li, 0, PLAN.goo).B.hits, 'hits');
}
module.exports = { fight, PLAN };
