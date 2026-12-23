// Online play. Two carriers with one interface:
//  - inside a Claude artifact: the page's own live room
//  - anywhere else (GitHub Pages): PeerJS, where the host's browser relays for everyone
const Net = {
  mode: 'off', host: false, code: '', peers: new Map(), h: {}, _t: 0,
  newCode() { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ'; return Array.from({ length: 4 }, () => a[Math.random() * a.length | 0]).join(''); },
  inClaude() { return !!(window.claude && window.claude.use); },
  async open(code, create, h) { this.close(); this.h = h; this.code = code; this.host = create; this.peers.clear(); this.alive = true; return this.inClaude() ? this.openRoom(code, create) : this.openPeer(code, create); },
  got(id, m) { if (!this.alive || !m || typeof m !== 'object') return; this.peers.set(id, performance.now()); this.h.state(id, m); },
  gone(id) { if (this.peers.delete(id)) this.h.leave(id); },

  async openRoom(code, create) {
    const room = await Promise.race([claude.use('room'), new Promise(r => setTimeout(() => r(null), 15000))]); if (!room) throw Error('Online play is not available in this view. Open the page on its own and sign in to Claude.');
    const R = await room.join('dupe-' + code.toLowerCase()); this.R = R; this.mode = 'room'; this.id = 'r' + Math.random().toString(36).slice(2, 8); const last = new Map();
    this.off = R.onPeers(ch => { for (const p of ch.peers) if (!p.sameTab && p.presence && p.presence.g && last.get(p.peer) !== p.presence.g) { last.set(p.peer, p.presence.g); this.got(p.peer, p.presence.g); } for (const p of ch.left) { last.delete(p.peer); this.gone(p.peer); } const me = ch.peers.find(p => p.sameTab); if (me) this.id = me.peer; }, () => { this.close(); this.h.lost(); });
  },
  async openPeer(code, create) {
    if (!window.Peer) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = window.PEER_SRC || 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'; s.onload = ok; s.onerror = () => no(Error('Could not load the online play library.')); document.head.append(s); });
    const P = this.P = new Peer(create ? 'dupe-troop-' + code : undefined, window.PEER_OPTS || {}); this.mode = 'peer'; this.conns = new Map(); this.box = {};
    await new Promise((ok, no) => { P.once('open', ok); P.once('error', e => no(Error(e.type === 'unavailable-id' ? 'That code is taken. Try again.' : 'Could not reach the matchmaking server.'))); setTimeout(() => no(Error('Matchmaking timed out.')), 12000); }); this.id = P.id;
    if (create) { P.on('connection', c => { c.on('open', () => this.conns.set(c.peer, c)); c.on('data', d => { this.box[c.peer] = d; this.got(c.peer, d); }); const bye = () => { this.conns.delete(c.peer); delete this.box[c.peer]; this.gone(c.peer); }; c.on('close', bye); c.on('error', bye); }); P.on('disconnected', () => this.alive && P.reconnect()); }
    else { const c = P.connect('dupe-troop-' + code, { reliable: false, serialization: 'json' }); this.conns.set('host', c);
      await new Promise((ok, no) => { c.on('open', ok); P.on('error', e => no(Error(e.type === 'peer-unavailable' ? 'No game with that code.' : 'Connection failed.'))); setTimeout(() => no(Error('No answer from that game.')), 12000); });
      this.rx = performance.now(); c.on('data', d => { if (!d || !d.all) return; this.rx = performance.now(); const seen = new Set(); for (const [id, m] of d.all) if (id !== this.id) { seen.add(id); this.got(id, m); } for (const id of [...this.peers.keys()]) if (!seen.has(id)) this.gone(id); }); c.on('close', () => { if (this.alive) { this.close(); this.h.lost(); } }); }
  },
  send(m) { // called about 30 times a second
    if (this.mode === 'room') this.R.presence({ g: m }).catch(() => {});
    else if (this.mode === 'peer') { if (this.host) { const all = [[this.id, m], ...Object.entries(this.box)]; for (const c of this.conns.values()) if (c.open) c.send({ all }); } else for (const c of this.conns.values()) if (c.open) c.send(m); }
    const now = performance.now(); if (this.mode === 'peer' && !this.host && now - this.rx > 7000) { this.close(); this.h.lost(); return; } for (const [id, t] of this.peers) if (now - t > 9000) { if (this.conns && this.host) { const c = this.conns.get(id); if (c) c.close(); } if (this.mode === 'peer') { delete this.box[id]; this.gone(id); } }
  },
  close() { this.alive = false; const { R, P } = this; if (this.off) this.off(); if (R) R.leave().catch(() => {}); if (P) P.destroy(); this.R = this.P = this.off = null; this.mode = 'off'; this.peers.clear(); },
};
addEventListener('pagehide', () => Net.close());
