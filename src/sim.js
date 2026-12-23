// Host-side director. There is a presence with a real position, but nothing here or anywhere else ever draws it.
// It hunts by ear. Everyone has a heat, how much noise they have made lately: quiet people are followed, loud ones are hunted, alone or not. Nobody is taken without hearing it first.
// It comes running: stop, light off, silent. It circles you because you have stood too long: walk away, slowly.
import { rng, clamp } from './util.js'; import { Tail } from './trail.js'; import { Home } from './home.js'; import { Race } from './race.js'; import { Note } from './note.js'; import { Beat } from './beat.js';
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const VOICE_RANGE = [24, 21, 18, 15, 13, 13, 12];
export const TUNE = { // every number worth turning. Heat is 0 to 1, the rest is seconds and metres. Lists go by how many things have been found
  run: .1, walk: .14, carry: .3, up: .03, voice: .2, fall: [.11, .085, .022], // running adds this much a second. Walking settles at .14, with Iver on your back at .3. A shout adds .2 a second. It falls: standing, creeping, walking
  tread: [.1, .2], whistle: .24, shout: .14,
  ask: [.3, .55, .82],                                                      // it answers from far off, it comes over, it comes for you
  first: [30, 42], scare: [58, 80],                                         // when it starts to follow, and the first thing nobody can miss
  rest: [20, 40], again: [14, 25],                                          // quiet after a peak. Someone who goes on making noise only gets the short one
  shadow: [15, 28], lull: [18, 32],                                         // how long it follows, and the longest silence
  warn: [7.6, 7.2, 6.7, 6.3, 5.9, 5.6], hide: [.6, .8, 1, 1.3, 1.5, 1.7],     // from the first crash until it is there, and how long before that you must have been still, dark and silent
  near: 8, spot: 6, root: 30,                                               // it takes whoever is not hiding within this of the one it wants. Longer than this in one place, and it starts to circle
};
// It is not the same every night. One number is different, the people in there have to work out which, and it never touches the warning. tune: what changes. say: for the end card
export const HABITS = {
  noise: { tune: {}, say: 'Tonight it followed the noise.' },
  voices: { tune: { voice: .4, shout: .26, run: .055, tread: [.05, .1] }, say: 'Tonight it listened for voices.' },
  light: { tune: { lamp: .64, run: .055, voice: .1, tread: [.05, .1] }, say: 'Tonight it followed the lights.' },
  run: { tune: { run: .19, walk: .08 }, say: 'Tonight it came for the ones who ran.' },
  last: { tune: { last: 1 }, party: 2, say: 'Tonight it wanted the one who walked last.' },
  wait: { tune: { root: 15 }, say: 'Tonight it came for the ones who stood still.' },
  whistle: { tune: { whistle: .6, voice: .06, shout: .05 }, say: 'Tonight it came to the whistle.' },
};
const LOUD = new Set(['far', 'near', 'notice', 'bush', 'cross', 'voice', 'breath', 'rush', 'pass', 'leave', 'taken', 'trace', 'white', 'there', 'one', 'answer', 'kid', 'wake', 'lureoff', 'chase', 'lose']);
export class Sim {
  constructor(lay, emit, saved) {
    this.lay = lay; this.emit = (k, d) => { if (LOUD.has(k)) this.lull = 0; this.beat?.hear(k, d); emit(k, d); }; const r = this.r = rng((lay.seed ^ Date.now()) >>> 0);
    this.s = saved ? structuredClone(saved) : { t: 0, phase: 0, it: { x: 0, z: -80, m: 'calm', tg: null }, taken: {}, kid: { found: false, by: null, x: lay.den.x, z: lay.den.z }, wipes: 0, over: null, phantom: null };
    this.T = TUNE; this.pick(this.s.hb); this.clue = { n: 0, t: 40, on: {} }; this.s.act ??= 1; this.s.heat ??= {}; this.s.split ??= null; this.h = { ...this.s.heat }; this.lv = {}; this.spot = {}; this.safe = {}; this.hid = {}; this.lull = 0; this.lullMax = 25; this.home = new Home(this); this.race = new Race(this); this.beat = new Beat(this); this.tail = new Tail(lay, r, this.emit);
    this.menace = 0; this.timer = this.s.t < 5 ? r.r(...TUNE.first) : 20; this.scare = this.s.t < 5 ? r.r(...TUNE.scare) : 0; this.ev = 9; this.knock = 6; this.wipeT = 0; this.look = 0; this.last = null; this.close = 0; this.rest = 0; this.bold = 0; this.nt = {}; this.due = 0; this.spared = this.s.t > 5; if (['rush', 'near', 'circle', 'chase'].includes(this.s.it.m)) this.calm(.5); this.note = new Note(this); // took over from a host who left in the middle of one
  }
  pick(key, party = 9) { const l = Object.keys(HABITS).filter(k => k !== 'noise' && party >= (HABITS[k].party || 1)), k = HABITS[key] ? key : key === 'any' ? this.r.pick(l) : 'noise'; this.s.hb = k; this.s.habit = HABITS[k].say; this.T = { ...TUNE, ...HABITS[k].tune }; return k; }
  rear(L) { const s = this.s, g = s.act === 2 ? this.lay.BASE : this.lay.traces[Math.min(s.phase, 4)]; return L.length < 2 ? null : L.reduce((a, p) => D(p, g) > D(a, g) ? p : a); } // whoever walks last
  clues(L) { // before the second find it gives itself away a few times: the thing it cares about gets an answer at once, every time the same way
    const s = this.s, c = this.clue, k = s.hb; if (k === 'noise' || s.phase > 1 || c.n > 3 || s.t < 20 || s.it.m === 'rush') return; for (const p of L) { const o = c.on[p.id] ??= { lamp: p.lamp, run: 0, v: 0, st: 0 }, talk = (p.v ?? 0) > .3; let hit = 0;
      if (k === 'light') hit = p.lamp && !o.lamp || (p.lamp && s.t > c.t + 45); else if (k === 'run') hit = p.speed > 2.4 && (o.run += .1) > .6 && o.run < .8; else if (k === 'voices') { if (talk) o.v += .1; else if (o.v > .8) { hit = 1; o.v = 0; } } else if (k === 'wait') hit = this.tail.still(p.id) > 6 && this.tail.still(p.id) < 6.2; else if (k === 'last') hit = p === this.rear(L) && s.t > c.t + 25;
      if (p.speed < 2.4) o.run = 0; o.lamp = p.lamp; if (!hit || s.t < c.t) continue; c.n++; c.t = s.t + 12; const q = k === 'last' ? this.behind(p, this.r.r(10, 14), .4) : this.around(p, 13, 19, 1); if (k === 'light' || k === 'run') this.emit('near', { k: 'snap', x: q.x, z: q.z }); else this.emit('bush', { x: q.x, z: q.z, k: 1.1 }); return; }
  }
  live(P) { return [...P.values()].filter(p => !this.s.taken[p.id] && p.ready); }
  alone(p, L) { let d = 99; for (const q of L) if (q !== p) d = Math.min(d, D(p, q)); return d; }
  to(m, t) { this.s.it.m = m; this.timer = t; this.mt = 0; }
  calm(k = 1) { this.menace = 0; this.s.it.tg = null; this.s.it.w = 0; this.to('calm', this.r.r(...this.T.rest) * k * (1 - this.s.phase * .05) * (this.s.act === 2 ? .7 : 1) * (1 - this.bold * .4)); }
  gap() { return Math.max(7, [17, 15, 12.5, 11, 9.5, 8.5][Math.min(this.s.phase, 5)] - this.close * 4); } // how far back it stays. Hours of the night and careless habits bring it in, a step at a time
  deg() { return Math.min(5, this.s.phase); }
  noise(id, amount) { if (!this.s.taken[id]) this.h[id] = clamp((this.h[id] || 0) + amount); }
  listen(dt, P) { // how much noise each of them has made lately
    const s = this.s, T = this.T; for (const p of P.values()) { const id = p.id; if (s.taken[id] || !p.ready) { this.h[id] = s.heat[id] = 0; continue; }
      let a = this.h[id] || 0; const v = p.v ?? clamp((p.loud - .55) / .45), level = Math.max(s.act === 2 && s.kid.by === id ? T.carry : T.walk, T.lamp && p.lamp ? T.lamp : 0), dark = T.lamp && !p.lamp ? 2.5 : 1; if (p.speed > 2.4) a += T.run * dt; else if (p.speed < .3) a -= T.fall[p.crouch ? 0 : 1] * dt; else if (p.crouch || p.speed < 1) a -= T.fall[1] * dt; else a += clamp(level - a, -T.fall[2] * dark * dt, T.up * dt * (T.lamp ? .55 : 1)); a += v * v * T.voice * dt; this.h[id] = clamp(a); s.heat[id] = Math.round(this.h[id] * 100) / 100; }
    for (const id in s.heat) if (!P.has(id)) { delete s.heat[id]; delete this.h[id]; }
  }
  ears(L) { // what it does about it grows with the noise
    for (const p of L) { const a = this.h[p.id], n = this.T.ask.filter(v => a >= v).length, was = this.lv[p.id] || 0; if (was && a < this.T.ask[was - 1] - .13) this.lv[p.id] = was - 1; if (n <= was) continue; this.lv[p.id] = n; if (['rush', 'near'].includes(this.s.it.m) || this.s.t < (this.nt[p.id + n] || 0)) continue; this.nt[p.id + n] = this.s.t + 16;
      if (n === 1) { const q = this.around(p, 32, 44); this.emit('notice', { id: p.id, n, x: q.x, z: q.z }); this.ev = Math.max(this.ev, 6); } // a branch, far off. Then nothing at all
      else if (n === 2) { const q = this.around(p, 17, 23); this.emit('notice', { id: p.id, n, x: q.x, z: q.z }); if (this.s.it.m === 'calm') { this.timer = Math.min(this.timer, Math.max(2.5, 20 - this.s.t)); this.want = p.id; } else this.menace = Math.max(this.menace, .5); } }
  }
  around(p, a, b, side) { const w = side ? p.yaw + (this.r() < .5 ? 1 : -1) * this.r.r(1.1, 2.4) + Math.PI : this.r() * 6.283, d = this.r.r(a, b); return this.lay.free(p.x + Math.sin(w) * d, p.z + Math.cos(w) * d, .4); }
  far(p, a, b) { const s = this.s, r = this.r, an = r() * 6.28, d = r.r(a, b); this.emit('far', { k: r() < .55 ? 'snap' : r() < .6 ? 'owl' : s.phase >= 2 ? 'cry' : 'snap', x: p.x + Math.cos(an) * d, z: p.z + Math.sin(an) * d }); }
  bush(p, a = 9, b = 17) { const q = this.around(p, a, b, 1); this.emit('bush', { x: q.x, z: q.z, k: this.r.r(.7, 1.1) }); }
  cross(p, d = 7) { const a = p.yaw + this.r.r(-.5, .5), e = this.r() < .5 ? 1 : -1, f = this.r.r(8, 11), c = Math.cos(a), n = Math.sin(a), at = k => ({ x: +(p.x + n * d + c * k).toFixed(1), z: +(p.z + c * d - n * k).toFixed(1) }), u = at(-e * f), v = at(e * f); this.emit('cross', { tg: p.id, x: u.x, z: u.z, x2: v.x, z2: v.z }); } // something runs past behind you, through everything in its way
  charge(tg, L, min = 26, prey = 0) { const s = this.s, it = s.it, n = this.deg(), o = this.tail.far(it, tg, L, min); it.x = o.x; it.z = o.z; it.w = 0; it.tg = tg.id; this.hid = {}; this.prey = prey; this.a = Math.atan2(tg.x - o.x, tg.z - o.z); // everything goes quiet, something breaks far off, and then it comes
    this.need = prey > 3 ? 99 : this.T.hide[n] + this.bold * .5 + Math.max(0, prey - 1) * .7; this.real = s.phase >= 1 && (!!prey || this.spared || this.h[tg.id] > .35); this.due = 0; this.to('rush', Math.max(4.6, this.T.warn[n] - this.bold * .6 - Math.max(0, prey - 1) * .7)); this.emit('rush', { tg: tg.id, x: o.x, z: o.z, t: this.timer, ids: L.filter(p => p === tg || D(p, tg) < this.T.near).map(p => p.id) }); }
  loom(tg) { const r = this.r, it = this.s.it; it.w = 0; this.nq = 0; this.to('near', r.r(3.4, 5.4)); if (r() < .6 || !this.s.phase) this.emit('breath', { tg: tg.id }); else { const q = this.behind(tg, 3, .8); this.emit('voice', { who: this.voice(this.P, tg), x: q.x, z: q.z, n: r() * 1e6 | 0, tg: tg.id }); } } // it is right there
  behind(p, d, spread = .5) { const a = p.yaw + this.r.r(-spread, spread); return this.lay.free(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, .4); } // yaw 0 looks down -z, so +z is behind
  move(it, g, v, dt, ghost) { const d = D(it, g); if (d < .05) return d; const k = Math.min(1, v * dt / d), x = it.x, z = it.z, sx = (g.x - x) * k, sz = (g.z - z) * k; it.x += sx; it.z += sz; if (ghost) return d; this.lay.push(it, .25); if (Math.hypot(it.x - x, it.z - z) < Math.hypot(sx, sz) * .3) { it.x = x - sz; it.z = z + sx; this.lay.push(it, .25); } return d; } // a trunk dead ahead: go round it
  scatter(L, far) { return this.race.scatter(L, far === true); }
  fog(o) { return this.race.start(o); } // the fog that scatters everybody
  trace(i, id, P) {
    const s = this.s; if (i !== s.phase || i > 4 || s.over) return; const p = P.get(id); if (p && D(p, this.lay.traces[i]) > 5) return; s.phase = i + 1; this.emit('trace', { i, id });
    if (i === 1 || i === 3) this.race.due = s.t + this.r.r(26, 42); if (i === 0) this.due = s.t + this.r.r(16, 34); if (i === 1) s.phantom = null, this.phT = s.t + 60;
    if (s.it.m === 'calm') this.timer = Math.min(this.timer, this.r.r(9, 18)); this.ev = Math.max(this.ev, 6); // finding something does not scare it off
  }
  found(p, P) { const s = this.s; s.it.tg = p.id; const b = this.outside(p, this.live(P)); s.it.x = b.x; s.it.z = b.z; s.it.w = 0; this.tail.start(s.it, p); this.menace = 0; this.to('follow', this.r.r(24, 38)); this.ev = 9; this.look = 0; }
  outside(p, L) { const a = Math.atan2(p.x - this.lay.BASE.x, p.z - this.lay.BASE.z); let b, bs = -1e9; for (const o of [0, .5, -.5, 1, -1]) { const q = this.lay.free(p.x + Math.sin(a + o) * 15, p.z + Math.cos(a + o) * 15, .4), s = Math.min(...L.map(l => D(l, q))) - Math.abs(o) * 2; if (s > bs) { bs = s; b = q; } } return b; } // on the far side of them, so the way home leads away from it
  revive(id, by, P) { const s = this.s, l = s.taken[id], p = P.get(by); if (!l || (p && D(p, l) > 4)) return; delete s.taken[id]; this.safe[id] = s.t + 20; this.h[id] = 0; this.emit('back', { id, x: l.x, z: l.z }); }
  blink(id) { const l = this.s.taken[id]; if (l && !(this.s.t < l.b)) { l.b = this.s.t + 5; this.emit('blink', { id, x: l.x, z: l.z }); } } // the one thing you can still do
  take(p, L = []) { // gone, and the light lies somewhere further in. The others have to go and get it
    const s = this.s, it = s.it, R = L.filter(q => q !== p); let q = p; if (R.length) { let bs = -1e9; for (let i = 0; i < 30; i++) { const a = this.r() * 6.283, d = this.r.r(20, 30) + this.bold * 14, c = this.lay.free(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, .5), e = (this.lay.streamD && this.lay.streamD(c.x, c.z) * this.lay.streamD(p.x, p.z) < 25 ? -200 : 0) + Math.min(D(c, p), 38) + Math.min(30, ...R.map(o => D(o, c))) * .3 + this.r() * 6; if (e > bs) { bs = e; q = c; } } }
    s.taken[p.id] = { x: q.x, z: q.z, yaw: p.yaw, t: s.t }; this.h[p.id] = s.heat[p.id] = 0; this.lv[p.id] = 0; this.emit('taken', { id: p.id, x: p.x, z: p.z, x2: q.x, z2: q.z }); if (s.kid.by === p.id) s.kid.by = null; this.look = 0; this.close *= .5; this.bold = Math.min(1, this.bold + .2); this.calm(1.1); this.rest = s.t + this.r.r(...this.T.again) * (1.4 - this.bold); for (const o of R) this.safe[o.id] = Math.max(this.safe[o.id] || 0, s.t + 9); // every one it takes makes it bolder. Being quiet for a while calms it down
  }
  leave(id) { delete this.s.taken[id]; if (this.s.kid.by === id) this.s.kid.by = null; this.race.leave(id); this.beat.leave(id); if (this.s.it.tg === id) this.calm(.5); }
  voice(P, tg) { // whose voice it uses. Never the listener's own friend standing next to them; the kid until it has learned better
    const o = [...P.values()].filter(p => p.id !== tg.id && (this.s.taken[p.id] || D(p, tg) > 11)); if (P.size === 1 && this.s.phase >= 3 && this.r() < .5) return tg.id; return this.s.phase >= 1 && o.length && this.r() < .62 ? this.r.pick(o).id : 'kid';
  }
  // Someone calls his name, or blows the whistle. If they then stand still he answers: three knocks from where the next thing lies, later from himself. Knocks never lie. Voices do.
  call(id, P, w) {
    const s = this.s, it = s.it, p = P.get(id); if (!p || s.over || s.taken[id]) return; if (w) this.emit('whistle', { id, x: p.x, z: p.z }); this.noise(id, w ? this.T.whistle : this.T.shout); if (w && s.hb === 'whistle' && s.phase < 2 && this.clue.n < 3 && s.t > this.clue.t) { this.clue.n++; this.clue.t = s.t + 12; const q = this.around(p, 30, 40); (this.later ??= []).push([s.t + this.r.r(2.4, 3.6), 'whistle', { id: 0, x: q.x, z: q.z }]); } // somebody out there has one too
     if (s.split) this.race.lure.heard(id); if (it.m === 'rush') this.hid[id] = -9; if (this.last === id) this.last = null; // the price of being heard
    if (s.kid.found) this.ev = Math.min(this.ev, 2.5); else if (!s.split || s.split.solo) (this.asks ??= {})[id] = { t: 0, still: 0, at: s.t }; // in the race the others answer, not him
  }
  tread(id, P, run) { const p = P.get(id); if (!p || this.s.taken[id] || this.s.t < (this.trod?.[id] || 0)) return; (this.trod ??= {})[id] = this.s.t + .5; this.noise(id, this.T.tread[run ? 1 : 0]); this.emit('tread', { id, x: p.x, z: p.z, run: run ? 1 : 0 }); }
  answer(dt, P) {
    const s = this.s, r = this.r, g = s.phase < 5 ? this.lay.traces[s.phase] : s.kid; if (s.kid.found) { this.asks = this.reply = null; return; } if (s.it.m === 'rush') return;
    if (this.reply) { if ((this.reply -= dt) <= 0) { this.reply = null; this.ansAt = s.t; this.told = true; this.knock = Math.max(this.knock, 9); this.emit('answer', { x: g.x, z: g.z }); } return; }
    for (const id in this.asks) { const a = this.asks[id], p = P.get(id); a.t += dt; a.still = p && p.speed < .3 ? a.still + dt : 0; if (!p || s.taken[id] || a.t > 14) delete this.asks[id]; }
    for (const id in this.asks || {}) { const a = this.asks[id], p = P.get(id); if (a.still < 1.5 || a.t < 2.2 || s.t < (this.ansAt ?? -9) + 8) continue;
      const pal = Object.keys(this.asks).filter(i => i !== id && Math.abs(this.asks[i].at - a.at) < 3 && D(P.get(i), p) > 12); if (pal.length && a.t < 9) { if (![id, ...pal].every(i => this.asks[i].still > 3)) continue; this.asks = null; this.ansAt = s.t; this.told = true; this.knock = Math.max(this.knock, 12); this.emit('answer', { x: g.x, z: g.z, all: 1 }); if ((this.all = (this.all || 0) + 1) % 4 === 0) (this.later ??= []).push([s.t + 6, 'near', { k: 'snap', ...this.around(p, 9, 13) }]); return; } // called together, from different places, and then nobody moved: he knocks longer and louder, and nothing gets in between
      this.asks = null; this.reply = .01; if (this.told && s.phase && !s.split && r() < .25 + s.phase * .07) { const a = Math.atan2(g.x - p.x, g.z - p.z) + (r() < .5 ? -1 : 1) * r.r(1.5, 2.7), d = r.r(12, 17), q = this.lay.free(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, .4); this.emit('voice', { who: s.phase > 2 ? this.voice(P, p) : 'kid', x: q.x, z: q.z, n: r.pick([0, 1, 2, 4, 8]), tg: id, lure: 1 }); this.reply = r.r(3.6, 4.8); } break; } // something else gets there first, from the wrong side
  }
  stay(dt, L) { for (const p of L) { const a = this.spot[p.id]; if (!a || D(p, a) > this.T.spot) this.spot[p.id] = { x: p.x, z: p.z, t: 0 }; else a.t += dt; } } // how long each of them has been in one place
  tick(dt, P) {
    const s = this.s, it = s.it, r = this.r, T = this.T; if (s.over) return; s.t += dt; this.mt = (this.mt || 0) + dt; this.P = P; const L = this.live(P); if (!P.size) return void this.home.before(dt, P); this.tail.see(P, dt); this.listen(dt, P); this.lull = it.w ? Math.min(this.lull, 3) : this.lull + dt; if (this.home.before?.(dt, P)) return;
    if (!L.length) { this.wipeT += dt; if (this.wipeT > 9) { this.wipeT = 0; s.wipes++; if (s.wipes >= 3) { s.over = 'lost'; this.emit('end', { how: 'lost' }); return; } this.race.stop(); const at = this.scatter([...P.values()]); s.taken = {}; if (s.kid.found && !s.kid.by && !this.home.woke?.(at)) { const k = Object.values(at)[0]; s.kid.x = k[0]; s.kid.z = k[1]; } this.emit('wake', { at, n: s.wipes }); this.spot = {}; this.calm(1.2); this.rest = s.t + 25; } return; } this.wipeT = 0; this.stay(dt, L); this.answer(dt, P); this.clues(L); this.beat.tick(dt, P, L); if (this.later?.length) this.later = this.later.filter(([t, k, d]) => s.t < t || void this.emit(k, d));
    if (this.phT && s.t > this.phT && it.m === 'calm') { // one more light than was sent in
      const p = r.pick(L), a = p.yaw + r.r(-.5, .5); s.phantom = { x: p.x - Math.sin(a) * 21, z: p.z - Math.cos(a) * 21, t: s.t }; this.phT = s.phase < 4 ? s.t + r.r(110, 170) : 0; }
    if (s.phantom && (s.t - s.phantom.t > 26 || L.some(p => D(p, s.phantom) < 11.5))) s.phantom = null;
    if (s.phase >= 5 && !s.kid.found) { this.knock -= dt; if (this.knock < 0) { this.knock = r.r(7.5, 10.5); this.emit('knock', { x: s.kid.x, z: s.kid.z }); } }
    if (s.kid.found && this.home.tick(dt, P, L)) return;
    if (this.race.lure.tick(dt, P, L) || this.race.tick(dt, P, L) || this.note.tick(dt, L)) return; this.ears(L); if (Math.max(...L.map(p => this.h[p.id])) < .35) this.bold = Math.max(0, this.bold - dt / 240);
    const tg = P.get(it.tg), prey = this.race.prey.length; if (it.m !== 'calm' && (!tg || s.taken[tg.id])) { this.calm(.4); return; }
    const wait = tg ? this.tail.still(tg.id) : 0, go = it.m === 'calm' || it.m === 'rush' || wait < .4; if (go) { this.ev -= dt; this.timer -= dt; } // while they stand still nothing closes in, and nothing runs out either
    if (!prey && ['calm', 'approach', 'shadow', 'follow'].includes(it.m)) {
      const moving = L.filter(p => this.tail.still(p.id) < 1), hot = s.t > this.rest && s.t > 20 && L.filter(p => this.h[p.id] >= T.ask[2] && !(s.t < this.safe[p.id])).sort((a, b) => this.h[b.id] - this.h[a.id])[0]; if (hot) return this.charge(hot, L); // loud enough: no more following, it just comes. Next to others or not
      if (s.t > 45) { const p = L.reduce((a, p) => this.spot[p.id].t > (a ? this.spot[a.id].t : T.root) && this.tail.still(p.id) > 4 && !(s.t < this.safe[p.id]) ? p : a, null); if (p) { it.tg = p.id; it.w = 0; this.rad = 24; this.ang = r() * 6.283; this.dir = r() < .5 ? 1 : -1; this.told2 = 0; this.ev = 0; this.to('circle', 1e9); return; } }
      if (this.scare && s.t > this.scare && moving.length) { this.scare = 0; this.cross(r.pick(moving), r.r(5.5, 7)); return; }
      if (this.lull > this.lullMax) { this.lullMax = r.r(...T.lull); const p = r.pick(moving.length ? moving : L), k = r(); if (!moving.length || s.t < 25) this.far(p, 26, 38); else if (k < .5) this.bush(p); else if (k < .7 && s.t > 90) this.cross(p, r.r(8, 11)); else { const q = this.around(p, 11, 18, 1); this.emit('near', { k: 'snap', x: q.x, z: q.z }); } }
      if (this.due && s.t > this.due && it.m === 'shadow') { this.due = 0; this.menace = 1; }
    }
    if (it.m === 'calm') {
      if (prey) return; if (this.ev < 0) { this.ev = r.r(9, 24); if (s.t > 8) this.far(r.pick(L), 25, 40); } const loud = Math.max(...L.map(p => this.h[p.id])); this.timer -= dt * 3 * Math.max(0, loud - .3);
      const M = this.timer < 0 ? L.filter(p => this.tail.ready(p.id) && !(s.t < this.safe[p.id])) : []; if (M.length) { const rear = T.last && this.rear(M), w = M.map(p => (p === rear ? 30 : p.id === this.want ? 9 : .5 + this.h[p.id] * 4 + (this.alone(p, L) > 12 ? .9 : 0) + (s.kid.by === p.id && s.act === 2 ? 1.6 : 0)) * (p.id === this.last && M.length > 1 ? .45 : 1)); let k = r() * w.reduce((a, b) => a + b), i = 0; while ((k -= w[i]) > 0 && i < M.length - 1) i++; const p = M[i]; this.want = null; if (this.tail.drop(it, p, L, this.gap() + 5)) { this.last = p.id; it.tg = p.id; this.to('approach', 14); this.ev = r.r(3, 7); } else this.timer = 3; }
    } else if (it.m === 'approach' || it.m === 'shadow' || it.m === 'follow') {
      const act2 = s.act === 2, h = this.h[tg.id], al = this.alone(tg, L), run = tg.speed > 2.4, slow = tg.crouch || tg.speed < 1.1, out = this.tail.follow(it, tg, L, this.gap(), this.look > 0 ? 0 : it.m === 'approach' ? 1.3 : run || h > .5 ? 1.15 : slow ? 1 : 1.08, dt); if (out) { this.calm(.35); if (out === 'gone') this.menace = .3; return; }
      if (go) this.close = clamp(this.close + dt * ((run ? .03 : 0) + Math.max(0, h - .25) * .05 - (slow ? .01 : .002))); else if (wait > 14 && L.some(p => this.tail.still(p.id) < 1)) { this.calm(.4); return; }
      if (go && this.ev < 0) { this.ev = r.r(5, 11) * (act2 ? .8 : 1); const k = r(); if (s.phase >= 1 && k < (act2 ? .42 : .24)) this.emit('voice', { who: this.voice(P, tg), x: it.x, z: it.z, n: r() * 1e6 | 0, tg: tg.id }); else if (k < .5) this.emit('near', { k: r() < .5 ? 'snap' : 'brush', x: it.x, z: it.z }); else if (k < .9 || this.scare) this.bush(tg, 8, 15); else this.cross(tg, r.r(7, 10)); }
      if (it.m === 'approach') { if (this.timer < 0 || (go && D(it, tg) < this.gap() + 4)) { this.to(act2 ? 'follow' : 'shadow', r.r(...T.shadow)); this.ev = Math.min(this.ev, r.r(3, 7)); } return; }
      if (go) this.menace = clamp(this.menace + dt * (.006 + h * .11 + (al > 12 ? .01 : 0) + s.phase * .002 + (act2 ? .012 : 0) - (slow ? .025 : 0)), 0, 1.2);
      if (go && (this.menace >= 1 || (this.timer < 0 && r() < .16 + h * 1.2 + s.phase * .04))) return this.loom(tg); if (this.timer < 0) { if (act2) this.timer = r.r(...T.shadow); else { this.emit('leave', { tg: tg.id, x: it.x, z: it.z, a: Math.atan2(it.x - tg.x, it.z - tg.z) }); this.calm(.8); } return; }
      if (act2) { // walking him out: do not shine your light at what comes behind you
        const a = Math.atan2(tg.x - it.x, tg.z - it.z), d = D(it, tg); if (tg.lamp && Math.cos(a - tg.yaw) > .76 && d < 13 && this.mt > 5) { this.look += dt; if (this.look > .5 && !this.warned) { this.warned = true; this.emit('hushnow', { tg: tg.id }); } if (this.look > 2.4) { this.look = 0; this.warned = false; this.noise(tg.id, .4); this.charge(tg, L, 20); } } else { this.look = Math.max(0, this.look - dt * 1.5); if (!this.look) this.warned = false; }
      }
    } else if (it.m === 'near') { // it is right there, and it is listening. Freeze and it may lose you. Anything else and it comes
      const h = this.h[tg.id]; it.w = 0; this.timer -= go ? 0 : dt; this.nq = tg.speed < .3 && tg.loud < .3 && (tg.crouch || !tg.lamp) ? this.nq + dt : 0; if (tg.speed > 2.4 || h >= T.ask[2]) return this.charge(tg, L, 24); if (this.nq > 2.6 && h < .5) { this.emit('leave', { tg: tg.id, x: it.x, z: it.z, a: Math.atan2(it.x - tg.x, it.z - tg.z) }); this.spared ||= s.phase > 0; this.calm(1.1); return; } if (this.timer < 0) this.charge(tg, L);
    } else if (it.m === 'circle') { // you have stood here too long. It does not walk up to you, it goes round, and the rounds get smaller. Creep away and it loses the place
      const a = this.spot[tg.id], h = this.h[tg.id]; if (a.t < 1) { if (h > .55 && s.t > this.rest) this.charge(tg, L); else this.calm(.5); return; }
      this.rad = Math.max(6, this.rad - dt * (.4 + s.phase * .03)); this.ang += this.dir * dt * 2.2 / this.rad; it.w = 0; it.x = tg.x + Math.sin(this.ang) * this.rad; it.z = tg.z + Math.cos(this.ang) * this.rad; const lim = this.lay.R - 1, l = Math.hypot(it.x, it.z); if (l > lim) { it.x *= lim / l; it.z *= lim / l; }
      if ((this.ev -= dt) < 0) { this.ev = r.r(1.6, 3.6); this.emit('bush', { x: it.x, z: it.z, k: this.rad < 12 ? 1.2 : .9 }); if (r() < .22) this.dir *= -1; } if (this.rad < 17 && !this.told2) { this.told2 = 1; this.emit('rooted', { tg: tg.id }); }
      if (this.rad <= 6) { if (this.told2 < 2) { this.told2 = 2; this.root = 6; this.emit('breath', { tg: tg.id }); } else if ((this.root -= dt) < 0) { if (s.phase >= 1) this.take(tg, L); else { this.cross(tg, 3.5); a.t = 0; this.calm(.6); } } }
    } else if (it.m === 'rush') {
      for (const p of L) this.hid[p.id] = !p.lamp && p.speed < .3 && p.loud < .3 ? (this.hid[p.id] || 0) + dt * (p.crouch ? 1.5 : 1) : Math.min(0, this.hid[p.id] || 0); if (tg.speed > 2.4) this.timer -= dt * .5; // running only brings it sooner
      if (this.mt > 1.7) { it.w = 1; this.move(it, tg, clamp((D(it, tg) - .8) / Math.max(.2, this.timer - .2), 3, 11), dt, true); }
      if (this.timer < 0) { const open = p => (this.hid[p.id] || 0) < this.need, v = open(tg) ? tg : L.filter(p => p !== tg && D(p, tg) < T.near && open(p) && !(s.t < this.safe[p.id]) && (this.h[p.id] > .22 || s.phase > 1)).sort((a, b) => this.h[b.id] - this.h[a.id])[0]; // whoever is not hiding will do
        if (v && this.real) this.take(v, L); else { this.emit('pass', { tg: tg.id, hid: v !== tg, x: it.x, z: it.z, a: this.a }); this.close *= .6; if (v) this.spared = true; for (const p of L) if (!open(p)) this.h[p.id] *= .4; this.calm(v ? .7 : 1); this.rest = s.t + r.r(...T.again) * (1 - this.bold * .4); } if (prey) this.race.next = s.t + r.r(5, 8); }
    }
  }
}
