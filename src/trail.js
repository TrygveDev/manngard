// Being followed. Everyone leaves footprints, and it walks in them, some way back.
// One rule holds it all together: it only covers ground while the one it follows covers ground. Stand still and it stands still, wherever it happens to be.
import { clamp, lerp, smooth } from './util.js';
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), KEEP = 95;
class Prints { // p: footprints with their distance along the walk (c). head: how far they have walked. h: ground covered this tick
  constructor(q) { this.still = 9; this.top = this.head = 0; this.set([q]); }
  set(l) { const p = this.p = [{ x: l[0].x, z: l[0].z, c: this.top }]; for (const q of l.slice(1)) p.push({ x: q.x, z: q.z, c: p.at(-1).c + D(p.at(-1), q) }); this.top = this.head = p.at(-1).c; this.n = (this.n || 0) + 1; this.x = p.at(-1).x; this.z = p.at(-1).z; this.h = 0; this.dx = this.dz = 0; }
  see(q, dt) {
    if (D(q, this) > 5) { this.still = 9; this.set([q]); return; } this.x = q.x; this.z = q.z; const p = this.p; let l = p.at(-1), d = D(l, q); this.head = l.c + d; // moved by the story, not on foot: no footprints lead here
    this.h = Math.max(0, this.head - this.top); this.top = Math.max(this.top, this.head); if (this.h > .012) this.still = 0; else this.still += dt; if (d > .15) { this.dx = (q.x - l.x) / d; this.dz = (q.z - l.z) / d; }
    if (d > .5) { p.push({ x: q.x, z: q.z, c: this.head }); if (this.head - p[0].c > KEEP) p.shift(); }
  }
  at(c) { const p = this.p; if (c >= p.at(-1).c) return p.at(-1); let i = p.length - 1; while (i > 0 && p[i].c > c) i--; const a = p[i], b = p[i + 1]; if (!b || c <= a.c) return a; const k = (c - a.c) / (b.c - a.c); return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k) }; }
  from(q) { const f = this.p[0]; this.p.unshift({ x: q.x, z: q.z, c: f.c - Math.max(.01, D(f, q)) }); }
}
export class Tail {
  constructor(lay, r, emit) { this.lay = lay; this.r = r; this.emit = emit; this.w = new Map(); this.c = 0; this.id = null; this.wait = 0; this.late = 0; this.run = 0; this.shy = 0; this.x = this.z = 1e9; }
  see(P, dt) { for (const p of P.values()) { const t = this.w.get(p.id); if (t) t.see(p, dt); else this.w.set(p.id, new Prints(p)); } for (const id of this.w.keys()) if (!P.has(id)) this.w.delete(id); }
  still(id) { return this.w.get(id)?.still ?? 9; }
  ready(id) { const t = this.w.get(id); return !!t && t.still < 1 && t.head - t.p[0].c > 4; } // on the move, and with some footprints behind them to stand in
  mark(it) { this.x = it.x; this.z = it.z; }
  attach(it, tg) { // pick up the footprints from wherever it is standing. If there are none that far back, it came the straight way
    const t = this.w.get(tg.id); let b = null, bd = 1e9; for (let i = t.p.length - 1; i >= 0; i--) { const q = t.p[i]; if (q.c > t.head - 4) continue; const d = D(q, it); if (d < bd - .5) { bd = d; b = q; } } if (!b) { t.from(it); b = t.p[0]; } this.c = b.c; this.id = tg.id; this.n = t.n; this.mark(it);
  }
  drop(it, tg, L, far) { it.w = 0; // set it down on the way they came, well back and not next to anyone else. False if there is no room
    const t = this.w.get(tg.id), okay = q => { const d = D(q, tg); return d > far * .74 && d < far * 1.4 && L.every(p => p === tg || D(p, q) > 16); };
    for (let g = far; t.head - g > t.p[0].c; g += 4) { const q = this.lay.free(t.at(t.head - g).x, t.at(t.head - g).z, .3); if (okay(q)) { it.x = q.x; it.z = q.z; this.fresh(); this.c = t.head - g; this.id = tg.id; this.n = t.n; this.mark(it); return true; } }
    const f = t.p[0], l = D(f, tg), a = l > 2 ? Math.atan2(f.x - tg.x, f.z - tg.z) : t.dx || t.dz ? Math.atan2(-t.dx, -t.dz) : this.r() * 6.28; for (let i = 0; i < 9; i++) { const b = a + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * .3, q = this.lay.free(tg.x + Math.sin(b) * far, tg.z + Math.cos(b) * far, .4); if (okay(q)) { it.x = q.x; it.z = q.z; t.set([q, tg]); this.fresh(); this.c = t.p[0].c; this.id = tg.id; this.n = t.n; this.mark(it); return true; } } return false;
  }
  start(it, tg) { const t = this.w.get(tg.id); if (!t) return; t.set([it, tg]); this.fresh(); this.attach(it, tg); } // from here on only the new footprints count
  fresh() { this.wait = this.late = this.run = this.shy = 0; }
  may(it, n, tg, L, fl) { return L.every(p => { const a = D(it, p), b = D(n, p); return b >= a || (this.still(p.id) > (p === tg ? 0 : .35) ? p !== tg && b > 16 : b > (p === tg ? fl : 8)); }); } // nobody who is standing still ever hears it come closer
  // want: metres it likes to stay back. gain: how much faster than them it may walk when it is further away than that. Returns why it gave up, if it did
  follow(it, tg, L, want, gain, dt) { const o = this.pace(it, tg, L, want, gain, dt); this.d = D(it, tg); return o; }
  pace(it, tg, L, want, gain, dt) {
    const t = this.w.get(tg.id), fl = want * .72; it.w = 0; if (this.id !== tg.id || this.n !== t.n || D(it, this) > .05) this.attach(it, tg);
    for (const p of L) { // someone is walking at it: it gives way, off to one side, without a sound
      const q = this.w.get(p.id), d = D(it, p), k = p === tg ? fl : 8; if (q.still > .15 || !q.h || !d) continue; const come = (q.dx * (it.x - p.x) + q.dz * (it.z - p.z)) / d; if (!(come > .3 && d < k + 5) && d > k * .85) continue;
      if (!this.shy) { this.side = this.r() < .5 ? 1 : -1; if (this.r() < .55) { const g = this.r.r(9, 15), a = Math.atan2(it.x - p.x, it.z - p.z) + this.r.r(-.5, .5), n = this.lay.free(it.x + Math.sin(a) * g, it.z + Math.cos(a) * g, .4); if (D(n, p) > d + 5) this.emit('near', { k: 'snap', x: n.x, z: n.z }); } } this.shy += dt;
      const a0 = Math.atan2(it.x - p.x, it.z - p.z), o = lerp(.25, 1.25, clamp((d - 5) / Math.max(1, k - 3))), s = q.h * lerp(2.4, 1.3, clamp((d - 4) / 6)) + .02; let went = false;
      for (const a of [o, -o, 0, 1.4, -1.4]) { const n = this.lay.push({ x: it.x + Math.sin(a0 + a * this.side) * s, z: it.z + Math.cos(a0 + a * this.side) * s }, .25); if (D(n, p) > d + s * .3 && this.may(it, n, tg, L, 5)) { it.x = n.x; it.z = n.z; went = true; break; } }
      if (!went) { const n = { x: it.x + Math.sin(a0) * s, z: it.z + Math.cos(a0) * s }; if (Math.hypot(n.x, n.z) < this.lay.R - 2 && this.may(it, n, tg, L, 5)) { it.x = n.x; it.z = n.z; went = true; } } // no trunk holds it
      this.run = 0; this.wait = this.r.r(2, 4); this.attach(it, tg); return this.shy > 6 || (!went && d < 5) ? 'gone' : null;
    }
    if (t.still > 0) { // they stopped. One step too many, and then nothing
      if (t.still < .22 || (t.still < 1 && tg.speed > .6)) { it.w = this.run > 0 ? 1 : 0; return null; } if (this.run > 1.5 && this.r() < .82) this.late = this.r.r(.06, .3); this.run = 0; this.wait = Math.min(2.4, t.still * 2);
      if (this.late > 0 && (this.late -= dt) <= 0) { this.late = 0; const d = D(it, tg), k = this.r.r(.25, .9) / d, n = this.lay.push({ x: it.x + (it.x - tg.x) * k, z: it.z + (it.z - tg.z) * k }, .25); if (D(n, tg) > d && this.may(it, n, tg, L, fl)) { it.x = n.x; it.z = n.z; this.mark(it); } this.emit('one', { x: it.x, z: it.z, tg: tg.id }); }
      return null;
    }
    this.late = 0; const d = D(it, tg); if ((this.wait -= t.h) > 0 && (t.dx * (it.x - tg.x) + t.dz * (it.z - tg.z)) / d < .3) return null; if (d > 46) return 'lost'; if ((t.dx * (it.x - tg.x) + t.dz * (it.z - tg.z)) / d > .3) return (this.shy += dt) > 6 ? 'gone' : null; this.shy = Math.max(0, this.shy - dt * .5);
    this.c = Math.max(this.c, t.p[0].c); const back = t.head - this.c, a = t.at(this.c), ox = it.x - a.x, oz = it.z - a.z, ol = Math.hypot(ox, oz);
    if (back > d * 1.5 && back > want + 6) { let b = 2.5, c = 0; for (const q of t.p) if (q.c > this.c + 5 && q.c < t.head - want * .9 && D(q, it) < b) { b = D(q, it); c = q.c; } if (c) { this.c = c; return null; } } // they walked in a circle: it cuts across where the tracks meet
    const e = Math.min(back, d) - want; if (e < -3 || !gain) return null; const o = smooth(1, 7, e), g = Math.max(gain, lerp(1, 1.32, o)), least = this.d - t.h * lerp(gain - .95, .8, o); // a bend in the path must not suddenly bring it in, unless it is too far off to matter
    for (const s of [t.h * clamp(1 + e * .07, 0, g), t.h * .55]) { const b = t.at(this.c + s), k = Math.max(0, 1 - t.h * .35 / (ol || 1)), n = this.lay.push({ x: b.x + ox * k, z: b.z + oz * k }, .25); if (s < t.h * .25 || D(n, tg) < Math.min(d, least) || !this.may(it, n, tg, L, fl)) continue; this.run += D(it, n); it.x = n.x; it.z = n.z; this.c += s; it.w = 1; this.mark(it); break; }
    return null;
  }
  hand(k, by) { // the boy walks where they walked, print by print. Straight at them, he gets stuck behind the first fallen log
    const t = this.w.get(by.id); if (!t || D(k, by) < 1.5) { this.kn = 0; return by; } if (this.kn !== t.n || this.kb !== by.id || D(k, t.at(this.kc)) > 3) { let b = null, bd = 4; for (const q of t.p) { const d = Math.max(.8, D(q, k)); if (d <= bd) { bd = d; b = q; } } if (!b) return by; this.kc = b.c; this.kn = t.n; this.kb = by.id; }
    while (this.kc < t.head && D(k, t.at(this.kc)) < .7) this.kc += .1; return t.at(this.kc);
  }
  far(it, tg, L, min) { // where the real one starts: a long way off, and not from where you have been hearing steps
    const a = Math.atan2(it.x - tg.x, it.z - tg.z); let b = null, bs = -1e9; for (let i = 0; i < 40; i++) { const an = this.r() * 6.283, d = min + this.r() * 6, q = this.lay.free(tg.x + Math.sin(an) * d, tg.z + Math.cos(an) * d, .4), e = D(q, tg), s = Math.min(0, e - min) * 2 - Math.max(0, Math.cos(an - a)) * 14 + L.reduce((m, p) => p === tg ? m : Math.min(m, D(p, q) - 14), 0) * 1.5 + this.r(); if (s > bs) { bs = s; b = q; } } return b;
  }
}
