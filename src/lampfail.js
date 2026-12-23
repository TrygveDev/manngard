// What it does to a flashlight. The light acts up when it is near, more the nearer it is. Turn round to look while it is close and the light dies in your hand, and when it comes back there is nothing there.
// Only for show. Whether you can be seen is me.lamp, and nobody in here touches that.
import { U } from './materials.js'; import { clamp, damp, lerp, smooth, angDiff } from './util.js';
export const FAIL = { // every number worth turning. Seconds, metres, radians. Pairs are from and to, or far and near
  gap: .36,               // no two drops, from any light, closer together than this: three flashes a second is the most anyone ever sees, whatever asks for more
  reach: [24, 6],         // from here it begins, and here it is at its worst
  every: [4.5, 1.4], idle: .25, // a blink about this often while it walks, and this much of that when it stands still
  deep: [.42, .9], sag: .2,   // how much of the light a blink takes, and how weak the lamp gets in between
  hold: [.05, .14], up: [15, 7], twice: .45, // how long it stays down, how fast it comes back, and how often it stumbles once more
  back: 1.5, keep: 4, look: 1, lead: .2, // you had your back to it within the last few seconds, and now it is almost in your light. A fast turn is caught earlier
  sure: .9, rest: [9, 17], miss: [3, 5], fresh: 7, // it does not always work, then not again for a while, and only if it has moved lately. Turning on the spot tells you nothing
  floor: .035, dark: [1.05, 1.5], sputter: [.2, .34], // the failure: what is left of the light, how long, and how far it gets when it tries
  sway: .65,              // and this often a branch over there is still moving when it is back
  rush: [.42, .85], jolt: [.38, .55], // when it comes running, and when something else gives the lamp a knock
}, F = FAIL;
/** api: { me, it: where it sounds from, state(): { snap, lay } } */
export function makeLamps({ me, it, state, rand = Math.random }) {
  const R = ([a, b]) => a + (b - a) * rand(), D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), one = () => ({ v: 1, to: 1, k: 18, fall: 0, q: [], sag: 0, next: R([.4, 1.2]), rest: 0, away: 0, a: 0, turn: 0, heard: 0, jolt: 0, fails: 0 });
  const mine = one(), theirs = new Map(); let t = 0, last = -9, noise = null, sway = null;
  const plan = (l, s) => { l.q = s.map(([w, to, k]) => [t + w, to, k]); };
  function blink(l, c) { const low = 1 - lerp(...F.deep, c) * R([.65, 1]), h = R(F.hold) + c * .06, up = lerp(...F.up, c), s = [[0, low, 30], [h, 1, up]]; if (rand() < F.twice * c) { const g = h + R([.4, .6]); s.push([g, lerp(low, 1, R([.1, .5])), 30], [g + R(F.hold), 1, up]); } plan(l, s); }
  function fail(l, p) { // down, a weak try somewhere in the middle, and back in two goes
    const T = R(F.dark), s = T * R([.38, .6]); plan(l, [[0, .2, 26], [.09, F.floor, 11], [s, R(F.sputter), 24], [s + R([.05, .1]), F.floor, 13], [T, R([.4, .6]), 9], [T + R([.2, .32]), 1, 3.4]]); l.rest = R(F.rest); l.next = R([1.6, 2.6]); l.fails++;
    if (l === mine && rand() < F.sway) { const o = plant(p); if (o) sway = { x: o.x, z: o.z, at: t + T - .25 }; }
  }
  function plant(p) { // the nearest thing with needles or leaves over there, close enough for the light to reach
    const d = D(p, me) || 1; let b = null, bd = 2.6; for (const r of [Math.min(d, 8), 6, 4.5]) { const x = me.x + (p.x - me.x) / d * r, z = me.z + (p.z - me.z) / d * r; state().lay?.near(x, z, 2.6, o => { const e = Math.hypot(o.x - x, o.z - z); if (/spruce|young|sapling|fern|shrub/.test(o.type) && e < bd && D(o, me) > 2) { bd = e; b = o; } }); if (b) return b; } return null;
  }
  function look(l, w, p, dt) { // are they turning towards it?
    const a = Math.abs(angDiff(Math.atan2(w.x - p.x, w.z - p.z), w.yaw)); if (l.p !== p) { l.p = p; l.turn = 0; l.a = a; } l.turn = damp(l.turn, (l.a - a) / dt, 16, dt); l.a = a; if (a > F.back) { l.away = F.keep; return; } l.away -= dt;
    if (l.away <= 0 || l.heard <= 0 || l.rest > 0 || !w.lamp || a - Math.max(0, l.turn) * F.lead > F.look) return; l.away = 0; if (rand() < F.sure) fail(l, p); else { l.rest = R(F.miss); blink(l, 1); }
  }
  function burn(l, w, d, dt, rush, jolt) {
    const s = state().snap.it, c = s.m === 'calm' ? 0 : clamp((F.reach[0] - d) / (F.reach[0] - F.reach[1])), near = s.m === 'near' || s.m === 'circle', run = s.m === 'rush' || s.m === 'chase'; l.rest -= dt; l.heard = c && (s.w || near) ? F.fresh : l.heard - dt; l.sag = damp(l.sag, F.sag * c, .9, dt);
    if (rush || jolt) { if (jolt && !l.jolt) l.next = 0; if ((l.next -= dt) <= 0 && !l.q.length) { blink(l, R([.55, 1])); l.next = R(rush ? F.rush : F.jolt); } else if (rush) l.next = Math.min(l.next, F.rush[1]); }
    else if (c) { if (!run) look(l, w, l === mine && noise && noise.t > 0 ? noise : it, dt); /* not when it comes running: a light that is out by itself would look like one you have put out */ if ((l.next -= dt / lerp(...F.every, c) * (s.w || near ? 1 : F.idle)) <= 0 && !l.q.length) { blink(l, c); l.next = R([.5, 1.5]); } }
    l.jolt = jolt; while (l.q.length && l.q[0][0] <= t) [, l.to, l.k] = l.q.shift();
    if (l.to < l.v - .03) { if (!l.fall) { if (t - last < F.gap) return l.v * (1 - l.sag); last = t; l.fall = 1; } } else if (l.to > l.v + .03) l.fall = 0; // the one rule that is never broken. Too soon, and the light stays as it is
    l.v = Math.abs(l.to - l.v) < .002 ? l.to : damp(l.v, l.to, l.k, dt); return l.v * (1 - l.sag);
  }
  return {
    mine, theirs, FAIL, get t() { return t; },
    hear(k, d) { if (/^(near|bush|cross)$/.test(k) && d.x !== undefined && state().snap.it.m !== 'calm' && D(d, me) < F.reach[0] - 6) { noise = { x: d.x, z: d.z, t: 5 }; mine.heard = F.fresh; mine.next = Math.min(mine.next, .1); } }, // a branch or a bush right by you counts as well
    /** My own light, from 0 to 1. d: how far off it is */
    own(dt, d, rush, jolt) {
      t += dt; if (noise && (noise.t -= dt) <= 0) noise = null; const v = burn(mine, me, d, Math.max(dt, .001), !!rush, !!jolt);
      if (sway && t > sway.at) { const e = t - sway.at, k = 1.5 * Math.exp(-e * 1.1) * smooth(0, .12, e), q = U.uIt.value; if (e > 4) sway = null; else if (q.z < k) q.set(sway.x, sway.z, k, 1.2); } return v;
    },
    /** One of the others, as I see it */
    friend(o, dt) { const b = o.body, p = b.p; let l = theirs.get(o.id); if (!l) theirs.set(o.id, l = one()); const v = burn(l, { x: p.x, z: p.z, yaw: p.yaw, lamp: true }, D(it, p), Math.max(dt, .001)); b.lens?.material.color.setRGB(9 * v, 8.2 * v, 6.6 * v); return v; },
  };
}
