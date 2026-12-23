// What it hears you say, and what it keeps of it. Your own browser decides which words are worth keeping and tells the others when they were said, never what was said.
// Everyone cuts the same words out of the sound they had anyway, so two people standing together hear the same line. Only in memory, gone after the night. Turned off: nobody keeps anything of you.
import { clamp } from './util.js'; import { VOICE_RANGE } from './sim.js';
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), NOW = () => performance.now() / 1000;
export const PICK = 1e7; // from here up, the number in a 'voice' event is a clip and not a throw of the dice
export const TUNE = { // seconds and metres
  age: 180, apart: 12, call: 5,          // how old before it is used. Between two that are kept, and when it was a shout
  most: 32, night: [4, 6], gap: 40,      // kept of each person, used of each person in a night, between two of the same person
  near: 12, find: 22, live: 15, lure: 45, // a light that calls you may use newer words than the rest.
                                         // together is closer than this. Just after a find. Someone who is taken must have been quiet this long
  level: .05, lift: 5, clip: .07,        // where a weak microphone is lifted to, how much at most, how loud a copied line is
};
// Runs next to the sound. For everyone: how loud they are and whether they are talking, measured against their own room. For you: where a few words begin and end. It remembers five seconds.
export const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor(o) { super(); const own = this.own = !!o.processorOptions?.own; this.mode = own ? 1 : 0; this.r = new Float32Array(sampleRate * 5 | 0); this.w = this.k = this.lv = this.a = this.b = this.n = this.l = this.q = 0; this.fl = .002; this.u = null; this.jobs = [];
    this.port.onmessage = ({ data: d }) => { if (d.stop) this.off = true; if (d.mode !== undefined) { this.mode = d.mode; this.u = null; if (!d.mode) { this.r.fill(0); this.jobs = []; } } if (d.cut !== undefined && this.mode) this.jobs.push({ id: d.cut, at: this.w - d.ago * sampleRate - .15 * sampleRate | 0, n: (d.len + .85) * sampleRate | 0, due: this.w + Math.max(.5, .75 + d.len - d.ago) * sampleRate }); }; }
  copy(a, n) { const o = new Float32Array(n), L = this.r.length; for (let i = 0; i < n; i++) { const p = a + i; if (p >= 0 && p >= this.w - L && p < this.w) o[i] = this.r[p % L]; } return o; }
  done() { const u = this.u, S = sampleRate; this.u = null; if (u.v / u.f < .4) return; let a = u.a, z = Math.min(this.w, u.z + .1 * S | 0); if (this.mode === 1) { if (u.z - u.s < .4 * S) return; } else { if (z - a > 1.8 * S) a = u.cuts.find(c => z - c <= 1.8 * S) ?? -1; if (a < 0 || z - a < .6 * S) return; } a = Math.max(0, a); const seg = this.copy(a, z - a); this.port.postMessage({ seg, ago: (this.w - a) / S, len: (z - a) / S }, [seg.buffer]); }
  process(i) { if (this.off) return false; const d = i[0][0]; if (!d) return true; const S = sampleRate, L = this.r.length, N = d.length; let e = 0; for (let j = 0; j < N; j++) e += d[j] * d[j]; if (this.mode) for (let j = 0; j < N; j++) this.r[(this.w + j) % L] = d[j]; this.w += N; e /= N; this.lv = Math.max(Math.sqrt(e), this.lv * .985); this.a += e; this.b += e; this.k++;
    if (this.own && this.mode && this.k % 4 === 0) { const F = Math.sqrt(this.a / 4), T = 4 * N; this.a = 0; let u = this.u; if (!u) { if (F > Math.max(.009, this.fl * 4.5)) this.u = { a: this.w - T - .12 * S | 0, s: this.w - T, z: this.w, cuts: [], f: 1, v: 1 }, this.q = 0; } else { u.f++; if (F > Math.max(.005, this.fl * 2.4)) { if (this.q > .11 * S) u.cuts.push(this.w - T - .05 * S | 0); this.q = 0; u.z = this.w; u.v++; } else this.q += T; if (this.q > .34 * S || (this.mode === 1 && this.w - u.s > 3.2 * S)) this.done(); } }
    if (this.k % 12 === 0) { const E = Math.sqrt(this.b / 12); this.b = 0; this.fl = E < this.fl ? this.fl + (E - this.fl) * .3 : Math.min(.03, Math.max(.0004, this.fl) * 1.004); const on = E > Math.max(.0022, this.fl * 3.2); if (on) { this.n = Math.min(this.n + 1, 150); this.l += (Math.log(E) - this.l) / this.n; } this.port.postMessage({ lv: this.lv, on, sp: this.n > 14 ? Math.exp(this.l) : 0 }); }
    if (this.jobs.length && this.w > this.jobs[0].due) { const j = this.jobs.shift(), pcm = this.copy(j.at, j.n); this.port.postMessage({ cut: j.id, pcm }, [pcm.buffer]); } return true; } });`;

const ears = (audio, id) => audio.heard.get(id) || audio.heard.set(id, { segs: [], clips: [], lv: 0, on: false, sp: 0, k: 1, spoke: -99 }).get(id);
/** Listen to one voice: 'self', or somebody else's id. */
export function tap(audio, id, node) {
  const h = ears(audio, id), c = audio.c; if (!c.audioWorklet) return h; h.node?.port.postMessage({ stop: 1 }); const t = h.node = new AudioWorkletNode(c, 'tap', { numberOfOutputs: 0, processorOptions: { own: id === 'self' } }); h.mode = null;
  t.port.onmessage = ({ data: m }) => {
    if (m.lv !== undefined) { h.lv = m.lv; h.on = m.on; h.sp = m.sp; if (m.on) h.spoke = NOW(); if (id !== 'self') even(audio, id, h); }
    else if (m.seg) { if (audio.memory?.words(h, m)) return; h.segs.push(buffer(c, m.seg, 0, m.seg.length).buf); if (h.segs.length > 3) h.segs.shift(); } // the radio check: only for yourself
    else if (m.pcm) { const q = h.clips.find(q => q.i === m.cut); if (q) Object.assign(q, fit(c, m.pcm, q.len)); }
  }; node.connect(t); return h;
}
// A weak microphone is lifted to where the others are, while they talk. In the pauses it goes back, or you would hear their room. Shouts stay shouts: it follows the last minutes, not the last word.
function even(audio, id, h) { const v = audio.voices.get(id)?.a, want = h.sp ? clamp(TUNE.level / h.sp, 1, TUNE.lift) : 1, k = h.on ? want : 1; if (!v || Math.abs(k - h.k) < .04 * h.k) return; h.k = k; v.gain.setTargetAtTime(k, audio.c.currentTime, h.on ? .035 : .16); }

function buffer(c, x, a, n) { const b = c.createBuffer(1, n, c.sampleRate), y = b.getChannelData(0), i = Math.min(n >> 1, c.sampleRate * .012 | 0), o = Math.min(n >> 1, c.sampleRate * .05 | 0); let e = 0; for (let j = 0; j < n; j++) { const v = (x[a + j] || 0) * Math.min(1, j / i, (n - j) / o); y[j] = v; e += v * v; } return { buf: b, k: clamp(TUNE.clip / (Math.sqrt(e / n) + 1e-5), .5, 6) }; }
/** The words reached us a little later than the message about them, nobody knows how much. They are where most of the sound is, with silence right after. */
function fit(c, x, len) { const st = c.sampleRate / 200 | 0, n = x.length / st | 0, w = len * 200 | 0, s = [0]; for (let i = 0; i < n; i++) { let e = 0; for (let j = i * st; j < (i + 1) * st; j++) e += x[j] * x[j]; s.push(s[i] + Math.sqrt(e / st)); } const at = i => s[i + w] - s[i] - 1.5 * (s[Math.min(n, i + w + 40)] - s[i + w]); let best = 0; for (let i = 0; i + w <= n; i++) best = Math.max(best, at(i)); let a = -1, b = 0; for (let i = 0; i + w <= n; i++) if (at(i) > best * .992) { if (a < 0) a = i; b = i; } return best / w < .0012 ? {} : buffer(c, x, Math.max(0, a + b >> 1) * st, w * st); }

/** api: { audio, net, me, others, store, state(): { snap, playing, ended, voice }, hello() } */
export function makeMemory({ audio, net, me, others, store, state, hello }) {
  let on = store.get('clips') !== '0', n = 0, last = -99, phase = 0, foundAt = -99, loud = 0, got = {}, turns = {}; const key = id => id === net.id ? 'self' : id, alive = s => s.playing && !s.ended;
  const alone = (p, P, s) => { for (const q of P) if (q.id !== p.id && q.ready && !s.snap.taken[q.id] && D(p, q) < TUNE.near) return false; return true; }, gait = v => v > 2.4 ? 2 : v > .4 ? 1 : 0;
  const forget = h => { h.clips.length = 0; };
  const keep = (h, q) => { h.clips.push(q); if (h.clips.length > TUNE.most) { const i = h.clips.findIndex(q => q.used); h.clips.splice(i < 0 ? 0 : i, 1); } }; // the same rule in every browser, so everyone keeps the same ones
  net.on('vc', (d, id) => { const h = audio.heard.get(id), o = others.get(id); if (!h?.node || !o || o.quiet || !Array.isArray(d)) return; const [i, ago, len, tag] = d.map(Number); if (!(i >= 0 && ago > 0 && ago < 4 && len >= .5 && len <= 2)) return; keep(h, { i, len, tag: tag | 0, at: NOW() - ago }); h.node.port.postMessage({ cut: i, ago, len }); });
  net.on('leave', id => { audio.heard.get(id)?.node?.port.postMessage({ stop: 1 }); audio.heard.delete(id); });
  const friend = (d, P) => { // calling from a light, to someone who has lost the rest: anybody they know, best of all a shout. Nothing to use, and it whistles instead
    const t = NOW(), ids = [d.who, ...[...P.keys()].filter(i => i !== d.who)].filter(i => i !== d.tg); d.who = 'kid'; if (!(audio.c?.currentTime >= (audio.radioEnd || 0))) return;
    for (const id of ids) { const L = (audio.heard.get(key(id))?.clips || []).filter(q => q.buf && !q.used && t - q.at > TUNE.lure); if (!L.length) continue; const v = q => (q.tag & 16 ? 2 : 0) + Math.min(1, q.len) + Math.random() * .8, q = L.map(q => [v(q), q]).sort((a, b) => b[0] - a[0])[0][1]; q.used = true; d.who = id; d.n = PICK + q.i; return; }
  };
  const self = {
    TUNE, get on() { return on; }, get clips() { return Object.fromEntries([...audio.heard].map(([k, h]) => [k, h.clips])); },
    set(v) { on = v; store.set('clips', v ? '1' : '0'); if (!on) { const h = audio.heard.get('self'); if (h) forget(h); } hello(); paint(); },
    met(o, quiet) { o.quiet = quiet; if (quiet) { const h = audio.heard.get(o.id); if (h) forget(h); } }, // they have said no, or changed their mind
    clear() { for (const h of audio.heard.values()) { forget(h); h.segs.length = h.used = 0; } got = {}; turns = {}; phase = 0; foundAt = last = -99; },
    words(h, m) { // you said something short. True when the menu has no use for it
      const s = state(); if (!alive(s)) return false; const t = NOW(), shout = loud > .7; if (!on || me.taken || s.snap.taken[net.id] || t - last < (shout ? TUNE.call : TUNE.apart)) return true; last = t; const P = [...others.values()].map(o => ({ ...o.t, id: o.id })), q = { i: n++, len: m.len, at: t - m.ago, tag: (alone({ ...me, id: net.id }, P, s) ? 1 : 0) | gait(me.speed) << 1 | (t - foundAt < TUNE.find ? 8 : 0) | (shout ? 16 : 0) };
      Object.assign(q, buffer(audio.c, m.seg, 0, m.seg.length)); keep(h, q); loud = 0; net.send('vc', [q.i, +m.ago.toFixed(3), +m.len.toFixed(3), q.tag]); return true;
    },
    tick(dt) { // who may be remembered right now
      const s = state(), go = alive(s); if (go && s.snap.phase !== phase) { if (s.snap.phase > phase) foundAt = NOW(); phase = s.snap.phase; } loud = Math.max(loud - dt * .35, s.voice || 0);
      for (const [id, h] of audio.heard) { if (!h.node) continue; const m = id === 'self' ? go ? on && !me.taken ? 2 : 0 : 1 : go && !others.get(id)?.quiet && !s.snap.taken[id] ? 2 : 0; if (m !== h.mode) { h.mode = m; h.node.port.postMessage({ mode: m }); if (go && id === 'self') h.segs.length = 0; } }
    },
    /** The host, before everybody is told: which line, if any of them fits. Otherwise it is the boy. */
    cast(d, P) {
      if (d.who === 'kid' || d.who === undefined) return; const s = state(), id = d.who, t = NOW(), h = audio.heard.get(key(id)), own = P.get(id), tg = P.get(d.tg), solo = id === d.tg, [a, b] = TUNE.night, cap = a + (id.charCodeAt(0) + id.charCodeAt(1)) % (b - a + 1); if (d.lure === 2) return friend(d, P); d.who = 'kid'; if (!h || !(audio.c?.currentTime >= (audio.radioEnd || 0))) return;
      if (!solo && own) { if (s.snap.taken[id] ? t - h.spoke < TUNE.live : Math.min(D(own, d), tg ? D(own, tg) : 99) < VOICE_RANGE[Math.min(s.snap.phase, 6)] + 3) return; } if (h.clips.filter(q => q.used).length >= cap || (h.used || 0) >= cap || (got[d.tg] || 0) >= b || t - (turns[id] ?? -99) < TUNE.gap) return;
      const L = h.clips.filter(q => q.buf && !q.used && t - q.at > TUNE.age); if (!L.length) return; const m = tg ? { al: alone(tg, [...P.values()], s) ? 1 : 0, g: gait(tg.speed) } : { al: 1, g: 1 }, find = t - foundAt < TUNE.find;
      let q = null, bs = -1; for (const c of L) { const k = ((c.tag & 1) === m.al ? 2 : 0) + ((c.tag >> 1 & 3) === m.g ? 1.2 : 0) + (c.tag & 8 ? find ? 1.5 : -.4 : 0) + (d.lure ? c.tag & 16 ? 1.5 : 0 : c.tag & 16 && !m.al ? -.5 : 0) + Math.random() * .6; if (k > bs) { bs = k; q = c; } }
      q.used = true; h.used = (h.used || 0) + 1; got[d.tg] = (got[d.tg] || 0) + 1; turns[id] = t; d.who = id; d.n = PICK + q.i;
    },
    /** Something to say in the voice of `who`: the one the host chose, or any that is old enough. Null when there is nothing, false for not a sound. */
    take(who, n) {
      const h = audio.heard.get(who), s = state(); if (!h) return null; if (n >= PICK) { const q = h.clips.find(q => q.i === n - PICK); if (q) q.used = true; return q?.buf ? q : null; }
      if (!alive(s)) return who !== 'self' ? null : !on ? false : h.segs.length ? { buf: h.segs[n % h.segs.length], k: 1 } : null; const L = h.clips.filter(q => q.buf && !q.used && NOW() - q.at > TUNE.age), q = L[n % L.length]; if (q) q.used = true; return q || null;
    },
  };
  // ---- the line in the menu, and the one in the pause menu
  const spots = []; function paint() { for (const [p, b] of spots) { p.firstChild.textContent = on ? 'It may use your voice in the game. ' : 'It will not use your voice in the game. '; b.textContent = on ? 'Turn this off' : 'Turn this on'; } }
  for (const [where, how] of [['mymic', 'after'], ['pmic', 'after']]) { const at = document.getElementById(where); if (!at) continue; const p = document.createElement('p'), b = document.createElement('button'); p.className = 'note clips'; b.type = 'button'; b.className = 'link'; b.style.cssText = 'display:inline;font-size:inherit;padding:0'; b.onclick = () => self.set(!on); p.append('', b); at[how](p); spots.push([p, b]); } paint();
  audio.memory = self; return self;
}
