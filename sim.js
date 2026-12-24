// Dupe Troop simulation. No drawing or networking in here, so it can run in tests.
// Every computer simulates only its own blobs. Everyone else's arrive over the network as solid moving bodies.
const T = 48, DT = 1 / 60;
const PH = { g: 2000, jump: 735, run: 305, bounce: 1180, icePre: 1.4, iceBack: 6, shake: .55, spikeBack: 4, dash: .15, dashV: 800, jellyBack: 10, hold: 1.5 };
const SHAPES = [
  { key: 'square',   name: 'Square',   w: 40, h: 40, roll: 0, col: '#ff5a4e' },
  { key: 'circle',   name: 'Circle',   w: 41, h: 41, roll: 1, col: '#ffb51f' },
  { key: 'triangle', name: 'Triangle', w: 42, h: 40, roll: 0, col: '#2fc9ff' },
  { key: 'oval',     name: 'Oval',     w: 54, h: 35, roll: 1, col: '#ff7ac8' },
  { key: 'pentagon', name: 'Pentagon', w: 42, h: 40, roll: 0, col: '#7ee03c' },
  { key: 'star',     name: 'Star',     w: 44, h: 42, roll: 0, col: '#fff04a' },
  { key: 'hexagon',  name: 'Hexagon',  w: 43, h: 40, roll: 0, col: '#a277ff' },
  { key: 'diamond',  name: 'Diamond',  w: 42, h: 43, roll: 0, col: '#2fe0b0' },
];
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const appr = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);

class World {
  constructor(levels, me = 'me') { this.levels = levels; this.me = me; this.slots = []; this.fx = []; this.list = null; this.remote = new Map(); this.uid = 1; this.stats = { clones: 0, splats: 0 }; }

  load(i, epoch = 0) {
    const lv = this.levels[i]; this.li = i; this.lv = lv; this.epoch = epoch; this.lt = 0; this.ev = {}; this.myEv = {}; this.cp = -1; this.done = 0;
    this.stats = { clones: 0, splats: 0 };
    this.cps = []; this.jets = []; this.spikes = []; this.btns = {}; this.doorTiles = []; this.od = {}; this.pressed = {}; this.count = {};
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
      const c = lv.g[y][x];
      if (c === 'S') this.spawn = { x: x * T, y: y * T };
      else if (c === 'E') this.exit = { x: x * T - T * .5, y: y * T - T, w: T * 2, h: T * 2 };
      else if (c === 'C') this.cps.push({ x: x * T, y: y * T });
      else if (c === 'F') this.jets.push({ tx: x, ty: y, len: 0, on: false });
      else if (c === 'V') this.spikes.push({ id: 'v' + x + '_' + y, x: x * T + 12, y: y * T, w: 24, h: 42, y0: y * T, st: 0 });
      else if (c >= '1' && c <= '9') { const b = this.btns[c] || (this.btns[c] = { id: c, x: x * T + 4, y: y * T + T - 8, w: 0, need: lv.need[c] || 1 }); b.w = (x + 1) * T - 4 - b.x; this.count[c] = 0; }
      else if (c >= 'a' && c <= 'f') { this.doorTiles.push({ x: x * T, y: y * T, w: T, h: T, c }); this.od[c] = 0; }
    }
    this.cps.sort((a, b) => lv.down ? a.y - b.y : lv.w < 30 ? b.y - a.y : a.x - b.x);
    this.balls = (lv.balls || []).map(m => ({ m, x: m.x * T, y: m.y * T, r: m.r || 21 }));
    this.plats = lv.mp.map(m => ({ x: m.x * T, y: m.y * T, w: m.w * T, h: 20, dx: 0, dy: 0, m, plat: 1 }));
    this.crush = (lv.crush || []).map(m => ({ x: m.x * T, y: m.y * T, top: m.y * T, w: (m.w || 2) * T, h: 92, dx: 0, dy: 0, m, plat: 1, crush: 1 })); this.plats.push(...this.crush);
    this.lasers = (lv.lasers || []).map(m => { const [dx, dy] = { r: [1, 0], l: [-1, 0], d: [0, 1], u: [0, -1] }[m.d]; return { m, dx, dy, x0: (m.x + .5) * T, y0: (m.y + .5) * T, x1: 0, y1: 0 }; });
    this.gems = (lv.gems || []).map(([x, y], i) => ({ i, id: 'g' + Math.round(x * 10) + '_' + Math.round(y * 10), x: (x + .5) * T, y: (y + .5) * T, got: false }));
    this.remote.forEach(r => { r.bodies.clear(); }); this.loadModes();
    this.slots.forEach(s => { s.clones = []; s.active = null; s.p = null; s.inside = false; s.dead = 0; s.owed = 0; this.spawnP(s); });
  }
  addSlot(o) { const s = Object.assign({ i: this.slots.length, clones: [], active: null, p: null, inp: {}, prev: {}, dead: 0, inside: false, hold: 0 }, o); this.slots.push(s); if (this.lv) this.spawnP(s); return s; }
  removeSlot(s) { this.slots.splice(this.slots.indexOf(s), 1); }
  nPlayers() { let n = this.slots.length; this.remote.forEach(r => n += r.n || 0); return n; }
  // Clone limit per player: 4 each for one or two players, 3 each for a bigger crew
  limit(s) { if (this.pt) return this.pt === 'king' ? 2 : 3; const n = this.nPlayers(); return (n <= 2 ? 4 : 3) + (s && this.powers !== false && s.shape === 6 ? 1 : 0); }

  mk(s, kind, x, y) {
    const S = SHAPES[s.shape], b = { id: this.me + ':' + (this.uid++), s, kind, shape: s.shape, x, y, w: S.w, h: S.h, vx: 0, vy: 0, face: 1, dir: 0, gnd: false, on: null, locked: false, ang: 0, coy: 0, buf: 0, ign: new Set(), dx: 0, dy: 0, local: 1, clutchOK: true };
    this.fresh(b); return b;
  }
  fresh(b) { for (const o of this.all()) if (o !== b && overlap(b, o)) b.ign.add(o.id); }
  spawnP(s) { const bo = this.boss && !this.boss.dead && this.boss.x < 14 * T; const ci = this.pt === 'race' ? s.cpi : this.cp, c = this.pt && ci < 0 ? { x: this.spawnX(s) - (s.shape - 3.5) * 16, y: this.spawn.y } : ci >= 0 ? this.cps[ci] : bo ? { x: 25 * T, y: this.spawn.y } : this.spawn, S = SHAPES[s.shape]; s.p = null; s.p = this.mk(s, 'p', c.x + 4 + (s.shape - 3.5) * 16, c.y + T - S.h - 2); if (this.boss) s.p.inv = 1.6; s.dead = 0; s.inside = false; this.fx.push({ k: 'spawn', b: s.p }); }
  *all() {
    for (const s of this.slots) { if (s.p && !s.dead && !s.inside && !s.out) yield s.p; yield* s.clones; }
    for (const r of this.remote.values()) yield* r.bodies.values();
  }

  // ---- tiles
  tile(x, y) { const g = this.lv.g; if (x < 0 || x >= this.lv.w) return '#'; return y < 0 || y >= this.lv.h ? ' ' : g[y][x]; }
  iceAge(x, y) { const t = this.ev['i' + x + '_' + y]; return t === undefined ? -1 : this.lt - t; }
  iceSolid(x, y) { const a = this.iceAge(x, y); return a < PH.icePre || a >= PH.iceBack; }
  solid(x, y, b) { const c = this.tile(x, y); return (c === 'Y' && !!b && b.kind === 'p') || (c === 'M' && this.lt < this.meltAt(x, y)) || c === '#' || c === 'F' || c === 'B' || c === 'R' || c === 'L' || (c === 'I' && this.iceSolid(x, y)) || (c === 'K' && this.jelly(x, y)) || (c >= 'a' && c <= 'f' && this.od[c] < .6); }
  stepCrusher(q) { // rest, shudder, slam, hold, rise. A locked clone underneath props it up.
    const m = q.m, u = ((this.lt / m.t + (m.ph || 0)) % 1 + 1) % 1, full = (m.to - m.y) * T - q.h; let k = u < .5 ? 0 : u < .56 ? (u - .5) / .06 : u < .7 ? 1 : 1 - (u - .7) / .3; k = u >= .5 && u < .56 ? k * k : k; q.warn = u > .38 && u < .5;
    let ny = q.top + full * k; const falling = ny > q.y; for (const o of this.all()) if (o.locked && o.x < q.x + q.w - 4 && o.x + o.w > q.x + 4 && o.y > q.top + q.h - 30) ny = Math.min(ny, o.y - q.h); ny = Math.max(ny, q.top);
    if (u >= .56 && u < .7 && !q.hit) { q.hit = true; this.fx.push({ k: 'slam', x: q.x + q.w / 2, y: ny + q.h, w: q.w }); } if (u < .5) q.hit = false; q.dx = 0; q.dy = ny - q.y; q.y = ny; q.fall = falling && q.dy > 3;
  }
  jelly(x, y) { const t = this.ev['k' + x + '_' + y]; return t === undefined || this.lt - t >= PH.jellyBack; }
  smash(b, dx) { // a dashing blob goes straight through jelly
    const tx = Math.floor((dx > 0 ? b.x + b.w + dx : b.x + dx) / T), y0 = Math.floor((b.y + 1) / T), y1 = Math.floor((b.y + b.h - 1) / T); let hit = false;
    for (let y = y0; y <= y1; y++) if (this.tile(tx, y) === 'K' && this.jelly(tx, y)) hit = true; if (!hit) return;
    for (let y = 0; y < this.lv.h; y++) if (this.tile(tx, y) === 'K') this.trigger('k' + tx + '_' + y); this.fx.push({ k: 'smash', x: tx * T + 24, y: b.y + b.h / 2 });
  }
  trigger(id) { this.ev[id] = this.myEv[id] = this.lt; }

  ignore(a, b) { return !!(a.heldBy || b.heldBy || a.held || b.held) || a.ign.has(b.id) || b.ign.has(a.id); }
  moveX(b, dx, depth = 0) {
    if (!dx) return 0;
    let nx = b.x + dx; const y0 = Math.floor((b.y + .01) / T), y1 = Math.floor((b.y + b.h - .01) / T);
    if (dx > 0) { const tx = Math.floor((nx + b.w - .01) / T); for (let y = y0; y <= y1; y++) if (this.solid(tx, y, b)) { nx = Math.min(nx, tx * T - b.w); break; } if (nx < b.x) nx = b.x; }
    else { const tx = Math.floor((nx + .01) / T); for (let y = y0; y <= y1; y++) if (this.solid(tx, y, b)) { nx = Math.max(nx, (tx + 1) * T); break; } if (nx > b.x) nx = b.x; }
    const box = { x: Math.min(nx, b.x), y: b.y + .5, w: b.w + Math.abs(nx - b.x), h: b.h - 1 };
    for (const p of this.plats) if (overlap(box, p) && !overlap({ x: b.x, y: b.y + .5, w: b.w, h: b.h - 1 }, p)) nx = dx > 0 ? Math.max(b.x, p.x - b.w) : Math.min(b.x, p.x + p.w);
    for (const o of this.list || this.all()) {
      if (o === b || o.gone || this.ignore(b, o)) continue;
      box.x = Math.min(nx, b.x); box.w = b.w + Math.abs(nx - b.x);
      if (!overlap(box, o) || (o.x + o.w / 2 - b.x - b.w / 2) * dx < 0) continue;
      const need = dx > 0 ? nx + b.w - o.x : nx - (o.x + o.w);
      let got = 0;
      if (o.local && !o.locked && depth < 5) got = this.moveX(o, need * .55, depth + 1);
      if (dx > 0) nx = Math.max(b.x, Math.min(nx, o.x - b.w)); else nx = Math.min(b.x, Math.max(nx, o.x + o.w));
      b.pushing = 6;
    }
    const m = nx - b.x; b.x = nx; return m;
  }
  moveY(b, dy, depth = 0) {
    if (!dy) return 0;
    let ny = b.y + dy, hit = null; const x0 = Math.floor((b.x + .01) / T), x1 = Math.floor((b.x + b.w - .01) / T);
    if (dy > 0) { const ty = Math.floor((ny + b.h - .01) / T); for (let x = x0; x <= x1; x++) if (this.solid(x, ty, b) && ty * T >= b.y + b.h - 1) { ny = ty * T - b.h; hit = 'tile'; break; } }
    else {
      const ty = Math.floor((ny + .01) / T); let L = false, R = false; for (let x = x0; x <= x1; x++) if (this.solid(x, ty, b)) { x === x0 ? L = true : R = true; if (x === x0 && x0 === x1) R = true; }
      if (L || R) { const ls = (x0 + 1) * T - b.x, rs = b.x + b.w - x1 * T;
        if (L !== R && x1 > x0 && (L ? ls : rs) < 13) { this.moveX(b, L ? ls + .1 : -rs - .1, 5); } // forgive clipped corners
        else { ny = Math.max(ny, (ty + 1) * T); if (ny > b.y) ny = b.y; hit = 'tile'; } }
    }
    const box = { x: b.x + .5, w: b.w - 1, y: 0, h: 0 }; const upd = () => { box.y = Math.min(ny, b.y); box.h = b.h + Math.abs(ny - b.y); }; upd();
    for (const p of this.plats) if (overlap(box, p)) { if (dy > 0 && b.y + b.h <= p.y + 8) { ny = p.y - b.h; hit = p; } else if (dy < 0 && b.y >= p.y + p.h - 2) { ny = Math.max(ny, p.y + p.h); hit = p; } upd(); }
    for (const o of this.list || this.all()) {
      if (o === b || o.gone || this.ignore(b, o)) continue; upd(); if (!overlap(box, o)) continue;
      if (dy > 0) { if (b.y + b.h > o.y + 10) continue; ny = Math.max(b.y, o.y - b.h); if (o.y - b.h > b.y - 10) ny = o.y - b.h; hit = o; }
      else { if (b.y < o.y + o.h - 10) continue; const need = ny - (o.y + o.h);
        if (o.local && !o.locked && depth < 7) { this.moveY(o, need, depth + 1); if (o.vy > b.vy) o.vy = b.vy; }
        if (o.y + o.h > ny) { ny = Math.min(b.y, o.y + o.h); hit = o; } }
    }
    const m = ny - b.y; b.y = ny; if (hit) b.hitY = hit; return m;
  }

  kill(s, b, why) {
    if (b.kind === 'c') { this.popClone(s, b, why); return; }
    if (s.dead) return; if (this.shield(s, b, why)) return; b.heldBy = null; if (this.pt === 'king') s.out = true; s.dead = 1.1; this.stats.splats++; this.fx.push({ k: 'splat', x: b.x + b.w / 2, y: b.y + b.h / 2, shape: b.shape, why }); s.p = b;
    if (s.active) this.popClone(s, s.active, 'pop');
  }
  popClone(s, c, why = 'pop') { const i = s.clones.indexOf(c); if (i < 0) return; s.clones.splice(i, 1); c.gone = true; if (s.active === c) s.active = null; this.fx.push({ k: 'pop', x: c.x + c.w / 2, y: c.y + c.h / 2, shape: c.shape, why }); }

  // ---- one tick
  step() {
    const lv = this.lv; this.lt += DT; for (const s of this.slots) if (s.emoT > 0) s.emoT -= DT;

    for (const q of this.crush) this.stepCrusher(q);
    for (const p of this.plats) { if (p.crush) continue; const m = p.m, k = .5 - .5 * Math.cos(this.lt / m.t * 6.2832), nx = (m.x + m.dx * k) * T, ny = (m.y + m.dy * k) * T; p.dx = nx - p.x; p.dy = ny - p.y; p.x = nx; p.y = ny; }
    for (const b of this.balls) { const m = b.m, k = .5 - .5 * Math.cos((this.lt / m.t + (m.ph || 0)) * 6.2832); b.x = (m.x + (m.dx || 0) * k) * T; b.y = (m.y + (m.dy || 0) * k) * T; }
    if (lv.tide) { // a splat can drain the sauce: it drops back in under a second, then starts climbing again
      const t = lv.tide, r = this.ev.t1_0; if (r !== this.drainT) { this.drainT = r; this.drainY = this.tideY; if (r !== undefined && this.lt - r < 1) this.fx.push({ k: 'drain', x: 0, y: 0 }); }
      const u = r === undefined ? this.lt : this.lt - r - .9; this.tideY = u < 0 ? (t.lo * T + ((this.drainY ?? t.lo * T) - t.lo * T) * Math.min(1, -u / .9)) : (t.lo + (t.hi - t.lo) * (.5 - .5 * Math.cos(u / t.t * 6.2832))) * T; }
    for (const r of this.remote.values()) for (const b of r.bodies.values()) {
      const ox = b.x, oy = b.y; b.age = (b.age || 0) + DT; const e = Math.min(b.age, .12), tx = b.tx + b.vx * e, ty = b.ty + (b.locked || b.gnd ? 0 : b.vy * e);
      if (Math.abs(tx - b.x) + Math.abs(ty - b.y) > 220) { b.x = tx; b.y = ty; this.fresh(b); } else { b.x += (tx - b.x) * .35; b.y += (ty - b.y) * .4; }
      b.dx = b.x - ox; b.dy = b.y - oy;
    }
    this.buttons();
    const bodies = [...this.all()]; const loc = bodies.filter(b => b.local && !b.locked).sort((a, b) => b.y - a.y);
    for (const b of bodies) if (b.ign.size) for (const id of [...b.ign]) { const o = bodies.find(q => q.id === id); if (!o || !overlap(b, o)) b.ign.delete(id); }

    this.preModes();
    for (const s of this.slots) this.control(s);
    this.list = [...this.all()];
    for (const b of loc) { b.ox = b.x; b.oy = b.y; b.dx = b.dy = 0; }
    for (const b of loc) { // ride whatever we stand on
      const o = b.on; if (!o || o === 'tile') continue;
      if (o.plat) { this.moveX(b, o.dx); if (o.dy) { const want = o.y - b.h - b.y; if (Math.abs(want) < 24) this.moveY(b, want); } }
      else if (!o.locked) { const ddx = o.local ? o.x - o.ox : o.dx; this.moveX(b, ddx); if (!o.local) { const want = o.y - b.h - b.y; if (Math.abs(want) < 24 && b.vy >= 0) this.moveY(b, want); } }
    }
    for (const b of loc) for (const o of bodies) if (!o.local) { // friends' blobs shove ours
      if (this.ignore(b, o)) continue;
      const vo = b.y < o.y + o.h - 6 && b.y + b.h > o.y + 6;
      if (overlap(b, o)) { const up = b.y + b.h - o.y, l = b.x + b.w - o.x, r = o.x + o.w - b.x;
        if (up < 16) this.moveY(b, -up); else if (l < r) this.moveX(b, -Math.min(l, 8)); else this.moveX(b, Math.min(r, 8)); }
      else if (vo && !o.locked && o.dir) { const gap = o.dir > 0 ? b.x - (o.x + o.w) : o.x - (b.x + b.w); if (gap > -2 && gap < 5) this.moveX(b, o.dir * (o.dashing ? 9 : 2.2)); if (gap > -2 && gap < 9 && o.dashing && b.kind === 'p' && this.bowls(o)) this.knock(b, o.dir); }
    }
    for (const b of loc) this.integrate(b);
    for (const b of loc) { b.dx = b.x - b.ox; b.dy = b.y - b.oy; if (SHAPES[b.shape].roll) { b.ang += b.dx / (b.h / 2); } }
    for (const s of this.slots) { if (s.p && (s.dead || s.inside || this.canRecall(s.p))) { s.p.clutchOK = true; s.owed = 0; } for (const c of [...s.clones]) if (c.ttl && (c.ttl -= DT) <= 0) this.popClone(s, c); }
    this.list = null; this.postModes();
    this.hazards();
    this.goals();
  }

  control(s) {
    const i = s.inp, pr = s.prev, hit = k => i[k] && !pr[k]; if (this.frozen() || (this.pt && this.ended)) for (const k in i) i[k] = false;
    this.throwCtl(s, i, pr); if (hit('v')) this.swap(s); if (s.lastLock) { if (!i.c || !s.lastLock.locked) s.lastLock = null; else if ((s.lockT += DT) > .2) { this.stretch(s.lastLock); s.lastLock = null; } }
    if (s.out) { s.prev = Object.assign({}, i); return; }
    if (s.dead) { s.dead -= DT; if (s.dead <= 0) { const c = this.cp >= 0 ? this.cps[this.cp] : this.spawn; if (this.lv.tide && c.y + T > this.tideY - 10) s.dead = .05; else this.spawnP(s); } else if (this.lv.tide) { const c = this.cp >= 0 ? this.cps[this.cp] : this.spawn, D = this.lv.tide; if (c.y + T > D.hi * T && this.tideY < c.y + 3 * T && this.tideY < (D.lo - .3) * T && !(this.lt - this.ev.t1_0 < 1.2)) this.trigger('t1_0'); } } // lava that can cover the checkpoint gets drained, so nobody waits
    else if (s.inside) { if (hit('j') && !this.pt) { s.inside = false; s.p.x = this.exit.x + 28; s.p.y = this.exit.y + this.exit.h - s.p.h - 1; s.p.vy = -420; s.p.vx = -160; s.p.ign.clear(); s.noexit = .8; this.fresh(s.p); } }
    else {
      const p = s.p;
      if (p.heldBy) { if (hit('j')) p.esc = (p.esc || 0) + 1; }
      else if (hit('c')) {
        if (s.carry) { const c = s.carry; if (c.kind === 'c') { this.launchBody(c, p, [0, -10]); s.carry = null; s.active = c; } }
        else if (s.active) this.lock(s);
        else if (!p.gnd && p.vy > 120 && !p.clutchOK) this.fx.push({ k: 'nope', b: p, t: 'One clutch per fall' });
        else if (s.clones.length + (s.owed || 0) >= this.limit(s)) { this.fx.push({ k: 'nope', b: p, t: s.owed ? 'Land on solid ground first' : 'No clones left' }); }
        else if (!p.gnd && p.vy > 120) { // the clutch: a clone drops past you and braces on whatever is down there
          const c = this.mk(s, 'c', p.x, p.y + 6); c.face = p.face; c.clutch = true; c.vy = p.vy + 900; c.ign.add(p.id); s.clones.push(c); p.clutchOK = false; this.stats.clones++; this.fx.push({ k: 'clutch', b: c });
        }
        else {
          const c = this.mk(s, 'c', p.x, p.y); c.face = p.face; c.vy = -260; c.vx = p.vx; c.ign.add(p.id); s.clones.push(c); s.active = c; this.stats.clones++; this.fx.push({ k: 'split', b: c });
        }
      }
      if (hit('q')) { s.hold = 0; if (s.active) this.popClone(s, s.active); else if (s.clones.length) this.recall(s, s.clones[s.clones.length - 1]); }
      if (i.q) { s.hold += DT; if (s.hold > .45 && s.clones.length) while (s.clones.length) this.recall(s, s.clones[0]); }
      if (hit('x')) { while (s.clones.length) this.popClone(s, s.clones[0]); this.kill(s, p, 'reset'); }
    }
    const a = s.active || s.p;
    for (const b of [s.p, ...s.clones]) { if (!b || b.locked) continue; const me = b === a && !s.dead && !s.inside; b.dir = me ? (i.r ? 1 : 0) - (i.l ? 1 : 0) : 0; b.jh = me && !!i.j; if (me && hit('j')) { b.buf = .11; if (!b.gnd && b.coy <= 0) this.airJump(b); } b.cd = Math.max(0, (b.cd || 0) - DT); if (b.gnd && !(b.dash > 0)) b.air = true; if (me && hit('d') && b.air && !b.cd && !s.carry && !s.carryR && !b.heldBy) { b.dash = PH.dash; b.dd = b.dir || b.face; b.face = b.dd; b.air = false; b.cd = .4; this.fx.push({ k: 'dash', b }); } }
    s.prev = Object.assign({}, i); if (s.noexit) s.noexit = Math.max(0, s.noexit - DT);
  }
  // Clones can be popped only from real ground, so nobody ladders to the moon with one clone
  // Popping always works. In the air or on top of clones, the popped one only comes back once you touch solid ground, so nobody can climb forever.
  recall(s, c) { if (!this.canRecall(s.p)) s.owed = (s.owed || 0) + 1; this.popClone(s, c); }
  canRecall(p) { let o = p.on, n = 0; if (!p.gnd) return false; while (o && o !== 'tile' && !o.plat && n++ < 12) { if (o.kind === 'c') return false; o = o.on; } return true; }
  lock(s) { const c = s.active; if (!c) return; c.locked = true; c.vx = c.vy = 0; c.dir = 0; c.on = null; c.thrown = 0; s.active = null; if (this.pt) c.ttl = this.pt === 'tag' ? 9 : 5; s.lastLock = c; s.lockT = 0; this.fx.push({ k: 'lock', b: c }); }

  brace(c, hz) { c.locked = true; c.hz = hz; c.vx = c.vy = 0; c.on = null; c.ttl = PH.hold; this.fx.push({ k: 'lock', b: c }); }
  dropClutch(c) {
    const p = c.s.p; c.vy = Math.min(1900, c.vy + PH.g * DT); if (p && !c.s.dead) this.moveX(c, Math.max(-16, Math.min(16, p.x - c.x)));
    const wet = this.surface(c); c.hitY = null; this.moveY(c, c.vy * DT);
    if (wet !== null && c.y + c.h > wet + 12) { c.y = wet + 12 - c.h; this.brace(c, true); return; }
    if (c.hitY) this.brace(c, this.spiky(c)); else if (c.y > this.lv.h * T) this.popClone(c.s, c, 'fall');
  }
  surface(b) { let y = null; const tx = Math.floor((b.x + b.w / 2) / T); if (this.tile(tx, this.lv.h - 1) === '~') y = (this.lv.h - 2) * T + 14; if (this.lv.tide && (y === null || this.tideY < y)) y = this.tideY; return y; }
  spiky(b) { const y = Math.floor((b.y + b.h - 4) / T); for (let x = Math.floor((b.x + 6) / T); x <= Math.floor((b.x + b.w - 6) / T); x++) if (this.tile(x, y) === '^') return true; return false; }

  integrate(b) {
    if (b.clutch) { this.dropClutch(b); return; } if (b.heldBy) { this.heldStep(b); return; }
    const S = SHAPES[b.shape], onIce = b.gnd && b.on === 'tile' && this.lv.area === 1, max = PH.run * (S.roll ? 1.06 : 1) * (this.pow(b, 1) ? 1.14 : 1) * (this.pt === 'tag' && b.shape === this.tag[1] ? 1.12 : 1); if (b.wjT > 0) b.dir = 0;
    if (b.dir) b.face = b.dir;
    const top = b.gnd && b.on !== 'tile'; // grippy on clones and platforms
    const acc = onIce ? 1300 : b.gnd ? (S.roll ? 2300 : 2800) : 1900, fr = onIce ? 420 : b.gnd ? (S.roll && !top ? 1100 : 2700) : 900;
    if (b.thrown > 0) { if (b.dir) b.vx = Math.max(-1200, Math.min(1200, b.vx + b.dir * 700 * DT)); }
    else b.vx = b.dir ? appr(b.vx, b.dir * max, acc * DT) : appr(b.vx, 0, fr * DT);
    b.coy = b.gnd ? .09 : b.coy - DT; b.buf -= DT;
    if (b.buf > 0 && b.coy > 0) { b.vy = -PH.jump; b.buf = b.coy = 0; b.gnd = false; b.on = null; b.jumped = true; this.fx.push({ k: 'jump', b }); }
    if (b.jumped && b.vy < 0 && !b.jh) b.vy += PH.g * 1.3 * DT; if (b.vy >= 0) b.jumped = false;
    b.vy = Math.min(900, b.vy + PH.g * DT);
    if (b.vy > 150 && b.jh && !(b.thrown > 0) && this.pow(b, 4)) { b.vy = 150; b.glide = 4; } else b.glide = 0;
    if (b.wallT > 0 && b.vy > 120 && this.pow(b, 2)) b.vy = 120;
    b.dashing = b.dash > 0; if (b.dashing) { b.dash -= DT; b.vx = b.dd * PH.dashV; b.vy = 0; b.jumped = false; if (b.dash <= 0) b.vx = b.dd * max * 1.1; this.smash(b, b.dd * PH.dashV * DT); }
    for (const w of b.dashing ? [] : this.lv.wind) {
      if (w.off && this.lt % (w.on + w.off) >= w.on) continue;
      const z = { x: w.x * T, y: w.y * T, w: w.w * T, h: w.h * T }; if (!overlap(b, z)) continue;
      if (w.fx) { let sh = false; for (const o of this.all()) if (o.locked && Math.min(o.y + o.h, b.y + b.h) - Math.max(o.y, b.y) > 8) { const d = w.fx < 0 ? o.x - (b.x + b.w) : b.x - (o.x + o.w); if (d > -14 && d < T * 4) sh = true; } if (!sh) { const cap = this.pow(b, 0) ? 190 : 430, v = b.vx + w.fx * DT; b.vx = w.fx < 0 ? Math.min(b.vx, Math.max(-cap, v)) : Math.max(b.vx, Math.min(cap, v)); b.blown = 6; } }
      if (w.fy) { b.vy = Math.max(-430, b.vy + w.fy * DT); b.blown = 6; }
    }
    b.pushing = Math.max(0, (b.pushing || 0) - 1); b.blown = Math.max(0, (b.blown || 0) - 1);
    const wx = b.vx * DT, mx = this.moveX(b, wx); if (b.dashing && b.kind === 'p' && this.bowls(b)) for (const o of this.list || this.all()) if (o.local && o.kind === 'p' && o.s !== b.s && overlap({ x: b.x - 7, y: b.y + 5, w: b.w + 14, h: b.h - 10 }, o)) this.knock(o, b.dd);
    if (!b.gnd && b.dir && Math.abs(mx) < 1 && this.pow(b, 2) && !this.free(b.x + b.dir * 2, b.y + 6, b.w, b.h - 12, b)) { b.wall = b.dir; b.wallT = .14; }
    if (Math.abs(mx) < Math.abs(wx) * .3) { b.vx *= .5; b.dash = 0; }
    if (b.belt && !this.pow(b, 0)) this.moveX(b, b.belt * 150 * DT); b.belt = 0;
    b.hitY = null; const vy = b.vy, was = b.gnd; this.moveY(b, vy * DT);
    b.gnd = false; b.on = null;
    if (b.gnd === false && b.hitY && vy >= 0) { const o = b.hitY; if (o.clutch && o.hz && !o.saved) { o.saved = true; o.ttl = PH.hold; this.fx.push({ k: 'saved', b }); } }
    if (b.hitY) {
      if (vy >= 0) {
        b.gnd = true; b.on = b.hitY; b.vy = 0;
        if (!was && vy > 220) this.fx.push({ k: 'land', b, v: vy, on: b.on });
        if (b.on === 'tile') { const ty = Math.floor((b.y + b.h + 2) / T), xa = Math.floor((b.x + 4) / T), xb = Math.floor((b.x + b.w - 4) / T);
          for (let x = xa; x <= xb; x++) { const c = this.tile(x, ty);
            if ((c === 'R' || c === 'L') && !b.belt) b.belt = c === 'R' ? 1 : -1;
            if (c === 'I') { const a = this.iceAge(x, ty); if (a < 0 || a >= PH.iceBack) { this.trigger('i' + x + '_' + ty); this.fx.push({ k: 'crack', x: x * T + 24, y: ty * T }); } }
            if (c === 'B' && Math.abs(b.x + b.w / 2 - (x * T + 24)) < 34) { b.vy = -PH.bounce; b.gnd = false; b.coy = 0; b.on = null; b.jumped = false; this.trigger('b' + x + '_' + ty); this.fx.push({ k: 'boing', b }); break; } } }
      } else if (b.vy < 0) b.vy = b.hitY === 'tile' || b.hitY.plat || b.hitY.locked || !b.hitY.local ? 0 : b.vy;
    }
  }

  buttons() {
    const bs = [...this.all()];
    for (const k in this.btns) { const B = this.btns[k], on = new Set(), top = B.y + 8;
      for (let n = 0, more = true; more && n < 8; n++) { more = false; for (const b of bs) { if (on.has(b)) continue; const bot = b.y + b.h;
        if ((Math.abs(bot - top) < 9 && b.x < B.x + B.w && b.x + b.w > B.x) || [...on].some(o => Math.abs(bot - o.y) < 5 && b.x < o.x + o.w && b.x + b.w > o.x)) { on.add(b); more = true; } } }
      const wt = [...on].reduce((q, o) => q + (o.kind === 'p' && this.pow(o, 0) ? 2 : 1), 0); this.count[k] = wt; const p = wt >= B.need; if (p !== !!this.pressed[k]) this.fx.push({ k: p ? 'press' : 'unpress', x: B.x + B.w / 2, y: B.y }); this.pressed[k] = p; }
    for (const c in this.od) { const open = (this.lv.doors[c] || []).every(k => this.pressed[k]); let v = this.od[c];
      if (!open && v > 0 && this.doorTiles.some(d => d.c === c && bs.some(b => overlap(b, d)))) continue; // never close on someone
      this.od[c] = appr(v, open ? 1 : 0, DT * 2.6); }
  }

  hazards() {
    const lv = this.lv, bs = [...this.all()], locks = bs.filter(b => b.locked);
    for (const j of this.jets) {
      const J = lv.jets2 && j.tx >= lv.jets2.from ? lv.jets2 : lv.jet, ph = (this.lt + (J === lv.jets2 ? 0 : j.tx * .35)) % (J.on + J.off); j.on = ph < J.on; j.warn = !j.on && ph > J.on + J.off - .45;
      const x = j.tx * T + 10, y = j.ty * T; let len = T * 2.9; j.x = x; j.w = 28; j.y = y; j.plug = false;
      for (const c of locks) if (c.x < x + 28 && c.x + c.w > x && c.y + c.h <= y + 6 && c.y + c.h > y - len) { len = y - c.y - c.h; j.plug = len < 14; }
      j.len = j.on ? Math.max(0, len) : 0;
    }
    for (const q of this.lasers) { // beams stop at walls and at locked clones
      const m = q.m, per = m.on + (m.off || 0), u = (this.lt + (m.ph || 0)) % per; q.on = !m.off || u < m.on; q.warn = !q.on && u > per - .5; let n = 0, tx = m.x, ty = m.y; while (n++ < 60 && !this.solid(tx + q.dx, ty + q.dy) && ty >= -1 && ty <= lv.h) { tx += q.dx; ty += q.dy; }
      q.x1 = q.dx ? (tx + (q.dx > 0 ? 1 : 0)) * T : q.x0; q.y1 = q.dy ? (ty + (q.dy > 0 ? 1 : 0)) * T : q.y0;
      for (const o of locks) { if (q.dx) { if (o.y < q.y0 && o.y + o.h > q.y0) { if (q.dx > 0 && o.x + o.w > q.x0 && o.x < q.x1) q.x1 = Math.max(q.x0, o.x); if (q.dx < 0 && o.x < q.x0 && o.x + o.w > q.x1) q.x1 = Math.min(q.x0, o.x + o.w); } } else if (o.x < q.x0 && o.x + o.w > q.x0) { if (q.dy > 0 && o.y + o.h > q.y0 && o.y < q.y1) q.y1 = Math.max(q.y0, o.y); if (q.dy < 0 && o.y < q.y0 && o.y + o.h > q.y1) q.y1 = Math.min(q.y0, o.y + o.h); } }
    }
    for (const q of this.gems) { if (q.got) continue; if (this.ev[q.id] !== undefined) { q.got = true; this.fx.push({ k: 'gem', x: q.x, y: q.y, gem: q.i }); continue; } for (const b of bs) if (b.local && !b.locked && b.x < q.x + 17 && b.x + b.w > q.x - 17 && b.y < q.y + 18 && b.y + b.h > q.y - 18) { this.trigger(q.id); break; } }
    for (const v of this.spikes) {
      const t = this.ev[v.id], a = t === undefined ? 99 : this.lt - t; v.hang = a >= PH.spikeBack; v.grow = a >= PH.spikeBack ? Math.min(1, (a - PH.spikeBack) / .4 + .2) : 1;
      if (v.hang) { v.y = v.y0; v.st = 0; v.gone = false;
        for (const b of bs) if (b.local && !b.locked && a > PH.spikeBack + .3 && b.x < v.x + v.w + 26 && b.x + b.w > v.x - 26 && b.y > v.y0 && b.y - v.y0 < T * 7) { let clear = true; for (let y = Math.floor(v.y0 / T) + 1; y * T < b.y; y++) if (this.solid(Math.floor((v.x + 12) / T), y)) clear = false; if (clear) { this.trigger(v.id); this.fx.push({ k: 'creak', x: v.x + 12, y: v.y }); break; } } }
      else if (a < PH.shake) { v.st = 1; v.y = v.y0; }
      else if (!v.gone) { v.st = 2; const f = a - PH.shake, prev = v.y; v.y = v.y0 + 900 * f * f; const box = { x: v.x + 4, y: prev, w: v.w - 8, h: v.y - prev + v.h };
        for (const o of locks) if (overlap(box, o)) v.gone = true;
        if (!v.gone) for (const b of bs) if (b.local && !b.locked && overlap(box, b)) { v.gone = true; this.kill(b.s, b, 'spike'); }
        const tx = Math.floor((v.x + 12) / T), ty = Math.floor((v.y + v.h) / T); if (v.y > v.y0 + 20 && (this.solid(tx, ty) || ty > lv.h)) v.gone = true;
        if (v.gone) this.fx.push({ k: 'shatter', x: v.x + 12, y: v.y + v.h - 10 }); }
    }
    for (const id in this.ev) if (id[0] === 'i') { const a = this.lt - this.ev[id]; if (a > PH.iceBack - .1 && a < PH.iceBack + .1) { const [x, y] = id.slice(1).split('_').map(Number); if (bs.some(b => overlap(b, { x: x * T, y: y * T, w: T, h: T }))) this.ev[id] = this.lt - PH.iceBack + .5; } }
    for (const id in this.ev) if (id[0] === 'k') { const a = this.lt - this.ev[id]; if (a > PH.jellyBack - .1 && a < PH.jellyBack + .1) { const x = +id.slice(1).split('_')[0]; if (bs.some(b => overlap(b, { x: x * T, y: 0, w: T, h: lv.h * T }))) this.ev[id] = this.lt - PH.jellyBack + .6; } }
    for (const b of bs) {
      if (!b.local) continue;
      const x0 = Math.floor((b.x + 6) / T), x1 = Math.floor((b.x + b.w - 6) / T), y0 = Math.floor((b.y + 4) / T), y1 = Math.floor((b.y + b.h - 2) / T);
      let why = null, fizz = false;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = this.tile(x, y); if (c === '~' && b.y + b.h > (lv.h - 2) * T + 16) why = 'goo'; if (c === 'X') fizz = true; }
      if (b.kind === 'c' && fizz) { this.popClone(b.s, b, 'fizz'); continue; }
      if (b.locked || b.clutch || b.heldBy) continue;
      if (this.spiky(b) && (b.y + b.h) % T > 18 | (b.y + b.h) % T < 1) why = 'spike';
      if (b.y > lv.h * T + 60) why = 'fall';
      if (lv.tide && b.y + b.h > this.tideY + 12) why = 'goo';
      for (const j of this.jets) if (j.len > 8 && b.x + 5 < j.x + j.w && b.x + b.w - 5 > j.x && b.y + b.h > j.y - j.len + 6 && b.y < j.y) why = 'burn';
      for (const q of this.crush) if (overlap({ x: b.x + 5, y: b.y + 4, w: b.w - 10, h: b.h - 8 }, q) && b.y > q.y + q.h * .4) why = 'squish';
      for (const q of this.lasers) if (q.on && overlap(b, { x: Math.min(q.x0, q.x1) - (q.dx ? 0 : 3), y: Math.min(q.y0, q.y1) - (q.dy ? 0 : 3), w: Math.abs(q.x1 - q.x0) + (q.dx ? 0 : 6), h: Math.abs(q.y1 - q.y0) + (q.dy ? 0 : 6) })) why = 'zap';
      for (const q of this.balls) { const dx = Math.max(b.x + 4, Math.min(q.x, b.x + b.w - 4)) - q.x, dy = Math.max(b.y + 4, Math.min(q.y, b.y + b.h - 4)) - q.y; if (dx * dx + dy * dy < q.r * q.r) why = 'ball'; }
      if (why && !(b.inv > 0 && why !== 'fall')) this.kill(b.s, b, why);
    }
  }

  goals() {
    for (const s of this.slots) { const p = s.p; if (!p || s.dead || s.inside) continue;
      this.cps.forEach((c, i) => { const race = this.pt === 'race'; if (i > (race ? s.cpi : this.cp) && Math.abs(p.x + p.w / 2 - c.x - 24) < 44 && p.y + p.h > c.y - 30 && p.y < c.y + T) { if (race) s.cpi = i; else this.cp = i; this.fx.push({ k: 'cp', x: c.x + 24, y: c.y }); } });
      const e = this.boss && !this.boss.dead ? null : this.exit; if (e && !p.heldBy && !s.active && !s.noexit && p.x + p.w / 2 > e.x + 14 && p.x + p.w / 2 < e.x + e.w - 14 && p.y + p.h > e.y + 20 && p.y < e.y + e.h) { s.inside = true; p.vx = p.vy = 0; this.fx.push({ k: 'in', x: e.x + e.w / 2, y: e.y + e.h / 2, shape: p.shape }); } }
    let tot = this.slots.length, inn = this.slots.filter(s => s.inside).length; this.remote.forEach(r => { tot += r.n || 0; inn += r.inn || 0; });
    this.total = tot; this.inCount = inn; this.done = tot && inn >= tot && !this.pt ? this.done + DT : 0;
  }

  // ---- network packing. Everything is absolute state, so lost messages do no harm.
  pack() {
    const R = Math.round, f = b => (b.locked ? 1 : 0) | (b.gnd ? 2 : 0) | (b.face > 0 ? 4 : 0) | (b.pushing ? 8 : 0) | (b.blown ? 16 : 0) | (b.dashing ? 32 : 0) | (b.ttl && b.ttl < .7 ? 64 : 0) | (b.heldBy ? 128 : 0) | (b.inv > 0 ? 256 : 0) | (b.glide ? 512 : 0);
    const P = this.slots.map(s => [s.shape, s.name || '', R(s.p.x), R(s.p.y * 10) / 10, R(s.p.vx), R(s.p.vy), f(s.p), s.p.dir, s.out ? 3 : s.dead ? 2 : s.inside ? 1 : 0, +s.p.id.split(':').pop(), s.active ? 1 : 0, s.hat | 0, s.emoT > 0 ? s.emo : 0, this.packHold(s), R((s.score || 0) * 10) / 10]);
    const C = []; this.slots.forEach((s, i) => s.clones.forEach(c => C.push([i, +c.id.split(':').pop(), R(c.x), R(c.y * 10) / 10, R(c.vx), R(c.vy), f(c), c.dir, s.active === c ? 1 : 0, c.w])));
    const V = {}; for (const k in this.ev) if (k[0] === 'h' || k[0] === 'g' || k[0] === 't') V[k] = R(this.ev[k] * 100) / 100; for (const k in this.myEv) if (k[0] === 'g' || k[0] === 'h' || this.lt - this.myEv[k] < 7) V[k] = R(this.myEv[k] * 100) / 100; else delete this.myEv[k];
    return { e: this.epoch, l: this.li, P, C, V, c: this.cp, T: this.tag };
  }
  unpack(id, m) {
    let r = this.remote.get(id); if (!r) this.remote.set(id, r = { bodies: new Map(), n: 0, inn: 0, names: [] });
    if (!m || !Array.isArray(m.P)) return; const num = v => (typeof v === 'number' && isFinite(v)) ? v : 0;
    r.n = Math.min(8, m.P.length); r.shapes = m.P.slice(0, 8).map(p => (num(p[0]) | 0) & 7); r.names = m.P.slice(0, 8).map(p => String(p[1]).slice(0, 12));
    if (m.e !== this.epoch || m.l !== this.li) { r.bodies.clear(); r.inn = 0; r.out = 0; r.holds = null; return; }
    r.inn = m.P.filter(p => p[8] === 1).length; r.out = m.P.filter(p => p[8] === 3).length; r.scores = m.P.slice(0, 8).map(p => num(p[14])); r.holds = m.P.slice(0, 8).map(p => Array.isArray(p[13]) && p[13].length === 7 ? p[13] : null); if (Array.isArray(m.T) && num(m.T[0]) > this.tag[0]) this.tag = [num(m.T[0]), num(m.T[1])]; const seen = new Set();
    const put = (key, kind, sh, a, o) => {
      const bid = id + ':' + key; seen.add(bid); let b = r.bodies.get(bid); const S = SHAPES[sh], x = num(a[0]), y = num(a[1]), nw = !b;
      if (nw) { b = { id: bid, kind, shape: sh, w: S.w, h: S.h, x, y, ang: 0, ign: new Set(), dx: 0, dy: 0, rid: id }; }
      if (b.shape !== sh) { b.shape = sh; b.w = S.w; b.h = S.h; }
      const fl = num(a[4]); b.tx = x; b.ty = y; b.age = 0; b.vx = num(a[2]); b.vy = num(a[3]); if (!b.locked && fl & 1) { b.x = x; b.y = y; if (!nw) this.fx.push({ k: 'lock', b }); }
      b.held = !!(fl & 128); b.inv = fl & 256 ? 1 : 0; b.glide = fl & 512; b.locked = !!(fl & 1); b.gnd = !!(fl & 2); b.face = fl & 4 ? 1 : -1; b.pushing = fl & 8; b.blown = fl & 16; b.dashing = fl & 32; b.weak = fl & 64; b.dir = Math.sign(num(a[5])); Object.assign(b, o);
      if (nw) { r.bodies.set(bid, b); this.fresh(b); if (kind === 'c') this.fx.push({ k: 'split', b }); }
    };
    m.P.slice(0, 8).forEach((p, i) => { if (!p[8]) put(num(p[9]), 'p', r.shapes[i], p.slice(2, 8), { name: r.names[i], idle: !!p[10], hat: Math.min(20, Math.max(0, num(p[11]) | 0)), emo: num(p[12]) | 0 }); });
    (m.C || []).slice(0, 40).forEach(c => put(num(c[1]), 'c', r.shapes[num(c[0]) & 7] || 0, c.slice(2, 8), { act: !!c[8], w: Math.max(20, Math.min(120, num(c[9]) || SHAPES[r.shapes[num(c[0]) & 7] || 0].w)) }));
    for (const [k, b] of r.bodies) if (!seen.has(k)) { r.bodies.delete(k); this.fx.push({ k: b.kind === 'p' && !m.P.some(p => p[8] === 1) ? 'splat' : 'pop', x: b.x + b.w / 2, y: b.y + b.h / 2, shape: b.shape }); }
    if (m.V && typeof m.V === 'object') for (const k of Object.keys(m.V).slice(0, 80)) if (/^[ivbkght]\d+_\d+$/.test(k)) { const t = num(m.V[k]); if (this.ev[k] === undefined || t > this.ev[k] + .5) this.ev[k] = Math.min(t, this.lt); }
    const c = num(m.c); if (c > this.cp && c < this.cps.length) this.cp = c | 0;
  }
}
if (typeof module !== 'undefined') module.exports = { World, SHAPES, PH, T, DT, overlap };
