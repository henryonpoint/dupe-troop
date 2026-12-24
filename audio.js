// All sound is synthesised on the spot, no files. A small band (drums, bass, chords, lead) plays a different song per area.
const Snd = {
  on: true, area: 7, TITLE: 7,
  start() {
    if (this.a) { if (this.a.state !== 'running') this.a.resume(); return; }
    try { this.build(new (window.AudioContext || webkitAudioContext)()); this.nx = this.a.currentTime + .15; this.st = 0; setInterval(() => this.seq(), 50); } catch (e) {}
  },
  build(a) {
    this.a = a; const comp = a.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .16; comp.connect(a.destination);
    const G = (v, to) => { const g = a.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.m = G(this.on ? .8 : 0, comp); this.sfx = G(2.3, this.m); this.mu = G(.34, this.m);
    const n = this.nb = a.createBuffer(1, a.sampleRate, a.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // short room for space
    const ir = a.createBuffer(2, a.sampleRate * 1.1, a.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
    const rv = this.rv = a.createConvolver(); rv.buffer = ir; rv.connect(G(.5, this.m)); this.sfxR = G(.07, rv); this.sfx.connect(this.sfxR); this.muR = G(.3, rv);
    this.pan = [0, -.55, .55, -.25].map(v => { const p = a.createStereoPanner ? a.createStereoPanner() : a.createGain(); if (p.pan) p.pan.value = v; p.connect(this.mu); return p; });
    // tempo echo for the lead
    const dl = this.dl = a.createDelay(1), fb = G(.32, dl), lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; dl.connect(lp); lp.connect(fb); lp.connect(this.mu);
  },
  mute(v) { this.on = !v; if (this.m) this.m.gain.setTargetAtTime(this.on ? .8 : 0, this.a.currentTime, .02); },
  // one voice: waveform with pitch glide, filter sweep and envelope
  v(o) {
    const a = this.a; if (!a) return; const t = o.t ?? a.currentTime, d = o.d, g = a.createGain(), f = a.createBiquadFilter(); let src;
    if (o.w === 'noise') { src = a.createBufferSource(); src.buffer = this.nb; src.loop = true; }
    else { src = a.createOscillator(); src.type = o.w || 'sine'; src.frequency.setValueAtTime(o.f, t); if (o.f1) src.frequency.exponentialRampToValueAtTime(Math.max(18, o.f1), t + (o.gl || d)); if (o.det) src.detune.value = o.det; if (o.vib) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = o.vib; lg.gain.value = o.f * (o.vd || .03); l.connect(lg).connect(src.frequency); l.start(t); l.stop(t + d + .05); } }
    f.type = o.ft || 'lowpass'; f.frequency.setValueAtTime(o.c ?? 18000, t); if (o.c1) f.frequency.exponentialRampToValueAtTime(o.c1, t + d); f.Q.value = o.q ?? .7;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g, t + (o.at || .004)); if (o.hold) g.gain.setValueAtTime(o.g, t + o.hold); g.gain.exponentialRampToValueAtTime(.0006, t + d);
    src.connect(f).connect(g); g.connect(o.to || this.sfx); if (o.rv) g.connect(this.muR); if (o.echo) g.connect(this.dl); src.start(t, o.w === 'noise' ? Math.random() * .8 : undefined); src.stop(t + d + .03);
  },
  fx(e) {
    const a = this.a; if (!a || a.state !== 'running') return; const sh = e.b ? e.b.shape : e.shape || 0, p = (1.18 - sh * .05) * (.96 + Math.random() * .08), N = a.currentTime, V = o => this.v(o), at = s => N + s;
    switch (e.k) {
      case 'jump': V({ f: 190 * p, f1: 560 * p, d: .17, g: .34, w: 'triangle' }); V({ f: 380 * p, f1: 980 * p, d: .1, g: .1 }); V({ w: 'noise', d: .06, g: .1, c: 900, c1: 2600, ft: 'bandpass' }); break;
      case 'land': { const h = Math.min(1, e.v / 900); V({ f: 150 * p, f1: 48, d: .13, g: .3 + h * .35 }); V({ w: 'noise', d: .07 + h * .06, g: .1 + h * .22, c: 1100, c1: 220 }); if (h > .6) V({ f: 260 * p, f1: 120, d: .16, g: .16, w: 'triangle', vib: 26, vd: .2 }); break; }
      case 'split': V({ f: 240 * p, f1: 720 * p, d: .09, g: .36, w: 'triangle' }); V({ t: at(.07), f: 940 * p, f1: 330 * p, d: .15, g: .32 }); V({ t: at(.07), w: 'noise', d: .05, g: .2, c: 2200, ft: 'bandpass', q: 2 }); V({ t: at(.1), f: 470 * p, f1: 640 * p, d: .13, g: .14, w: 'triangle', vib: 30, vd: .12 }); break;
      case 'lock': V({ w: 'noise', d: .035, g: .5, c: 3200, ft: 'bandpass', q: 3 }); V({ f: 196, f1: 120, d: .08, g: .42, w: 'square', c: 1200, c1: 300 }); V({ t: at(.06), f: 1568, d: .28, g: .17 }); V({ t: at(.06), f: 2352, d: .2, g: .08 }); break;
      case 'clutch': V({ f: 1500, f1: 210, d: .2, g: .3, w: 'triangle' }); V({ w: 'noise', d: .2, g: .26, c: 5200, c1: 700, ft: 'bandpass', q: 1.4 }); break;
      case 'saved': [659, 784, 988, 1318].forEach((f, i) => { V({ t: at(i * .055), f, d: .34, g: .26, w: 'triangle' }); V({ t: at(i * .055), f: f * 2, d: .2, g: .09 }); }); V({ f: 90, f1: 40, d: .22, g: .6 }); V({ w: 'noise', d: .3, g: .2, c: 6000, ft: 'highpass' }); break;
      case 'dash': V({ w: 'noise', d: .22, g: .44, c: 600, c1: 4200, ft: 'bandpass', q: 1.1 }); V({ f: 220 * p, f1: 880 * p, d: .13, g: .2, w: 'sawtooth', c: 1800 }); break;
      case 'smash': V({ f: 130, f1: 36, d: .28, g: .8 }); V({ w: 'noise', d: .2, g: .5, c: 1500, c1: 250 }); for (let i = 0; i < 5; i++) V({ t: at(.03 + i * .035), f: 380 + Math.random() * 500, f1: 180, d: .12, g: .14, w: 'triangle', vib: 24, vd: .15 }); break;
      case 'pop': V({ f: 420 * p, f1: 1700 * p, d: .05, g: .44 }); V({ w: 'noise', d: .035, g: .36, c: 2600, ft: 'bandpass' }); V({ t: at(.04), f: 900 * p, f1: 1300 * p, d: .06, g: .1 }); break;
      case 'splat': if (e.why === 'zap') V({ f: 1400, f1: 90, d: .3, g: .3, w: 'sawtooth', c: 3000, vib: 60, vd: .4 }); if (e.why === 'burn') { V({ w: 'noise', d: .55, g: .42, c: 5200, c1: 900, ft: 'bandpass', q: .8 }); } if (e.why === 'spike' || e.why === 'ball') V({ f: 720, f1: 540, d: .12, g: .26, w: 'square', c: 2600 });
        if (e.why === 'fall') { V({ f: 900, f1: 160, d: .6, g: .24, w: 'triangle', vib: 9, vd: .04 }); break; } V({ w: 'noise', d: .34, g: .6, c: 1700, c1: 160, q: 3 }); V({ f: 240 * p, f1: 42, d: .3, g: .5, w: 'triangle' }); for (let i = 0; i < 4; i++) V({ t: at(.09 + i * .06 + Math.random() * .03), f: 260 + Math.random() * 300, f1: 620, d: .05, g: .15 }); break;
        case 'say': V({ f: 440 * p, f1: 620 * p, d: .09, g: .2, w: 'triangle' }); V({ t: at(.09), f: 700 * p, f1: 520 * p, d: .1, g: .2, w: 'triangle' }); break;
      case 'gem': [1318, 1760, 2637].forEach((f, i) => V({ t: at(i * .06), f, d: .3, g: .16 })); break;
      case 'slam': V({ f: 95, f1: 34, d: .26, g: .5 }); V({ w: 'noise', d: .12, g: .26, c: 900, c1: 200 }); break;
      case 'nope': V({ f: 170, f1: 150, d: .1, g: .22, w: 'square', c: 900 }); V({ t: at(.12), f: 128, f1: 112, d: .16, g: .22, w: 'square', c: 800 }); break;
      case 'crack': for (let i = 0; i < 3; i++) V({ t: at(i * .035), w: 'noise', d: .04, g: .32, c: 3400 + i * 900, ft: 'bandpass', q: 6 }); V({ f: 1900, f1: 1300, d: .09, g: .08, w: 'triangle' }); break;
      case 'creak': V({ f: 520, f1: 760, d: .22, g: .08, w: 'sawtooth', c: 1600, vib: 34, vd: .1 }); break;
      case 'shatter': V({ w: 'noise', d: .16, g: .36, c: 4200, ft: 'highpass' }); [2093, 2637, 3136, 3951, 2794].forEach((f, i) => V({ t: at(i * .028 + Math.random() * .02), f: f * (.97 + Math.random() * .06), d: .22, g: .09 })); break;
      case 'boing': V({ f: 130, f1: 520, d: .42, g: .5, w: 'triangle', vib: 17, vd: .16 }); V({ f: 260, f1: 1040, d: .34, g: .16, vib: 17, vd: .16 }); break;
      case 'press': V({ w: 'noise', d: .03, g: .4, c: 1800, ft: 'bandpass' }); V({ f: 523, d: .12, g: .24, w: 'triangle' }); V({ t: at(.08), f: 784, d: .22, g: .26, w: 'triangle' }); break;
      case 'unpress': V({ f: 523, d: .1, g: .18, w: 'triangle' }); V({ t: at(.07), f: 370, d: .16, g: .18, w: 'triangle' }); break;
      case 'cp': [523, 659, 784, 1046].forEach((f, i) => { V({ t: at(i * .075), f, d: .32, g: .24, w: 'triangle' }); V({ t: at(i * .075), f: f * 3, d: .12, g: .05 }); }); break;
      case 'in': V({ f: 220, f1: 1200, d: .34, g: .26, w: 'triangle', vib: 14, vd: .08 }); [784, 988, 1175, 1568].forEach((f, i) => V({ t: at(.12 + i * .05), f: f * p, d: .26, g: .18 })); break;
      case 'throw': V({ f: 180 * p, f1: 900 * p, d: .26, g: .34, w: 'triangle' }); V({ w: 'noise', d: .24, g: .3, c: 700, c1: 3800, ft: 'bandpass' }); break;
      case 'grab': V({ f: 520 * p, f1: 330 * p, d: .09, g: .3, w: 'triangle' }); V({ t: at(.06), f: 420 * p, f1: 620 * p, d: .09, g: .24, w: 'triangle' }); break;
      case 'bridge': V({ f: 170, f1: 620, d: .3, g: .3, w: 'sawtooth', c: 1500, vib: 12, vd: .06 }); break;
      case 'shield': V({ f: 880, f1: 440, d: .3, g: .3, w: 'square', c: 2600 }); V({ f: 1760, d: .4, g: .16 }); break;
      case 'knock': V({ f: 300, f1: 90, d: .18, g: .55, w: 'triangle' }); V({ f: 900, f1: 500, d: .12, g: .2, w: 'square', c: 2400 }); break;
      case 'swap': V({ f: 500, f1: 1500, d: .14, g: .24 }); V({ t: at(.08), f: 1500, f1: 500, d: .16, g: .24 }); V({ w: 'noise', d: .2, g: .14, c: 5000, ft: 'highpass' }); break;
      case 'gust': V({ w: 'noise', d: e.d + .4, g: .34, c: 500, c1: 1100, ft: 'bandpass', q: 1.6, at: .35, hold: e.d * .7 }); V({ w: 'noise', d: e.d + .2, g: .13, c: 1500, c1: 2600, ft: 'bandpass', q: 7, at: .5, hold: e.d * .6 }); break;
      case 'tag': [880, 1175, 880].forEach((f, i) => V({ t: at(i * .08), f, d: .12, g: .3, w: 'square', c: 2600 })); break;
      case 'inhale': V({ w: 'noise', d: 1.2, g: .3, c: 300, c1: 1900, ft: 'bandpass', q: 2, at: .3 }); V({ f: 90, f1: 210, d: 1.1, g: .28, w: 'sawtooth', c: 600, vib: 8, vd: .05, at: .2 }); break;
      case 'drain': V({ w: 'noise', d: .9, g: .3, c: 1500, c1: 180, q: 2 }); V({ f: 300, f1: 70, d: .8, g: .3, w: 'triangle', vib: 13, vd: .15 }); break;
      case 'clang': [1180, 1790, 2710].forEach((f, i) => V({ f, d: .3 - i * .06, g: .2 - i * .05, w: i ? 'sine' : 'square', c: 4200 })); break;
      case 'gulp': if (e.kind && e.kind !== 'goo') { V({ f: 320, f1: 60, d: .3, g: .7, w: 'triangle' }); if (e.kind === 'ice') { V({ w: 'noise', d: .3, g: .5, c: 4200, ft: 'highpass' }); [2093, 2637, 3136].forEach((f, i) => V({ t: at(i * .04), f, d: .25, g: .12 })); } if (e.kind === 'hot') V({ f: 900, f1: 380, d: .22, g: .3, w: 'square', c: 2400 }); if (e.kind === 'sky') V({ f: 130, f1: 620, d: .45, g: .5, w: 'triangle', vib: 17, vd: .16 }); if (e.kind === 'works') V({ f: 1400, f1: 70, d: .6, g: .35, w: 'sawtooth', c: 3000, vib: 55, vd: .4 }); break; }
      V({ f: 420, f1: 70, d: .34, g: .7, w: 'triangle' }); V({ t: at(.25), f: 120, f1: 60, d: .4, g: .5, w: 'sawtooth', c: 500, vib: 22, vd: .2 }); break;
      case 'bossdie': V({ w: 'noise', d: .9, g: .6, c: 2400, c1: 120 }); V({ f: 300, f1: 30, d: .9, g: .7, w: 'triangle', vib: 14, vd: .12 }); [523, 659, 784, 1046, 1318].forEach((f, i) => V({ t: at(.3 + i * .09), f, d: .5, g: .22, w: 'triangle' })); break;
      case 'win': { const s = .115; [[523, 0], [523, 1], [523, 2], [698, 3], [880, 5], [784, 6], [880, 7], [1046, 8]].forEach(([f, i]) => { const L = i === 8 ? .9 : .2; for (const m of [1, 1.2599, .5]) V({ t: at(i * s), f: f * m, d: L, g: m === 1 ? .22 : .12, w: m === .5 ? 'square' : 'sawtooth', c: 2600, c1: 900 }); }); V({ t: at(8 * s), w: 'noise', d: .8, g: .22, c: 5000, ft: 'highpass' }); break; }
    }
  },
  // Songs. Chords are semitones from the key. Leads are 32 sixteenth steps (two bars), - is a rest, other characters are scale steps 0-9 then a, b, c...
  SONGS: [
    { bpm: 112, key: 48, sw: .16, scale: [0, 2, 3, 5, 7, 9, 10], ch: [[0, 3, 7, 10], [5, 9, 12, 15], [0, 3, 7, 10], [-2, 2, 5, 9]], lead: ['7--9-7--4-5-4-2-7--9-b--9-7-4---', '9-9-b-9-7-4-----5-5-7-5-4-2-----'], b2: ['b--c-b-9-7---9--b--c-b-9-e------'], bass: 'x--x--x-x-o---x-', kick: 'x-----x-x--x----', hat: 'x-xxx-xxx-xxx-xx', stab: '----x-----x--x--', inst: 'pluck' },
    { bpm: 98, key: 50, sw: .1, scale: [0, 2, 4, 5, 7, 9, 11], ch: [[0, 4, 7, 11], [-3, 0, 4, 7], [5, 9, 12, 16], [7, 11, 14, 17]], lead: ['9---b---e---b---9---7---4-------', '5---7---9---b---9---7-5-4-------'], b2: ['e--d-b--9---b---e--d-b--g-------'], bass: 'x-----x---x-----', kick: 'x---------x-----', hat: '--x---x---x---x-', stab: 'x-------x-------', arp: 1, inst: 'bell' },
    { bpm: 132, key: 45, sw: 0, scale: [0, 1, 4, 5, 7, 8, 10], ch: [[0, 4, 7, 10], [0, 4, 7, 10], [1, 5, 8, 12], [-2, 1, 5, 8]], lead: ['7-7-8-7-9--8-7--5-5-7-5-4-------', '7-7-8-9-b--9-8-7-5-4-5-7--------'], b2: ['b-b-c-b-9-8-9-b-e---c-b-9-8-7---'], bass: 'x-xo-xx-x-xo-xo-', kick: 'x---x---x---x-x-', hat: '--x---x---x---xx', stab: '--x--x----x--x--', inst: 'brass' },
    { bpm: 122, key: 53, sw: .08, scale: [0, 2, 4, 5, 7, 9, 11], ch: [[0, 4, 7, 14], [7, 11, 14, 19], [-3, 0, 4, 11], [5, 9, 12, 16]], lead: ['4-7-9---b-9-7---9-b-e---b-------', '9-7-9---7-4-2---4-5-7---4-------'], b2: ['e---g-e-b---9-b-e---i---g-e-b---'], bass: 'x--x--x-x--x--o-', kick: 'x-----x---x-----', hat: 'x-x-x-xxx-x-x-xx', stab: '--x---x---x---x-', arp: 1, inst: 'whistle' },
    { bpm: 118, key: 50, sw: 0, scale: [0, 2, 3, 5, 7, 8, 11], ch: [[0, 3, 7, 12], [0, 3, 7, 12], [5, 8, 12, 17], [7, 11, 14, 17]], lead: ['7-9-b---7-9-b---c-b-9-8-7-------', '4-7-9---4-7-9---b-9-8-7-6-------'], b2: ['e-d-e---b-9-b---c-b-c-e-d---b---'], bass: 'x-o-x-o-x-o-x-o-', kick: 'x---x---x---x---', hat: 'xxx-xxx-xxx-xxxx', stab: '--x---x---x---x-', inst: 'pluck' },
    { bpm: 126, key: 49, sw: .2, scale: [0, 2, 4, 6, 7, 9, 11], ch: [[0, 4, 7, 11], [2, 6, 9, 12], [0, 4, 7, 11], [-3, 1, 4, 7]], lead: ['4-6-7-9-7-6-4---b---9-7-6-7----', '7-9-b-9-7-6-4---2-4-6-4-2-------'], b2: ['e--b--9-7-9-b---e--b--g-e-------'], bass: 'x---x-x-o---x-x-', kick: 'x-----x---x-----', hat: 'x-xxx-x-x-xxx-x-', stab: '--x---x---x--x--', arp: 1, inst: 'whistle' },
    { bpm: 140, key: 45, sw: 0, scale: [0, 2, 3, 5, 7, 8, 11], ch: [[0, 3, 7, 12], [0, 3, 7, 12], [1, 5, 8, 13], [-1, 2, 5, 8]], lead: ['7---7-9-a---9-7---7-9-b-c-b-a---', '4---4-5-7---5-4---6-7-9-b-9-----'], b2: ['e---e-d-c---b-9---b-c-e---------'], bass: 'xxoxxxoxxxoxxoxo', kick: 'x---x---x---x-x-', hat: '--x---x---x---xx', stab: 'x-----x---x-----', inst: 'brass' },
    // Home screen. One blob sings the hook, then a clone joins in harmony every eight bars until the whole troop is singing.
    { bpm: 116, key: 48, sw: .18, scale: [0, 2, 4, 5, 7, 9, 11], ch: [[0, 4, 7, 9], [-3, 0, 4, 7], [2, 5, 9, 12], [-5, -1, 2, 5]], chB: [[5, 9, 12, 16], [7, 11, 14, 17], [4, 7, 11, 14], [-3, 0, 4, 7]],
      lead: ['b-b---9-7---9---c---b-9-7-------', 'a-a---8-a---c---b---a-8-b-------', 'b-b---9-7---9-b-e---c-b-c-------', 'c-c---a-8---a-c-d-b-a-8-7-------'], b2: ['e-----c---a---c-d-----b---8-----', 'b-----9-b---d---c---b-9-7-------'],
      bass: 'x--x--o-x--x-oo-', kick: 'x-----x---x--x--', hat: 'x-xxx-xxx-xxx-xx', stab: '----x--x----x---', inst: 'blob', clones: [0, 2, -5, 7] },
  ],
  seq() { const a = this.a; if (!a || a.state !== 'running' || !this.on) return; if (this.cur !== this.area) { this.cur = this.area; this.st = 0; this.mu.gain.value = this.area === this.TITLE ? .6 : .34; this.nx = Math.max(this.nx, a.currentTime + .1); } if (this.nx < a.currentTime - .3) this.nx = a.currentTime + .05; while (this.nx < a.currentTime + .22) this.stepAt(this.st++); },
  stepAt(i) {
    const S = this.SONGS[this.area], s16 = 60 / S.bpm / 4, b = i % 16, bar = Math.floor(i / 16), t = this.nx + (i % 2 ? s16 * S.sw : 0); this.nx += s16; if (b === 0) this.dl.delayTime.value = Math.min(.95, s16 * 3);
    const M = this.mu, hz = n => 440 * 2 ** ((n - 69) / 12), V = o => this.v(Object.assign({ t, to: M }, o)), part = Math.floor(bar / 8) % 4, sect = S.clones ? part : Math.floor(bar / 4) % 4, chord = (S.chB && part === 2 ? S.chB : S.ch)[bar % 4], fill = bar % 8 === 7, on = (p, c = 'x') => p[b] === c, intro = bar < (S.clones ? 0 : 2); // form: A A B A, with lighter first bars
    if (on(S.kick) && !(fill && b > 11)) { V({ f: 150, f1: 44, gl: .09, d: .24, g: .95 }); V({ w: 'noise', d: .012, g: .3, c: 3000 }); }
    if ((b === 4 || b === 12) && !intro) { V({ w: 'noise', d: .15, g: .42, c: 1900, ft: 'bandpass', q: .6, rv: 1 }); V({ f: 210, f1: 150, d: .1, g: .34, w: 'triangle' }); }
    if (fill && b >= 12) V({ f: 260 - (b - 12) * 38, f1: 90, d: .16, g: .5, w: 'triangle' });
    if (on(S.hat)) V({ w: 'noise', d: b % 4 === 2 ? .08 : .032, g: b % 4 === 2 ? .15 : .1, c: 7600, ft: 'highpass' });
    if (bar % 4 === 0 && b === 0 && bar) V({ w: 'noise', d: .9, g: .13, c: 5200, ft: 'highpass', rv: 1 });
    const br = S.key - 12 + chord[0]; if (S.bass[b] !== '-') { const n = br + (S.bass[b] === 'o' ? 12 : b === 14 ? 7 : 0); V({ f: hz(n), d: s16 * 1.9, g: .5, w: 'sawtooth', c: 900, c1: 160, q: 4 }); V({ f: hz(n), d: s16 * 2, g: .42 }); }
    if (on(S.stab)) for (const c of chord) V({ f: hz(S.key + 12 + c), d: S.arp ? .5 : .17, g: S.arp ? .075 : .1, w: S.arp ? 'triangle' : 'sawtooth', c: S.arp ? 3000 : 1900, c1: 600, rv: 1, det: (c % 3 - 1) * 5 });
    if (S.arp && b % 2 === 0) V({ f: hz(S.key + 24 + chord[[0, 2, 1, 3, 2, 1, 3, 2][b / 2]]), d: .2, g: .09, echo: 1, rv: 1 });
    if (S.clones) { // a new clone splits off just before each part, and bubbles pop in the gaps
      if (bar % 8 === 7 && b === 12) { V({ f: 240, f1: 760, d: .1, g: .3, w: 'triangle' }); V({ t: t + .08, f: 980, f1: 340, d: .16, g: .26 }); }
      if (bar % 2 && (b === 11 || b === 13 || b === 14)) { const f = 420 + (b * 137 + bar * 71) % 380; V({ f, f1: f * 2.3, d: .06, g: .15, to: this.pan[1 + b % 2] }); } }
    if (!intro) { const L = S.clones ? (part === 2 ? S.b2[(bar >> 1) % 2] : S.lead[(bar >> 1) % 4]) : sect === 2 && bar % 4 > 1 ? S.b2[0] : S.lead[Math.floor(bar / 2) % 2], ch = L[i % 32]; if (ch && ch !== '-') { const k = parseInt(ch, 36), n = S.key + 12 + S.scale[k % 7] + 12 * Math.floor(k / 7); let len = 1; while (len < 8 && L[(i + len) % 32] === '-') len++; const f = hz(n), d = Math.min(len, 5) * s16 * 1.05 + .06;
      if (S.inst === 'blob') S.clones.slice(0, part + 1).forEach((o, q) => { // rubbery "wah" voices, each clone a little late and a little off
        const z = k + o, h = hz(S.key + 12 + S.scale[(z % 7 + 7) % 7] + 12 * Math.floor(z / 7)), w = t + q * .014, G = q ? .62 : 1, to = this.pan[q];
        V({ t: w, f: h * .94, f1: h, gl: .05, d: d + .06, g: .3 * G, w: 'sawtooth', c: 420, c1: 1500, q: 5, det: q * 5, at: .015, hold: d * .55, to, echo: !q, rv: 1 }); V({ t: w, f: h * .94, f1: h, gl: .05, d: d + .06, g: .2 * G, w: 'triangle', vib: 6, vd: .009, at: .015, hold: d * .55, to, rv: 1 }); });
      else if (S.inst === 'pluck') { V({ f, d: Math.min(d, .34), g: .26, w: 'square', c: 3200, c1: 700, q: 3, echo: 1 }); V({ f: f * 2, d: .1, g: .1, w: 'triangle' }); }
      else if (S.inst === 'bell') { V({ f, d: .9, g: .26, echo: 1, rv: 1 }); V({ f: f * 2.76, d: .3, g: .06, rv: 1 }); V({ f: f * 2, d: .5, g: .08, w: 'triangle', rv: 1 }); }
      else if (S.inst === 'brass') { for (const q of [-9, 9]) V({ f, d, g: .15, w: 'sawtooth', det: q, c: 900, c1: 2600, at: .02, hold: d * .5, rv: 1 }); V({ f: f / 2, d, g: .1, w: 'square', c: 1200 }); }
      else { V({ f, d: d + .1, g: .27, w: 'triangle', vib: 5.5, vd: .008, at: .025, hold: d * .6, echo: 1, rv: 1 }); V({ f: f * 2, d: d * .7, g: .05 }); } } }
  },
};
