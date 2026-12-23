// The fog that scatters everybody, and the race to find each other again. Runs on the host next to the director (sim.js) and shares its state (sim.s).
// Nobody sees a clock. They hear it coming nearer (hunt.js), and whoever is still alone when it arrives is the one it wants.
import { clamp } from './util.js'; import { Lure } from './lure.js';
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const FOG = { apart: [55, 80], met: 7.5, time: [90, 120], solo: [75, 110], blind: 12, land: 8, tape: 3.6 }; // metres between people, close enough to count as found, seconds. blind: until they can see again, land: when they are moved
export class Race {
  constructor(sim) { this.sim = sim; this.stage = 0; this.t = 0; this.due = 0; this.prey = []; this.tries = {}; this.next = 0; this.lure = new Lure(sim); }
  get on() { return this.stage > 1 || !!this.sim.s.split || this.prey.length > 0; } // nothing else hunts meanwhile
  get alone() { return !!this.sim.s.split?.solo; }
  start({ far = true } = {}) { if (this.stage || this.sim.s.split || this.prey.length || this.sim.s.over) return false; this.due = 0; this.stage = 1; this.t = 0; this.far = far; return true; }
  leave(id) { const s = this.sim.s; if (s.split) s.split.ids = s.split.ids.filter(i => i !== id); this.prey = this.prey.filter(i => i !== id); }
  stop() { this.lure.clear(); this.stage = 0; this.due = 0; this.prey = []; this.sim.s.split = null; }
  tapeD(p) { let d = 99; for (const q of this.sim.lay.tape || []) d = Math.min(d, D(p, q)); return d; }
  scatter(L, far) { // far: a long walk from the nearest friend, or alone, from the tape. Not far: they wake up, spread out a little
    const m = this.sim, { lay, r, s } = m, B = lay.BASE, out = {}, used = [], [lo, hi] = FOG.apart, max = lay.R - 9, leg = lay.legs[Math.min(s.phase, 4)], side = p => lay.streamD ? Math.sign(lay.streamD(p.x, p.z)) : 0, mid = { x: L.reduce((a, p) => a + p.x, 0) / L.length, z: L.reduce((a, p) => a + p.z, 0) / L.length }, bank = L.reduce((a, p) => a + side(p), 0) || side(L[0]); // all on the same side of the water, or they could never meet
    for (const p of L) { let q = null, best = 1e9; for (let i = 0; i < (far ? 260 : 60); i++) { let c; if (far) { const a = r() * 6.283, d = 110 * Math.sqrt(r()); c = lay.free(mid.x + Math.sin(a) * d, mid.z + Math.cos(a) * d, .6); } else { const [a, b] = r() < .5 ? leg : leg.slice(1), k = r(), an = r() * 6.283, d = r.r(7, 15); c = lay.free(a.x + (b.x - a.x) * k + Math.cos(an) * d, a.z + (b.z - a.z) * k + Math.sin(an) * d, .6); }
        const n = used.reduce((d, u) => Math.min(d, D(u, c)), 999); let bad = r() * 4 + (side(c) * bank < 0 ? 500 : 0) + (lay.streamD && Math.abs(lay.streamD(c.x, c.z)) < 5 ? 60 : 0) + Math.max(0, Math.hypot(c.x, c.z) - max) * 3 + Math.max(0, (far ? 24 : 8) - D(p, c)) * 2 + Math.max(0, 26 - D(c, B)) * 2; if (!far) bad += used.length ? Math.max(0, 14 - n) * 2 : 0; else if (L.length > 1) bad += used.length ? Math.max(0, lo - n) * 4 + Math.max(0, n - hi) * 1.5 : Math.max(0, D(c, mid) - 60); else { const t = this.tapeD(c); bad += Math.max(0, 38 - t) * 2 + Math.max(0, t - 58) * 2; }
        if (bad < best) { best = bad; q = c; } } used.push(q); out[p.id] = [+q.x.toFixed(2), +q.z.toFixed(2), +(r() * 6.283).toFixed(2)]; } return out;
  }
  safe(p) { // on your own there is nobody to find. Then it is the tape, the last thing he dropped, or the light of someone who is gone
    const m = this.sim, { lay, s } = m, own = m.home.safe?.(p); if (own !== undefined && own !== null) return own; if (this.tapeD(p) < FOG.tape || D(p, lay.BASE) < 12) return true; for (const i of [s.phase - 1, s.phase]) if (lay.traces[i] && D(p, lay.traces[i]) < 5) return true; return Object.values(s.taken).some(t => D(t, p) < 5);
  }
  tick(dt, P, L) { // true while the ordinary hunt has to wait
    const m = this.sim, s = m.s, it = s.it, n = s.act === 2 ? 2 : s.phase > 2 ? 1 : 0; if (this.due && s.t > this.due) this.start();
    if (this.stage === 1) { this.t += dt; if (['rush', 'near'].includes(it.m) || (m.base?.busy() && this.t < 25)) return false; let lead = 9; try { lead = m.base?.lead(n) ?? 9; } catch { } this.stage = 2; this.t = clamp(lead, 4, 14); m.emit('fog', { n }); m.calm(); return true; } // Base sees it first and says so
    if (this.stage === 2) { if ((this.t -= dt) < 0) { this.at = this.scatter(L, this.far); this.stage = 3; this.t = FOG.blind; m.calm(); m.emit('white', { at: this.at, n, far: this.far ? 1 : 0 }); } return true; }
    if (this.stage === 3) { const was = this.t; this.t -= dt; const land = FOG.blind - FOG.land; if (was > land && this.t <= land) { const k = s.kid.by && this.at[s.kid.by]; if (k) { s.kid.x = k[0]; s.kid.z = k[1]; } m.home.scattered?.(this.at); } if (this.t < 0) { this.stage = 0; if (this.far) this.begin(L); else m.calm(.5); } return true; }
    if (s.split) { const sp = s.split, lone = L.length === 1; sp.solo = lone; sp.ids = sp.ids.filter(i => L.some(p => p.id === i)); if (!sp.ids.length) { this.end(); return true; }
      const loud = sp.ids.reduce((a, i) => a + (m.h[i] || 0), 0) / sp.ids.length; sp.t = Math.max(0, +(sp.t - dt * (1 + .5 * clamp((loud - .35) / .5))).toFixed(2)); // all that noise shows it the way
      const met = this.met(sp.ids, L, lone); if (met.length) { sp.ids = sp.ids.filter(i => !met.includes(i)); m.emit('met', { ids: met, solo: lone, left: sp.ids.length }); if (!sp.ids.length) { this.end(); return true; } }
      if (sp.t <= 0) { this.prey = sp.ids; this.tries = {}; this.next = s.t + 1.5; s.split = null; m.calm(); m.emit('late', { ids: this.prey, solo: lone }); } return true; }
    if (this.prey.length) { const lone = L.length === 1; this.prey = this.prey.filter(i => L.some(p => p.id === i)); const met = this.met(this.prey, L, lone); if (met.length && !(it.m === 'rush' && m.timer < 1.2)) { this.prey = this.prey.filter(i => !met.includes(i)); m.emit('met', { ids: met, solo: lone, left: this.prey.length }); }
      if (!this.prey.length) { if (it.m !== 'rush') m.calm(.8); return it.m !== 'rush'; } if (it.m === 'rush') return false; if (s.t > this.next) { const p = L.find(p => p.id === this.prey[0]), k = this.tries[p.id] = (this.tries[p.id] || 0) + 1; m.charge(p, L, 24, k); return false; } return true; }
    return false;
  }
  met(ids, L, lone) { const out = new Set(); for (const i of ids) { const p = L.find(q => q.id === i); if (lone ? this.safe(p) : L.some(q => q !== p && D(p, q) < FOG.met)) { out.add(i); if (!lone) for (const q of L) if (D(p, q) < FOG.met && ids.includes(q.id)) out.add(q.id); } } return [...out]; }
  begin(L) { const m = this.sim, s = m.s; if (!L.length) return; const solo = L.length === 1, d = solo ? this.tapeD(L[0]) : Math.max(...L.map(p => Math.min(...L.filter(q => q !== p).map(q => D(p, q))))), [a, b] = solo ? FOG.solo : FOG.time, t = Math.round(clamp(50 + d * .85, a, b)); s.split = { t, of: t, ids: L.map(p => p.id), solo }; this.lure.race(); m.emit('split', { t, solo }); }
  end() { this.sim.s.split = null; this.sim.calm(.7); }
}
