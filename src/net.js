// Serverless multiplayer: players find each other through public relays, then talk browser to browser (WebRTC, encrypted).
// round: which night we are in. Everything carries it, and what belongs to another night is dropped here: some are still on the end card while others are in the next forest. Only 'hi' always gets through.
import { joinRoom } from 'trystero'; import { Emitter } from './util.js';
const KINDS = ['p', 'h', 'ev', 'rq', 'hi', 'vc'];
export class Net extends Emitter {
  constructor() { super(); this.peers = new Map(); this.id = 'solo'; this.streams = new Set(); this.round = 0; }
  async join(code) {
    if (this.room) return;
    try {
      this.room = joinRoom({ appId: 'manngard-search-line-v1', password: 'mg-' + code, identity: 'none', maxUsers: 6 }, code); this.id = (await this.room.getSelf()).peerId; this.act = {};
      for (const k of KINDS) { const a = this.room.makeAction(k); a.onMessage((m, { peerId }) => { if (!Array.isArray(m)) return; const r = Math.min(999, Math.max(0, m[0] | 0)); if (k === 'hi' || r === this.round) this.emit(k, m[1], peerId, r); }); this.act[k] = a; }
      this.room.onPeerJoin(({ peerId }) => { this.peers.set(peerId, 1); if (this.mic) this.room.addStream(this.mic, { target: peerId }).catch(() => { }); this.emit('join', peerId); });
      this.room.onPeerLeave(({ peerId }) => { this.peers.delete(peerId); this.emit('leave', peerId); }); this.room.onPeerStream((s, { peerId }) => this.emit('stream', s, peerId)); this.room.onError(e => { console.warn('room', e.code || e); this.emit('error', e); });
    } catch (e) { console.warn('offline', e); this.emit('error', e); }
  }
  send(k, d, target) { if (this.act && this.peers.size) this.act[k].send([this.round, d], target ? { target } : undefined).catch(() => { }); }
  leave() { return this.room?.leave(); }
}
