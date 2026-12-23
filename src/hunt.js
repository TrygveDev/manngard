// Being hunted, as you hear it. The director (sim.js) says what happens and where. Here it becomes branches, bushes and feet, and the few words on the screen.
// Two sounds to tell apart: something breaks and comes running (stand still, dark, silent), and bushes that go round you, closer and closer (walk away, slowly).
import { U } from './materials.js'; import { clamp, damp, lerp, smooth, angDiff } from './util.js';
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), R = (a, b) => a + (b - a) * Math.random(), NOW = () => performance.now() / 1000;
/** api: { audio, me, say(text, seconds), now(text, seconds): the same, without waiting its turn, ask(kind, data), after(seconds, fn), flicker(seconds), state(): { snap, playing, lay, id, white } } */
export function makeHunt({ audio, me, say, now, ask, after, flicker, state }) {
  let lu = null, quiet = 0, shake = null, next = 0, bear = 0, trodT = 0, trodO = null, blinkT = 0, trod = 0; const told = {}, flare = {}, cut = {}, hiss = {}, times = (k, n, s, d, f = say) => { if ((told[k] = (told[k] || 0) + 1) <= n) f(s, d); };
  const at = (x, z, up = .25) => ({ x, y: state().lay.height(x, z) + up, z }), scare = v => { me.fear = Math.max(me.fear, v); }, from = (a, d) => ({ x: me.x + Math.sin(me.yaw + a) * d, z: me.z + Math.cos(me.yaw + a) * d }); // 0 is straight behind you
  const shook = (x, z, k = 1) => { shake = { x, z, t: 0, k }; };
  function crackle(x, z, k = 1, when = 0) { const n = 3 + Math.random() * 3 | 0; for (let i = 0, t = when; i < n; i++, t += R(.1, .38)) { const p = at(x + R(-.8, .8), z + R(-.8, .8), R(.3, 1.3)); audio.play('brush', { pos: p, gain: k * R(.9, 1.5), rate: R(.78, 1.02), ref: 5.5, verb: .5, when: t }); if (Math.random() < .55) audio.play(Math.random() < .7 ? 'twigstep' : 'snap', { pos: p, gain: k * R(.5, .9), rate: R(.75, .95), ref: 5, verb: .6, when: t + R(0, .15) }); } } // a bush, and something in it
  function stomp(x, z, when, k = 1) { const p = at(x, z); audio.play('run', { pos: p, gain: 1.05 * k, rate: .68, ref: 6, verb: .5, when }); audio.play('leaves', { pos: p, gain: .6 * k, rate: .72, ref: 6, verb: .3, when }); audio.thud(p, 1.7 * k, when); } // heavier than any of you
  const radio = (x, z, k = 1) => { const p = at(x, z, .15), n = audio.map?.static ? 'static' : 'squelch'; if (audio.map?.[n]) audio.play(n, { pos: p, gain: .5 * k, ref: 7, verb: .5, dur: R(.35, .8), offset: 0 }); };
  function there() { // the fog lifts, and it is standing next to you
    const e = Math.random() < .5 ? 1 : -1, p = from(e * .5, 2.5), q = from(e * .15, 1.8); audio.step('leaves', false, false, at(p.x, p.z), { rate: .74, gain: 1.5, heavy: 1, when: .7 }); audio.step('leaves', false, false, at(q.x, q.z), { rate: .72, gain: 1.6, heavy: 1, when: 1.7 }); after(2.4, () => { audio.nearBreath(e, 1.3); scare(.95); }); after(4.6, () => { const a = from(-e * 1.4, 3.2); audio.play('snap', { pos: at(a.x, a.z), gain: .8, rate: .8, ref: 2.5 }); }); for (let i = 0; i < 4; i++) after(5.6 + i * .8, () => { const a = from(-e * (1.5 + i * .1), 5 + i * 3.5); crackle(a.x, a.z, .9); }); scare(.7);
  }
  function on(k, d) { // true when nobody else needs it
    const s = state(), mine = d.tg === s.id, lay = s.lay; if (!lay) return false;
    if (k === 'notice') { if (d.n === 1) { const p = at(d.x, d.z, 1.5); audio.play('snap', { pos: p, gain: 2.4, rate: .62, ref: 9, verb: 1.3 }); audio.play('snap', { pos: p, gain: 1.2, rate: .85, ref: 9, verb: 1.3, when: .32 }); } else { crackle(d.x, d.z, 1.5); stomp(d.x, d.z, .5, 1.2); stomp(d.x, d.z, 1.05, 1.2); shook(d.x, d.z); if (d.id === s.id) scare(.5); } if (D(d, me) < 60) after(.7, () => { quiet = Math.max(quiet, d.n === 1 ? 5.5 : 7); }); return true; } // it heard that. And then nothing at all
    if (k === 'bush') { crackle(d.x, d.z, d.k); shook(d.x, d.z, .8); if (D(d, me) < 13) scare(.42); return true; }
    if (k === 'cross') { const L = Math.hypot(d.x2 - d.x, d.z2 - d.z), n = Math.ceil(L / 1.35); for (let i = 0; i <= n; i++) { const x = lerp(d.x, d.x2, i / n), z = lerp(d.z, d.z2, i / n), t = i * .17; stomp(x, z, t, 1.5); if (i % 2 === 0) audio.play('brush', { pos: at(x, z, .8), gain: 1.9, rate: R(.8, 1), ref: 5, verb: .4, when: t }); if (i === 1 || i === n - 2) audio.play('snap', { pos: at(x, z, .6), gain: 1.3, rate: .75, ref: 5, verb: .7, when: t }); after(t, () => shook(x, z, 1.3)); } if (Math.hypot((d.x + d.x2) / 2 - me.x, (d.z + d.z2) / 2 - me.z) < 14) { scare(.85); flicker(.35); after(1.6, () => { quiet = Math.max(quiet, 5); }); } return true; }
    if (k === 'leave') { for (let i = 0; i < 6; i++) { const f = i * 1.1; stomp(d.x + Math.sin(d.a) * f, d.z + Math.cos(d.a) * f, i * .66, .85 - i * .07); } return true; } // it gives up, and walks off
    if (k === 'there') { if (mine) there(); return true; }
    if (k === 'tread') { if (d.id !== s.id) audio.play('snap', { pos: at(d.x, d.z), gain: d.run ? 1.2 : .9, ref: 4, verb: .7 }); return true; }
    if (k === 'rooted') { if (mine) now('It knows where you are standing. Walk away. Slowly.', 4.5); return true; }
    if (k === 'blink') { flare[d.id] = NOW(); radio(d.x, d.z, 1.6); return true; }
    if (k === 'lureoff') { const p = at(d.x, d.z, 1.3); audio.play('click', { pos: p, gain: 2.2, rate: 1.7, verb: .5, ref: 5, dur: .16 }); if (mine) { quiet = Math.max(quiet, 3); next = 14; scare(.75); } return true; } // it was a light, and you were nearly there
    if (k === 'chase') { stomp(d.x, d.z, 0, 1.3); if (mine) { next = 14; scare(1); flicker(.5); shook(d.x, d.z, 1.2); after(.35, () => { if (!me.taken) now('Run.', 2.6); }); } return true; }
    if (k === 'lose') { if (mine) { quiet = Math.max(quiet, 4.5); next = 9; after(1.9, () => { if (me.taken) return; const n = d.who && s.name(d.who); now(d.who ? `That was not ${n || 'one of you'}.` : audio.voices.size || Object.keys(state().snap.heat || {}).length > 1 ? 'That was not one of you.' : 'That was not Iver.', 4); }); } return true; }
    if (k === 'split') { next = 9; bear = R(0, 6.28); there(); if (!d.solo) after(8, () => { if (state().snap.split) times('whistle', 2, 'Q is your whistle. The others hear it a long way off. So does it.', 5.5); }); return true; }
    if (k === 'met') { if (d.ids.includes(s.id)) { quiet = 4; me.fear *= .4; now(d.solo ? 'Good. Keep moving.' : 'Good. Stay together now.', 3.5); } return true; }
    if (k === 'late') { if (d.ids.includes(s.id)) { scare(1); now(d.solo ? 'Too late. It is coming.' : 'Too late. It is coming for you. Get to someone.', 4.5); } else say('Someone is still out there alone.', 4); return true; }
    if (k === 'taken') { if (d.id === s.id) { after(13, () => { if (me.taken) times('blink', 2, 'F makes your light blink. It is the only thing you can do for them.', 6); }); return false; }
      cut[d.id] = NOW() + (audio.voices.size < 2 ? 5 : R(8, 12)); const v = audio.voices.get(d.id); if (v) v.g.gain.value = 0; quiet = Math.max(quiet, 3); // cut off in the middle of a word, and the forest holds its breath. When the voice comes back it is somewhere else
      if (d.x2 !== undefined) { const L = Math.hypot(d.x2 - d.x, d.z2 - d.z), n = Math.ceil(L / 1.7); for (let i = 0; i < n; i++) { const x = lerp(d.x, d.x2, i / n), z = lerp(d.z, d.z2, i / n), t = 3 + i * .24; audio.play('brush', { pos: at(x, z), gain: 1.7 * R(.7, 1.1), rate: R(.6, .8), ref: 5, verb: .5, when: t }); if (i % 3 === 0) stomp(x, z, t, 1.1); } hiss[d.id] = NOW() + 3 + n * .24 + 1.5; } } // and then you hear them being dragged off, and which way
    return false;
  }
  addEventListener('keydown', e => { const s = state(); if (e.code === 'KeyF' && !e.repeat && s.playing && me.taken && NOW() > blinkT) { blinkT = NOW() + 5; ask('blink'); audio.play('click', { gain: .16, rate: 2.4, verb: .03, dur: .12 }); } });
  return {
    on, told, get hush() { return quiet > 0 ? .95 : 0; }, get trod() { return trod; }, there, crackle, stomp,
    step(run, crouch) { // your own foot came down. On something dry?
      if (crouch) return; const { lay } = state(), t = NOW(); if (t < trodT) return; let hit = null; lay.near(me.x, me.z, .5, o => { if (o.type.startsWith('branch') && o.s > 1.15 && o !== trodO && Math.hypot(o.x - me.x, o.z - me.z) < .42) hit = o; }); if (!hit) return; trodO = hit; trodT = t + 1.2; trod = 1; audio.play('snap', { gain: run ? .85 : .6, rate: R(.9, 1.1), verb: .9 }); ask('tread', { r: run ? 1 : 0 });
    },
    /** A shout carries further than talk, with a clear direction. Brought nearer in the sound, never closer than it seems. Returns where to put the voice and how far it reaches. */
    voice(o, gone, pos, range) { const t = NOW(); if (cut[o.id] > t) return [pos, .01]; if (gone || me.taken) return [pos, range]; if ((o.t.v || 0) > .7) o.sh = t + 1.3; const d = D(pos, me); if (!(o.sh > t) || d < range * .5) return [pos, range]; if (d > (state().snap.split ? 110 : 60)) return [pos, range]; const n = Math.min(d, 9 + (d - 9) * .14) / d; return [{ x: me.x + (pos.x - me.x) * n, y: pos.y, z: me.z + (pos.z - me.z) * n }, 200]; },
    lamp(dt) { // the light that calls you: where it is, which way it points, how bright. It holds quite still. People don't
      const { snap } = state(), l = snap.lure; if (!l) return lu = null; if (!lu || D(lu, l) > 6) lu = { x: l.x, z: l.z, k: 0, a: Math.atan2(me.x - l.x, me.z - l.z), p: -.04, s: 0, t: 0 }; const x = lu.x, z = lu.z; lu.t += dt; lu.x = damp(lu.x, l.x, 6, dt); lu.z = damp(lu.z, l.z, 6, dt); const m = Math.hypot(lu.x - x, lu.z - z), go = l.v > .4; lu.k = Math.min(1, lu.k + dt * .8);
      if ((lu.s += m) > .76) { lu.s = 0; audio.step('leaves', false, false, at(lu.x, lu.z, .1), { gain: 1.7 }); } const a = go && m ? Math.atan2(lu.x - x, lu.z - z) + Math.sin(lu.t * 1.1) * 1.5 : Math.atan2(me.x - lu.x, me.z - lu.z); lu.a += angDiff(a, lu.a) * (1 - Math.exp(-3 * dt)); lu.p = damp(lu.p, go ? -.12 + Math.sin(lu.t * 5) * .03 : -.04, 5, dt); return lu;
    },
    flare(id) { const t = NOW() - (flare[id] ?? -9); return t < 1.5 ? (t % .5 < .3 ? 2.6 : .05) : 1; },
    tick(dt) {
      const s = state(), { snap, lay } = s; trod = Math.max(0, trod - dt * 1.6); quiet = Math.max(0, quiet - dt); if (!s.playing || !lay) return; const t = NOW(), sp = snap.split;
      if (shake) { shake.t += dt; const k = shake.k * Math.exp(-shake.t * 1.6) * smooth(0, .1, shake.t), v = U.uIt.value; if (shake.t > 3) shake = null; else if (v.z < k) v.set(shake.x, shake.z, k, 1.5); }
      if (sp && sp.ids.includes(s.id) && !me.taken && !s.white) { // nobody shows you the time. You hear it
        const k = clamp(1 - sp.t / sp.of); scare(lerp(.12, .8, k * k)); if ((next -= dt) < 0) { const d = lerp(44, 7, Math.pow(k, 1.2)), a = bear += R(-.45, .45), n = k > .75 ? 5 : k > .4 ? 4 : 3, x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d, g = lerp(1, 2.6, smooth(6, 40, d)), gap = lerp(.62, .34, k); for (let i = 0; i < n; i++) stomp(x - Math.sin(a) * i * .9, z - Math.cos(a) * i * .9, i * gap, g); if (Math.random() < .3 + k * .4) crackle(x, z, g * .8, n * gap * .5); next = lerp(10, 2.6, k) * R(.8, 1.2) + n * gap; }
      }
      for (const id in snap.taken) if (id !== s.id && t > (hiss[id] ??= t + 2)) { const l = snap.taken[id]; hiss[id] = t + R(6, 10); if (D(l, me) < 55) radio(l.x, l.z, .9); } // their radio is still on
    },
  };
}
