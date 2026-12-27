// Connects the family's computers directly to each other (WebRTC). PeerJS's free
// public service introduces them. Only names, light levels, line drawings and
// pulse rates are sent. Never video.
import { Peer } from 'peerjs';
import { checkRoom, enter, leave, lightUp, newCode, setPulse } from '../core/room.js';

const PREFIX = 'lit-by-heart-';
const level = (v) => Math.max(0, Math.min(1, Number(v) || 0));

export class Link {
  constructor({ onRoom, onGlow, onState }) { Object.assign(this, { onRoom, onGlow, onState }); this.guests = new Map(); this.room = null; }

  host(room) {
    this.room = room; this.hosting = true;
    this.peer = new Peer(PREFIX + room.code);
    this.peer.on('open', () => this.onState('open'));
    this.peer.on('error', (e) => {
      if (e.type === 'unavailable-id' && !this.guests.size) { this.peer.destroy(); this.host({ ...this.room, code: newCode() }); this.onRoom(this.room); } else this.onState('offline', e.type);
    });
    this.peer.on('disconnected', () => { if (!this.closed) setTimeout(() => { if (!this.closed && !this.peer.destroyed) this.peer.reconnect(); }, 2000); });
    this.peer.on('connection', (c) => {
      const mine = new Set(); this.guests.set(c, mine);
      c.on('data', (m) => this.fromGuest(c, mine, m));
      c.on('close', () => { this.guests.delete(c); for (const id of mine) this.room = leave(this.room, id); this.share(); });
    });
  }
  fromGuest(c, mine, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'enter') { const r = enter(this.room, { id: String(m.id), name: m.name }); if (!r.ok) { c.send({ t: 'full' }); return; } if (r.room !== this.room) mine.add(m.id); this.room = r.room; this.share(); return; }
    if (!mine.has(m.id)) return; // only ever your own light
    if (m.t === 'glow') { this.onGlow(m.id, level(m.v)); this.tell({ t: 'glow', id: m.id, v: level(m.v) }, c); } else if (m.t === 'lit') { this.room = lightUp(this.room, m.id, m); this.share(); } else if (m.t === 'pulse') { this.room = setPulse(this.room, m.id, m.bpm); this.share(); }
  }
  tell(m, except) { for (const c of this.guests.keys()) if (c !== except && c.open) c.send(m); }
  share() { this.tell({ t: 'room', room: this.room }); this.onRoom(this.room); }

  join(code) {
    return new Promise((ok, no) => {
      const late = setTimeout(() => no(new Error('Could not reach that tree. Check the code.')), 15000);
      this.peer = new Peer();
      this.peer.on('error', (e) => { clearTimeout(late); no(new Error(e.type === 'peer-unavailable' ? 'No tree has that code.' : 'Could not connect. Check your internet.')); });
      this.peer.on('open', () => {
        this.up = this.peer.connect(PREFIX + code, { reliable: true });
        this.up.on('open', () => { clearTimeout(late); this.onState('open'); ok(); });
        this.up.on('data', (m) => {
          if (m?.t === 'room') { const r = checkRoom(m.room); if (r) { this.room = r; this.onRoom(r); } } else if (m?.t === 'glow') this.onGlow(String(m.id), level(m.v)); else if (m?.t === 'full') this.onState('full');
        });
        this.up.on('close', () => { if (!this.closed) this.onState('lost'); });
      });
    });
  }

  // The same four calls work for the host and for guests.
  enter(id, name) { if (this.hosting) { this.room = enter(this.room, { id, name }).room; this.share(); } else this.up.send({ t: 'enter', id, name }); }
  glow(id, v) { const m = { t: 'glow', id, v: Math.round(v * 50) / 50 }; if (this.hosting) this.tell(m); else if (this.up.open) this.up.send(m); }
  lit(id, light) { if (this.hosting) { this.room = lightUp(this.room, id, light); this.share(); } else this.up.send({ t: 'lit', id, ...light }); }
  pulse(id, bpm) { if (this.hosting) { this.room = setPulse(this.room, id, bpm); this.share(); } else if (this.up.open) this.up.send({ t: 'pulse', id, bpm }); }
  close() { this.closed = true; this.peer?.destroy(); }
}
