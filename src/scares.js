// What the forest does all by itself. Never a thing you could point at: a dark that crosses your light, one trunk too many, a sound with no clear place. It is never the one that follows you, and nobody is ever told.
// Everyone has a clock of their own, and what it brings only they see or hear. "Did you see that?" "No." What the whole party hears is the forest's business (forest.js), and so are the ordinary sounds. This is its keeper.
import * as THREE from 'three'; import { U } from './materials.js'; import { clamp, smooth, angDiff } from './util.js'; import { makeForest } from './forest.js';

// ---- every number worth turning. Seconds and metres.
export const TUNE = {
  first: [70, 130],                                                                        // your own clock: before the first one
  gap: [[50, 150], [42, 130], [36, 112], [30, 94], [25, 78], [22, 70]],                  // and between them, by how many things have been found
  long: [.22, 1.8],                                                                         // about one in five waits is this much longer, just when you think you know it
  alone: [14, .75],                                                                         // nobody within 14 m: waits are this much shorter
  still: [4, .3, 22],                                                                       // stand still for 4 s and the clock runs this slow, after 22 s nothing at all: from there on the director has its own
  floor: 16,                                                                                // two of them, whoever sent them, are never closer than this
  radio: 5, call: 4, closest: 15,                                                         // quiet this long after Base, and after you have stopped listening for him. Nothing while the steps are nearer than this
  hold: { trace: 16, kid: 26, white: 24, wake: 34, back: 20, taken: 36, rush: 19, pass: 32, notice: 16, bush: 12, cross: 22, leave: 16, tread: 6, rooted: 20, split: 18, met: 20, late: 30, whistle: 15, answer: 9, knock: 2.4, breath: 14, voice: 8, near: 7, one: 11, far: 5, quiet: 4, hushnow: 14 }, // after something else has happened
  echo: { chance: .45, wait: [4.5, 8.5], max: 2 },                                          // Base's last sentence, from a radio lying out there. If it has not happened by the fourth find, it does then
  reward: .4,                                                                               // you heard something and turned round: this often a branch is still moving
  // weight, from which find, seconds before the same one again, most in one night
  own: { pass: [1.3, 0, 260, 5], upright: [1.2, 0, 280, 4], wink: [1, 0, 300, 4], veil: [2.6, 0, 220, 4], branch: [1.1, 0, 240, 5], twig: [1, 0, 240, 5], cloth: [.6, 2, 280, 3], put: [.8, 1, 300, 3], side: [.3, 2, 9999, 1], hush: [.9, 0, 320, 4], creak: [.5, 0, 420, 2], crackle: [.4, 2, 600, 1] },
};
// how each sound is placed: metres away, loudness, and the distance at which it starts to fade
const FAR = { fell: [32, 42, 1.3, 9], creak: [24, 34, 1.1, 7], dog: [36, 48, 1.2, 9], call: [34, 46, .8, 9], water: [30, 40, 2, 8], horn: [44, 56, 1.1, 10], crackle: [27, 36, 2.6, 6.5] };
const NEAR = { twig: [4.5, 7, .1, 3.4], cloth: [2.8, 4.2, 1.2, .75], put: [4, 6, .1, 1.3] }; // metres behind you, height, loudness
const REPEAT = /^base_(4|fog)$/; // the only lines the forest may give back. Base also talks in the menu, before there is a forest
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), TRAIL = { approach: 1, shadow: 1, follow: 1 };

/** api: { audio, me, scene, it: where the steps are, emit(data) to everyone, lines: what Base says, state(): { snap, playing, paused, lay, rush, calling, asked, isHost, id, others, white } } */
export function makeScares({ audio, me, scene, it: here, emit, lines, state, rand = Math.random }) {
  const R = (a, b) => a + (b - a) * rand(), pick = l => l[rand() * l.length | 0], log = [], n = {}, at = {}, live = new Set(), shade = U.uShade.value, lp = U.uLampPos.value, ld = U.uLampDir.value;
  let extra = null, lend = null, near0 = null, t = 0, next = R(...TUNE.first), last = '', lastAt = -99, hold = 0, still = 0, over = false, act = null, armed = null, sway = null, look = null, hush = 0, omen = 0, yaw = 0, turn = 0, bus = null, wet = null, said = '', echo = null, echoes = 0, from = null, sideS = null, lit = [];
  const time = () => audio.c?.currentTime || 0, talking = m => (audio.radioEnd || 0) + m > time();
  const need = s => { if (!s.lay || hold > 0 || over || still > TUNE.still[2] || !s.playing || s.paused || me.taken || s.white || s.rush || s.calling || /rush|near|circle|chase/.test(s.snap.it.m)) return true; return !!TRAIL[s.snap.it.m] && D(here, me) < TUNE.closest; }; // now is not the time
  const busy = (s, m = TUNE.radio) => need(s) || talking(m), dir = a => ({ x: -Math.sin(a), z: -Math.cos(a) }), ahead = (a, d) => { const f = dir(a); return { x: me.x + f.x * d, z: me.z + f.z * d }; };
  const lonely = s => { for (const o of s.others.values()) if (o.t.ready && !s.snap.taken[o.id] && D(o.t, me) < TUNE.alone[0]) return false; return true; };
  const wait = s => { const [a, b] = TUNE.gap[Math.min(s.snap.phase, 5)]; let g = a * (b / a) ** rand(); if (rand() < TUNE.long[0]) g *= TUNE.long[1]; return Math.max(TUNE.floor, g * (lonely(s) ? TUNE.alone[1] : 1)); };
  const note = (s, k, by) => { last = k; lastAt = t; log.push({ t, k, by, phase: s.snap.phase }); if (log.length > 300) log.shift(); };

  // ---- sound. Its own channel, so that all of it can get out of the way at once
  function sound(name, pos, { i, gain = 1, rate = 1, ref = 4, roll = 1.1, low, echo: v = .8, when = 0, offset = 0, dur = 99, band } = {}) {
    const c = audio.c; if (!c || !audio.map?.[name]) return null; if (!bus) { bus = c.createGain(); bus.connect(audio.fxBus); wet = c.createGain(); wet.connect(audio.verb); }
    const [a, d, buf = audio.sprite, trim = 1] = audio.clip(name, i), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), w = c.createGain(), p = audio.panner(pos, ref, roll), t0 = c.currentTime + when; s.buffer = buf; s.playbackRate.value = rate; f.type = band ? 'bandpass' : 'lowpass'; f.frequency.value = band || Math.max(700, Math.min(low || 9000, audio.muffle(pos))); f.Q.value = band ? .8 : .5; g.gain.value = gain * trim; w.gain.value = v;
    s.connect(f).connect(g).connect(p); p.connect(bus); p.connect(w).connect(wet); s.start(t0, a + offset, Math.min(dur, d - offset)); const o = { s, g, p, name, pos }; live.add(o); s.onended = () => { live.delete(o); setTimeout(() => { p.disconnect(); w.disconnect(); }, 2500); }; return o;
  }
  const cut = () => { for (const o of live) { o.g.gain.setTargetAtTime(0, time(), .15); try { o.s.stop(time() + .9); } catch { } } }; // Base speaks, he answers, or it comes: the forest gets out of the way
  const height = (x, z, up) => ({ x, y: state().lay.height(x, z) + up, z });
  function far(k, x, z, i) { const [, , g, ref] = FAR[k]; sound(k, height(x, z, k === 'crackle' ? .2 : 3), { i, gain: g, ref, rate: .97 + rand() * .06, echo: 1 }); }
  { const f = audio.radio; if (f) audio.radio = (...a) => { said = a[0]; echo = null; if (live.size) cut(); const s = REPEAT.test(said) && state(); if (s && s.isHost && s.playing && s.lay && !s.snap.kid.found && echoes < TUNE.echo.max && rand() < (!echoes && said === 'base_4' ? 1 : TUNE.echo.chance)) echo = { n: said, w: R(...TUNE.echo.wait) }; return f.apply(audio, a); }; }
  function again(d) { // the first team had radios too. One of them is still on
    const c = audio.c, k = d.n; if (!c || !audio.map?.[k]) return; const L = String(lines[k] || 'a|b').split('|'), [a, len, buf = audio.sprite] = audio.clip(k, 0), x = buf.getChannelData(0), sr = buf.sampleRate, w = sr * .1 | 0, mid = len * (1 - L.at(-1).length / L.join('').length); let best = 1e9, o = mid;
    for (let q = Math.max(0, mid - .9); q < Math.min(len - .5, mid + .9); q += .05) { let e = 0; const j = (a + q) * sr | 0; for (let i = 0; i < w; i += 4) e += x[j + i] ** 2; e *= 1 + Math.abs(q - mid) * .4; if (e < best) { best = e; o = q + .05; } } // start in the breath between two sentences, not in the middle of a word
    from = { k, of: +len.toFixed(2), at: +o.toFixed(2) }; const p = height(d.x, d.z, .15); sound('click', p, { gain: .5, band: 1300, ref: 5 }); sound('static', p, { gain: .1, band: 1500, ref: 5, dur: len - o + .8, echo: .3 }); sound(k, p, { i: 0, gain: 1.5, band: 1150, ref: 5, when: .3, offset: o, echo: .9 }); sound('click', p, { gain: .4, band: 1300, ref: 5, when: len - o + .7 });
  }

  // ---- needles, for when something has just let go of a branch
  const N = 34, nu = { ...U, uO: { value: new THREE.Vector4() }, uH: { value: 900 }, uG: { value: 0 } }; let needles = null; if (scene) {
    const g = new THREE.BufferGeometry(), a = new Float32Array(N * 3), b = new Float32Array(N * 2); for (let i = 0; i < a.length; i++) a[i] = Math.random(); for (let i = 0; i < b.length; i++) b[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('rnd', new THREE.BufferAttribute(b, 2));
    needles = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: nu, vertexShader: `uniform vec4 uO; uniform float uH, uG, uLamp; uniform vec3 uLampPos, uLampDir; attribute vec2 rnd; varying float a, r; void main(){ float t = uO.w - rnd.x * 1.1; vec3 p = uO.xyz + (position - .5) * vec3(1., .7, 1.); p.y -= max(t, 0.) * (.5 + .4 * rnd.y); p.xz += vec2(sin(t * 5. + rnd.y * 20.), cos(t * 4. + rnd.x * 20.)) * .05; vec3 L = p - uLampPos; float d = length(L); a = step(0., t) * smoothstep(uG, uG + .15, p.y) * smoothstep(.84, .95, dot(L / d, uLampDir)) * uLamp * exp(-d * .22) * 1.9; r = rnd.y * 3.14 + sin(t * 6. + rnd.x * 9.) * .7; vec4 m = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(.034 * uH / -m.z, 3., 30.); }`, fragmentShader: `varying float a, r; void main(){ vec2 c = gl_PointCoord - .5; float l = dot(c, vec2(cos(r), sin(r))), w = dot(c, vec2(-sin(r), cos(r))); float k = smoothstep(.13, .05, abs(w)) * smoothstep(.5, .4, abs(l)); gl_FragColor = vec4(vec3(.42, .33, .18), min(a, 1.) * k); }` })); needles.frustumCulled = false; needles.visible = false; scene.add(needles); }
  const plant = (x, z, r, ok = () => true) => { let b = null, bd = r; state().lay.near(x, z, r, o => { if (!/spruce|young|sapling|fern|shrub/.test(o.type)) return; const d = Math.hypot(o.x - x, o.z - z) + (/young/.test(o.type) ? 0 : /spruce/.test(o.type) ? .7 : .4); if (d < bd && ok(o)) { bd = d; b = o; } }); return b; }; // young ones first, they are the ones that swing
  function shake(o, k, fall) { sway = { x: o.x, z: o.z, t: 0, k }; if (fall && needles) { const a = Math.atan2(me.x - o.x, me.z - o.z), q = { x: o.x + Math.sin(a) * .45, z: o.z + Math.cos(a) * .45 }, y = state().lay.height(q.x, q.z); nu.uO.value.set(q.x, y + 1.55, q.z, 0); nu.uG.value = y; nu.uH.value = state().H || 900; needles.visible = true; } }

  // ---- the ones only you get. Each says whether it can happen here and now, and if so, does it
  const steady = () => me.lamp && turn < .5 && Math.abs(me.pitch) < .4, clear = (p, s) => s.lay.trunksBetween(me, p) === 0;
  function behind(k, s) { // never where a friend is standing: then it would only be them. And never while you are being followed: then it would be the follower catching up
    if (s.snap.kid.found || s.snap.it.m !== 'calm') return false; const [a, b, up, g] = NEAR[k]; for (let i = 0; i < 8; i++) { const w = me.yaw + Math.PI + R(-.65, .65), p = ahead(w, R(a, b)); let free = true; for (const o of s.others.values()) if (D(o.t, p) < 7) free = false; if (!free) continue;
      const q = height(p.x, p.z, up); if (k === 'twig') sound('twigstep', q, { gain: g, rate: .8, low: 3400, ref: 2.2, echo: .5 }); else sound(k, q, { gain: g, ref: 2, rate: .95 + rand() * .1, echo: .35 }); look = { x: p.x, z: p.z, t: 7 }; return true; } return false;
  }
  const beside = (k, s) => { const a = rand() * 6.283, r = R(FAR[k][0], FAR[k][1]); far(k, me.x + Math.cos(a) * r, me.z + Math.sin(a) * r); return true; };
  function walk(k, q, m, w, T) { const x = q.x - me.x, z = q.z - me.z, d = Math.hypot(x, z), e = rand() < .5 ? -1 : 1; act = { k, t: 0, T, x: me.x + x * m, z: me.z + z * m, rx: -z / d * e, rz: x / d * e, X: 1.2, w, soft: 1 }; } // across the line between you and q, at walking pace
  const DO = {
    pass(s) { // something goes by between your light and the trees
      if (!steady() || me.speed > 2.4) return false; const h = Math.hypot(ld.x, ld.z), d = R(2, 2.6), f = { x: ld.x / h, z: ld.z / h }, side = rand() < .5 ? -1 : 1, w = R(.46, .6); act = { k: 'pass', t: 0, T: .5, x: lp.x + f.x * d, z: lp.z + f.z * d, rx: -f.z * side, rz: f.x * side, X: d * .5 + w, w, soft: .92 }; return true; },
    wink(s) { // a strip of tape further on goes dark and comes back
      if (!steady() || me.speed > 2.4) return false; const f = dir(me.yaw), c = s.lay.tape.filter(q => { const x = q.x - me.x, z = q.z - me.z, d = Math.hypot(x, z); return d > 4.6 && d < 8.5 && (x * f.x + z * f.z) / d > .93 && clear(q, s); }); if (!c.length) return false; walk('wink', pick(c), .62, .5, 1.05); return true; },
    veil(s) { // somebody's light, far off, goes dark as if someone walked past in front of it
      const f = dir(me.yaw), c = lit.find(l => { const x = l.p.x - me.x, z = l.p.z - me.z, d = Math.hypot(x, z); return d > 9 && d < 30 && (x * f.x + z * f.z) / d > .8; }); if (!c) return false; walk('veil', c.p, Math.min(.8, 8 / D(c.p, me)), .62, 1.15); return true; },
    hush() { hush = R(6.5, 11); omen = rand() < .35 ? R(2, 5) : 0; return true; }, // it all goes quiet. Mostly nothing comes of it
    side(s) { if (s.snap.kid.found) return false; const o = sound('creak', { x: me.x, y: 1, z: me.z }, { i: 1, gain: .3, ref: 2, rate: .8, echo: .15 }), e = rand() < .5 ? -1 : 1; sideS = { o, e, t: 5 }; return true; }, // turn all you like, it stays on that side
    twig: s => behind('twig', s), cloth: s => behind('cloth', s), put: s => behind('put', s), creak: s => beside('creak', s), crackle: s => beside('crackle', s),
  };
  // these two wait for you to swing round, and are already there when your light arrives. (wink waits too, for a strip of tape)
  const TURN = {
    upright(s, a, e = 1) { // a real tree, borrowed from somewhere else, in the open where you just came from. Put down where you can't see it yet
      const L = s.lay, src = L.trees.filter(q => /snag|spruceB/.test(q.type) && q.m && !q.tape && D(q, me) < 60); if (!src.length) return false; for (let i = 0; i < 24; i++) { const p = ahead(a + e * R(-.1, 1), R(3.9, 5.1)); if (!clear(p, s) || L.trees.some(q => D(q, p) < 1.6 - i * .03) || [...s.others.values()].some(o => D(o.t, p) < 6)) continue;
        const q = pick(src), e2 = extra = { ...q, x: p.x, z: p.z, y: L.bare(p.x, p.z), m: null }, /* world.place() puts it in the ground here */ was = near0 = L.near; lend = L; L.near = (x, z, r, f) => { was.call(L, x, z, r, f); f(e2); }; act = { k: 'upright', t: 0, x: p.x, z: p.z, w: .62, seen: 0, a: 0 }; return true; } return false; },
    branch(s, a) { const p = ahead(a, 3.4), o = plant(p.x, p.z, 1.7, q => D(q, me) > 1.8); if (!o) return false; shake(o, 1.5, rand() < .7); return true; },
  };
  const forest = makeForest({ audio, me, it: here, emit, sound, old: far, rustle: (x, z, k) => { const o = plant(x, z, 2.4); if (o) shake(o, k); }, state }); // the ordinary sounds, near and far
  const giveBack = () => { if (lend) lend.near = near0; lend = extra = null; };
  function stand(dt, a, s) { // the tree stays a tree for as long as you look at it from here. Look away, put your light out or walk up to it, and it is not there
    const d = D(me, a), g = Math.abs(angDiff(Math.atan2(-(a.x - me.x), -(a.z - me.z)), me.yaw)); if (g < .55 && me.lamp) a.seen += dt; if (a.seen > .3 && !a.told) { a.told = 1; done('upright', s); } if (extra && (g > 1.15 ? a.seen > .3 || a.t > 9 || d > 8 : !me.lamp)) giveBack(); if (g < 1.15 && (d < 3.7 || a.seen > 9)) a.off = 1;
    a.a = clamp(a.a + dt * (extra ? a.off ? 1.9 : 0 : -1.3)); if (a.a >= 1) giveBack(); if (!extra && a.a <= 0) return true; const x = a.x - lp.x, z = a.z - lp.z, l = Math.hypot(x, z) || 1; shade.set(a.x - x / l * .5, smooth(0, 1, a.a), a.z - z / l * .5, a.a > 0 ? -a.w : 0); return false;
  }
  function choose(set, n, at, last, s, can) { const w = []; let sum = 0; for (const k in set) { const [p, from, cool, max] = set[k]; if (k === last || s.snap.phase < from || (n[k] || 0) >= max || t - (at[k] ?? -1e9) < cool || !can(k)) continue; w.push([k, p]); sum += p; } let r = rand() * sum; for (const [k, p] of w) if ((r -= p) <= 0) return k; return w.at(-1)?.[0]; }
  function own(s) { const no = {}; for (let i = 0; i < 6; i++) { const k = choose(TUNE.own, n, at, last, s, k => !no[k]); if (!k) break; if (TURN[k] || k === 'wink') { if (me.lamp) { armed = { k, t: 24 }; return; } } else if (DO[k](s)) return done(k, s); no[k] = 1; } next = R(5, 12); }
  function done(k, s) { n[k] = (n[k] || 0) + 1; at[k] = t; note(s, k, 'me'); next = wait(s); }

  function hostTick(s) {
    if (echo && !talking(echo.w)) { if (!need(s) && t - lastAt > TUNE.floor) { const a = rand() * 6.283, r = R(11, 15); echoes++; const d = { k: 'again', n: echo.n, x: me.x + Math.cos(a) * r, z: me.z + Math.sin(a) * r }; echo = null; emit(d); } else if (!talking(echo.w + 6)) echo = null; }
  }
  function hear(d) { // from the host. If it is a bad moment for me, I simply never heard it
    if (d.f) return forest.hear(d);     if (d.k === 'again' ? !REPEAT.test(d.n) : !FAR[d.k]) return; const s = state(); if (d.k === 'again' ? need(s) || talking(2.5) : busy(s) || d.k === last) return; if (act || (lastAt > 0 && t - lastAt < TUNE.floor)) return;
    if (d.k === 'again') again(d); else far(d.k, d.x, d.z, d.i);
    note(s, d.k, 'all'); armed = null; next = Math.max(next, TUNE.floor + R(4, 34));
  }

  function play(dt, s) { // whatever is going on right now
    if (act) { const a = act; a.t += dt; const stop = need(s) && a.k !== 'upright'; if (a.k === 'upright') { if (stand(dt, a, s)) { if (!a.told) next = R(6, 14); act = null; shade.set(0, 0, 0, 0); } }
      else if (a.t >= a.T || stop) { if (a.k === 'pass' && !stop) { const e = plant(a.x + a.rx * a.X * .75, a.z + a.rz * a.X * .75, 1.9, q => D(q, me) > 1.6); if (e) { shake(e, .9, rand() < .5); if (rand() < .5) sound('brush', height(e.x, e.z, 1.2), { gain: .16, rate: 1.15, low: 2600, ref: 2, dur: .7 }); } } act = null; shade.set(0, 0, 0, 0); }
      else { const x = (a.t / a.T * 2 - 1) * a.X; shade.set(a.x + a.rx * x, a.soft, a.z + a.rz * x, -a.w); } } // below zero: upright, from the ground and up out of sight
    if (sway) { sway.t += dt; const k = sway.k * Math.exp(-sway.t * 1.15) * smooth(0, .12, sway.t), v = U.uIt.value; if (sway.t > 4.5) sway = null; else if (v.z < k) v.set(sway.x, sway.z, k, .95); }
    if (needles?.visible) { nu.uO.value.w += dt; if (nu.uO.value.w > 4.2) needles.visible = false; }
    if (sideS) { sideS.t -= dt; if (sideS.t < 0 || !sideS.o) sideS = null; else audio.place(sideS.o.p, { x: me.x + Math.cos(me.yaw) * sideS.e * 1.7, y: me.y + 1.75, z: me.z - Math.sin(me.yaw) * sideS.e * 1.7 }); }
    if (hush > 0) { hush -= dt; if (omen && hush < omen) { omen = 0; if (!busy(s)) behind(pick(['twig', 'cloth']), s); } }
    if (look) { look.t -= dt; const x = look.x - me.x, z = look.z - me.z, d = Math.hypot(x, z) || 1, f = dir(me.yaw); if (look.t < 0) look = null; else if (me.lamp && (x * f.x + z * f.z) / d > .86) { if (rand() < TUNE.reward && !need(s)) { const o = plant(look.x, look.z, 2.4, q => D(q, me) > 1.6); if (o) { shake(o, 1.2, true); log.push({ t, k: 'turned', by: 'me', phase: s.snap.phase }); } } look = null; } }
  }
  return {
    log, TUNE, forest, get next() { return next; }, get act() { return act; }, get extra() { return extra; }, get armed() { return armed; }, get hush() { return hush > 0 ? .95 : 0; }, get clock() { return t; }, get live() { return live; }, get last() { return last; }, blocked: () => busy(state()),
    on(k, d) { forest.on(k, d); const h = TUNE.hold[k]; if (h) hold = Math.max(hold, h); if (k === 'rush' || k === 'answer' || k === 'whistle' || k === 'white' || k === 'taken') cut(); if (k === 'quiet') hold = Math.max(hold, d.s + 4); if (k === 'end') over = true; if (k !== 'scare') return false; hear(d); return true; },
    tick(dt, lights = []) { // after the flashlight has been aimed, before the picture is drawn
      lit = lights; const s = state(); hold = Math.max(0, hold - dt); const v = Math.abs(angDiff(me.yaw, yaw)) / Math.max(dt, .001), sg = Math.sign(angDiff(me.yaw, yaw)); yaw = me.yaw; turn += (v - turn) * Math.min(1, dt * 12); if (!s.playing || !s.lay || over || me.taken) { if (act) { giveBack(); act = null; shade.set(0, 0, 0, 0); } if (!s.playing || !s.lay || over) return; }
      t += dt; still = me.speed < .3 ? still + dt : 0; if (s.calling) { hold = Math.max(hold, TUNE.call); if (live.size) cut(); } play(dt, s);
      if (armed) { if (need(s) || !me.lamp || (armed.t -= dt) < 0) { armed = null; next = Math.max(next, R(6, 16)); } else if (armed.k === 'wink') { if (rand() < dt * 5 && !talking(TUNE.radio) && DO.wink(s)) { armed = null; done('wink', s); } } else if (turn > 1.5 && !talking(TUNE.radio)) { const k = armed.k; if (TURN[k](s, me.yaw + sg * (k === 'upright' ? 1.3 : clamp(turn * .16, .3, 1.1)), sg)) { armed = null; next = 30; if (k !== 'upright') done(k, s); } } }
      else if (!act && (next -= dt * (still > TUNE.still[0] ? TUNE.still[1] : 1)) <= 0) { if (busy(s) || t - lastAt < TUNE.floor) next = R(3, 9); else own(s); }
      forest.tick(dt, s); if (s.isHost) hostTick(s);
    },
    // tests: make one happen now
    test: (k, ...a) => k === 'again' ? again(...a) : far(k, ...a), get bus() { return bus; }, skip(own, all) { next = own; if (all !== undefined) forest.skip(all); }, get from() { return from; }, now(k) { const s = state(); if (TURN[k]) return TURN[k](s, me.yaw); return DO[k] ? DO[k](s) : (hear({ k, x: me.x + 30, z: me.z }), true); },
  };
}
