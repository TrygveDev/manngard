// Iver's drawing on the ground, on the way everyone walks. It teaches the one thing that saves you, so nothing dangerous comes before somebody has had the chance to look at it.
// Where it lies (layout.js) and what waits for it (sim.js, on the host, in this.s so that it survives a change of host). No three.js in here, the tests run without a browser.
import { rng, lerp, clamp } from './util.js';
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const NOTE = { // seconds and metres
  at: [18, 25], tree: 1.35,                   // how far from the barrier it lies, and from the next taped tree
  most: [80, 90], past: 8,                    // nobody has looked: it starts anyway after this long, or when somebody is this much further in than the drawing
  follow: [8, 15], scare: [25, 45], missed: [[3, 8], [14, 28]],           // from the moment it is read until something starts to follow, and until the first thing nobody can miss. missed: the same when nobody looked at it, they have waited long enough
  sound: [9, 16],                             // until then only this: something far off, this often
};
const WIDE = { fern: .48, shrub: .85, grass: .2, branch: .62, bark: .28, pebble: .55, sapling: .5 }, wide = o => (WIDE[o.type.match(/^[a-z]+/)[0]] || .3) * o.s; // how much ground the small things cover
/** On the line between two taped trees, just before the second, facing whoever comes. Everything small that lies on it, or in front of it, goes. */
export function placeNote({ seed, BASE, tape, notice, near, push, bare, trunksBetween }, drop) {
  const r = rng(seed ^ 0x2d0e), L = tape.filter(t => t.leg === 0); let best = null, bs = 1e9;
  L.forEach((b, i) => { const a = i ? L[i - 1] : notice, l = D(a, b), ux = (b.x - a.x) / l, uz = (b.z - a.z) / l;
    for (let k = NOTE.tree; k < Math.min(3.4, l - 1.4); k += .15) for (const o of [0, .25, -.25, .5, -.5]) {
      const x = b.x - ux * k - uz * o, z = b.z - uz * k + ux * o, q = push({ x, z }, .42), d = D({ x, z }, BASE); if (D(q, { x, z }) > .01) continue;
      const e = .22, h = bare(x, z), tilt = Math.hypot(bare(x + e, z) - bare(x - e, z), bare(x, z + e) - bare(x, z - e)) / (2 * e), bump = Math.abs(bare(x + e, z) + bare(x - e, z) + bare(x, z + e) + bare(x, z - e) - 4 * h);
      let s = Math.max(0, NOTE.at[0] - d, d - NOTE.at[1]) * 3 + Math.abs(o) * 1.4 + (k - NOTE.tree) * .8 + Math.max(0, 4.5 - l + k) + Math.max(0, tilt - .15) * 6 + bump * 12 + trunksBetween(a, { x, z }) * 5;
      near(x, z, 6, t => { if (!t.big || t === b.tree || t === a.tree || t === a) return; const y = t.type[0] === 'y', c = D(t, { x, z }), v = clamp((t.x - x) * -ux + (t.z - z) * -uz, 0, 5), side = Math.hypot(t.x - x + ux * v, t.z - z + uz * v); if (y && c < 1.75 * t.s + .2) s += 8; else if (c < 1.05) s += 3; if (v > .3 && side < (y ? 1.3 * t.s : /log|rock|stump/.test(t.type) ? .8 : .35)) s += 3; }); // no young spruce over it, no log in front of it
      if (s < bs) { bs = s; best = { x, z, ux, uz }; }
    } });
  if (!best) return null; const n = { x: best.x, z: best.z, a: Math.atan2(-best.ux, -best.uz) + r.r(-.22, .22) }; sweep(n, near, drop, best); return n;
}
export function sweep(p, near, drop, u) { // u: which way people come walking. Nothing tall may stand in front of it there
  const gone = []; near(p.x, p.z, 5, o => { if (o.big) return; const dx = o.x - p.x, dz = o.z - p.z, w = wide(o); let hit = Math.hypot(dx, dz) < w * .9 + .27; if (u && !hit && /fern|shrub|sapling|grass/.test(o.type)) { const v = -dx * u.ux - dz * u.uz; hit = v > 0 && v < (/grass/.test(o.type) ? 1.3 : 4) && Math.abs(dx * u.uz - dz * u.ux) < w * .7 + .2; } if (hit) gone.push(o); }); gone.forEach(drop);
}
export class Note {
  constructor(sim) { const s = sim.s, n = s.note ??= { on: s.t > 5 ? 1 : 0, go: 0, scare: 0 }; this.m = sim; this.most = sim.r.r(...NOTE.most); if (n.on && s.t < n.scare) { sim.scare = n.scare; sim.timer = Math.max(2, n.go - s.t); } } // the host left between the drawing and the first scare
  read(id, P) { const m = this.m, s = m.s, p = P.get(id), q = m.lay.note; if (!p || !q || s.over || s.taken[id] || D(p, q) > 4) return; m.emit('note', { id }); if (!s.note.on) this.open([NOTE.follow, NOTE.scare]); }
  open(k = NOTE.missed) { const m = this.m, s = m.s, n = s.note, r = m.r; n.on = +Math.max(.1, s.t).toFixed(1); n.go = +(s.t + r.r(...k[0])).toFixed(1); n.scare = +(s.t + r.r(...k[1])).toFixed(1); m.timer = n.go - s.t; m.scare = n.scare; m.lull = 0; m.ev = r.r(4, 7); m.rest = Math.max(m.rest, n.go); for (const id in m.h) m.h[id] = Math.min(m.h[id], .5); } // whatever noise they made before they knew does not count
  tick(dt, L) { // true while everything that hunts has to wait
    const m = this.m, s = m.s, q = m.lay.note, B = m.lay.BASE; if (s.note.on) return false; if (!q || s.phase || s.t > this.most || L.some(p => D(p, B) > D(q, B) + NOTE.past && D(p, q) > NOTE.past)) { this.open(); return false; }
    for (const p of L) m.spot[p.id].t = 0; m.clue.t = s.t + 10; m.lull = 0; if ((m.ev -= dt) < 0) { m.ev = m.r.r(...NOTE.sound); if (s.t > 8) m.far(m.r.pick(L), 28, 42); } return true;
  }
}
