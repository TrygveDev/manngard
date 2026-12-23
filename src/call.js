// Calling for him. Shout (or blow the whistle), stand still, and he knocks three times from where the next thing lies.
// Here: telling a shout from ordinary talk, the dot that shows it, the line that says what to do, and a little help for people who are stuck.
import { clamp, damp, lerp } from './util.js';
const $ = i => document.getElementById(i), dB = v => 20 * Math.log10(v + 1e-6);

/** How loud a voice is in this stretch of sound. It takes the middle pieces, not the loudest: a key or a click only fills one of them, a voice fills them all. */
export function steady(b) { const n = b.length >> 3, e = []; for (let i = 0; i < 8; i++) { let s = 0; for (let j = i * n, z = j + n; j < z; j++) s += b[j] * b[j]; e.push(s / n); } e.sort((x, y) => x - y); return Math.sqrt((e[2] + e[3] + e[4]) / 3); }

// Loudness only, and always against your own ordinary voice. With the browser's gain control on, ordinary talk measured -22 dB (85th percentile)
// for microphones 20 dB apart and -16 on a hot one, shouts -6 to -13. So: 5 dB over your own talk, for a third of a second in all. A name has soft sounds in the middle, so a dip only takes a little of it away.
const OVER = 5, HOLD = .33, TOP = -9;
export class Shout {
  constructor(ref = -22) { this.h = new Float32Array(61); for (let d = -6; d <= 2; d++) this.h[clamp(Math.round(ref + d) + 60, 0, 60)] += .1; this.ref = ref; this.best = -99; this.heard = 0; this.L = -99; this.mins = new Array(12).fill(0); this.minT = 0; this.floor = -70; this.over = 0; this.nearT = 0; this.run = 0; this.gap = 9; this.armed = true; this.ease = 0; }
  get thr() { return Math.max(-46, this.floor + 14, Math.min(TOP, Math.max(this.ref, this.best - 3) + OVER) - this.ease); }
  get size() { return clamp(1 + (this.L - this.thr) / 20, 0, 1.25); } // 1 is a call
  push(v, dt) { // returns 'call', 'near' (a real try, just not loud enough) or ''
    const L = this.L = dB(v), m = this.mins; if ((this.minT += dt) > .25) { this.minT = 0; m.shift(); m.push(0); } m[11] = Math.min(m[11], L); this.floor = clamp(Math.min(...m), -90, -20); // quietest moment of the last three seconds: a fan is part of the room, not a voice
    const on = L > this.floor + 10 && L > -56, thr = this.thr, loud = L > thr; let out = '';
    if (on) { this.run += dt; this.gap = 0; } else if ((this.gap += dt) > .7 && this.run) { if (this.nearT > .3 && this.armed && this.run < 2.6) { out = 'near'; this.ease = Math.min(3, this.ease + 1.5); } this.run = this.nearT = 0; }
    if (on && (!loud || this.run > 2.5)) { this.learn(L, dt * (L < this.ref - 17 ? .1 : 1)); if (this.run > 2.5) this.ease = 0; } // a shout is not how you talk. Someone who is this loud for a whole sentence, is
    this.over = loud ? this.over + dt * (1 + Math.min(.6, (L - thr) / 10)) : Math.max(0, this.over - dt * .5); if (!loud && L > thr - 4) this.nearT += dt;
    if (this.armed && this.over >= HOLD) { this.armed = false; this.off = 0; this.ease = this.nearT = 0; return 'call'; }
    if (!this.armed) { this.off = L < thr - 3 ? this.off + dt : 0; if (this.off > .45) { this.armed = true; this.over = 0; } } return out;
  }
  learn(L, w) { const h = this.h; h[clamp(Math.round(L) + 60, 0, 60)] += w; let s = 0; for (const x of h) s += x; if (s > 20) { const k = 20 / s; for (let i = 0; i < 61; i++) h[i] *= k; s = 20; } let q = s * .15, i = 60; while (i > 0 && (q -= h[i]) > 0) i--; this.ref = lerp(this.ref, i - 60, Math.min(1, w * 2)); if ((this.heard += w) > 3) this.best = Math.max(this.best, this.ref); }
}

/** api: { audio, me, store, say(text, seconds), ask(kind, data), after(seconds, fn), state(): { snap, playing, lay, rush, id, name(id) } } */
export function makeCall({ audio, me, store, say, ask, after, state }) {
  const root = $('mic'), dot = root.querySelector('.dot'), ring = root.querySelector('.ring'), obj = $('obj'), told = {}, tell = (k, s, d) => { if (told[k]) return false; told[k] = 1; say(s, d); return true; };
  let ear = new Shout(+store.get('voice') || undefined), src = null, size = 0, shape = 1, calls = 0, wait = null, hush = 0, idle = 0, t = 0, sig = null, objT = 0, objIn = 0, tab = false, whistleT = 0, mutedT = 0, pulseT = 0, saveT = 0, voice = 0, foot = 0, warm = 0;
  const mic = () => !audio.stream ? 'none' : audio.muted || audio.stream.getAudioTracks()[0]?.muted ? 'muted' : '';
  const free = () => !$('sub').classList.contains('on') && !((audio.radioEnd || 0) > (audio.c?.currentTime || 0));
  const goal = s => { const n = s.snap.phase, sp = s.snap.split, gone = Object.keys(s.snap.taken).find(i => i !== s.id && s.snap.t - s.snap.taken[i].t > 10); if (me.taken) return (s.out && s.goal) || 'Someone has to find your light.'; if (sp && sp.ids.includes(s.id)) return !sp.solo ? 'Find the others. Do not be alone when it comes.' : s.snap.act === 2 ? 'Get to a place you know before it comes.' : 'Get back to the tape before it comes.'; if (s.goal) return s.goal; return (s.snap.kid.found ? "Get Iver home. Never shine your light at what is behind you." : n < 5 ? `Find what he dropped. ${n} of 5. Follow the tape.` : 'Five of five. Call Iver, stand still, walk to the three knocks.') + (gone ? ` ${s.name(gone) || 'Someone'} is gone. Find their light.` : ''); };
  function call(w) { calls++; wait = { t: 0, moved: 0 }; root.classList.remove('call'); void root.offsetWidth; root.classList.add('call'); pulseT = .9; ask('call', { w }); if (calls === 1) say('Now stand still and listen.', 4); }
  addEventListener('keydown', e => { if (/INPUT|SELECT/.test(e.target.tagName)) return; const s = state(); if (!s.playing || $('pause').classList.contains('on') || $('card').classList.contains('in')) return; if (e.code === 'Tab') { e.preventDefault(); tab = true; } if (e.code === 'KeyQ' && !e.repeat && !me.taken && whistleT <= 0) { whistleT = 3; audio.whistle(); call(1); } });
  addEventListener('keyup', e => { if (e.code === 'Tab') tab = false; }); addEventListener('blur', () => { tab = false; });
  return {
    get hush() { return hush; }, get ear() { return ear; }, get wait() { return wait; }, get voice() { return voice; }, told,
    on(k, d) { // events from the host
      const s = state(), at = () => ({ x: d.x, y: s.lay.height(d.x, d.z) + 1.2, z: d.z }), carry = () => { const p = at(), r = Math.hypot(p.x - me.x, p.z - me.z), k = r > 20 ? (20 + (r - 20) * .22) / r : 1; return { ...p, x: me.x + (p.x - me.x) * k, z: me.z + (p.z - me.z) * k }; }; // a whistle is made to be heard: the way it comes from is true, the distance is kinder than the trees would be
      if (k === 'whistle') { if (d.id !== s.id) { audio.whistle(carry()); if (d.id && calls && !s.snap.split) after(9, () => { if (!state().rush) tell('all', 'Call at the same time, from different places, then stand still. He knocks longer.', 6); }); } }
      else if (k === 'answer') { audio.knocks(at(), d.all ? 1.6 : 1); if (d.all) after(2.1, () => audio.knocks(at(), 1.6)); if (wait) wait.ans = wait.t; idle = Math.min(idle, 60); if (!told.knock) after(2.3, () => tell('knock', 'Three knocks. That was him. Walk towards it.', 5)); }
      else if (k === 'white') idle = Math.max(idle, 50); else return false; return k !== 'white';
    },
    tick(dt) {
      const s = state(), b = audio.ear(), state0 = mic(), rush = !!s.rush && !me.taken; if (audio.micSrc !== src) { if (src) ear = new Shout(); src = audio.micSrc; }
      const ev = b ? ear.push(steady(b), dt) : ''; if (b && ear.heard > 5 && (saveT += dt) > 20) { saveT = 0; store.set('voice', Math.round(ear.best)); }
      whistleT -= dt; mutedT -= dt; pulseT -= dt; if (pulseT < 0) root.classList.remove('call'); root.style.visibility = s.playing && !me.taken ? 'visible' : 'hidden'; if (!s.playing) return; t += dt;
      if (ev && !me.taken) { if (state0) { if (ev === 'call' && mutedT < 0) { mutedT = 12; say('Your microphone is off. Press M, then call again.', 5); } } else if (ev === 'call') { if (whistleT < 1.6) call(0); } else if (!calls && t > 14) tell('near', 'Louder than that. The whole forest has to hear it.', 4); }
      // the dot: the ring is where the forest hears you. When it comes for you the ring closes in, and then it takes almost nothing.
      const k = !b || state0 ? 0 : rush ? Math.min(1.25 / .45, audio.loud / .3) * .45 : ear.size; size = damp(size, k, k > size ? 32 : 9, dt); shape = damp(shape, rush ? .45 : 1, 6, dt); const hit = rush && (size > .45 || whistleT > 1.5); { const base = Math.max(ear.ref, ear.best - 3), v = b && !state0 && ear.run > 0 ? clamp((ear.L - base + 5) / (ear.thr - base + 5)) : 0; voice = damp(voice, v, v > voice ? 24 : 5, dt); } // for the forest: nothing for a whisper, a half for ordinary talk, one for a shout. Always against your own voice
      root.classList.toggle('off', !!state0); root.classList.toggle('rush', rush); root.classList.toggle('hit', hit); if (hit && !s.rush.said) { s.rush.said = 1; say('It can hear you.', 2); }
      foot = damp(foot, Math.max(s.trod || 0, me.speed > 2.4 ? .85 : me.speed > 1 ? .3 : me.speed > .3 ? .1 : 0), me.speed > 2.4 ? 5 : 4, dt); warm = damp(warm, s.snap.heat?.[s.id] || 0, 2.5, dt); // the dot is all the noise you make, feet too. The more it has heard, the closer the ring comes, and the redder
      const loud = Math.max(size, foot), near = shape * (1 - .42 * warm), w = clamp((warm - .22) * 1.5), glow = root.classList.contains('off') ? 'block' : ''; dot.style.display = ring.style.display = glow; dot.style.transform = `scale(${(.1 + .9 * loud).toFixed(3)})`; dot.style.opacity = (.2 + .65 * clamp(loud)).toFixed(2); ring.style.transform = `scale(${near.toFixed(3)})`; ring.style.opacity = (rush ? 1 : Math.max(wait && !wait.ans ? .55 : .1 + .55 * clamp(loud * 1.4), .85 * w)).toFixed(2); ring.style.borderColor = w > .02 && !rush ? `color-mix(in srgb, var(--tape) ${Math.round(w * 100)}%, var(--pale))` : ''; ring.style.boxShadow = w > .02 ? `0 0 ${(w * 16).toFixed(1)}px color-mix(in srgb, var(--tape) ${Math.round(w * 70)}%, transparent)` : '';
      // after a call the forest goes quiet with you, for as long as you stand still
      if (wait) { wait.t += dt; if (me.speed > .3) wait.moved += dt; if (!wait.ans && wait.moved > 2.5 && calls < 4) tell('still', 'He only answers when you stand still.', 4); if (wait.t > (wait.ans ? wait.ans + 2 : 13)) wait = null; } hush = wait && me.speed < .3 ? .6 : 0;
      // what to do
      const now = goal(s); if (sig !== now) { objIn = sig === null ? 6 : 1.5; sig = now; idle = 0; } if (objIn > 0 && (objIn -= dt) <= 0) objT = 9; objT -= dt; idle += dt; if (idle > 150) { idle = 0; objT = 8; } if (obj.textContent !== sig && (objT > 0 || tab)) obj.textContent = sig; obj.classList.toggle('on', objT > 0 || tab);
      if (!rush && !me.taken && !s.snap.split && !['near', 'circle'].includes(s.snap.it.m) && free()) { if (audio.stream && audio.muted && t > 3) tell('muted', 'Your microphone is off. M turns it on.', 4); if (state0 === 'none' && t > 38) tell('none', 'You have no microphone. Press Q to whistle, he answers that too. Esc turns a microphone on.', 7); if (!calls && idle > 75 && t > 60 && s.snap.phase < 5 && !s.snap.kid.found) tell('lost', state0 ? 'Lost the tape? Blow your whistle with Q, then stand still and listen.' : 'Lost the tape? Call his name out loud, then stand still and listen.', 6); }
    },
  };
}
