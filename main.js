// Dupe Troop: menus, controls, the game loop and online play glue.
{
const $ = id => document.getElementById(id), store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('dupe.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('dupe.' + k, JSON.stringify(v)); } catch {} } };
const DEMO = L({ area: 0, name: '', w: 30, h: 17, clones: 5 }, ({ r, p }) => { r(0, 13, 30, 4, '#'); p(8, 12, 'S'); r(3, 11, 3, 2, '#'); r(23, 10, 4, 3, '#'); p(18, 13, 'B'); });
const KB = [
  { nm: 'WASD keys', l: ['KeyA'], r: ['KeyD'], j: ['KeyW', 'Space'], c: ['KeyE'], q: ['KeyQ'], x: ['KeyR'], d: ['KeyS', 'ShiftLeft'], g: ['KeyF'], v: ['KeyT'] },
  { nm: 'Arrow keys', l: ['ArrowLeft'], r: ['ArrowRight'], j: ['ArrowUp'], c: ['Slash', 'Enter'], q: ['Period'], x: ['Comma'], d: ['ArrowDown', 'ShiftRight'], g: ['KeyM'], v: ['KeyN'] },
  { nm: 'IJKL keys', l: ['KeyJ'], r: ['KeyL'], j: ['KeyI'], c: ['KeyO'], q: ['KeyU'], x: ['KeyP'], d: ['KeyK'], g: ['KeyH'], v: ['KeyB'] },
];
const bits = n => { let k = 0; while (n) { k += n & 1; n >>= 1; } return k; }, gemMask = nm => store.get('g.' + nm, 0) | 0, gemTotal = () => LEVELS.reduce((k, l) => k + (l.custom ? 0 : bits(gemMask(l.name))), 0), GEMS = LEVELS.reduce((k, l) => k + l.gems.length, 0), CUSTOM = LEVELS.findIndex(l => l.custom), STORY = LEVELS.filter(l => !l.party && !l.custom).length;
const PARTY = { tag: ['Clone Tag', 'Run from IT. Hide among your own clones.', 50], king: ['King of the Goo', 'The floor is melting. Last one standing wins.', 58], race: ['Sabotage Race', 'First to the finish. Lock clones behind you!', 78] };
let chain = false, fromEdit = false, shown = 0, count = '', itWas = -1; const wins = new Map();
const FREE = [0, 1, 2, 3, 4, 5, 6, 7];
let crew = store.get('crew', [{ shape: 0, name: '', dev: 'k0' }]).slice(0, 8), sel = 0, game = null, demo, playing = false, epoch = 1, wantHost = false, waiting = false, over = 0, doneFlag = false;
crew.forEach(c => { c.shape = (c.shape | 0) & 7; c.name = String(c.name || '').slice(0, 10); }); if (!crew.length) crew = [{ shape: 0, name: '', dev: 'k0' }];
const R = new Renderer($('cv')); R.size(); addEventListener('resize', () => { R.size(); R.snap = true; });
const touch = matchMedia('(pointer:coarse)').matches; const keys = new Set(), tk = {};

document.querySelector('#title h1').innerHTML = [...'Dupe Troop'].map((ch, i) => ch === ' ' ? '&nbsp;' : `<i aria-hidden="true" style="--c:${['#ff5a4e', '#ffb51f', '#7ee03c', '#2fc9ff', '', '#ff7ac8', '#fff04a', '#2fe0b0', '#a277ff', '#ff5a4e'][i]};--y:${[0, .06, -.03, .05, 0, -.02, .06, -.03, .05, 0][i]}em;--r:${[-6, 3, -2, 4, 0, -5, 3, -3, 4, 6][i]}deg;--d:${-i * .23}s">${ch}</i>`).join('');
R.say = s => touch ? s.replace('Hold F to grab', 'Hold Throw to grab').replace('press T', 'tap Swap').replace(/ \([ES]\)/g, '').replace('lock it', 'tap Clone again to lock').replace(/^Q pops/, 'Pop removes').replace('Hold Q', 'Hold Pop') : s;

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
  $('pow').innerHTML = '<b></b> <span></span>'; $('pow').firstChild.textContent = POWERS[crew[sel].shape][0] + '.'; $('pow').lastChild.textContent = POWERS[crew[sel].shape][1] + '.';
  const tot = gemTotal(), h = crew[sel].hat | 0, next = HATS.find(q => q[1] > tot); $('hatn').textContent = h ? HATS[h][0] : 'No hat'; $('hatg').textContent = `${tot} of ${GEMS} gems` + (next ? `. ${next[0]} at ${next[1]}` : '. All hats unlocked');
  if (document.activeElement !== $('nm')) $('nm').value = crew[sel].name; store.set('crew', crew);
}
const turnHat = d => { const tot = gemTotal(), c = crew[sel]; let h = c.hat | 0; do h = (h + d + HATS.length) % HATS.length; while (HATS[h][1] > tot); c.hat = h; if (!h && HATS[1][1] > tot) say('Collect ' + HATS[1][1] + ' gems to unlock your first hat.'); paintSetup(); };
$('hatl').onclick = () => turnHat(-1); $('hatr').onclick = () => turnHat(1);
$('nm').oninput = e => { crew[sel].name = e.target.value.slice(0, 10); paintSetup(); };
const say = s => { $('msg').hidden = !s; $('msg').textContent = s || ''; };

// ---- starting and stopping
function newWorld() { const w = new World(LEVELS, 'w' + Math.random().toString(36).slice(2, 7)); crew.forEach((c, i) => w.addSlot({ shape: c.shape, name: c.name || 'P' + (i + 1), dev: c.dev, hat: HATS[c.hat | 0] ? c.hat | 0 : 0 })); return w; }
function begin(li, ep, lt) { game.host = lead(); game.chain = chain; game.load(li, ep); const pt = game.lv.party, cus = game.lv.custom; shown = 0; count = ''; itWas = -1; $('res').hidden = true; $('edit').hidden = !(cus && fromEdit); $('tsw').hidden = !game.lv.swap; $('gst').style.display = game.lv.gems.length ? '' : 'none'; if (lt) game.lt = lt; epoch = ep; doneFlag = false; over = 0; playing = true; const mask = cus ? 0 : gemMask(game.lv.name); game.gems.forEach(g => { g.had = !!(mask >> g.i & 1); }); solo = Net.mode === 'off' && game.slots.length === 1 && !cus && !game.lv.boss; tape = []; ghost = solo ? store.get('gh.' + game.lv.name, null) : null; hudKey = ''; waiting = false; R.level(game); Snd.area = game.lv.boss || pt === 'race' ? 6 : game.lv.area; $('title').hidden = true; $('map').hidden = true; $('hud').hidden = false; $('touch').hidden = !touch; const a = pt ? 'Party game' : cus ? 'Made by a player' : game.lv.boss ? AREAS[game.lv.area].name + ' boss' : AREAS[game.lv.area].name; $('an').textContent = a; $('ln').textContent = game.lv.name; pt ? banner(PARTY[pt][0], PARTY[pt][1], 2.8) : banner(game.lv.name, cus ? 'Get to the exit' : game.lv.boss ? { goo: 'Feed it three clones when it opens wide', ice: 'Wait for a nap, then drop his icicles on him', hot: 'Throw clones at his back', sky: 'Stomp his head, but not when he sparks', works: 'Hold all three buttons at once' }[game.lv.boss] : 'Beat ' + clock(game.lv.par) + ' with no splats for 3 stars', 2.4); paintKeys(); pipKey = ''; if (Net.mode === 'off' && li < STORY) store.set('last', li); if (document.activeElement) document.activeElement.blur(); }
function toTitle(m) { Snd.area = Snd.TITLE; Net.close(); playing = false; fromEdit = false; $('res').hidden = true; waiting = false; game = null; $('hud').hidden = true; $('map').hidden = true; $('title').hidden = false; mkDemo(); paintSetup(); say(m); }
function mkDemo() { demo = new World([DEMO], 'demo'); SHAPES.forEach((_, i) => demo.addSlot({ shape: i, name: '' })); demo.load(0); demo.slots.forEach((s, i) => { s.p.x = 60 + i * 165; s.p.y = 13 * T - 60; s.ai = i * .4; }); R.level(demo); }
R.lockKey = s => touch && s === game?.slots[0] ? 'Clone' : s.dev?.[0] === 'g' ? 'X' : ['E', '/', 'O'][+(s.dev || 'k0')[1]] || 'E';
const lead = () => Net.mode === 'off' || Net.host;
function go(li) { if (!lead()) return; begin(li, epoch + 1); push(); }
$('play').onclick = () => { Snd.start(); Net.close(); fromEdit = false; game = newWorld(); begin(0, 1); if (store.get('last', 0) > 0) openMap(); };
$('hostb').onclick = () => online(Net.newCode(), true);
$('joinb').onclick = () => { const c = $('cd').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 4) { say('Type the 4 letter code from the host.'); $('cd').focus(); return; } online(c, false); };
$('cd').onkeydown = e => { if (e.key === 'Enter') $('joinb').click(); };
async function online(code, create) {
  Snd.start(); fromEdit = false; say(create ? 'Opening a room...' : 'Joining ' + code + '...'); $('hostb').disabled = $('joinb').disabled = true; game = newWorld(); waiting = !create;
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
    if (!Net.host) { hostId = id; const li = m.l | 0, ep = m.e | 0; if (!LEVELS[li]) return; if (li === CUSTOM && typeof m.lc === 'string' && m.lc !== LEVELS[CUSTOM].code && !setCustom(m.lc)) return; chain = m.k === 1; game.chain = chain;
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
function hostGone() { hostId = null; if (Net.mode !== 'room') return; const ids = [Net.id, ...Net.peers.keys()].sort(); if (ids[0] === Net.id) { Net.host = true; if (game) game.host = true; banner('', 'The host left. You are the host now.', 2.4); } }
function push() { if (Net.mode === 'off' || !game || !playing) return; game.nid = Net.id; const m = game.pack(); if (Net.host) { m.h = 1; m.t = Math.round(game.lt * 1000) / 1000; if (chain) m.k = 1; if (game.li === CUSTOM) m.lc = LEVELS[CUSTOM].code; } Net.send(m); }

// ---- controls
const typing = () => /INPUT/.test(document.activeElement?.tagName || '');
addEventListener('keydown', e => { if (typing()) return; if (playing && /^(Arrow|Space|Slash|Period|Tab)/.test(e.code)) e.preventDefault(); if (MK.on) return; if (e.code === 'Escape' && playing) { $('map').hidden ? openMap() : $('map').hidden = true; } if (playing && /^Digit[1-4]$/.test(e.code) && !e.repeat) emote(+e.code[5]); keys.add(e.code); if (playing) Snd.start(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
for (const b of $('touch').children) { const k = b.dataset.k, set = v => e => { e.preventDefault(); tk[k] = v; b.classList.toggle('dn', v); Snd.start(); }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); set(true)(e); }); b.addEventListener('pointerup', set(false)); b.addEventListener('pointercancel', set(false)); b.oncontextmenu = e => e.preventDefault(); }
{ // slide a thumb between left and right
  const [l, r] = $('touch').children; for (const b of [l, r]) b.addEventListener('pointermove', e => { if (!(tk.l || tk.r)) return; const right = e.clientX > 96; tk.l = !right; tk.r = right; l.classList.toggle('dn', !right); r.classList.toggle('dn', right); }); for (const b of [l, r]) b.addEventListener('pointerup', () => { tk.l = tk.r = false; l.classList.remove('dn'); r.classList.remove('dn'); }); }
function readInputs() {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [], solo = game.slots.length === 1, block = !$('map').hidden || typing();
  for (const s of game.slots) { const i = s.inp; for (const k of 'lrjcqxdgv') i[k] = false; if (block) continue; const add = m => { for (const k of 'lrjcqxdgv') if (m[k] && m[k].some(c => keys.has(c))) i[k] = true; };
    if (s.dev[0] === 'k') add(KB[+s.dev[1]]); if (solo) add(KB[1]);
    const p = s.dev[0] === 'g' ? pads[+s.dev[1]] : solo ? pads[0] : null; if (p) { const B = n => p.buttons[n] && p.buttons[n].pressed; if (B(14) || p.axes[0] < -.35) i.l = true; if (B(15) || p.axes[0] > .35) i.r = true; if (B(0)) i.j = true; if (B(2)) i.c = true; if (B(5) || B(7)) i.d = true; if (B(4)) i.g = true; if (B(6)) i.v = true; if (B(1)) i.q = true; if (B(3)) i.x = true; }
    if (s === game.slots[0]) for (const k in tk) if (tk[k]) i[k] = true; }
}
function paintKeys() { const k = $('keys'), pad = game.slots[0].dev[0] === 'g'; k.hidden = touch; k.innerHTML = (game.slots.length > 1 ? game.slots.filter(s => s.dev[0] === 'k').map(s => [['E', 'Q', 'S', 'F', 'T'], ['/', '.', '↓', 'M', 'N'], ['O', 'U', 'K', 'H', 'B']][+s.dev[1]]).map((q, i) => `<span><kbd>${q[0]}</kbd>clone, lock <kbd style="margin-left:6px">${q[1]}</kbd>pop <kbd style="margin-left:6px">${q[2]}</kbd>dash <kbd style="margin-left:6px">${q[3]}</kbd>throw${game.lv.swap ? ` <kbd style="margin-left:6px">${q[4]}</kbd>swap` : ''}</span>`) : (pad ? [['A', 'Jump'], ['X', 'Clone, lock'], ['B', 'Pop'], ['RB', 'Dash'], ['LB', 'Throw'], ...(game.lv.swap ? [['LT', 'Swap']] : []), ['Y', 'Retry']] : [['W', 'Jump'], ['E', 'Clone, lock'], ['Q', 'Pop'], ['S', 'Dash'], ['F', 'Throw'], ...(game.lv.swap ? [['T', 'Swap']] : []), ['R', 'Retry']]).map(q => `<span><kbd>${q[0]}</kbd>${q[1]}</span>`)).join(''); }

// ---- heads-up display
let pipKey = '', banT;
function banner(a, b, s) { const el = $('ban'); el.children[0].textContent = a; el.children[1].textContent = b; el.children[1].hidden = !b; el.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => el.classList.remove('on'), s * 1000); }
function paintPips() { const k = game.limit() + '|' + game.slots.map(s => s.shape + ':' + s.clones.length + ':' + (s.owed | 0)).join(); if (k === pipKey) return; pipKey = k; const p = $('pips'); p.textContent = ''; for (const s of game.slots) { const lim = game.limit(s), d = document.createElement('div'); d.className = 'pp'; d.title = 'Clones left'; const cv = document.createElement('canvas'); portrait(cv, s.shape); d.append(cv); for (let i = 0; i < lim; i++) { const e = document.createElement('i'); const left = lim - s.clones.length; if (i < left) { e.className = 'on'; e.style.background = SHAPES[s.shape].col; if (i >= left - (s.owed | 0)) e.style.opacity = .35; } d.append(e); } const n = document.createElement('b'); n.textContent = Math.max(0, lim - s.clones.length - (s.owed | 0)) + ' left'; d.append(n); p.append(d); } }
function openMap() { const g = $('areas'), bg = ['#c3ee3e', '#aee6fb', '#ff8a3c', '#d5d3ff', '#ffd15a', '#ffb3e6']; g.textContent = ''; AREAS.forEach((A, a) => { const d = document.createElement('div'); d.className = 'ar'; d.style.background = bg[a]; const h = document.createElement('h3'); h.textContent = A.name; d.append(h); LEVELS.forEach((lv, i) => { if (lv.area !== a || lv.party || lv.custom) return; const b = document.createElement('button'), n = document.createElement('span'), t = document.createElement('span'); n.textContent = lv.name; { const g = document.createElement('small'); g.textContent = lv.boss ? 'Boss fight' : bits(gemMask(lv.name)) + ' of 3 gems'; n.append(g); }  const st = store.get('s.' + lv.name, 0); t.textContent = '\u2605'.repeat(st) + '\u2606'.repeat(3 - st); t.style.cssText = 'font-size:22px;letter-spacing:.05em;white-space:nowrap'; t.setAttribute('aria-label', st + ' of 3 stars'); b.title = 'Time to beat: ' + clock(lv.par); b.append(n, t); if (i === game.li) b.className = 'cur'; b.disabled = !lead(); b.onclick = () => { $('map').hidden = true; go(i); }; d.append(b); }); g.append(d); }); extraCards(g); $('chain').textContent = 'Goo rope: ' + (chain ? 'on' : 'off'); $('chain').className = 'b' + (chain ? ' go' : ''); $('chain').disabled = !lead(); $('map').querySelector('h2').textContent = lead() ? 'Pick a level' : 'The host picks levels'; $('map').hidden = false; }
function card(g, col, title, note) { const d = document.createElement('div'); d.className = 'ar'; d.style.background = col; const h = document.createElement('h3'); h.textContent = title; d.append(h); if (note) { const p = document.createElement('small'); p.textContent = note; p.style.fontSize = '16px'; d.append(p); } g.append(d); return d; }
function pick(d, a, b, f, off) { const e = document.createElement('button'), n = document.createElement('span'); n.textContent = a; if (b) { const q = document.createElement('small'); q.textContent = b; n.append(q); } e.append(n); e.disabled = !!off; e.onclick = f; d.append(e); return e; }
const mine = () => store.get('mine', []).filter(c => typeof c === 'string' && MK.decode(c)).slice(0, 12);
function saveMine(code) { const nm = MK.decode(code)?.name; if (nm) store.set('mine', [code, ...mine().filter(c => MK.decode(c).name !== nm)].slice(0, 12)); }
function setCustom(code) { const m = MK.decode(code); if (!m) return false; LEVELS[CUSTOM] = MK.build(m, code); return true; }
function playCode(code) { const q = String(code).trim().replace(/^.*#level=/, ''); if (!setCustom(q)) return false; if (!game) { Snd.start(); game = newWorld(); begin(CUSTOM, 1); } else go(CUSTOM); return true; }
function edit(code) { Snd.area = Snd.TITLE; fromEdit = false; Net.close(); playing = false; $('hud').hidden = true; $('map').hidden = true; $('title').hidden = true; game = null; const first = !code && !mine().length; MK.open(code ? MK.decode(code) : MK.blank(), { R, shape: () => crew[0].shape, save: saveMine, exit: () => toTitle(), test: c => { MK.close(); saveMine(c); setCustom(c); Snd.start(); game = newWorld(); fromEdit = c; begin(CUSTOM, epoch + 1); } }); if (first) MK.note('Pick a piece below, then draw'); }
function extraCards(g) {
  const few = game.nPlayers() < 2, p = card(g, '#ff9fc0', 'Party games', few ? 'You need two or more players. Add one on the title screen or host online.' : 'One minute rounds. Everyone against everyone.');
  LEVELS.forEach((lv, i) => { if (lv.party) pick(p, PARTY[lv.party][0], PARTY[lv.party][1], () => { $('map').hidden = true; go(i); }, few || !lead()); });
  const m = card(g, '#9ff0d8', 'Level maker', 'Build one, then share its code'); if (Net.mode === 'off') pick(m, 'Make a new level', '', () => edit());
  for (const c of mine()) { const r = document.createElement('div'); r.style.cssText = 'display:grid;grid-template-columns:1fr auto;gap:6px'; m.append(r); pick(r, MK.decode(c).name, 'Play', () => { $('map').hidden = true; playCode(c); }, !lead()); if (Net.mode === 'off') pick(r, 'Edit', '', () => edit(c)); }
  const f = document.createElement('div'); f.className = 'row'; f.style.flexWrap = 'nowrap'; const i = document.createElement('input'), b = document.createElement('button'); i.placeholder = 'Paste a level code'; i.setAttribute('aria-label', 'Level code'); i.className = 'lc'; b.textContent = 'Play'; b.disabled = !lead(); b.onclick = () => { if (playCode(i.value)) $('map').hidden = true; else { i.value = ''; i.placeholder = 'That code is not complete'; } }; f.append(i, b); m.append(f);
}
$('chain').onclick = () => { if (!lead()) return; chain = !chain; if (game) game.chain = chain; openMap(); if (chain && game.nPlayers() < 2) $('chain').textContent = 'Goo rope: on (needs two players)'; };
$('edit').onclick = () => edit(fromEdit); $('mkb0').onclick = () => { Snd.start(); edit(); };
// ---- party games: countdown, who is IT, and the results
function partyTick() {
  if (game.lv.party === 'tag' && game.tag[1] !== itWas && game.tag[1] >= 0) { itWas = game.tag[1]; const s = game.slots.find(q => q.shape === itWas); let nm = s && s.name; game.remote.forEach(r => (r.shapes || []).forEach((k, i) => { if (k === itWas) nm = (r.names || [])[i]; })); banner((nm || SHAPES[itWas].name) + ' is IT', '', 1.3); }
  if (game.lt >= 3 && count !== 'go') { count = 'go'; if (game.lt < 4 && game.lv.party !== 'tag') banner('Go!', '', .8); Snd.fx({ k: 'cp' }); }
  if (game.ended && !shown && game.lt > game.ended + .6) { shown = 1; const L = game.slots.map(s => ({ n: s.name || SHAPES[s.shape].name, k: s.shape, v: s.score, f: s.fin })); game.remote.forEach(r => (r.shapes || []).forEach((k, i) => L.push({ n: (r.names || [])[i] || SHAPES[k].name, k, v: (r.scores || [])[i] || 0 }))); L.sort((a, b) => b.v - a.v); const best = L[0].v, pt = game.lv.party, top = L.filter(q => q.v > best - .35); top.forEach(q => wins.set(q.k, (wins.get(q.k) || 0) + 1));
    $('rest').textContent = top.length > 1 ? 'A tie!' : top[0].n + ' wins!'; const o = $('resl'); o.textContent = ''; for (const q of L) { const d = document.createElement('div'), cv = document.createElement('canvas'), b = document.createElement('b'), s = document.createElement('span'); portrait(cv, q.k); b.textContent = q.n; const w = wins.get(q.k) || 0; s.textContent = (pt === 'race' ? (q.v > 101 ? 'finished in ' + (1000 - q.v).toFixed(1) + 's' : Math.round(q.v) + '% of the way') : pt === 'tag' ? q.v.toFixed(0) + 's not IT' : 'lasted ' + q.v.toFixed(0) + 's') + ', ' + w + (w === 1 ? ' win' : ' wins'); d.append(cv, b, s); o.append(d); }
    $('again').hidden = $('other').hidden = !lead(); $('res').hidden = false; Snd.fx({ k: 'win' }); }
}
$('again').onclick = () => { $('res').hidden = true; go(game.li); }; $('other').onclick = () => { $('res').hidden = true; openMap(); };
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
$('mapb').onclick = openMap; $('mapx').onclick = () => $('map').hidden = true; $('quit').onclick = () => toTitle();
const sndText = () => { for (const k of ['snd', 'snd2']) $(k).textContent = Snd.on ? 'Sound on' : 'Sound off'; };
$('snd').onclick = $('snd2').onclick = () => { Snd.mute(Snd.on); Snd.start(); sndText(); store.set('mute', !Snd.on); }; if (store.get('mute', false)) Snd.mute(true); sndText();
// Browsers hold sound back until the first tap or key, so the home screen theme starts on whichever comes first.
for (const k of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, () => { if (!document.hidden) Snd.start(); }, true);
const enter = () => { $('start').hidden = true; $('title').classList.remove('splash'); };
$('title').classList.add('splash'); $('start').onclick = () => { Snd.start(); enter(); Snd.fx({ k: 'split' }); }; addEventListener('keydown', e => { if (!$('start').hidden) { e.preventDefault(); Snd.start(); enter(); } }, true);
setTimeout(() => { if (Snd.a && Snd.a.state === 'running') enter(); }, 400); // some browsers let the theme play straight away
Snd.start(); document.addEventListener('visibilitychange', () => { if (Snd.a) document.hidden ? Snd.a.suspend() : Snd.a.resume(); });

// ---- main loop
function demoAI() { for (const s of demo.slots) { const i = s.inp; s.ai -= DT; i.j = i.c = i.q = false; if (s.ai < 0) { s.ai = .35 + Math.random() * 1.3; const q = Math.random(), b = s.active || s.p; i.l = i.r = false; if (b.x < 90) i.r = true; else if (b.x > 1290) i.l = true; else if (q < .38) i.l = true; else if (q < .76) i.r = true; if (Math.random() < .55) i.j = true; const z = Math.random(); if (s.active ? z < .7 : z < .16) i.c = true; else if (z > .9 && !s.active) i.q = true; if (s.clones.length > 1) i.q = true; } else if (s.p.vy < 0) i.j = true; } }
function gotGem(f) { if (game.lv.custom) return; const nm = game.lv.name, a = gemMask(nm), b = a | 1 << f.gem; if (a === b) { R.word(f.x, f.y - 30, 'Again'); return; } const t0 = gemTotal(); store.set('g.' + nm, b); const t1 = gemTotal(), h = HATS.findIndex(q => q[1] > t0 && q[1] <= t1); if (h > 0) { banner('New hat!', HATS[h][0] + ' unlocked. Put it on from the title screen.', 3); Snd.fx({ k: 'saved' }); } }
function tick(w) {
  for (const b of w.all()) { b.px = b.x; b.py = b.y; } w.step();
  for (const r of w.remote.values()) for (const b of r.bodies.values()) if (SHAPES[b.shape].roll && !b.locked) b.ang += b.dx / (b.h / 2);
  for (const f of w.fx) { R.event(f); if (w === game) { Snd.fx(f); if (f.k === 'gem') gotGem(f); } } w.fx.length = 0;
}
let solo = false, tape = [], ghost = null, hudKey = '';
const DIG = 100000; // a ghost is a list of positions, ten a second, packed as x * DIG + y
function ghostNow() { if (!ghost || !Array.isArray(ghost.p) || doneFlag) return null; const f = game.lt * 10, i = Math.floor(f), a = ghost.p[i], b = ghost.p[i + 1]; if (!(a >= 0) || !(b >= 0)) return null; const ax = Math.floor(a / DIG), bx = Math.floor(b / DIG), ay = a % DIG - 5000, by = b % DIG - 5000, k = Math.abs(ax - bx) > 200 ? 0 : f - i; return { s: (ghost.s | 0) & 7, x: ax + (bx - ax) * k, y: ay + (by - ay) * k, vx: (bx - ax) * 10 }; }
function paintHud() { if (game.lv.party) { partyTick(); $('tm').textContent = clock(Math.max(0, PARTY[game.lv.party][2] + (game.lv.party === 'tag' ? 3 : 0) - game.lt)); $('tm').style.color = ''; return; } const g = game.gems, k = Math.floor(game.lt) + '|' + g.filter(q => q.got).length; if (k === hudKey || doneFlag) return; hudKey = k; $('tm').textContent = clock(game.lt); $('gm').textContent = g.filter(q => q.got).length + '/' + g.length; $('tm').style.color = game.lt > game.lv.par ? '#c21f45' : ''; }
function emote(n) { const s = game && game.slots[0]; if (!s) return; s.emo = n; s.emoT = 2.6; Snd.fx({ k: 'say', shape: s.shape }); }
EMOTES.forEach((m, i) => { const b = document.createElement('button'); b.textContent = m; b.onclick = () => { emote(i + 1); $('says').hidden = true; }; $('says').append(b); }); $('say').onclick = () => { $('says').hidden = !$('says').hidden; };
let last = performance.now(), acc = 0, sent = 0;
function advance(ms) { // also called by a timer when the tab is hidden, so friends are not left with a frozen host
  acc = Math.min(acc + ms / 1000, .25); const w = playing ? game : demo; if (!w) return;
  while (acc >= DT) { acc -= DT; if (w === demo) demoAI(); else readInputs(); tick(w); if (w === game && solo && !doneFlag && game.lt * 10 >= tape.length && tape.length < 1800) { const b = game.slots[0].active || game.slots[0].p; tape.push(Math.max(0, Math.round(b.x + b.w / 2)) * DIG + Math.round(b.y + b.h / 2) + 5000); } sent += DT; if (sent >= 1 / 30) { sent = 0; if (w === game) push(); }
    if (w === game && game.done > .5 && !doneFlag) { doneFlag = true; over = 3.2; if (solo && (!ghost || !(game.lt >= ghost.t)) && tape.length < 1800) store.set('gh.' + game.lv.name, { t: Math.round(game.lt * 100) / 100, s: game.slots[0].shape, p: tape }); const s = game.stats, par = game.lv.par, fast = game.lt <= par, st = 1 + fast + (s.splats === 0), key = 's.' + game.lv.name; if (!game.lv.custom && st > store.get(key, 0)) store.set(key, st); banner('\u2605'.repeat(st) + '\u2606'.repeat(3 - st), `${clock(game.lt)}${fast ? '' : ' (beat ' + clock(par) + ' for a star)'}, ${s.splats ? s.splats + ' splat' + (s.splats === 1 ? '' : 's') + ' (none for a star)' : 'no splats'}`, 3.2); Snd.fx({ k: 'win' }); const e = game.exit; for (let i = 0; i < 5; i++) R.burst(e.x + 48, e.y + 40, 16, SHAPES.map(q => q.col), 620, { sq: 1, life: 1.6 }); }
    if (over > 0 && (over -= DT) <= 0) { if (game.li === CUSTOM) { if (fromEdit) { edit(fromEdit); return; } if (lead()) openMap(); } else if (game.li + 1 < STORY) { if (lead()) { go(game.li + 1); return; } } else { banner('You beat them all!', 'Pick any level to go again', 4); if (lead()) setTimeout(() => playing && openMap(), 2500); } } }
}
function frame(now) {
  requestAnimationFrame(frame); const ms = Math.min(250, now - last); last = now; R.pace(ms); if (MK.on) { MK.frame(Math.min(.05, ms / 1000)); return; } advance(ms); const w = playing ? game : demo; if (!w) return; const dt = Math.min(.05, ms / 1000);
  if (playing) { const tg = []; for (const s of game.slots) { const b = s.active || s.p; if (!s.inside && !s.out && b) { b.lead = b.dir * 70; tg.push(b); if (s.active && Math.abs(s.p.x - b.x) < 480) tg.push(s.p); } } if (!tg.length) { for (const r of game.remote.values()) for (const b of r.bodies.values()) if (b.kind === 'p') { tg.push(b); break; } } if (!tg.length && game.exit) tg.push(game.exit); R.camera(tg, dt); paintPips(); paintHud(); }
  else R.camera([], dt, true);
  R.draw(dt, acc / DT, { title: !playing, noExit: !playing, ghost: playing && solo ? ghostNow() : null });
}
setInterval(() => { const n = performance.now(); if (n - last > 400) { const ms = Math.min(1000, n - last); last = n; for (let k = 0; k < ms; k += 200) advance(Math.min(200, ms - k)); } }, 200);
mkDemo(); paintSetup(); requestAnimationFrame(frame);
{ const h = /^#level=(D1.+)$/.exec(location.hash); if (h && MK.decode(h[1])) { const b = document.createElement('button'); b.className = 'b go'; b.textContent = 'Play "' + MK.decode(h[1]).name + '"'; b.onclick = () => playCode(h[1]); $('play').before(b); $('play').className = 'b'; } }
document.fonts?.ready.then(() => { if (!playing) paintSetup(); });
// carry a solo game across page updates
window.claude?.hot?.snapshot?.(() => ({ li: playing && Net.mode === 'off' ? game.li : -1 })); window.claude?.hot?.ready?.(d => { if (d && d.li >= 0 && !playing && LEVELS[d.li]) { game = newWorld(); begin(d.li, 1); } });
window.__dupe = { MK, playCode, edit, get chain() { return chain; }, get game() { return game; }, R, Net, go: i => go(i), keys };
}
