// Dupe Troop: menus, controls, the game loop and online play glue.
{
const $ = id => document.getElementById(id), store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('dupe.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('dupe.' + k, JSON.stringify(v)); } catch {} } };
const DEMO = L({ area: 0, name: '', w: 30, h: 17, clones: 5 }, ({ r, p }) => { r(0, 13, 30, 4, '#'); p(8, 12, 'S'); r(3, 11, 3, 2, '#'); r(23, 10, 4, 3, '#'); p(18, 13, 'B'); });
const KB = [
  { nm: 'WASD keys', l: ['KeyA'], r: ['KeyD'], j: ['KeyW', 'Space'], c: ['KeyE'], q: ['KeyQ'], x: ['KeyR'], d: ['KeyS', 'ShiftLeft'] },
  { nm: 'Arrow keys', l: ['ArrowLeft'], r: ['ArrowRight'], j: ['ArrowUp'], c: ['Slash', 'Enter'], q: ['Period'], x: ['Comma'], d: ['ArrowDown', 'ShiftRight'] },
  { nm: 'IJKL keys', l: ['KeyJ'], r: ['KeyL'], j: ['KeyI'], c: ['KeyO'], q: ['KeyU'], x: ['KeyP'], d: ['KeyK'] },
];
const bits = n => { let k = 0; while (n) { k += n & 1; n >>= 1; } return k; }, gemMask = nm => store.get('g.' + nm, 0) | 0, gemTotal = () => LEVELS.reduce((k, l) => k + bits(gemMask(l.name)), 0), GEMS = LEVELS.length * 3;
const FREE = [0, 1, 2, 3, 4, 5, 6, 7];
let crew = store.get('crew', [{ shape: 0, name: '', dev: 'k0' }]).slice(0, 8), sel = 0, game = null, demo, playing = false, epoch = 1, wantHost = false, waiting = false, over = 0, doneFlag = false;
crew.forEach(c => { c.shape = (c.shape | 0) & 7; c.name = String(c.name || '').slice(0, 10); }); if (!crew.length) crew = [{ shape: 0, name: '', dev: 'k0' }];
const R = new Renderer($('cv')); R.size(); addEventListener('resize', () => { R.size(); R.snap = true; });
const touch = matchMedia('(pointer:coarse)').matches; const keys = new Set(), tk = {};

document.querySelector('#title h1').innerHTML = [...'Dupe Troop'].map((ch, i) => ch === ' ' ? '&nbsp;' : `<i aria-hidden="true" style="--c:${['#ff5a4e', '#ffb51f', '#7ee03c', '#2fc9ff', '', '#ff7ac8', '#fff04a', '#2fe0b0', '#a277ff', '#ff5a4e'][i]};--y:${[0, .06, -.03, .05, 0, -.02, .06, -.03, .05, 0][i]}em;--r:${[-6, 3, -2, 4, 0, -5, 3, -3, 4, 6][i]}deg;--d:${-i * .23}s">${ch}</i>`).join('');
R.say = s => touch ? s.replace(/ \([ES]\)/g, '').replace('lock it', 'tap Clone again to lock').replace(/^Q pops/, 'Pop removes').replace('Hold Q', 'Hold Pop') : s;

// ---- little portraits
function portrait(cv, shape, hat = 0) { if (hat) { cv.width = cv.height = 140; const c = cv.getContext('2d'); c.scale(1.6, 1.6); blob(c, { id: 'ui' + shape, shape, hat, x: 43.7, y: 59, w: SHAPES[shape].w, h: SHAPES[shape].h, vx: 0, vy: 0, gnd: true, face: 1, ang: 0 }, 0); return; } cv.width = cv.height = 140; const c = cv.getContext('2d'); c.scale(2, 2); c.translate(0, 4); blob(c, { id: 'ui' + shape, shape, x: 35, y: 36, w: SHAPES[shape].w, h: SHAPES[shape].h, vx: 0, vy: 0, gnd: true, face: 1, ang: 0 }, 0); }
const freeDev = () => { const used = new Set(crew.map(c => c.dev)); for (let i = 0; i < 3; i++) if (!used.has('k' + i)) return 'k' + i; for (let i = 0; i < 8; i++) if (!used.has('g' + i)) return 'g' + i; };
const devName = d => d[0] === 'k' ? (touch && d === 'k0' ? 'Touch or WASD' : KB[+d[1]].nm) : 'Gamepad ' + (+d[1] + 1);
function paintSetup() {
  sel = Math.min(sel, crew.length - 1); const who = $('who'); who.textContent = '';
  crew.forEach((c, i) => { const d = document.createElement('div'); d.className = 'pl' + (i === sel ? ' sel' : ''); const cv = document.createElement('canvas'); portrait(cv, c.shape, c.hat | 0); const t = document.createElement('button'); t.style.cssText = 'background:none;text-align:left;padding:2px'; const b = document.createElement('b'), s = document.createElement('small'); b.textContent = c.name || 'Player ' + (i + 1); s.textContent = devName(c.dev); t.append(b, s); d.append(cv, t); d.onclick = () => { sel = i; paintSetup(); };
    if (crew.length > 1) { const x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Remove player ' + (i + 1)); x.onclick = e => { e.stopPropagation(); crew.splice(i, 1); paintSetup(); }; d.append(x); } who.append(d); });
  if (crew.length < 8) { const a = document.createElement('button'); a.className = 'b quiet'; a.textContent = 'Add player on this computer'; a.onclick = () => { crew.push({ shape: FREE.find(k => !crew.some(c => c.shape === k)), name: '', dev: freeDev() }); sel = crew.length - 1; paintSetup(); }; if (!touch) who.append(a); }
  const sh = $('shapes'); sh.textContent = ''; SHAPES.forEach((S, k) => { const b = document.createElement('button'), cv = document.createElement('canvas'); portrait(cv, k); b.append(cv, S.name); b.className = crew[sel].shape === k ? 'sel' : ''; b.disabled = crew.some((c, i) => i !== sel && c.shape === k); b.onclick = () => { crew[sel].shape = k; paintSetup(); }; sh.append(b); });
  const tot = gemTotal(), h = crew[sel].hat | 0, next = HATS.find(q => q[1] > tot); $('hatn').textContent = h ? HATS[h][0] : 'No hat'; $('hatg').textContent = `${tot} of ${GEMS} gems` + (next ? `. ${next[0]} at ${next[1]}` : '. All hats unlocked');
  if (document.activeElement !== $('nm')) $('nm').value = crew[sel].name; store.set('crew', crew);
}
const turnHat = d => { const tot = gemTotal(), c = crew[sel]; let h = c.hat | 0; do h = (h + d + HATS.length) % HATS.length; while (HATS[h][1] > tot); c.hat = h; if (!h && HATS[1][1] > tot) say('Collect ' + HATS[1][1] + ' gems to unlock your first hat.'); paintSetup(); };
$('hatl').onclick = () => turnHat(-1); $('hatr').onclick = () => turnHat(1);
$('nm').oninput = e => { crew[sel].name = e.target.value.slice(0, 10); paintSetup(); };
const say = s => { $('msg').hidden = !s; $('msg').textContent = s || ''; };

// ---- starting and stopping
function newWorld() { const w = new World(LEVELS, 'w' + Math.random().toString(36).slice(2, 7)); crew.forEach((c, i) => w.addSlot({ shape: c.shape, name: c.name || 'P' + (i + 1), dev: c.dev, hat: HATS[c.hat | 0] ? c.hat | 0 : 0 })); return w; }
function begin(li, ep, lt) { game.load(li, ep); if (lt) game.lt = lt; epoch = ep; doneFlag = false; over = 0; playing = true; const mask = gemMask(game.lv.name); game.gems.forEach(g => { g.had = !!(mask >> g.i & 1); }); solo = Net.mode === 'off' && game.slots.length === 1; tape = []; ghost = solo ? store.get('gh.' + game.lv.name, null) : null; hudKey = ''; waiting = false; R.level(game); Snd.area = game.lv.area; $('title').hidden = true; $('map').hidden = true; $('hud').hidden = false; $('touch').hidden = !touch; const a = AREAS[game.lv.area].name; $('an').textContent = a; $('ln').textContent = game.lv.name; banner(game.lv.name, 'Beat ' + clock(game.lv.par) + ' with no splats for 3 stars', 2.4); paintKeys(); pipKey = ''; if (Net.mode === 'off') store.set('last', li); if (document.activeElement) document.activeElement.blur(); }
function toTitle(m) { Net.close(); playing = false; waiting = false; game = null; $('hud').hidden = true; $('map').hidden = true; $('title').hidden = false; mkDemo(); paintSetup(); say(m); }
function mkDemo() { demo = new World([DEMO], 'demo'); SHAPES.forEach((_, i) => demo.addSlot({ shape: i, name: '' })); demo.load(0); demo.slots.forEach((s, i) => { s.p.x = 60 + i * 165; s.p.y = 13 * T - 60; s.ai = i * .4; }); R.level(demo); }
R.lockKey = s => touch && s === game?.slots[0] ? 'Clone' : s.dev?.[0] === 'g' ? 'X' : ['E', '/', 'O'][+(s.dev || 'k0')[1]] || 'E';
const lead = () => Net.mode === 'off' || Net.host;
function go(li) { if (!lead()) return; begin(li, epoch + 1); push(); }
$('play').onclick = () => { Snd.start(); Net.close(); game = newWorld(); begin(0, 1); if (store.get('last', 0) > 0) openMap(); };
$('hostb').onclick = () => online(Net.newCode(), true);
$('joinb').onclick = () => { const c = $('cd').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 4) { say('Type the 4 letter code from the host.'); $('cd').focus(); return; } online(c, false); };
$('cd').onkeydown = e => { if (e.key === 'Enter') $('joinb').click(); };
async function online(code, create) {
  Snd.start(); say(create ? 'Opening a room...' : 'Joining ' + code + '...'); $('hostb').disabled = $('joinb').disabled = true; game = newWorld(); waiting = !create;
  try { await Net.open(code, create, { state: gotState, leave: id => { if (!game) return; const r = game.remote.get(id); game.remote.delete(id); if (r && playing) banner('', (r.names || []).join(' and ') + ' left', 1.6); if (id === hostId) hostGone(); }, lost: () => toTitle('The connection to the game closed.') });
    if (create) begin(0, 1 + (Math.random() * 1e6 | 0)); else setTimeout(() => { if (waiting) toTitle('No game found with the code ' + code + '.'); }, 9000); if (playing) say('');
  } catch (e) { toTitle(e && e.message || 'Online play did not start.'); }
  $('hostb').disabled = $('joinb').disabled = false; paintCode();
}
function paintCode() { const b = $('code'); b.hidden = Net.mode === 'off' || !playing; b.innerHTML = 'Code <b></b>'; b.lastChild.textContent = Net.code; }
$('code').onclick = async () => { try { await navigator.clipboard.writeText(Net.code); banner('', 'Code copied. Friends tap Join and type ' + Net.code, 2.4); } catch { banner(Net.code, 'Friends tap Join and type this', 3); } };

// ---- online glue
let hostId = null;
function gotState(id, m) {
  if (!game) return;
  if (m.h === 1) {
    if (Net.host && Net.mode === 'room' && id < Net.id) { Net.host = false; } // two hosts: lowest id keeps it
    if (!Net.host) { hostId = id; const li = m.l | 0, ep = m.e | 0; if (!LEVELS[li]) return;
      if (waiting) { let n = crew.length + (Array.isArray(m.P) ? m.P.length : 0); game.remote.forEach((r, k) => { if (k !== id) n += r.n; }); if (n > 8) { toTitle('That game is full (8 players).'); return; } }
      if (waiting || ep !== game.epoch || li !== game.li) { game.unpack(id, m); fixShapes(true); begin(li, ep, +m.t || 0); paintCode(); say(''); }
      else { const d = (+m.t || 0) - game.lt; if (Math.abs(d) > .5) game.lt += d; else game.lt += d * .04; } }
  }
  const nw = !game.remote.has(id); if (waiting) { const r = game.remote.get(id) || { bodies: new Map(), n: 0, inn: 0 }; r.n = Array.isArray(m.P) ? m.P.length : 0; r.shapes = (m.P || []).map(p => (p[0] | 0) & 7); game.remote.set(id, r); return; }
  game.unpack(id, m); fixShapes(false, id); if (nw && playing) { const r = game.remote.get(id); banner('', (r.names || []).join(' and ') + ' joined', 1.8); }
}
// Everyone stays a different shape: newcomers give way, otherwise the higher id does
function fixShapes(all, id) { const taken = new Set(); game.remote.forEach((r, k) => { if (all || k === hostId || (!Net.host && k < Net.id)) (r.shapes || []).forEach(s => taken.add(s)); }); const any = new Set(taken); game.remote.forEach(r => (r.shapes || []).forEach(s => any.add(s))); game.slots.forEach(s => any.add(s.shape));
  for (const s of game.slots) if (taken.has(s.shape)) { const f = FREE.find(k => !any.has(k)); if (f === undefined) continue; any.add(f); s.shape = f; const S = SHAPES[f]; for (const b of [s.p, ...s.clones]) if (b) { b.y += b.h - S.h; b.shape = f; b.w = S.w; b.h = S.h; } pipKey = ''; } }
function hostGone() { hostId = null; if (Net.mode !== 'room') return; const ids = [Net.id, ...Net.peers.keys()].sort(); if (ids[0] === Net.id) { Net.host = true; banner('', 'The host left. You are the host now.', 2.4); } }
function push() { if (Net.mode === 'off' || !game || !playing) return; const m = game.pack(); if (Net.host) { m.h = 1; m.t = Math.round(game.lt * 1000) / 1000; } Net.send(m); }

// ---- controls
const typing = () => /INPUT/.test(document.activeElement?.tagName || '');
addEventListener('keydown', e => { if (typing()) return; if (playing && /^(Arrow|Space|Slash|Period|Tab)/.test(e.code)) e.preventDefault(); if (e.code === 'Escape' && playing) { $('map').hidden ? openMap() : $('map').hidden = true; } if (playing && /^Digit[1-4]$/.test(e.code) && !e.repeat) emote(+e.code[5]); keys.add(e.code); if (playing) Snd.start(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
for (const b of $('touch').children) { const k = b.dataset.k, set = v => e => { e.preventDefault(); tk[k] = v; b.classList.toggle('dn', v); Snd.start(); }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); set(true)(e); }); b.addEventListener('pointerup', set(false)); b.addEventListener('pointercancel', set(false)); b.oncontextmenu = e => e.preventDefault(); }
{ // slide a thumb between left and right
  const [l, r] = $('touch').children; for (const b of [l, r]) b.addEventListener('pointermove', e => { if (!(tk.l || tk.r)) return; const right = e.clientX > 96; tk.l = !right; tk.r = right; l.classList.toggle('dn', !right); r.classList.toggle('dn', right); }); for (const b of [l, r]) b.addEventListener('pointerup', () => { tk.l = tk.r = false; l.classList.remove('dn'); r.classList.remove('dn'); }); }
function readInputs() {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [], solo = game.slots.length === 1, block = !$('map').hidden || typing();
  for (const s of game.slots) { const i = s.inp; for (const k of 'lrjcqxd') i[k] = false; if (block) continue; const add = m => { for (const k of 'lrjcqxd') if (m[k].some(c => keys.has(c))) i[k] = true; };
    if (s.dev[0] === 'k') add(KB[+s.dev[1]]); if (solo) add(KB[1]);
    const p = s.dev[0] === 'g' ? pads[+s.dev[1]] : solo ? pads[0] : null; if (p) { const B = n => p.buttons[n] && p.buttons[n].pressed; if (B(14) || p.axes[0] < -.35) i.l = true; if (B(15) || p.axes[0] > .35) i.r = true; if (B(0)) i.j = true; if (B(2)) i.c = true; if (B(4) || B(5) || B(7)) i.d = true; if (B(1)) i.q = true; if (B(3)) i.x = true; }
    if (s === game.slots[0]) for (const k in tk) if (tk[k]) i[k] = true; }
}
function paintKeys() { const k = $('keys'), pad = game.slots[0].dev[0] === 'g'; k.hidden = touch; k.innerHTML = (game.slots.length > 1 ? game.slots.filter(s => s.dev[0] === 'k').map(s => [['E', 'Q', 'S'], ['/', '.', '↓'], ['O', 'U', 'K']][+s.dev[1]]).map((q, i) => `<span><kbd>${q[0]}</kbd>clone, lock <kbd style="margin-left:6px">${q[1]}</kbd>pop <kbd style="margin-left:6px">${q[2]}</kbd>dash</span>`) : (pad ? [['A', 'Jump'], ['X', 'Clone, then lock'], ['B', 'Pop clone'], ['RB', 'Dash'], ['Y', 'Start over']] : [['W', 'Jump'], ['E', 'Clone, then lock'], ['Q', 'Pop clone'], ['S', 'Dash'], ['R', 'Back to checkpoint']]).map(q => `<span><kbd>${q[0]}</kbd>${q[1]}</span>`)).join(''); }

// ---- heads-up display
let pipKey = '', banT;
function banner(a, b, s) { const el = $('ban'); el.children[0].textContent = a; el.children[1].textContent = b; el.children[1].hidden = !b; el.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => el.classList.remove('on'), s * 1000); }
function paintPips() { const lim = game.limit(), k = lim + '|' + game.slots.map(s => s.shape + ':' + s.clones.length).join(); if (k === pipKey) return; pipKey = k; const p = $('pips'); p.textContent = ''; for (const s of game.slots) { const d = document.createElement('div'); d.className = 'pp'; d.title = 'Clones left'; const cv = document.createElement('canvas'); portrait(cv, s.shape); d.append(cv); for (let i = 0; i < lim; i++) { const e = document.createElement('i'); if (i < lim - s.clones.length) { e.className = 'on'; e.style.background = SHAPES[s.shape].col; } d.append(e); } const n = document.createElement('b'); n.textContent = (lim - s.clones.length) + ' left'; d.append(n); p.append(d); } }
function openMap() { const g = $('areas'), bg = ['#c3ee3e', '#aee6fb', '#ff8a3c', '#d5d3ff', '#ffd15a']; g.textContent = ''; AREAS.forEach((A, a) => { const d = document.createElement('div'); d.className = 'ar'; d.style.background = bg[a]; const h = document.createElement('h3'); h.textContent = A.name; d.append(h); LEVELS.forEach((lv, i) => { if (lv.area !== a) return; const b = document.createElement('button'), n = document.createElement('span'), t = document.createElement('span'); n.textContent = lv.name; { const g = document.createElement('small'); g.textContent = bits(gemMask(lv.name)) + ' of 3 gems'; n.append(g); }  const st = store.get('s.' + lv.name, 0); t.textContent = '\u2605'.repeat(st) + '\u2606'.repeat(3 - st); t.style.cssText = 'font-size:22px;letter-spacing:.05em;white-space:nowrap'; t.setAttribute('aria-label', st + ' of 3 stars'); b.title = 'Time to beat: ' + clock(lv.par); b.append(n, t); if (i === game.li) b.className = 'cur'; b.disabled = !lead(); b.onclick = () => { $('map').hidden = true; go(i); }; d.append(b); }); g.append(d); }); $('map').querySelector('h2').textContent = lead() ? 'Pick a level' : 'The host picks levels'; $('map').hidden = false; }
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
$('mapb').onclick = openMap; $('mapx').onclick = () => $('map').hidden = true; $('quit').onclick = () => toTitle();
$('snd').onclick = () => { Snd.start(); Snd.mute(Snd.on); $('snd').textContent = Snd.on ? 'Sound on' : 'Sound off'; store.set('mute', !Snd.on); }; if (store.get('mute', false)) { Snd.mute(true); $('snd').textContent = 'Sound off'; }

// ---- main loop
function demoAI() { for (const s of demo.slots) { const i = s.inp; s.ai -= DT; i.j = i.c = i.q = false; if (s.ai < 0) { s.ai = .35 + Math.random() * 1.3; const q = Math.random(), b = s.active || s.p; i.l = i.r = false; if (b.x < 90) i.r = true; else if (b.x > 1290) i.l = true; else if (q < .38) i.l = true; else if (q < .76) i.r = true; if (Math.random() < .55) i.j = true; const z = Math.random(); if (s.active ? z < .7 : z < .16) i.c = true; else if (z > .9 && !s.active) i.q = true; if (s.clones.length > 1) i.q = true; } else if (s.p.vy < 0) i.j = true; } }
function gotGem(f) { const nm = game.lv.name, a = gemMask(nm), b = a | 1 << f.gem; if (a === b) { R.word(f.x, f.y - 30, 'Again'); return; } const t0 = gemTotal(); store.set('g.' + nm, b); const t1 = gemTotal(), h = HATS.findIndex(q => q[1] > t0 && q[1] <= t1); if (h > 0) { banner('New hat!', HATS[h][0] + ' unlocked. Put it on from the title screen.', 3); Snd.fx({ k: 'saved' }); } }
function tick(w) {
  for (const b of w.all()) { b.px = b.x; b.py = b.y; } w.step();
  for (const r of w.remote.values()) for (const b of r.bodies.values()) if (SHAPES[b.shape].roll && !b.locked) b.ang += b.dx / (b.h / 2);
  for (const f of w.fx) { R.event(f); if (w === game) { Snd.fx(f); if (f.k === 'gem') gotGem(f); } } w.fx.length = 0;
}
let solo = false, tape = [], ghost = null, hudKey = '';
const DIG = 100000; // a ghost is a list of positions, ten a second, packed as x * DIG + y
function ghostNow() { if (!ghost || !Array.isArray(ghost.p) || doneFlag) return null; const f = game.lt * 10, i = Math.floor(f), a = ghost.p[i], b = ghost.p[i + 1]; if (!(a >= 0) || !(b >= 0)) return null; const ax = Math.floor(a / DIG), bx = Math.floor(b / DIG), ay = a % DIG - 5000, by = b % DIG - 5000, k = Math.abs(ax - bx) > 200 ? 0 : f - i; return { s: (ghost.s | 0) & 7, x: ax + (bx - ax) * k, y: ay + (by - ay) * k, vx: (bx - ax) * 10 }; }
function paintHud() { const g = game.gems, k = Math.floor(game.lt) + '|' + g.filter(q => q.got).length; if (k === hudKey || doneFlag) return; hudKey = k; $('tm').textContent = clock(game.lt); $('gm').textContent = g.filter(q => q.got).length + '/' + g.length; $('tm').style.color = game.lt > game.lv.par ? '#c21f45' : ''; }
function emote(n) { const s = game && game.slots[0]; if (!s) return; s.emo = n; s.emoT = 2.6; Snd.fx({ k: 'say', shape: s.shape }); }
EMOTES.forEach((m, i) => { const b = document.createElement('button'); b.textContent = m; b.onclick = () => { emote(i + 1); $('says').hidden = true; }; $('says').append(b); }); $('say').onclick = () => { $('says').hidden = !$('says').hidden; };
let last = performance.now(), acc = 0, sent = 0;
function advance(ms) { // also called by a timer when the tab is hidden, so friends are not left with a frozen host
  acc = Math.min(acc + ms / 1000, .25); const w = playing ? game : demo; if (!w) return;
  while (acc >= DT) { acc -= DT; if (w === demo) demoAI(); else readInputs(); tick(w); if (w === game && solo && !doneFlag && game.lt * 10 >= tape.length && tape.length < 1800) { const b = game.slots[0].active || game.slots[0].p; tape.push(Math.max(0, Math.round(b.x + b.w / 2)) * DIG + Math.round(b.y + b.h / 2) + 5000); } sent += DT; if (sent >= 1 / 30) { sent = 0; if (w === game) push(); }
    if (w === game && game.done > .5 && !doneFlag) { doneFlag = true; over = 3.2; if (solo && (!ghost || !(game.lt >= ghost.t)) && tape.length < 1800) store.set('gh.' + game.lv.name, { t: Math.round(game.lt * 100) / 100, s: game.slots[0].shape, p: tape }); const s = game.stats, par = game.lv.par, fast = game.lt <= par, st = 1 + fast + (s.splats === 0), key = 's.' + game.lv.name; if (st > store.get(key, 0)) store.set(key, st); banner('\u2605'.repeat(st) + '\u2606'.repeat(3 - st), `${clock(game.lt)}${fast ? '' : ' (beat ' + clock(par) + ' for a star)'}, ${s.splats ? s.splats + ' splat' + (s.splats === 1 ? '' : 's') + ' (none for a star)' : 'no splats'}`, 3.2); Snd.fx({ k: 'win' }); const e = game.exit; for (let i = 0; i < 5; i++) R.burst(e.x + 48, e.y + 40, 16, SHAPES.map(q => q.col), 620, { sq: 1, life: 1.6 }); }
    if (over > 0 && (over -= DT) <= 0) { if (game.li + 1 < LEVELS.length) { if (lead()) { go(game.li + 1); return; } } else { banner('You beat them all!', 'Pick any level to go again', 4); if (lead()) setTimeout(() => playing && openMap(), 2500); } } }
}
function frame(now) {
  requestAnimationFrame(frame); const ms = Math.min(250, now - last); last = now; R.pace(ms); advance(ms); const w = playing ? game : demo; if (!w) return; const dt = Math.min(.05, ms / 1000);
  if (playing) { const tg = []; for (const s of game.slots) { const b = s.active || s.p; if (!s.inside && b) { b.lead = b.dir * 70; tg.push(b); if (s.active && Math.abs(s.p.x - b.x) < 480) tg.push(s.p); } } if (!tg.length) { for (const r of game.remote.values()) for (const b of r.bodies.values()) if (b.kind === 'p') { tg.push(b); break; } } if (!tg.length && game.exit) tg.push(game.exit); R.camera(tg, dt); paintPips(); paintHud(); }
  else R.camera([], dt, true);
  R.draw(dt, acc / DT, { title: !playing, noExit: !playing, ghost: playing && solo ? ghostNow() : null });
}
setInterval(() => { const n = performance.now(); if (n - last > 400) { const ms = Math.min(1000, n - last); last = n; for (let k = 0; k < ms; k += 200) advance(Math.min(200, ms - k)); } }, 200);
mkDemo(); paintSetup(); requestAnimationFrame(frame);
document.fonts?.ready.then(() => { if (!playing) paintSetup(); });
// carry a solo game across page updates
window.claude?.hot?.snapshot?.(() => ({ li: playing && Net.mode === 'off' ? game.li : -1 })); window.claude?.hot?.ready?.(d => { if (d && d.li >= 0 && !playing && LEVELS[d.li]) { game = newWorld(); begin(d.li, 1); } });
window.__dupe = { get game() { return game; }, R, Net, go: i => go(i), keys };
}
