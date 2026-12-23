// The way there and back is a row of places where something may happen (lay.spots). Here: whether it may happen now. Runs on the host, next to the director (sim.js).
// Three parts put things there, each in a file of its own: animals, what lies and hangs along the path, and what you have to get past.
import { Host as Beasts } from './beasts.js'; import { Host as Scenes } from './scenes.js'; import { Host as Trials } from './trials.js';
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const BEAT = { // seconds
  gap: [14, 34], big: [50, 100], // from one thing to the next, and from one big one to the next
  rest: 10,                      // after a big one it leaves you alone for this long, so that the two never blur
  jump: 180, jumps: 3,           // real jumps: at least this far apart, and never more than this many in a night
  still: [60, 90], from: 270,    // once a night nothing at all happens for this long, some time after this point in the search
};
export class Beat {
  constructor(sim) { this.sim = sim; this.b = Object.assign(sim.s.beat ??= {}, { next: 0, big: 0, used: {}, jump: 0, jumps: 0, still: 0, warn: 0, ...sim.s.beat }); this.beasts = new Beasts(this); this.scenes = new Scenes(this); this.trials = new Trials(this); this.parts = [this.beasts, this.scenes, this.trials]; }
  get s() { return this.sim.s; } get lay() { return this.sim.lay; } get r() { return this.sim.r; }
  /** May something start now? size 2: a big one, a task or a slow scare. size 3: a jump, something that bursts out. Never while it hunts, never in the race, never on top of one another or of Base. */
  free(size = 1) { const s = this.s, b = this.b; return !(s.over || s.split || this.sim.race.prey.length || /rush|near|circle|chase/.test(s.it.m) || s.t < b.next || (size > 1 && s.t < b.big) || (size > 2 && (s.t < b.jump || b.jumps >= BEAT.jumps)) || this.sim.base?.busy?.()); }
  /** It has started. hold: how many seconds it goes on. */
  mark(size = 1, hold = 0) { const s = this.s, b = this.b, r = this.r, t = s.t + hold; b.next = t + r.r(...BEAT.gap); if (size > 1) { b.big = t + r.r(...BEAT.big); this.sim.rest = Math.max(this.sim.rest, t + BEAT.rest); }
    if (size > 2) { b.jump = t + BEAT.jump; b.jumps++; }
    if (!b.still && s.act === 1 && s.t > BEAT.from) { b.still = 1; b.next = Math.max(b.next, t + r.r(...BEAT.still)); b.big = Math.max(b.big, b.next); } }
  /** Ask this once per warning (the twig, the dip in the forest), before the thing it warns about. False: let it come to nothing this time. Every third or fourth does. */
  real() { const b = this.b; if (++b.warn < 3 + (this.r() < .5)) return true; b.warn = 0; return false; }
  /** Places of mine that are still unused, in this half of the night. */
  spots(use) { return this.lay.spots.filter(p => p.use === use && p.act === this.s.act && !this.b.used[p.i]); }
  spend(p) { this.b.used[p.i] = Math.round(this.s.t) || 1; }
  /** Who is closest to it, and how far away. L: everybody who can still walk. */
  who(p, L) { let b = null, d = 1e9; for (const q of L) { const e = D(p, q); if (e < d) { d = e; b = q; } } return [b, d]; }
  emit(k, d) { this.sim.emit(k, d); }
  noise(id, v) { this.sim.noise(id, v); }
  ask(k, d, id, P) { return this.parts.some(p => p.ask?.(k, d, id, P)); } // what a player asks for. True when it was one of ours
  hear(k, d) { for (const p of this.parts) p.hear?.(k, d); }               // everything the director sends out, so that a part can break off when it comes
  leave(id) { for (const p of this.parts) p.leave?.(id); }
  tick(dt, P, L) { for (const p of this.parts) p.tick?.(dt, P, L); }
}
