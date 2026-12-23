// can each gem be touched? try from every standing spot near it, with up to `n` clones stacked in the air as steps
const { World } = require('../modes.js'), { SHAPES } = require('../sim.js'), { LEVELS } = require('../levels.js'); const T = 48;
function reach(li, gi, shape) {
  const w = new World(LEVELS), s = w.addSlot({ shape }); w.load(li, 1); const g = w.gems[gi], S = SHAPES[shape], lv = w.lv; let best = null;
  const solid = (x, y) => w.solid(x, y) && w.tile(x, y) !== 'K';
  const sup = []; for (let y = 1; y < lv.h; y++) for (let x = 0; x < lv.w; x++) if (solid(x, y) && !solid(x, y - 1) && !solid(x, y - 2 < 0 ? y - 1 : y - 1) && w.tile(x, y - 1) !== '^' && Math.abs((x + .5) * T - g.x) < 9 * T && y * T > g.y - 40 && y * T < g.y + 10 * T) sup.push([(x + .5) * T, y * T]);
  for (const m of lv.mp) for (let k = 0; k <= 4; k++) sup.push([(m.x + m.w / 2 + (m.dx || 0) * k / 4) * T, (m.y + (m.dy || 0) * k / 4) * T]);
  sup.sort((a, b) => Math.hypot(a[0] - g.x, a[1] - g.y) - Math.hypot(b[0] - g.x, b[1] - g.y));
  const free = (px, py) => { for (let y = Math.floor(py / T); y <= Math.floor((py + S.h - 1) / T); y++) for (let x = Math.floor(px / T); x <= Math.floor((px + S.w - 1) / T); x++) if (solid(x, y)) return false; return true; };
  // jump arcs: v -735, g 2000, vx up to 305, optional dash
  const arcs = []; for (const vx of [0, 80, 160, 240, 305]) for (const d of [-1, 1]) for (const da of [0, .2, .35]) arcs.push([vx * d, da, d]);
  let front = sup.slice(0, 40).map(([x, y]) => ({ x: x - S.w / 2, y: y - S.h, n: 0 })); const seen = new Set();
  for (let depth = 0; depth <= 4; depth++) { const nx = [];
    for (const f of front) for (const [vx, da, d] of arcs) { let x = f.x, y = f.y, vy = -735, dl = 0; for (let t = 0; t < 1.1; t += 1 / 60) { let v = vx; if (da && t >= da && dl < .15) { dl += 1 / 60; v = d * 800; vy = 0; } else vy += 2000 / 60; x += v / 60; y += vy / 60; if (!free(x, y)) break; if (x < g.x + 17 && x + S.w > g.x - 17 && y < g.y + 18 && y + S.h > g.y - 18) return depth; if (vy > 0 && !da) { const k = Math.round(x / 24) + '_' + Math.round(y / 24); if (!seen.has(k)) { seen.add(k); nx.push({ x, y: y - S.h, d: Math.hypot(x - g.x, y - g.y) }); } } } }
    front = nx.filter(q => free(q.x, q.y)).sort((a, b) => a.d - b.d).slice(0, 60); }
  return -1;
}
let bad = 0; LEVELS.forEach((l, i) => { if (!l.gems.length) return; const r = [0, 1, 2].map(g => Math.max(...[0, 3].map(sh => { const v = reach(i, g, sh); return v < 0 ? 99 : v; }))); if (r.includes(99)) bad++; console.log(String(i + 1).padStart(2), l.name.padEnd(20), r.join(' '), r.includes(99) ? '  <<<' : ''); }); console.log('problems', bad);
