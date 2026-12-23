// The way home, and the car. Runs on the host, next to the director (sim.js), and shares its state (sim.s).
// Iver has one boot and cannot walk far, so somebody carries him. The tape is no use any more: over the water by the fallen tree, through the fog, start the generator, then the road.
import { clamp } from './util.js';
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), MINE = new Set(['kid', 'lift', 'down', 'slip', 'pull', 'door', 'sit', 'seat', 'bird']);
export const WAY = { // seconds, unless it says something else
  tire: 85, rest: 26, again: .55,           // walking with him until your legs give out, getting your breath back, how much of it before you can lift him again (0 to 1)
  fright: [38, 66], grow: 14, calm: 6,      // between his frights, how fast one grows, standing still with him until it is over
  pulls: [3, 6], cord: 1.4,                 // the generator: how many tries, and how long between them
  fog: 14, dark: 24,                        // metres from the water when the fog comes, seconds after it when the light goes out
  call: [20, 38], wait: 60,                 // after the fourth find somebody calls you back to the car. How long the real one waits for the last of you
  knock: [11, 17], shut: 11.6,              // shut: how long the last one in the wrong car gets to sit there before it is over
  stuck: 90, more: 40,                      // nobody has come any closer for this long: something helps, and again after this
};
/** Where the next thing on the way lies, seen from p. Iver knows, and shines his light at it. */
export function wayTo(lay, s, p) {
  const c = lay.cross[1], st = s.way?.st || 0, sx = Math.sin(c.a), cz = Math.cos(c.a), end = k => ({ x: c.x + sx * k, z: c.z + cz * k }); if (lay.streamD(p.x, p.z) < 1.9) { const n = end(-4.4); return D(p, n) < 1.3 || lay.over(p.x, p.z) ? end(4.6) : n; } return st === 2 ? lay.gen : st > 2 ? lay.CAR : lay.BASE;
}
export class Home {
  constructor(sim) { const s = this.sim = sim, v = s.s; v.car ??= { in: [], home: [], open: 0, call: 0, run: 0, go: 0 }; v.gen ??= { on: 1, n: 0 }; v.way ??= { st: 0, t: 0, fog: 0 }; v.kid.load ??= {}; v.kid.fear ??= 0; this.next = 30; this.knock = 6; this.sob = 0; this.cordAt = -9; this.had = v.kid.by; }
  get gone() { const c = this.sim.s.car; return [...c.in, ...c.home]; }
  end(how, back = []) { const m = this.sim; if (m.s.over) return true; m.s.over = how; m.emit('end', { how, back, in: m.s.car.in.length }); return true; }
  find(id, P) { const m = this.sim, s = m.s, p = P.get(id); if (s.phase < 5 || s.kid.found || !p || D(p, s.kid) > 5) return; s.kid.found = true; s.kid.by = null; s.act = 2; s.phantom = null; s.car.open = 0; m.lay.state.act = 2; this.next = 40; m.emit('kid', { id }); m.found(p, P); }
  down(p, drop) { const m = this.sim, K = m.s.kid, q = m.lay.free(p.x - Math.sin(p.yaw - .9) * .85, p.z - Math.cos(p.yaw - .9) * .85, .25); K.by = this.had = null; K.x = q.x; K.z = q.z; this.knock = 9; m.emit('down', { id: p.id, drop, x: q.x, z: q.z }); if (drop) { m.noise?.(p.id, .3); this.scared(.5); } else m.noise?.(p.id, .05); }
  scared(v = .3) { const K = this.sim.s.kid; if (K.in) return; if (!this.afraid) this.sim.emit('fright', { x: K.x, z: K.z }); this.afraid = true; K.fear = Math.max(K.fear, v); }
  /** What a player asks for with E. True when it was one of ours. */
  ask(k, d, id, P) {
    if (!MINE.has(k)) return false; const m = this.sim, s = m.s, K = s.kid, C = s.car, p = P.get(id), lay = m.lay; if (!p || s.over || s.taken[id] || this.gone.includes(id)) return true;
    if (k === 'kid') this.find(id, P);
    else if (k === 'lift') { const from = K.by; if (!K.found || K.in || from === id || D(p, K) > 3.4 || (K.load[id] || 0) > WAY.again) return true; K.by = this.had = id; K.x = p.x; K.z = p.z; m.emit('lift', { id, from }); }
    else if (k === 'down') { if (K.by === id && !lay.over(p.x, p.z, .3)) this.down(p, 0); }
    else if (k === 'slip') { if (Math.abs(lay.streamD(p.x, p.z)) > 7) return true; m.noise?.(id, .45); m.emit('splash', { id, x: p.x, z: p.z }); if (K.by === id) this.scared(.7); }
    else if (k === 'pull') { if (K.by === id || s.gen.on || D(p, lay.gen) > 3.4 || s.t < this.cordAt + WAY.cord) return true; this.cordAt = s.t; s.gen.n++; const [a, b] = WAY.pulls, ok = s.gen.n >= b || (s.gen.n >= a && m.r() < .42) ? 1 : 0; m.noise?.(id, ok ? .3 : .17); m.emit('pull', { id, ok }); if (ok) { s.gen.on = 1; if (s.way.st === 2) { s.way.st = 3; s.way.t = s.t; } m.emit('light', { on: 1 }); } }
    else if (k === 'bird') { const b = lay.birds[d.i]; if (!b || D(p, b) > 5) return true; m.noise?.(id, .28); m.emit('bird', { i: d.i, id }); }
    else if (k === 'door') { if (D(p, lay.CAR) > 4.5) return true; C.open = C.open ? 0 : 1; m.noise?.(id, .1); m.emit('door', { open: C.open }); }
    else if (k === 'seat') { if (K.by === id && C.run && D(p, lay.CAR) < 5) { K.by = this.had = null; K.in = 1; K.fear = 0; this.afraid = false; K.x = lay.CAR.x; K.z = lay.CAR.z; C.open = 1; m.emit('seat', { id }); } }
    else if (k === 'sit') { if (D(p, lay.CAR) > 4.5 || !C.open || (C.run && !K.in)) return true;
      if (C.run) { C.home.push(id); C.go ||= s.t + WAY.wait; m.emit('aboard', { id, n: C.home.length }); } // the real one
      else { if (K.by === id) this.down(p, 0); C.in.push(id); C.open = 0; m.emit('car', { id }); } // nobody at Base ever asked for this
      m.race?.leave(id); if (s.it.tg === id) m.calm(1); this.rest(P); }
    return true;
  }
  rest(P) { // who is still out there
    const s = this.sim.s, C = s.car, out = [...P.values()].filter(p => p.ready && !this.gone.includes(p.id)), up = out.filter(p => !s.taken[p.id]); if (C.home.length && s.kid.in && !up.length) return this.end('home', C.home); if (!out.length && C.in.length && !C.home.length) { C.shut ??= s.t + WAY.shut; if (s.t > C.shut) return this.end('car'); } return false;
  }
  stuck(P) { // being lost for a minute is frightening, for five it is dull
    const m = this.sim, s = m.s, K = s.kid, L = m.live(P), by = K.by && P.get(K.by); if (s.t === this.sawAt || !L.length || K.in || s.split || m.race?.on || (s.act > 1 ? !by : s.phase > 4)) { this.near = null; return; } this.sawAt = s.t;
    const g = s.act > 1 ? wayTo(m.lay, s, by) : m.lay.traces[s.phase], d = Math.min(...(by ? [by] : L).map(p => D(p, g))), n = this.near; if (!n || n.x !== g.x || d < n.d - 4) this.near = { x: g.x, d, t: s.t }; else if (s.t > n.t + WAY.stuck) { n.t = s.t - WAY.stuck + WAY.more; if (s.act > 1) m.emit('help', { st: s.way.st }); else m.emit('answer', { x: g.x, z: g.z }); }
  }
  before(dt, P) { // every tick, all night
    const m = this.sim, s = m.s, C = s.car; if (this.rest(P)) return true; this.stuck(P); if (s.phase < 4 || C.call || s.act > 1) return false;
    this.callAt ??= s.t + m.r.r(...WAY.call); if (s.t > this.callAt && !['rush', 'near'].includes(s.it.m) && !m.race?.on && !m.base?.busy()) { C.call = s.t; C.open = 1; m.emit('carcall', {}); } return false;
  }
  tick(dt, P, L) { // every tick from the moment he is found. True when the game is over
    const m = this.sim, s = m.s, K = s.kid, W = s.way, C = s.car, lay = m.lay, r = m.r, busy = m.race?.on || s.split || ['rush', 'near'].includes(s.it.m); lay.state.act = 2; lay.state.only = W.st ? 1 : -1; let by = K.by && P.get(K.by); if (by && s.taken[by.id]) by = null;
    if (this.had && !by) { const q = lay.free(K.x + r.r(-5, 5), K.z + r.r(-5, 5), .4); K.x = q.x; K.z = q.z; K.by = this.had = null; K.fear = 0; this.afraid = false; this.knock = 7; m.emit('left', { x: q.x, z: q.z }); } // whoever carried him is gone. He sits down where he is, and waits, and knocks
    if (by) { K.x = by.x; K.z = by.z; this.had = by.id; }
    for (const p of P.values()) { let v = K.load[p.id] || 0; if (by === p) v += dt / WAY.tire * (p.speed < .3 ? -.4 : p.crouch ? .6 : 1); else v -= dt / WAY.rest; K.load[p.id] = Math.round(clamp(v) * 1e4) / 1e4; if (v >= 1 && by === p && !lay.over(p.x, p.z, .3)) { this.down(p, 1); by = null; } }
    if (K.in) { if (C.go && s.t > C.go) return this.end('home', C.home); return false; }
    // he gets frightened. Stand still with him, all of you, and it passes. Walk on, and everything hears him
    if (!by) { this.afraid = false; K.fear = 0; const near = L.some(p => D(p, K) < 5); if (!near && (this.knock -= dt) < 0) { this.knock = r.r(...WAY.knock); m.emit('knock', { x: K.x, z: K.z }); } }
    else if (this.afraid) { const still = by.speed < .3, n = L.filter(p => p !== by && D(p, by) < 3.5).length; K.fear = clamp(K.fear + (still ? -dt / WAY.calm * (1 + n * .5) : dt / WAY.grow)); if (K.fear > .55) { m.noise?.(by.id, dt * .1); if ((this.sob -= dt) < 0) { this.sob = r.r(2.6, 4.4); m.emit('sob', { x: K.x, z: K.z, id: by.id }); } } if (still && K.fear < .1) { K.fear = 0; this.afraid = false; this.next = r.r(...WAY.fright); m.emit('calmed', { id: by.id }); } K.fear = Math.round(K.fear * 1e3) / 1e3; }
    else if (!busy && by.speed > .3 && (this.next -= dt) < 0) this.scared();
    // how far they have come
    if (this.fearAt && s.t > this.fearAt) { this.fearAt = 0; if (by) this.scared(.35); }
    if (W.st === 0 && by && lay.streamD(K.x, K.z) > 2.6 && !lay.over(K.x, K.z)) { W.st = 1; W.t = s.t; m.emit('over', { id: by.id }); }
    if (W.st === 1 && by && !busy) {
      if (!W.fog && (lay.streamD(K.x, K.z) > WAY.fog || s.t > W.t + 40)) { if (!m.fog) { W.fog = 1; W.at = s.t; } else if (m.fog({ far: true }) !== false) W.fog = 1; }
      else if (W.at && s.t > W.at + WAY.dark && s.it.m !== 'rush') { W.st = 2; W.t = s.t; s.gen.on = 0; s.gen.n = 0; m.emit('light', { on: 0 }); this.fearAt = s.t + 5; }
    }
    if (W.st === 3 && !C.run && by && D(K, lay.BASE) < 46) { C.run = 1; C.open = 1; m.emit('engine', {}); }
    return false;
  }
  scattered() { const s = this.sim.s; s.way.at = s.t; this.fearAt = s.t + 9; } // the fog has just put everyone somewhere else
  safe(p) { const m = this.sim, l = m.lay; if (m.s.act < 2) return null; return D(p, l.BASE) < 45 || D(p, l.gen) < 9 || D(p, l.shed) < 9; } // alone, there is nobody to get back to. Then it is somewhere you know
  woke(at) { const m = this.sim, K = m.s.kid; if (m.s.act < 2) return false; for (const id in at) { const a = m.r() * 6.283, d = m.r.r(9, 16), q = m.lay.free(K.x + Math.sin(a) * d, K.z + Math.cos(a) * d, .5); at[id] = [q.x, q.z, m.r() * 6.283]; } K.by = this.had = null; K.load = {}; this.knock = 5; return true; } // they come round not far from him
}
