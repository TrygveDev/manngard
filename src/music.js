// The score. Nine loops that come and go with what is happening to you, short phrases with long nothings between them, and a few pieces that are played once.
// Loops and phrases follow the clock of the night (snap.t) and the code of the forest, so everyone in the party hears the same bar at the same moment. How much of it you hear depends on how you are doing.
// It loads by itself in the background. Whatever has not arrived yet is simply not played.
import { asset, clamp, lerp, smooth, rng, hashStr } from './util.js';
const LOOP = { menu: 56, deep: 64, watch: 40, stalk: 48, lost: 60, rise: 24, home: 48, home2: 48, last: 48 }, PAD = .2; // seconds. Each file has a fifth of a second of its other end on both sides
export const MIX = { // how loud each of them is at its fullest
  menu: 1.25, deep: .92, watch: .88, stalk: 1.15, lost: .85, rise: .6, home: .9, home2: .8, last: .98,
  phrase: .88, hit: .95, after: .85, taken: .85, found: 1, end: 1, pulse: .55,
  slot: 33, rest: .18, chance: [.84, .86, .88, .88, .9, .9], // the search: one slot at a time, some of them empty on purpose
};
const POOL = [['p1', 'p2', 'p4', 'p6', 'p9', 'p3'], ['p1', 'p2', 'p4', 'p6', 'p9', 'p3', 'p11', 'p12'], ['p2', 'p3', 'p5', 'p6', 'p8', 'p11', 'p12', 'p10'], ['p5', 'p8', 'p10', 'p11', 'p12', 'p7', 'p2', 'p4']];
const ORDER = ['menu', 'deep', 'p1', 'p2', 'hit', 'after', 'taken', 'watch', 'stalk', 'p4', 'p6', 'p9', 'p3', 'p7', 'lost', 'rise', 'pulse', 'p11', 'p12', 'p10', 'p5', 'p8', 'found', 'home', 'home2', 'last', 'end_home', 'end_lost', 'end_car'], HOT = ['hit', 'after', 'taken', 'pulse', 'watch', 'stalk', 'deep'];
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** api: { audio, me, state(): { snap, playing, lay, id, step, intro, white } } */
export function makeMusic({ audio, me, state }) {
  const bytes = {}, buf = {}, busy = {}, used = {}, on = {}, shots = new Set(), log = []; let boot = 0, t = 0, mode = '', att = null, prey = 0, homeAt = 0, slot = -1, beat = 0, quiet = 0, over = false, carSong = 0, heard = [], out = null, danger = 0;
  const now = () => audio.c.currentTime, note = k => { log.push([+t.toFixed(1), k]); if (log.length > 400) log.shift(); };
  async function fetchAll() { const q = [...ORDER]; await Promise.all([0, 1].map(async () => { for (let n; (n = q.shift());) try { const r = await fetch(asset(`audio/score/${n}.mp3`)); if (r.ok) bytes[n] = await r.arrayBuffer(); } catch { } })); }
  function get(n) { used[n] = t; if (buf[n]) return buf[n]; if (bytes[n] && !busy[n]) { busy[n] = 1; audio.decode(bytes[n]).then(b => { buf[n] = b; }, () => { delete bytes[n]; }).finally(() => { busy[n] = 0; }); } return null; } // unpacked when it is about to be needed, thrown away when it has not been for a while
  function layer(n, v, tau) {
    let l = on[n]; if (!l) { if (v < .004) return; const b = get(n); if (!b) return; const s = audio.c.createBufferSource(), g = audio.c.createGain(), len = LOOP[n], at = (state().playing ? state().snap.t || 0 : t) % len; s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + len; g.gain.value = 0; s.connect(g).connect(out); s.start(0, PAD + at); l = on[n] = { s, g, v: 0, off: 0 }; note('+' + n); }
    used[n] = t; if (Math.abs(l.v - v) > .008 || (v === 0 && l.v)) { l.v = v; l.g.gain.cancelScheduledValues(now()); l.g.gain.setTargetAtTime(v, now(), tau); l.off = v ? 0 : t + tau * 7; } if (!v && t > l.off) { l.s.stop(); l.g.disconnect(); delete on[n]; note('-' + n); }
  }
  function play(n, k = 1, when = 0, group = '') { const b = get(n); if (!b) return null; const s = audio.c.createBufferSource(), g = audio.c.createGain(); s.buffer = b; g.gain.value = k; s.connect(g).connect(out); s.start(now() + when); const o = { n, g, group, stop(tau) { g.gain.cancelScheduledValues(now()); g.gain.setTargetAtTime(0, now(), tau); try { s.stop(now() + tau * 7); } catch { } shots.delete(o); } }; s.onended = () => { g.disconnect(); shots.delete(o); }; shots.add(o); if (n !== 'pulse') note(n); return o; }
  const later = []; const soon = (s, f) => later.push([t + s, f]), cue = (s, n, k, ok = () => !att, late = 5) => { get(n); soon(s, () => { if (!ok() || play(n, k, 0, 'cue')) return; if (late > 0) cue(.25, n, k, ok, late - .25); }); }, hush = (tau, but) => { for (const o of [...shots]) if (o.group !== but) o.stop(tau); };
  function phrase(s) { // one of the short ones, or nothing. The same for everybody
    const T = s.snap.t || 0, n = Math.floor(T / MIX.slot); if (n === slot) return; slot = n; const r = rng(hashStr((s.lay?.seed ?? 0) + ':' + n)), ph = Math.min(5, s.snap.phase), empty = r() < MIX.rest; quiet = empty ? 1 : 0; const skip = r() > MIX.chance[ph], off = r.r(0, MIX.slot * .45), l = POOL[ph < 1 ? 0 : ph < 2 ? 1 : ph < 4 ? 2 : 3].filter(k => !heard.includes(k)), k = l[r() * l.length | 0]; if (empty || skip || T < 12) return;
    heard = [...heard.slice(-3), k]; cue(Math.max(1, off), k, MIX.phrase, () => /search|watch/.test(mode) && !shots.size);
  }
  const mine = (d, id) => (d.ids || [d.tg]).includes(id);

  /** What is happening to me, and what that sounds like: { layer: how much } and how fast it changes */
  function mix(s) {
    const { snap, id } = s, it = snap.it, T = {}, heat = snap.heat?.[id] ?? 0; danger = 0;
    if (!s.playing) { mode = 'menu'; T.menu = s.step === 'mic' ? .16 : s.step === 'line' ? .6 : 1; return [T, 2.4]; }
    if (over || s.intro) { mode = over ? 'over' : 'intro'; return [T, over ? 1.2 : .7]; }
    if (att) { mode = 'attack'; return [T, .05]; } // first everything stops
    if (me.taken) { mode = 'taken'; T.lost = .4; return [T, 6]; }
    if (s.white) { mode = 'fog'; T.lost = s.white >= 1 ? .85 : .3; return [T, 3]; }
    const sp = snap.split; if (prey || (sp && sp.ids.includes(id))) { const k = prey ? 1 : clamp(1 - sp.t / (sp.of || 90)); mode = prey ? 'late' : 'alone'; danger = k; T.lost = lerp(.9, .5, k); T.rise = Math.pow(k, 1.6); return [T, prey ? .8 : 3]; }
    if (sp) { mode = 'waiting'; T.lost = .5; return [T, 4]; }
    const d = D(it, me), me_ = it.tg === id, close = me_ ? 1 : it.tg ? 1 - smooth(10, 32, d) : 0;
    if (it.m === 'near' && close > .5) { mode = 'near'; T.watch = .45; return [T, .5]; } // it is right there. Nobody plays
    const st = it.m === 'approach' ? .25 : it.m === 'circle' ? .8 : it.m === 'rush' ? .9 : it.m === 'calm' ? 0 : .75; danger = Math.max(st * close, smooth(.25, .9, heat) * .7);
    if (snap.act === 2 || snap.kid?.found) {
      const K = snap.kid, w = snap.way?.st || 0, B = s.lay?.BASE, near = B ? Math.min(D(me, B), K && K.x !== undefined ? D(K, B) : 99) : 99; if (t < homeAt) { mode = 'found'; return [T, 2]; } danger = Math.max(danger, K?.fear || 0);
      if (w === 2) { mode = 'dark'; T.lost = .42; T.rise = .1; T.stalk = danger * .7; return [T, 1.4]; } // the light goes out, and the tune with it
      if (w >= 3 || snap.car?.run || near < 46) { mode = 'last'; T.last = lerp(.62, 1, 1 - smooth(12, 46, near)); return [T, 4]; }
      const n = Math.floor((snap.t || 0) / 48), full = t < homeAt + 55 || rng(n * 7919 + (s.lay?.seed || 0))() < .66, far = K ? smooth(30, 60, D(me, K)) : 0; mode = 'home'; T.home = (full ? 1 : .0) * (1 - far * .6); T.home2 = danger * (full ? .9 : .6); T.deep = full ? 0 : .7; T.watch = full ? 0 : danger * .7; return [T, 5]; // not every round is played. In the others you only hear the ground
    }
    const low = 1 - .9 * (s.sunk || 0); if (st * close > .5) { mode = 'stalked'; T.stalk = lerp(.55, 1, clamp((snap.phase || 0) / 5)) * (it.m === 'circle' ? lerp(.7, 1.1, 1 - smooth(6, 24, d)) : 1); T.rise = it.m === 'circle' ? .5 * (1 - smooth(6, 17, d)) : 0; T.deep = .4; for (const n in T) T[n] *= low; return [T, lerp(4, 1.1, s.sunk || 0)]; }
    if (danger > .12) { mode = 'watch'; T.watch = clamp(.35 + danger * .9) * low; T.deep = .8 * low; return [T, lerp(5, 1.4, s.sunk || 0)]; }
    mode = 'search'; T.deep = quiet ? .3 : .75 + .05 * (snap.phase || 0); return [T, 6];
  }
  return {
    MIX, log, on, shots, buf, get mode() { return mode; }, get danger() { return danger; }, get loaded() { return Object.keys(bytes).length; }, play,
    hear(k, d) { // events from the host. Never swallows one
      const s = state(), id = s.id, me_ = d && (d.id === id || mine(d, id)); if (!out) return false;
      if (k === 'rush') { if (mine(d, id)) { hush(.05); att = { t: 0, hit: null, at: Math.min(1.7, (d.t ?? 5) * .35) }; audio.hold(att.at); get('hit'); get('after'); get('taken'); } }
      else if (k === 'lureoff') { if (d.tg === id) { hush(.05); get('hit'); get('after'); } }
      else if (k === 'chase') { if (d.tg === id) { hush(.05); att = { t: 0, hit: null, at: .95 }; } }
      else if (k === 'pass' || (k === 'lose' && d.tg === id)) { if (att) { att.hit?.stop(.35); att = null; hush(.4); cue(1.3, 'after', MIX.after); } }
      else if (k === 'taken') { if (d.id === id) { att?.hit?.stop(.04); att = null; prey = 0; hush(.04); play('taken', MIX.taken); } else { if (att) { att.hit?.stop(.12); att = null; } hush(.3); cue(4.5, 'p6', MIX.phrase, () => !att && !me.taken); } }
      else if (k === 'late') { if (d.ids?.includes(id)) prey = 1; }
      else if (k === 'met') { if (d.ids?.includes(id)) { prey = 0; cue(.6, 'after', MIX.after * .85); } }
      else if (k === 'white') { hush(1.5); get('lost'); get('rise'); get('pulse'); }
      else if (k === 'trace') { cue(2.2, ['p7', 'p10', 'p7', 'p2', 'p7'][d.i] || 'p7', MIX.phrase * 1.2, () => !att && !shots.size); slot = Math.floor((s.snap.t || 0) / MIX.slot); quiet = 0; }
      else if (k === 'kid') { hush(1); homeAt = t + 20; cue(.8, 'found', MIX.found); get('home'); get('home2'); }
      else if (k === 'back' && me_) cue(1, 'after', MIX.after * .8); else if (k === 'wake') { att = null; prey = 0; cue(3.5, 'p2', MIX.phrase); }
      else if (k === 'light' && !d.on) hush(.3); else if (k === 'car' && me_) { carSong = 1; over = true; hush(.8); cue(.05, 'end_car', MIX.end); }
      else if (k === 'end') { over = true; att?.hit?.stop(.3); att = null; hush(1.2); const n = d.how === 'home' ? 'end_home' : d.how === 'car' ? 'end_car' : 'end_lost'; if (!(carSong && d.how === 'car')) cue(2.4, n, MIX.end, () => true, 9); }
      return false;
    },
    tick(dt) {
      if (!audio.map || !audio.mus || audio.c.state !== 'running') return; const s = state(); t += dt; if (!boot) { boot = 1; fetchAll(); } out ??= audio.mus; for (let i = later.length - 1; i >= 0; i--) if (t > later[i][0]) later.splice(i, 1)[0][1]();
      if (att) { att.t += dt; if (!att.hit && (att.t > att.at || s.snap.it.w) && att.t > .9) { att.hit = play('hit', MIX.hit, 0, 'hit') || { stop() { } }; } if (att.t > 11 || (att.t > 2.4 && !/rush|chase/.test(s.snap.it.m))) { att.hit?.stop?.(.5); att = null; } }
      if (s.playing) { for (const n of HOT) if (!buf[n]) get(n); if (s.snap.phase >= 4) get('found'); phrase(s); }
      const [T, tau] = mix(s); for (const n in LOOP) { const v = (T[n] || 0) * MIX[n]; if (v || on[n]) layer(n, v, on[n]?.v > v && !att && tau > 2 ? tau * .7 : tau); }
      if (mode === 'alone' || mode === 'late') { if ((beat -= dt) < 0) { const k = danger; beat = lerp(2.7, .66, Math.pow(k, 1.1)); if (k > .1) play('pulse', MIX.pulse * lerp(.25, 1.1, k)); } } else beat = 0;
      for (const n in buf) if (t - used[n] > 100 && !HOT.includes(n)) { delete buf[n]; delete used[n]; }
    },
  };
}
