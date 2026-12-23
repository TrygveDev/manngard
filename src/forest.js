// The forest itself: wind that goes past, trunks, drops, the stream, birds, things that fall and things that run away. Scares (scares.js) runs it and lends it its sounds.
// The rule: close to you everything has a cause that could be real, and nothing ever comes nearer. What cannot be explained stays far away. What means danger belongs to hunt.js, and when that is close the forest is silent.
// The louder you are, the more of it wakes up. Creep, and it leaves you alone.
import { clamp, damp, lerp, smooth } from './util.js';
export const WOODS = { // seconds and metres
  calm: 46, loud: 6, curve: .6, spread: [.42, 1.7],      // from one thing near you to the next, by how much noise you make. spread: every wait is drawn between these, so that there is no beat to learn
  gap: 2.2, dist: [16, 8], still: [20, .35],             // never closer together than this. How far away, quiet and loud. Stand still this long and it slows down this much
  after: { notice: 12, near: 8, bush: 8, cross: 16, leave: 12, tread: 3, rooted: 15, split: 12, met: 12, late: 20 }, // the real one just made a sound: nothing of mine near you this long, so that you can trust what you heard
  rest: [30, 45],                                        // after a peak: only small things, far off
  far: [15, 50], wrong: [.1, .28, .42, .55, .68, .8],    // the whole party's clock, and how often it is something nobody can explain, by how many things have been found
  sides: .3,                                             // two people hear the same thing from opposite sides this often
  echo: { first: 95, wait: [70, 230], n: [8, 16], d: [10, 13] }, // steps next to yours, that stop when you do. Never while the real one is there
  // weight, how much noise it takes, seconds before the same one again
  near: { bush: [3, 0, 6], twig: [1.8, 0, 6], cone: [1.5, 0, 16], mouse: [1.3, 0, 22], trunk: [1.1, 0, 18], branch: [1, .1, 65], flee: [2.2, .25, 20], flap: [1.6, .32, 50] },
  // weight, from which find, metres, loudness, seconds before the same one again. The ones in capitals come from far.flac
  fair: { owl: [1.2, 0, 34, .55, 170], loon: [1.1, 0, 58, 1.5, 230], raven: [.8, 0, 46, 1.25, 260], crane: [.7, 1, 62, 1.5, 420], sheep: [.9, 0, 52, 1.2, 300], drum: [.9, 0, 40, 1.9, 330], thunder: [.7, 1, 70, 2, 300], DOG: [.7, 0, 0, 0, 600], FELL: [1, 0, 0, 0, 320], WATER: [.4, 1, 0, 0, 500], CREAK: [.9, 0, 0, 0, 160], HORN: [.4, 0, 0, 0, 900] },
  odd: { someone: [1.3, 0, 48, 1.7, 210], CALL: [1, 1, 0, 0, 280], CRACKLE: [1.1, 0, 0, 0, 240], knock1: [1.1, 0, 38, 1.9, 150], lips: [.9, 1, 42, 1.2, 300], crowd: [1, 2, 36, 1.7, 320], metal: [1, 1, 60, 1.9, 300], hum: [1, 2, 38, 1.25, 330] },
};
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), R = (a, b) => a + (b - a) * Math.random(), skew = (a, b) => a * Math.pow(b / a, Math.random());
/** api: { audio, me, it, emit(data), sound(name, pos, options), old(kind, x, z, i), rustle(x, z, k), state } */
export function makeForest({ audio, me, it: here, emit, sound, old, rustle, state }) {
  const mine = {}, urge = {}, at = {}, log = []; let t = 0, gapT = 0, rest = 0, farT = R(9, 20), last = '', gust = null, gustT = 6, wind = .4, dropT = 2, brook = null, echo = null, echoT = WOODS.echo.first, side = 0, stopT = 0, hold = 0, wet = 0, moving = [];
  const heat = (id, p) => { const v = state().snap.heat?.[id]; if (v !== undefined) return v; return clamp(mine[id] || 0); }; // until the director says how loud everyone is, this will do
  const up = (x, z, h) => ({ x, y: state().lay.height(x, z) + h, z });
  const near = s => !!s.rush || /rush|near|circle|chase/.test(s.snap.it.m); // the real one, coming, listening or going round somebody. Not now
  function pick(set, ok) { const l = Object.entries(set).filter(([k, v]) => k !== last && t - (at[k] ?? -1e9) > v.at(-1) && ok(k, v)); let r = Math.random() * l.reduce((a, [, v]) => a + v[0], 0); for (const [k, v] of l) if ((r -= v[0]) <= 0) return k; return l.at(-1)?.[0]; }
  const send = (k, d) => { last = k; at[k] = t; emit({ f: k, i: Math.random() * 9 | 0, ...d, x: +d.x.toFixed(1), z: +d.z.toFixed(1) }); };

  function host(dt, s) { // on the host: when, what and where. Everybody hears the same bush
    const it = s.snap.it, P = [{ id: s.id, x: me.x, z: me.z, speed: me.speed, loud: audio.loud || 0 }, ...[...s.others.values()].filter(o => o.t.ready).map(o => ({ id: o.id, ...o.t }))].filter(p => !s.snap.taken[p.id]); if (!P.length) return; gapT -= dt; rest -= dt;
    if (!s.snap.heat) for (const p of P) mine[p.id] = clamp((mine[p.id] || 0) + dt * ((p.speed > 2.4 ? .1 : p.speed > 1 ? .01 : -.1) + (p.loud || 0) * .15 - (mine[p.id] || 0) * .03));
    const ph = Math.min(5, s.snap.phase), hot = near(s), listen = s.asked || s.calling;
    for (const p of P) { const u = urge[p.id] ??= { v: .3, k: 1, still: 0 }, h = heat(p.id); u.still = p.speed < .3 ? u.still + dt : 0; if (s.white || rest > 0 || hot) continue;
      u.v += dt / (WOODS.calm * Math.pow(WOODS.loud / WOODS.calm, Math.pow(h, WOODS.curve)) * u.k * (1 - ph * .05)) * (u.still > WOODS.still[0] ? WOODS.still[1] : 1); if (u.v < 1 || gapT > 0 || listen) continue; u.v = 0; u.k = skew(...WOODS.spread); gapT = WOODS.gap; for (const q of P) if (q !== p && D(q, p) < 14) urge[q.id] && (urge[q.id].v *= .4);
      const k = pick(WOODS.near, (k, v) => h >= v[1] && (h > .1 || k !== 'bush' || Math.random() < .5)); if (!k) continue; const to = it.m === 'calm' ? null : Math.atan2(it.x - p.x, it.z - p.z); let a, q; for (let i = 0; i < 12; i++) { a = R(0, 6.283); if (to !== null && Math.cos(a - to) > .45) continue; const d = lerp(...WOODS.dist, clamp(h * 1.1)) * R(.85, 1.3); q = s.lay.free(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, .3); if (P.every(o => D(o, q) > 5)) break; } if (!q) continue; // never from where the real one is
      send(k, { ...q, a: +(a + R(-.7, .7)).toFixed(2) }); if (k === 'bush' && Math.random() < .3) moving.push({ t: R(1.6, 3.4), k: 'bush', x: q.x + Math.sin(a + 1.2) * 2.5, z: q.z + Math.cos(a + 1.2) * 2.5, a }); // whatever it was moves on. Sideways, never towards you
    }
    for (let i = moving.length - 1; i >= 0; i--) if ((moving[i].t -= dt) < 0) { const m = moving.splice(i, 1)[0]; if (!hot && !listen) send(m.k, { x: m.x, z: m.z, a: +m.a.toFixed(2) }); }
    if ((farT -= dt) > 0) return; if (s.white || listen || hot) { farT = R(3, 8); return; }
    const deep = ph >= 5 && !s.snap.kid.found, odd = rest <= 0 && Math.random() < (s.snap.act === 2 ? .85 : WOODS.wrong[ph]), set = odd ? WOODS.odd : WOODS.fair, k = pick(set, (k, v) => ph >= v[1] && !(deep && /knock1|DOG|CALL|HORN|someone|FELL/.test(k)) && !(s.snap.kid.found && /HORN|knock1/.test(k))); farT = skew(...WOODS.far) * (rest > 0 ? .6 : 1); if (!k) return; // while he is knocking nothing may sound like him, and only one horn leads home
    const c = P[Math.random() * P.length | 0], r = (k === k.toUpperCase() ? R(30, 46) : set[k][2] * R(.85, 1.15)), split = odd && P.length > 1 && Math.random() < WOODS.sides; let w, q; for (let i = 0; i < 24; i++) { w = R(0, 6.283); q = { x: c.x + Math.sin(w) * r, z: c.z + Math.cos(w) * r }; if (P.every(o => D(o, q) > 27)) break; q = null; } if (!q) { farT = R(4, 9); return; } send(k, { ...q, ...(split ? { w: +w.toFixed(2), r: +r.toFixed(1) } : {}) });
  }
  function hear(d) { // from the host. If it is a bad moment for me, I never heard it
    const s = state(), k = d.f, n = WOODS.near[k]; if (!s.lay || !s.playing || near(s) || (s.white && n) || hold > 0) return; let { x, z } = d; if (d.w !== undefined) { const L = [s.id, ...s.others.keys()].sort(), a = d.w + L.indexOf(s.id) / L.length * 6.283; x = me.x + Math.sin(a) * d.r; z = me.z + Math.cos(a) * d.r; }
    const r = Math.hypot(x - me.x, z - me.z); if (n && (r > 42 || s.calling)) return; if ((audio.radioEnd || 0) + 1 > audio.c.currentTime) return; log.push({ t: +t.toFixed(1), k, r: +r.toFixed(1), near: !!n }); if (log.length > 400) log.shift(); const v = R(.93, 1.07);
    if (k === 'bush') { sound('w.bush', up(x, z, .7), { i: d.i, gain: 1.9, ref: 4.5, rate: v, low: 6500, echo: .45 }); rustle(x, z, .8); }
    else if (k === 'twig') sound('w.twig', up(x, z, .1), { i: d.i, gain: 1.7, ref: 4.5, rate: v * .9, low: 6500, echo: .8 });
    else if (k === 'cone') { sound('w.cone', up(x, z, 1.5), { i: d.i, gain: 1.4, ref: 4, rate: v, low: 6000, echo: .4 }); }
    else if (k === 'mouse') { const o = sound('w.mouse', up(x, z, .05), { i: d.i, gain: 1.2, ref: 4, rate: v, low: 9000, echo: .15 }); if (o) runs.push({ o, x, z, a: d.a, v: 1.2, t: 0, h: .05 }); }
    else if (k === 'flee') { const o = sound('w.flee', up(x, z, .15), { i: d.i, gain: 2, ref: 4.5, rate: v, low: 7000, echo: .35 }); rustle(x, z, .9); if (o) runs.push({ o, x, z, a: d.a, v: 6.5, t: 0, h: .15 }); } // always away from you
    else if (k === 'flap') { const o = sound('w.flap', up(x, z, 4), { i: d.i, gain: 1.7, ref: 5, rate: v, low: 5200, echo: .5 }); if (o) runs.push({ o, x, z, a: d.a, v: 7, t: 0, h: 4, up: 2.2 }); }
    else if (k === 'branch') sound('w.branch', up(x, z, 1.5), { i: d.i, gain: 2.2, ref: 5, rate: v, low: 6000, echo: .9 });
    else if (k === 'trunk') sound('w.trunk', up(x, z, 3), { i: d.i, gain: 1, ref: 5, rate: v, low: 2600, echo: .7 });
    else if (k === k.toUpperCase()) old(k.toLowerCase(), x, z, d.i); else { const f = WOODS.fair[k] || WOODS.odd[k]; if (f) sound(k === 'owl' ? 'owl' : 'w.' + k, up(x, z, /owl|loon|raven|crane/.test(k) ? 9 : 2), { i: d.i, gain: f[3], ref: 9, roll: 1, rate: R(.96, 1.04), low: 4200, echo: .9 }); }
  }
  const runs = [];
  function local(dt, s) { // only for me: the weather, and what drips
    const c = audio.c, T = s.snap.t || t, slow = Math.sin(T * .021) + Math.sin(T * .047 + 1.3) * .6 + Math.sin(T * .0093 + 4) * .8, base = clamp(.42 + slow * .17, .12, .8); let g = 0;
    if (!gust && (gustT -= dt) < 0) { const a = Math.sin(T * .004) * 2 + 1 + R(-.5, .5), e = R(4, 11) * (Math.random() < .5 ? -1 : 1), k = R(.6, 1.1); gust = { t: 0, a, e, k, T: 7.5, o: sound('w.gust', { x: me.x - Math.sin(a) * 22, y: me.y + 7, z: me.z - Math.cos(a) * 22 }, { gain: .75 * k, ref: 9, roll: 1, low: 3400, rate: R(.82, 1.08), echo: .15 }), tree: 0 }; gustT = skew(11, 38); } // a gust comes through the crowns, over you, and on
    if (gust) { gust.t += dt; const u = gust.t / gust.T, d = lerp(-22, 24, u); if (gust.o) audio.place(gust.o.p, { x: me.x + Math.sin(gust.a) * d + Math.cos(gust.a) * gust.e, y: me.y + 7, z: me.z + Math.cos(gust.a) * d - Math.sin(gust.a) * gust.e }); g = Math.sin(Math.PI * clamp(u)) * .5 * gust.k;
      if (u > .55 && !gust.tree) { gust.tree = 1; if (Math.random() < .5 && !near(s)) { const l = []; s.lay.near(me.x, me.z, 17, o => { if (/spruce|snag|fir/.test(o.type) && D(o, me) > 5) l.push(o); }); const o = l[Math.random() * l.length | 0]; if (o) sound('w.trunk', up(o.x, o.z, 3.5), { gain: R(.4, .8), ref: 4, rate: R(.8, 1.15), low: 2400, echo: .6 }); } } if (u > 1) gust = null; } // and one of the trunks answers it
    wind = damp(wind, base + g, .9, dt); audio.gust = wind;
    if ((dropT -= dt) < 0) { wet = clamp(wet + R(-.3, .3)); dropT = skew(.5, 4) * lerp(1.6, .6, wet); const a = R(0, 6.283), d = R(1.6, 7); sound('w.drop', up(me.x + Math.sin(a) * d, me.z + Math.cos(a) * d, .2), { gain: R(.12, .5), ref: 2, rate: R(.7, 1.25), low: 9000, echo: .12 }); }
    if (audio.bBrook && s.lay.streamZ) { if (!brook) { const b = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = audio.panner(me, 3.6, 1.25), w = c.createGain(); b.buffer = audio.bBrook; b.loop = true; b.loopStart = .2; b.loopEnd = b.buffer.duration - .2; f.type = 'lowpass'; g.gain.value = 0; w.gain.value = .25; b.connect(f).connect(g).connect(p).connect(audio.wood); p.connect(w).connect(audio.woodWet); b.start(0, R(0, 15)); brook = { f, g, p, z: null }; }
      const z = s.lay.streamZ(me.x), d = Math.abs(s.lay.streamD(me.x, me.z)); audio.place(brook.p, { x: me.x + .01, y: s.lay.height(me.x, z) + .1, z }); brook.g.gain.value = damp(brook.g.gain.value, d < 85 ? 1.1 : 0, 1.5, dt); brook.f.frequency.value = lerp(5200, 900, smooth(3, 45, d)); } // water you can walk towards
    for (let i = runs.length - 1; i >= 0; i--) { const q = runs[i]; q.t += dt; if (q.t > 3.4) { runs.splice(i, 1); continue; } audio.place(q.o.p, up(q.x + Math.sin(q.a) * q.v * q.t, q.z + Math.cos(q.a) * q.v * q.t, q.h + (q.up || 0) * q.t)); }
    // somebody walks beside you, off to one side. When you stop, they stop. One step late
    const E = WOODS.echo, h = heat(s.id), foot = when => { const p = { x: me.x + Math.sin(echo.a) * echo.d, z: me.z + Math.cos(echo.a) * echo.d }; audio.step('leaves', false, false, up(p.x, p.z, .1), { gain: 2.3, rate: 1.05, when }); };
    if (side !== me.side) { side = me.side; if (echo) { if (Math.random() < .92) foot(R(.2, .28)); if (--echo.n <= 0) echo = null; } } const free = s.snap.it.m === 'calm' && !s.white && !s.calling && !s.snap.split && !me.taken && !me.crouch && rest <= 0;
    if (echo) { if (!free || near(s)) echo = null; else if (me.speed < .5) { if ((stopT += dt) > .25) { if (echo.n) { foot(.2); log.push({ t: +t.toFixed(1), k: 'stopped', r: echo.d }); } echo = null; } } else stopT = 0; }
    else if (me.speed > 1 && (echoT -= dt * (1 + h)) < 0) { if (free && ![...s.others.values()].some(o => o.t.ready && D(o.t, me) < 9)) { echo = { a: me.yaw + (Math.random() < .5 ? 1 : -1) * R(1.1, 2), d: R(...E.d), n: R(...E.n) | 0 }; stopT = 0; echoT = skew(...E.wait); log.push({ t: +t.toFixed(1), k: 'steps', r: echo.d }); } else echoT = R(5, 15); }
  }
  return {
    WOODS, log, hear, heat, get wind() { return wind; }, get echo() { return echo; }, get rest() { return rest; }, urge, skip(f) { farT = f; }, startEcho() { echoT = 0; },
    on(k, d) { if (k === 'pass' || k === 'taken' || k === 'wake') { rest = R(...WOODS.rest); moving.length = 0; } if (k === 'taken') audio.hold(2.6); if (k === 'rush') { moving.length = 0; echo = null; if ((d.ids || [d.tg]).includes(state().id)) hold = 1; } gapT = Math.max(gapT, WOODS.after[k] || 0); },
    tick(dt, s) { t += dt; hold = Math.max(0, hold - dt); if (!audio.map?.['w.bush']) return; local(dt, s); if (s.isHost) host(dt, s); },
  };
}
