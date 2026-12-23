// The sound of being followed. The director says where it is and whether it is walking. Here that becomes steps, in that one place, for everybody.
// The one it follows hears it in their own rhythm, a little late. The others hear it by the ground it covers. Nobody hears both.
import { clamp, damp, lerp, smooth, angDiff } from './util.js';
const TRAIL = { approach: 1, shadow: 1, follow: 1 };
// Stop, and it sinks away: softer, duller, a little further off. Look that way and there is next to nothing left. Walk on with your back to it and it comes creeping back.
export const SINK = { stop: .72, look: 1, face: 1.15, down: [2.6, 5], back: 9, vol: .93, bend: 1.5, lp: [14000, 650], off: .35, other: .5, reach: [24, 32] }; // how far it sinks when you stop, and when you look (within this many radians). How fast. Seconds to come back. Then loudness, tone and distance, how much of this someone hears who is not the one it follows, and how far off it no longer matters
/** api: { audio, me, it: where it sounds from right now, after(seconds, fn), state(): { snap, lay, id } } */
export function makeFollower({ audio, me, it: here, after, state }) {
  let late = .12, walk = 0, last = 0, quiet = 0, sunk = 0; const vol = () => (1 - SINK.vol * sunk) ** SINK.bend, far = p => Math.hypot(p.x - me.x, p.z - me.z), at = (x, z, up = .1) => ({ x, y: state().lay.height(x, z) + up, z });
  const foot = (p, run, when = 0, k = 1) => { const { snap, lay } = state(), n = snap.phase; const f = 1 + SINK.off * sunk, q = at(me.x + (p.x - me.x) * f, me.z + (p.z - me.z) * f); audio.step(lay.pathD(p.x, p.z) < .9 ? 'mud' : 'leaves', run, false, q, { rate: .9 - n * .024, gain: lerp(3.4, 5.6, smooth(6, 18, far(p))) * k * vol(), when, lp: lerp(...SINK.lp, Math.sqrt(sunk)) }); if (Math.random() < n * .07) audio.thud(q, 1.2 * vol(), when); }; // early on it could be your own echo. Later it is heavier than you
  function sink(dt) {
    const { snap, id } = state(), it = snap.it, d = far(here), mine = it.tg === id, near = TRAIL[it.m] ? (mine ? 1 : SINK.other) * (1 - smooth(...SINK.reach, d)) : 0, face = Math.abs(angDiff(Math.atan2(me.x - here.x, me.z - here.z), me.yaw)) < SINK.face, stop = me.speed < .4;
    const to = near * (face ? SINK.look : stop ? SINK.stop : 0); sunk = to > sunk ? damp(sunk, to, SINK.down[face ? 1 : 0], dt) : near ? Math.max(to, sunk - dt / SINK.back * (me.run ? 1.6 : 1)) : damp(sunk, 0, 2.5, dt); // when it comes for real, nothing holds it back
  }
  return {
    get sunk() { return sunk; },
    step(run) { const { snap, id } = state(), n = snap.phase; if (!TRAIL[snap.it.m] || snap.it.tg !== id || !snap.it.w) return; late = clamp(late + (Math.random() - .5) * .08, .09, .15 + n * .035); if (Math.random() < .09) return; foot(here, run, late); last = far(here); }, // my foot landed
    one(d) { const mine = d.tg === state().id; let p = d; if (mine) { const a = far(d) || 1, k = Math.max(a, last + .15) / a; p = { x: me.x + (d.x - me.x) * k, z: me.z + (d.z - me.z) * k }; me.fear = Math.max(me.fear, .4); } foot(p, false, 0, 1.05); }, // one step too many, after you have stopped. Never closer than the last one
    walk(moved, v) {
      const { snap, id } = state(), it = snap.it, run = it.m === 'rush' || (it.m === 'chase' && v > 2.2); if (TRAIL[it.m] && it.tg === id) { walk = 0; return; } if (!it.w || (walk += moved) < (run ? 1.3 : v > 2.6 ? 1.22 : .76)) return; walk = 0; if (!run) return foot(here, v > 2.6);
      const p = at(here.x, here.z), k = smooth(3, 28, far(p)); audio.step('leaves', true, false, p, { rate: .72, gain: lerp(1.9, 6, k), heavy: 1 }); if (Math.random() < .5) audio.play('brush', { pos: p, gain: 1 + k, rate: .9 });
    },
    rush(d) { const p = at(d.x, d.z, 1.5); [[0, .5], [.34, .62], [.95, .46]].forEach(([when, rate]) => audio.play('snap', { pos: p, gain: 3, rate, when, verb: 1.3, ref: 7 })); audio.play('brush', { pos: p, gain: 2.4, rate: .6, when: .5, verb: 1, ref: 7 }); audio.thud(p, 4, 1); }, // the warning: something big goes over, a long way off
    pass(d) { if (d.hid) after(4.6, () => { for (let i = 0; i < 6; i++) { const f = .8 + i * 1.15; audio.step('leaves', false, false, at(d.x + Math.sin(d.a) * f + Math.cos(d.a) * 1.2, d.z + Math.cos(d.a) * f - Math.sin(d.a) * 1.2), { rate: .74, when: i * .62, gain: 1.5, heavy: 1 }); } }); }, // and on it goes, the way it was going
    quiet(d) { if (far(d) < 25) quiet = d.s; }, hush(dt) { sink(dt); quiet = Math.max(0, quiet - dt); return quiet > 0 ? .95 : 0; },
  };
}
