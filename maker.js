// Level maker. A level is a grid of letters, squeezed into a short code that friends can type or paste.
const MK = {
  TILES: ' #~B^IKYRL1aCESGOVPU', H: 16,
  blank(w = 40) { const g = Array.from({ length: 16 }, (_, y) => Array(w).fill(y > 11 ? '#' : ' ')); g[11][3] = 'S'; g[11][w - 4] = 'E'; return { name: 'My level', a: 0, w, g }; },
  encode(m) { let s = '', run = 0, last = null; const out = () => { if (last !== null) s += (run > 1 ? run : '') + String.fromCharCode(65 + this.TILES.indexOf(last)); }; for (let x = 0; x < m.w; x++) for (let y = 0; y < 16; y++) { const k = m.g[y][x]; if (k === last) run++; else { out(); last = k; run = 1; } } out(); return 'D1' + m.a + String(m.w).padStart(2, '0') + s + '.' + this.clean(m.name).replace(/ /g, '-'); },
  clean: s => String(s || '').replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, 18) || 'My level',
  decode(s) { // returns null for anything that is not a complete, sensible level
    const q = /^D1([0-5])(\d\d)([0-9A-T]{2,2600})(?:\.([A-Za-z0-9-]{0,18}))?$/.exec(String(s || '').replace(/\s/g, '')); if (!q) return null; const w = +q[2]; if (w < 20 || w > 90) return null;
    const cells = []; for (const [, n, k] of q[3].matchAll(/(\d*)([A-T])/g)) { const c = n ? +n : 1; if (!(c > 0) || cells.length + c > w * 16) return null; for (let i = 0; i < c; i++) cells.push(this.TILES[k.charCodeAt(0) - 65]); } if (cells.length !== w * 16) return null;
    const g = Array.from({ length: 16 }, (_, y) => Array.from({ length: w }, (_, x) => cells[x * 16 + y])), n = k => cells.filter(c => c === k).length; if (n('S') !== 1 || n('E') !== 1 || n('G') > 3 || n('O') + n('V') > 12 || n('P') + n('U') > 12) return null; return { name: this.clean((q[4] || '').replace(/-/g, ' ')), a: +q[1], w, g }; },
  build(m, code) { const o = { area: m.a, name: m.name, w: m.w, h: 16, par: 90, custom: true, swap: true, code, gems: [], balls: [], mp: [], doors: { a: [1] } }; const g = m.g.map(r => [...r]); g.forEach((r, y) => r.forEach((k, x) => { if ('GOVPU'.includes(k)) r[x] = ' '; if (k === 'G') o.gems.push([x, y]); if (k === 'O') o.balls.push({ x: x + .5, y: y + .5, dx: 4, t: 2.8 }); if (k === 'V') o.balls.push({ x: x + .5, y: y + .5, dy: 4, t: 2.8 }); if (k === 'P') o.mp.push({ x, y, w: 3, dx: 4, dy: 0, t: 5 }); if (k === 'U') o.mp.push({ x, y, w: 3, dx: 0, dy: 4, t: 5 }); })); const lv = L(o, () => {}); lv.g = g; return lv; },
};
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id), PAL = [['#', 'Ground', '#7a4fb0'], [' ', 'Erase', '#fff'], ['~', 'Goo pit', '#8be01f'], ['B', 'Bouncer', '#ff4f9a'], ['^', 'Spikes', '#ff4f6d'], ['I', 'Cracker', '#9be8ff'], ['K', 'Jelly', '#ff7ac8'], ['Y', 'Clone gate', '#7ff0ff'], ['1', 'Button', '#ff4f6d'], ['a', 'Door', '#ffb51f'], ['P', 'Slider', '#8f6bff'], ['U', 'Lift', '#8f6bff'], ['O', 'Saw across', '#59606e'], ['V', 'Saw up', '#59606e'], ['L', 'Belt left', '#5b6472'], ['R', 'Belt right', '#5b6472'], ['G', 'Gem', '#3fe6ff'], ['C', 'Flag', '#ffe14a'], ['S', 'Start', '#7ee03c'], ['E', 'Exit', '#ffb51f']];
  Object.assign(MK, {
    on: false, tool: '#', x: 0, undo: [],
    open(m, hooks) { this.m = m; this.h = hooks || this.h; this.on = true; this.x = 0; this.undo = []; $('mk').hidden = false; $('mkn').value = m.name; this.paint(); this.dirty(); },
    close() { this.on = false; $('mk').hidden = true; },
    paint() { const p = $('mkp'); p.textContent = ''; for (const [k, n, col] of PAL) { const b = document.createElement('button'), i = document.createElement('i'); i.style.background = col; b.append(i, n); b.className = k === this.tool ? 'sel' : ''; b.onclick = () => { this.tool = k; this.paint(); }; p.append(b); } $('mka').textContent = AREAS[this.m.a].name; $('mkw').textContent = this.m.w + ' wide'; },
    note(s) { $('mkm').textContent = s; clearTimeout(this.nt); this.nt = setTimeout(() => $('mkm').textContent = '', 4200); },
    dirty() { this.stale = true; },
    set(x, y, k) {
      const m = this.m, g = m.g, one = c => { for (const r of g) { const i = r.indexOf(c); if (i >= 0) r[i] = ' '; } }, many = cs => g.flat().filter(c => cs.includes(c)).length; if (x < 0 || y < 0 || x >= m.w || y > 15) return; const was = g[y][x]; if (was === k && k !== '~') return;
      if ((was === 'S' || was === 'E') && k !== was) { this.note(was === 'S' ? 'Move the start first' : 'Move the exit first'); return; }
      if (k === 'S' || k === 'E') one(k); if (k === 'G' && many('G') > 2) { this.note('Three gems is the most'); return; } if ('OVPU'.includes(k) && many('OV'.includes(k) ? 'OV' : 'PU') > 11) { this.note('That is plenty of those'); return; }
      if (k === '~') { for (let j = 12; j < 16; j++) if (!'SE'.includes(g[j][x])) g[j][x] = j > 13 ? '~' : ' '; } else g[y][x] = k; this.dirty();
    },
    resize(d) { const m = this.m, w = Math.max(24, Math.min(90, m.w + d)); if (w === m.w) return; const ex = m.g.findIndex(r => r.includes('E')), e = m.g[ex].indexOf('E'); if (w < m.w && (e >= w - 1 || m.g.some(r => r.indexOf('S') >= w - 1))) { this.note('Move the exit left first'); return; } for (const r of m.g) { if (w < m.w) r.length = w; } m.g.forEach((r, y) => { while (r.length < w) r.push(y > 11 ? '#' : ' '); }); m.w = w; this.paint(); this.dirty(); },
    cell(e) { const R = this.h.R, z = R.cam.z; return [Math.floor(((e.clientX - R.W / 2) / z + R.cam.x) / T), Math.floor(((e.clientY - R.H / 2) / z + R.cam.y) / T)]; },
    frame(dt) {
      const R = this.h.R, m = this.m; if (this.stale) { this.stale = false; const w = this.w = new World([MK.build(m)], 'mk'); w.addSlot({ shape: this.h.shape(), name: '' }); w.load(0); w.step(); R.level(w); $('mkm').dataset.n = 0; }
      const top = 78, bot = $('mkb').offsetHeight + 10, z = Math.max(.2, (R.H - top - bot) / (16 * T)), vw = R.W / z; this.x += (this.pan || 0) * dt * 900; const LW = m.w * T; this.x = LW < vw ? (LW - vw) / 2 : Math.max(-60, Math.min(LW - vw + 60, this.x));
      R.cam.z = z; R.cam.x = this.x + vw / 2; R.cam.y = 8 * T + ((bot - top) / 2) / z; R.shake = 0; R.draw(dt, 1, { title: true });
      const c = R.c; c.save(); c.setTransform(R.d * z, 0, 0, R.d * z, (R.W / 2 - R.cam.x * z) * R.d, (R.H / 2 - R.cam.y * z) * R.d); c.strokeStyle = 'rgba(13,10,18,.2)'; c.lineWidth = 1.5; c.beginPath(); for (let x = 0; x <= m.w; x++) { c.moveTo(x * T, 0); c.lineTo(x * T, 16 * T); } for (let y = 0; y <= 16; y++) { c.moveTo(0, y * T); c.lineTo(LW, y * T); } c.stroke(); c.strokeStyle = INK; c.lineWidth = 6; c.strokeRect(0, 0, LW, 16 * T);
      if (this.at) { c.strokeStyle = '#fff'; c.lineWidth = 7; c.strokeRect(this.at[0] * T, this.at[1] * T, T, T); c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(this.at[0] * T, this.at[1] * T, T, T); } c.restore();
    },
    code() { this.m.name = this.clean($('mkn').value); return this.encode(this.m); },
  });
  const cv = $('mkc'); let down = null; const go = e => { const p = MK.cell(e); if (down && (p[0] !== down[0] || p[1] !== down[1])) { const n = Math.max(Math.abs(p[0] - down[0]), Math.abs(p[1] - down[1])); for (let i = 1; i <= n; i++) MK.set(Math.round(down[0] + (p[0] - down[0]) * i / n), Math.round(down[1] + (p[1] - down[1]) * i / n), MK.tool); } else MK.set(p[0], p[1], MK.tool); down = p; };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); if (document.activeElement) document.activeElement.blur(); MK.undo.push(MK.m.g.map(r => [...r])); if (MK.undo.length > 40) MK.undo.shift(); down = null; go(e); }; cv.onpointermove = e => { MK.at = MK.cell(e); if (down) go(e); }; cv.onpointerup = cv.onpointercancel = () => down = null; cv.onwheel = e => { MK.x += (e.deltaX || e.deltaY) / MK.h.R.cam.z; }; cv.oncontextmenu = e => e.preventDefault();
  for (const [id, d] of [['mkl', -1], ['mkr', 1]]) { const b = $(id); b.onpointerdown = e => { b.setPointerCapture(e.pointerId); MK.pan = d; }; b.onpointerup = b.onpointercancel = () => MK.pan = 0; }
  addEventListener('keydown', e => { if (!MK.on || /INPUT/.test(document.activeElement?.tagName || '')) return; if (e.code === 'ArrowLeft' || e.code === 'KeyA') MK.pan = -1; if (e.code === 'ArrowRight' || e.code === 'KeyD') MK.pan = 1; if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey)) $('mku').click(); }); addEventListener('keyup', e => { if (MK.on && /^(Arrow(Left|Right)|Key[AD])$/.test(e.code)) MK.pan = 0; });
  $('mku').onclick = () => { const g = MK.undo.pop(); if (!g) return; MK.m.g = g; MK.m.w = g[0].length; MK.paint(); MK.dirty(); };
  $('mka').onclick = () => { MK.m.a = (MK.m.a + 1) % AREAS.length; MK.paint(); MK.dirty(); }; $('mkwl').onclick = () => MK.resize(-4); $('mkwr').onclick = () => MK.resize(4);
  $('mkt').onclick = () => MK.h.test(MK.code()); $('mks').onclick = () => { MK.h.save(MK.code()); MK.note('Saved on this computer'); }; $('mkx').onclick = () => { MK.h.save(MK.code()); MK.close(); MK.h.exit(); };
  $('mkc2').onclick = async () => { const code = MK.code(); MK.h.save(code); const link = window.claude && window.claude.use ? '' : location.origin + location.pathname + '#level=' + code; try { await navigator.clipboard.writeText(link || code); MK.note(link ? 'Link copied. Send it to a friend.' : 'Code copied. Friends paste it under Levels.'); } catch { $('mko').hidden = false; $('mkot').value = link || code; $('mkot').select(); } }; $('mkoc').onclick = () => $('mko').hidden = true;
}
if (typeof module !== 'undefined') module.exports = MK;
