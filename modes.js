// Dupe Troop extras: throwing, shape powers, chain, swap, party games and bosses. Adds methods to World (sim.js).
if (typeof require !== 'undefined' && typeof World === 'undefined') Object.assign(globalThis, require('./sim.js'));
const POWERS = [
  ['Heavyweight', 'Wind pushes you half as hard, belts cannot move you, and you count as two on plates'],
  ['Bowling ball', 'Rolls faster, and a dash sends friends flying'],
  ['Wall climber', 'Clings to walls and jumps off them'],
  ['Stretchy', 'Hold Clone when you lock to stretch into a bridge'],
  ['Leaf glider', 'Hold jump while falling to float'],
  ['Double jump', 'Jump again in mid air'],
  ['Extra clone', 'Carries one more clone than anyone else'],
  ['Tough', 'Shrugs off one hit, then recharges in ten seconds'],
];
const noise1 = s => { const x = Math.sin(s * 91.7 + 47.3) * 24634.63; return x - Math.floor(x); };
const ROPE = 5 * 48, ICE = [9.5, 18.5]; // tiles where Old Man Frost naps, right under his own icicles
Object.assign(World.prototype, {
  loadModes() {
    const lv = this.lv; this.pt = lv.party || null; if (this.pt && this.pt !== 'race') this.exit = null; this.disguise = this.pt === 'tag'; this.tag = [0, -1]; this.ended = 0; this.firstFin = 0; this.bgone = new Set();
    this.boss = lv.boss ? { kind: lv.boss, hp: lv.boss === 'hot' || lv.boss === 'sky' ? 4 : 3, pb: {}, ice: [-9, -9], face: -1, hits: 0, seg: [{ t: 2.5, x: 17 * T }], x: 17 * T, y: 12 * T - 128, w: 150, h: 128, open: false } : null;
    for (const s of this.slots) { s.score = 0; s.out = false; s.cpi = -1; s.fin = 0; s.shieldT = 0; s.carry = null; s.carryR = null; s.seq = s.seq || 0; }
  },
  pow(b, k) { return this.powers !== false && b.shape === k; },
  frozen() { return !!this.pt && this.lt < 3; },
  free(x, y, w, h, b) { for (let j = Math.floor((y + .01) / T); j <= Math.floor((y + h - .01) / T); j++) for (let i = Math.floor((x + .01) / T); i <= Math.floor((x + w - .01) / T); i++) if (this.solid(i, j, b)) return false; return true; },

  // ---- throwing: press to pick up, hold to aim, let go to launch
  throwCtl(s, i, pr) {
    const p = s.p, has = s.carry || s.carryR; if (s.dead || s.inside || s.out) { if (has) this.dropCarry(s); return; }
    if (s.launch && (s.launch.t -= DT) <= 0) s.launch = null;
    if (has) {
      const b = s.carry || this.findR(s.carryR); if (!b || b.gone || (s.carry && (s.carry.dead || s.carry.heldBy !== p)) || (s.carryR && s.pw > .35 && Math.hypot(b.x - p.x, b.y - p.y) > 170)) { s.carry = s.carryR = null; return; }
      s.pw += DT; const k = .5 + .5 * Math.min(1, s.pw / .55), a = (i.j ? 74 : i.d ? 14 : 46) * Math.PI / 180, v = 960 * k; s.aim = [p.face * Math.cos(a) * v + p.vx * .35, -Math.sin(a) * v];
      if (!i.g) {
        if (s.carry) { this.launchBody(b, p, s.aim); if (b.kind === 'c') s.active = b; } else { s.seq++; s.launch = { to: s.carryR, seq: s.seq, v: s.aim, t: .8 }; }
        this.fx.push({ k: 'throw', b: p }); s.carry = s.carryR = null;
      }
      return;
    }
    if (i.g && !pr.g && !s.active && !p.heldBy) {
      const near = o => o !== p && !o.heldBy && !o.held && !o.gone && Math.abs(o.x + o.w / 2 - p.x - p.w / 2) < (o.w + p.w) / 2 + 20 && Math.abs(o.y + o.h / 2 - p.y - p.h / 2) < (o.h + p.h) / 2 + 12;
      let best = null, bd = 1e9; for (const o of this.all()) { if (!near(o) || (o.kind === 'c' && o.s !== s) || o.clutch) continue; const d = Math.hypot(o.x - p.x, o.y - p.y) + (o.kind === 'c' ? 200 : 0); if (d < bd) { bd = d; best = o; } }
      if (!best && s.clones.length + (s.owed || 0) < this.limit(s)) { best = this.mk(s, 'c', p.x, p.y); s.clones.push(best); this.stats.clones++; this.fx.push({ k: 'split', b: best }); }
      if (!best) { this.fx.push({ k: 'nope', b: p, t: 'Nothing to throw' }); return; }
      s.pw = 0; if (best.local) { const S = SHAPES[best.shape]; best.wide = false; if (best.w !== S.w) { best.x += (best.w - S.w) / 2; best.w = S.w; } best.locked = false; best.ttl = 0; best.heldBy = p; best.esc = 0; s.carry = best; } else s.carryR = [best.rid, +best.id.split(':').pop(), best.id];
      this.fx.push({ k: 'grab', b: p });
    }
  },
  findR(q) { const r = q && this.remote.get(q[0]); return r && r.bodies.get(q[2]); },
  dropCarry(s) { if (s.carry) { s.carry.heldBy = null; this.fresh(s.carry); } s.carry = s.carryR = null; },
  launchBody(b, from, v) { b.heldBy = null; b.vx = v[0]; b.vy = v[1]; b.thrown = 1.1; b.gnd = false; b.on = null; b.coy = 0; b.jumped = false; b.air = true; b.dj = true; if (from) b.ign.add(from.id); this.fresh(b); },
  heldStep(b) { // a carried blob rides on the carrier's head. Three quick jumps wriggle free.
    const h = b.heldBy; let y = h.y - b.h - 2; const x = h.x + h.w / 2 - b.w / 2; if (!this.free(x, y, b.w, b.h, b)) y = h.y + h.h - b.h; b.x = x; b.y = y; b.vx = b.vy = 0; b.gnd = false; b.on = null; b.dash = 0;
    if (h.gone || (h.local && h.s && (h.s.dead || h.s.inside)) || b.esc >= 3) { b.heldBy = null; b.vy = -320; b.noHold = 1.5; b.esc = 0; b.ign.add(h.id); this.fresh(b); }
  },
  remoteHolds() { // someone on another computer picked one of us up
    for (const s of this.slots) if (s.p && s.p.noHold > 0) s.p.noHold -= DT;
    for (const [id, r] of this.remote) for (const h of r.holds || []) { if (!h || h[1] !== this.nid) continue; const s = this.slots.find(q => q.p && !q.dead && !q.inside && +q.p.id.split(':').pop() === h[2]); if (!s) continue; const b = s.p, hb = r.bodies.get(id + ':' + h[0]); if (!hb) continue;
      if (h[3] === 1) { if (!b.heldBy && !(b.noHold > 0) && Math.hypot(hb.x - b.x, hb.y - b.y) < 150) { b.heldBy = hb; b.esc = 0; } if (b.heldBy === hb) b.heldAge = 0; }
      else if (h[3] === 2 && b.heldBy === hb && b.lastSeq !== id + h[4]) { b.lastSeq = id + h[4]; this.launchBody(b, hb, [Math.max(-1300, Math.min(1300, h[5])), Math.max(-1300, Math.min(400, h[6]))]); } }
    for (const s of this.slots) { const b = s.p; if (b && b.heldBy && !b.heldBy.local) { b.heldAge = (b.heldAge || 0) + DT; if (b.heldAge > .5) { b.heldBy = null; this.fresh(b); } } }
  },
  packHold(s) { return s.carryR ? [+s.p.id.split(':').pop(), s.carryR[0], s.carryR[1], 1, 0, 0, 0] : s.launch ? [+s.p.id.split(':').pop(), s.launch.to[0], s.launch.to[1], 2, s.launch.seq, Math.round(s.launch.v[0]), Math.round(s.launch.v[1])] : 0; },

  // ---- shape powers
  airJump(b) { // called when jump is pressed off the ground
    if (this.pow(b, 2) && b.wallT > 0 && (b.wj || 0) < 3) { b.vy = -PH.jump * .96; b.vx = -b.wall * 330; b.wjT = .15; b.wj = (b.wj || 0) + 1; b.wallT = 0; }
    else if (this.pow(b, 5) && b.dj) { b.vy = -PH.jump * .92; b.dj = false; } else return;
    b.jumped = true; b.buf = 0; this.fx.push({ k: 'jump', b }); this.fx.push({ k: 'puff', b });
  },
  stretch(c) { if (!this.pow(c, 3) || c.wide) return; c.wide = true; const w0 = c.w, x0 = c.x; for (const w of [116, 96, 76]) { const x = x0 + (w0 - w) / 2, box = { x: x + 1, y: c.y + 1, w: w - 2, h: c.h - 2 }; if (!this.free(x, c.y, w, c.h, c)) continue; let ok = true; for (const o of this.all()) if (o !== c && !this.ignore(c, o) && overlap(box, o)) ok = false; if (ok) { c.x = x; c.w = w; this.fx.push({ k: 'bridge', b: c }); return; } } },
  shield(s, b, why) { if (!this.pow(b, 7) || s.shieldT > 0 || why === 'fall' || why === 'reset' || this.pt === 'king') return false; s.shieldT = 10; b.inv = 1.2; b.vy = -640; b.gnd = false; b.on = null; this.fx.push({ k: 'shield', b }); return true; },
  knock(b, d) { if (b.kn > 0 || b.heldBy) return; b.kn = .5; b.vx = d * 560; b.vy = -300; b.gnd = false; b.on = null; b.thrown = .4; this.fx.push({ k: 'knock', b }); },
  bowls(o) { return this.pt || this.pow(o, 1); },

  // ---- swap: trade places with your newest locked clone
  swap(s) {
    const p = s.p; if (!this.lv.swap || s.dead || s.inside || p.heldBy) return; if (s.active) this.lock(s); const c = [...s.clones].reverse().find(q => q.locked && !q.ttl); if (!c) { this.fx.push({ k: 'nope', b: p, t: 'Lock a clone first' }); return; }
    const ax = p.x + p.w / 2, ay = p.y + p.h, bx = c.x + c.w / 2, by = c.y + c.h; c.wide = false; if (c.w !== p.w) c.w = p.w; p.x = bx - p.w / 2; p.y = by - p.h; c.x = ax - c.w / 2; c.y = ay - c.h; p.vx = p.vy = 0; p.gnd = false; p.coy = .3; p.on = null; p.air = true; p.dj = true; p.ign.clear(); c.ign.clear(); this.fresh(p); this.fresh(c); this.fx.push({ k: 'swap', x: ax, y: ay - 20, shape: p.shape }, { k: 'swap', x: bx, y: by - 20, shape: p.shape });
  },

  // ---- before and after everyone moves
  preModes() {
    this.remoteHolds();
    for (const z of this.lv.wind) if (z.off && z.fx && this.lt % (z.on + z.off) < DT && this.slots.some(s => s.p && Math.abs(s.p.x / T - z.x - z.w / 2) < z.w / 2 + 9)) this.fx.push({ k: 'gust', d: z.on, x: 0, y: 0 });
    for (const s of this.slots) { if (s.shieldT > 0) s.shieldT -= DT; for (const b of [s.p, ...s.clones]) if (b) { if (b.kn > 0) b.kn -= DT; if (b.inv > 0) b.inv -= DT; if (b.thrown > 0) b.thrown = b.gnd ? 0 : b.thrown - DT; if (b.wjT > 0) b.wjT -= DT; if (b.wallT > 0) b.wallT -= DT; if (b.gnd) { b.dj = true; b.wj = 0; } } }
    if (this.boss) this.stepBoss();
  },
  players() { const a = []; for (const b of this.all()) if (b.kind === 'p') a.push(b); return a.sort((x, y) => x.shape - y.shape); },
  postModes() {
    if (this.chain && !this.pt) { const P = this.players(); for (let i = 0; i + 1 < P.length; i++) for (const [a, b] of [[P[i], P[i + 1]], [P[i + 1], P[i]]]) { if (!a.local || a.heldBy || b.heldBy || b.held) continue; const dx = b.x + b.w / 2 - a.x - a.w / 2, dy = b.y + b.h / 2 - a.y - a.h / 2, d = Math.hypot(dx, dy); if (d <= ROPE) continue; if (d > ROPE * 3) continue; const f = Math.min(4200, (d - ROPE) * 46) * DT / d; a.vx += dx * f; a.vy += dy * f; if (dy < 0 && a.gnd && d > ROPE * 1.25) { a.gnd = false; a.on = null; } } }
    if (this.pt) this.stepParty();
  },

  // ---- party games
  meltAt(x, y) { const m = this.lv.melt; if (!m) return 1e9; const d = Math.abs(x + .5 - m.cx) / m.r; return 8 + (1 - Math.min(1, d)) * 40 - (y < m.cy ? 6 : 0); },
  spawnX(s) { const [a, b] = this.lv.starts; return (a + (b - a) * s.shape / 7) * T; },
  stepParty() {
    const L = this.lt; if (this.ended) return; const loc = this.slots.filter(s => s.p), all = this.players();
    if (this.pt === 'tag') {
      if (this.host !== false && L > 3 && !all.some(b => b.shape === this.tag[1]) && this.total !== 0 && all.length) this.tag = [L, all[Math.floor(noise1(this.epoch + Math.floor(L)) * all.length)].shape];
      for (const s of loc) { if (s.shape !== this.tag[1]) { if (L > 3) s.score += DT; continue; } if (s.dead || L - this.tag[0] < 1.6) continue; const p = s.p, box = { x: p.x - 5, y: p.y - 5, w: p.w + 10, h: p.h + 10 };
        for (const o of this.all()) if (o !== p && o.s !== s && overlap(box, o)) { if (o.kind === 'c') { if (o.local) this.popClone(o.s, o); continue; } this.tag = [L, o.shape]; this.fx.push({ k: 'tag', b: o }); break; } }
      for (const s of loc) for (const c of [...s.clones]) for (const o of all) if (o.shape === this.tag[1] && o.s !== s && overlap({ x: c.x - 5, y: c.y - 5, w: c.w + 10, h: c.h + 10 }, o)) { this.popClone(s, c); break; }
      if (L >= 53) this.ended = L;
    } else if (this.pt === 'king') {
      for (const s of loc) if (!s.out && L > 3) s.score += DT; const alive = this.slots.filter(s => !s.out).length + [...this.remote.values()].reduce((k, r) => k + (r.n || 0) - (r.out || 0), 0);
      if (L >= 58 || (L > 4 && alive <= (this.nPlayers() > 1 ? 1 : 0))) this.ended = L;
    } else {
      for (const s of loc) { if (s.inside) { if (!s.fin) { s.fin = L; } s.score = 1000 - s.fin; } else s.score = Math.max(s.score || 0, Math.min(100, (s.p.x / this.exit.x) * 100)); }
      if (!this.firstFin && this.inCount > 0) this.firstFin = L; if (L >= 78 || (this.firstFin && L > this.firstFin + 15) || (this.total && this.inCount >= this.total)) this.ended = L;
    }
  },

  // ---- bosses. Where a boss is depends only on the clock and on when it was hit, so every computer agrees.
  // Big Glorp is the beginner boss: slower, two hops instead of three, half the goo, a long wide open mouth, and he barely speeds up
  bossSpeed(i) { return this.boss.kind === 'goo' ? .78 + i * .06 : 1 + i * .14; },
  bossAt(t) {
    const B = this.boss, i = B.seg.length - 1, S = B.seg[i], sp = this.bossSpeed(i), C = 7.2 / sp, A = 4.8 * T, Z = (this.lv.w - 4.8) * T, X = (n, k) => { const r = noise1(i * 31 + n * 7 + k * 3.3 + 1); return B.kind === 'ice' && k === 2 ? ICE[r > .5 ? 1 : 0] * T : A + r * (Z - A); }; let u = t - S.t; if (u < 0) return { x: S.x, y: 0, face: S.f || -1, open: false, n: 0, stun: i > 0, warn: false, C, sp };
    const n = Math.floor(u / C); u = (u - n * C) * sp; let x = n ? X(n - 1, 2) : S.x, y = 0, to = null, air = false, face = n ? Math.sign(x - X(n - 1, 1)) || 1 : S.f || -1; const easy = B.kind === 'goo', hops = easy ? 2 : 3; if (easy && n) x = X(n - 1, 1); for (let k = 0; k < hops; k++) { const a = .4 + k * 1.3, b = a + .85, q = X(n, k); if (u > a - .3) face = Math.sign(q - x) || face; if (u >= b) x = q; else { if (u > a - .3) to = q; if (u > a) { const f = (u - a) / .85; y = -4 * 250 * f * (1 - f); x += (q - x) * f; air = true; } break; } }
    return { x, y, to, air, face, open: u > (easy ? 3.4 : 4.7) && u < 6.8, warn: u > (easy ? 2.8 : 4.1) && u <= (easy ? 3.4 : 4.7), n, C, sp };
  },
  shots() { // everything a boss has thrown lately: arcs, droppers, columns and rollers
    const B = this.boss, i = B.seg.length - 1, S = B.seg[i], sp = this.bossSpeed(i), C = 7.2 / sp, out = [], fl = 12 * T; const n0 = Math.floor((this.lt - S.t) / C);
    for (let n = Math.max(0, n0 - 1); n <= n0; n++) for (let k = 0; k < (B.kind === 'goo' ? 2 : 3); k++) { const t0 = S.t + n * C + (.4 + k * 1.3 + .85) / sp, a = this.lt - t0; if (a < 0 || a > 3) continue; const bx = 4.8 * T + noise1(i * 31 + n * 7 + k * 3.3 + 1) * (this.lv.w - 9.6) * T, id = i + '_' + n + '_' + k + '_', r = q => noise1(n * 17 + k * 5 + q * 2.7 + i * 9);
      if (B.kind === 'goo') [-230, 230].forEach((v, q) => { const y = fl - 70 - 760 * a + 750 * a * a; if (y < fl) out.push({ id: id + q, k: 'ball', x: bx + v * a, y, r: 15 }); });
      else if (B.kind === 'sky') [-1, 1].forEach((d, q) => { if (a < 2.4) out.push({ id: id + q, k: 'ball', x: bx + d * (60 + 300 * a), y: fl - 17, r: 16 }); });
      else for (let q = 0; q < 3; q++) { const x = (1.6 + r(q) * (this.lv.w - 3.2)) * T; if (B.kind === 'ice') { const f = a - .75; if (f < 0) out.push({ id: id + q, k: 'drop', x, y: T * 1.4, warn: 1 }); else if (T * 1.4 + 1000 * f * f < fl - 30) out.push({ id: id + q, k: 'drop', x, y: T * 1.4 + 1000 * f * f, r: 13 }); } else if (a < 1.5) out.push({ id: id + q, k: 'col', x, warn: a < .85, laser: B.kind === 'works' }); } }
    return out;
  },
  stepBoss() {
    const B = this.boss; while (this.ev['h' + (B.hits + 1) + '_0'] !== undefined) { const t = this.ev['h' + (B.hits + 1) + '_0'], q = this.bossAt(t); B.hits++; B.seg.push({ t: t + 1.7, x: q.x, f: q.face }); this.fx.push({ k: B.hits >= B.hp ? 'bossdie' : 'gulp', kind: B.kind, x: q.x, y: 11 * T }); }
    B.dead = B.hits >= B.hp; if (B.dead) { B.open = false; return; } const q = this.bossAt(this.lt), was = B.air; Object.assign(B, { x: q.x, y: 12 * T - B.h + q.y, to: q.to, face: q.face, open: q.open, warn: q.warn, air: !!q.air, stun: !!q.stun }); if (was && !B.air) this.fx.push({ k: 'slam', x: B.x, y: 12 * T, w: 160 });
    if (B.kind === 'goo' && B.open && !B.was) this.fx.push({ k: 'inhale', x: B.x, y: B.y }); B.was = B.open; B.shots = this.shots();
    const box = { x: B.x - B.w / 2 + 14, y: B.y + 16, w: B.w - 28, h: B.h - 16 };
    const win = () => this.trigger('h' + (B.hits + 1) + '_0');
    if (B.kind === 'ice') for (let d = 0; d < 2; d++) { // each button drops the giant icicle on the far side
      const on = !!this.pressed[2 - d]; if (on && !B.pb[d] && this.lt - B.ice[d] > 3.4) { B.ice[d] = this.lt; B['f' + d] = false; } B.pb[d] = on;
      const f = this.lt - B.ice[d], x = ICE[d] * T, y = T * 2.9 + 1000 * f * f; if (B['f' + d] || f > 1) continue;
      if (Math.abs(B.x - x) < 84 && y > B.y + 6) { B['f' + d] = true; this.fx.push({ k: 'shatter', x, y: B.y }); if (B.open) { win(); return; } this.fx.push({ k: 'clang', x, y: B.y }); } else if (y > 12 * T) { B['f' + d] = true; this.fx.push({ k: 'shatter', x, y: 12 * T - 10 }); }
      else for (const b of [...this.all()]) if (b.local && b.kind === 'p' && !(b.inv > 0) && b.x < x + 20 && b.x + b.w > x - 20 && b.y < y && b.y + b.h > y - 60) this.kill(b.s, b, 'spike'); }
    if (B.kind === 'works') { B.lit = ['1', '2', '3'].filter(k => this.pressed[k]).length; if (B.lit === 3 && !B.stun) { win(); for (const s of this.slots) { s.active = null; for (const c of [...s.clones]) this.popClone(s, c, 'zap'); } return; } }
    for (const b of [...this.all()]) { if (!b.local || b.heldBy) continue;
      if (B.kind === 'sky' && !B.stun && !b.locked && b.vy > 0 && b.y + b.h > B.y + 6 && b.y + b.h < B.y + 46 && Math.abs(b.x + b.w / 2 - B.x) < B.w / 2 + 6) { if (!B.open) { b.vy = -800; b.gnd = false; b.on = null; b.jumped = false; b.air = true; b.dj = true; b.inv = 1; win(); return; } if (b.kind === 'p') { if (!(b.inv > 0)) this.kill(b.s, b, 'zap'); } else this.popClone(b.s, b, 'zap'); continue; }
      if (B.kind === 'hot' && b.thrown > 0 && !B.stun && b.x < box.x + box.w + 14 && b.x + b.w > box.x - 14 && b.y < box.y + box.h && b.y + b.h > box.y - 20) { const back = Math.sign(b.x + b.w / 2 - B.x) !== B.face; if (!back) this.fx.push({ k: 'clang', x: b.x + b.w / 2, y: b.y }); if (b.kind === 'c') this.popClone(b.s, b, 'gulp'); else { b.vx = -b.vx * .5; b.vy = -520; b.inv = 1; b.thrown = 0; } if (back) { win(); return; } continue; }
      if (B.kind === 'goo' && B.open && b.kind === 'c' && !b.locked && Math.abs(b.x + b.w / 2 - B.x) < T * 7) b.vx += Math.sign(B.x - b.x - b.w / 2) * 700 * DT;
      if (overlap(b, box)) { if (B.stun) continue; if (b.kind === 'c') { if (B.kind === 'goo' && B.open) { win(); this.popClone(b.s, b, 'gulp'); return; } this.popClone(b.s, b, 'gulp'); continue; } if (B.kind === 'goo' && !B.air) { if (!(b.kn > 0)) { this.knock(b, Math.sign(b.x + b.w / 2 - B.x) || 1); b.inv = Math.max(b.inv || 0, .6); } continue; } if (!(b.inv > 0)) this.kill(b.s, b, B.kind === 'goo' ? 'gulp' : 'squish'); continue; }
      for (const s of B.shots) { if (s.warn || this.bgone.has(s.id)) continue; const hit = s.k === 'col' ? b.x + 5 < s.x + 17 && b.x + b.w - 5 > s.x - 17 : b.x < s.x + s.r - 3 && b.x + b.w > s.x - s.r + 3 && b.y < s.y + s.r - 3 && b.y + b.h > s.y - s.r + 3; if (!hit) continue; if (b.locked) { if (s.k !== 'col') { this.bgone.add(s.id); this.fx.push({ k: 'shatter', x: s.x, y: s.y }); } continue; }
        if (s.k === 'col' && [...this.all()].some(o => o.locked && o.y + o.h < b.y + 10 && o.x < s.x + 10 && o.x + o.w > s.x - 10)) continue; if (!(b.inv > 0)) this.kill(b.s, b, s.laser ? 'zap' : B.kind === 'hot' ? 'burn' : B.kind === 'ice' ? 'spike' : 'goo'); break; } }
  },
});
if (typeof module !== 'undefined') module.exports = { World, POWERS };
