// A light in the fog, and somebody you know calling from it. Runs on the host, next to the race (race.js) and the director (sim.js), and shares its state (sim.s).
// Nobody stands there. Come close and it goes out, and then something runs at you from where it was. The one thing out here you run from: it has already seen you.
import { clamp, lerp } from './util.js';
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const LURE = { // seconds and metres
  first: [15, 25], again: [18, 30], call: [2.5, 5], most: 2, // after the race starts, between two of them, after you have called out. How many in one race
  at: [21, 26], away: 24, trip: 9.5, up: 34,                 // how far from you it lights up, and from everybody else. How close you get before it goes out. How long it bothers to wait
  talk: [5.5, 9], lines: 4,                                  // between the times it calls, and how many times
  leads: .4, walk: [14, 24],                                 // how often it walks ahead of you first, and how far
  dark: 1.5, slow: 1.1, run: 3.3, hit: 1.15,                 // silence after the light goes out, then walking, then running (you run at 3.7), and this close it has you
  flee: 20, time: 9,                                         // run this far and it lets go. Or all the way to a friend
  lone: 19, wait: [100, 160],                                // when there is no race: someone this far from the others, and how seldom
};
export class Lure {
  constructor(sim) { this.m = sim; this.st = 0; this.n = 0; this.had = {}; this.next = sim.s.t + 60; sim.s.lure = null; }
  get busy() { return this.st > 1; } // it is dark, or it is running. Nothing else happens meanwhile
  race() { this.clear(); this.n = 0; this.had = {}; this.next = this.m.s.t + this.m.r.r(...LURE.first); }
  heard(id) { if (!this.st && this.n < LURE.most && !this.had[id] && this.m.r() < .5) { this.want = id; this.next = Math.min(this.next, this.m.s.t + this.m.r.r(...LURE.call)); } } // you called, and something heard you
  clear() { const m = this.m; if (m.s.it.m === 'chase') m.calm(.5); this.st = 0; m.s.lure = null; this.next = m.s.t + m.r.r(...(m.s.split ? LURE.again : LURE.wait)); }
  spot(p, L) { // the wrong way: away from the others, on this side of the water, and where they are looking if it can be
    const m = this.m, { lay, r } = m, R = L.filter(q => q !== p), f = R.length ? R.reduce((a, q) => D(q, p) < D(a, p) ? q : a) : null, side = q => lay.streamD ? Math.sign(lay.streamD(q.x, q.z)) : 0; let b = null, bs = -14;
    for (let i = 0; i < 70; i++) { const a = r() * 6.283, d = r.r(...LURE.at), q = lay.free(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, .5), e = D(q, p), sc = r() * 2 - Math.cos(a - p.yaw) * 4 - (f ? Math.cos(a - Math.atan2(f.x - p.x, f.z - p.z)) * 5 : 0) - Math.max(0, 18 - e) * 8 - Math.max(0, e - 28) * 4 - (side(q) !== side(p) ? 60 : 0) - Math.max(0, Math.hypot(q.x, q.z) - lay.R + 8) * 6 - R.reduce((s, o) => s + Math.max(0, LURE.away - D(o, q)) * 3, 0) - (f ? 0 : Math.max(0, 12 - m.race.tapeD(q)) * 1.2) - this.hidden(p, q) * 5 - Math.max(0, 16 - D(q, lay.BASE)) * 3; if (sc > bs) { bs = sc; b = q; } } return b;
  }
  hidden(p, q) { const n = D(p, q) / .4 | 0; let h = 0; for (let i = 3; i < n - 1; i++) { const x = lerp(p.x, q.x, i / n), z = lerp(p.z, q.z, i / n), o = this.m.lay.push({ x, z }, .05); if (Math.hypot(o.x - x, o.z - z) > .01) h++; } return Math.min(3, h); } // trunks in the way
  start(L) {
    const m = this.m, s = m.s, r = m.r, sp = s.split, C = L.filter(p => (sp ? sp.ids.includes(p.id) : m.alone(p, L) > LURE.lone) && !this.had[p.id] && s.kid.by !== p.id && (sp || !(s.t < m.safe[p.id]))); this.next = s.t + 5; if (!C.length) return false;
    const p = C.find(p => p.id === this.want) || r.pick(C), q = this.spot(p, L); this.want = null; if (!q) return false; const O = [...m.P.keys()].filter(i => i !== p.id);
    this.id = p.id; this.who = O.length ? r.pick(O) : 'kid'; this.st = 1; this.t = 0; this.n++; if (sp) this.had[p.id] = 1; this.talk = .7; this.said = 0; this.led = r() < LURE.leads ? r.r(...LURE.walk) : 0; s.phantom = null; if (m.phT) m.phT = Math.max(m.phT, s.t + 50); s.lure = { x: q.x, z: q.z, v: 0 }; return true;
  }
  tick(dt, P, L) { // true while the race and the ordinary hunt have to wait
    const m = this.m, s = m.s, it = s.it, r = m.r, sp = s.split; if (m.race.stage) { if (this.st) this.clear(); return false; }
    if (!this.st) { if (s.t > this.next && !(sp ? sp.t < 26 || this.n >= LURE.most : s.phase < 2 || it.m !== 'calm' || m.race.on || s.phantom || (s.kid.found && s.car.run))) this.start(L); return false; }
    const p = P.get(this.id), l = s.lure; if (!p || s.taken[p.id]) { const b = this.busy; this.clear(); return b; }
    if (this.st === 1) {
      this.t += dt; if (m.race.prey.length || ['rush', 'near', 'circle'].includes(it.m) || this.t > LURE.up || (sp ? !sp.ids.includes(p.id) : m.alone(p, L) < 9)) { m.emit('lureoff', { x: l.x, z: l.z }); this.clear(); return false; }
      if ((this.talk -= dt) < 0 && this.said < LURE.lines) { this.said++; this.talk = r.r(...LURE.talk); const d = { who: this.who, x: l.x, z: l.z, n: r.pick([0, 1, 2]), tg: p.id, lure: 2 }; m.emit('voice', d); if (d.who !== 'kid' && P.has(d.who)) { this.who = d.who; this.real = 1; } }
      let v = 0; if (this.led > 0 && D(p, l) < 15) { const a = Math.atan2(l.x - p.x, l.z - p.z), w = Math.max(1.3, Math.min(2.6, p.speed * 1.12)), go = o => m.lay.push({ x: l.x + Math.sin(a + o) * w * dt, z: l.z + Math.cos(a + o) * w * dt }, .3), n = [this.turn || 0, 0, .7, -.7, 1.3, -1.3].map(o => [o, go(o)]).find(([o, q]) => D(q, l) > w * dt * .7 && (this.turn = Math.abs(o) > .1 ? o * .97 : 0, 1))?.[1] || go(0), g = D(n, l); /* round the trunks */ if (Math.hypot(n.x, n.z) > m.lay.R - 6 || L.some(q => q !== p && D(q, n) < 16) || (m.lay.streamD && Math.abs(m.lay.streamD(n.x, n.z)) < 4)) this.led = 0; else { v = g / dt; this.led -= Math.max(g, .02); l.x = n.x; l.z = n.z; } } l.v = +v.toFixed(1);
      const q = L.find(q => D(q, l) < (this.led > 0 ? 6 : LURE.trip)); if (!q) return false; if (s.kid.by === q.id) { m.emit('lureoff', { x: l.x, z: l.z }); this.clear(); return false; } // with him on your back you could never get away
      this.id = q.id; this.had[q.id] = 1; this.st = 2; this.t = LURE.dark; this.h = m.h[q.id] || 0; it.x = l.x; it.z = l.z; it.w = 0; s.lure = null; m.emit('lureoff', { x: l.x, z: l.z, tg: q.id }); return true;
    }
    if (this.st === 2) { if ((this.t -= dt) > 0) return true; const d = D(it, p), a = Math.atan2(it.x - p.x, it.z - p.z); if (d < 7) { it.x = p.x + Math.sin(a) * 7; it.z = p.z + Math.cos(a) * 7; } this.st = 3; this.t = 0; this.o = { x: p.x, z: p.z }; it.tg = p.id; m.to('chase', 99); m.emit('chase', { tg: p.id, x: it.x, z: it.z }); return true; }
    this.t += dt; const d = D(it, p), fast = p.speed > 2.4; it.w = 1; m.move(it, p, lerp(1.5, fast ? clamp(1.9 + d * .3, 2.4, LURE.run) : LURE.run, clamp((this.t - LURE.slow) / 1.4)), dt, true); m.h[p.id] = s.heat[p.id] = Math.min(m.h[p.id] || 0, this.h + .1); // it made you run, so the noise is on the house
    if (d < LURE.hit) { this.st = 0; this.next = s.t + r.r(...LURE.wait); m.take(p, L); return true; }
    if (D(p, this.o) > LURE.flee || this.t > LURE.time || d > 16 || L.some(q => q !== p && D(q, p) < 7) || (sp?.solo && this.t > 3 && m.race.safe(p))) { it.w = 0; m.emit('lose', { tg: p.id, x: it.x, z: it.z, who: this.real ? this.who : null }); m.safe[p.id] = Math.max(m.safe[p.id] || 0, s.t + 12); m.calm(.6); this.clear(); } return true;
  }
}
