// The same people, night after night. The page is never loaded again: the lines between you, the microphones and how loud you have set each other stay as they are. Only the forest is swapped.
// The forest is drawn from the party code and the number of the night, so everybody works out the same one without asking, also someone who comes in through the old link. net.js carries the number.
const $ = i => document.getElementById(i), el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
export const forest = (room, round) => round ? room + '.' + round : room;

// ---- things that only live for one night. They are thrown away and made again, so nobody has to remember what they remember
const made = [];
/** anew({ scene, audio }, () => makeSomething(...)) gives you that something, and a new one every night. */
export function anew(home, make) {
  const m = { home, make, cur: null, undo: [] }; born(m); made.push(m);
  return new Proxy({}, { get: (_, k) => { const v = m.cur[k]; return typeof v === 'function' ? v.bind(m.cur) : v; }, set: (_, k, v) => { m.cur[k] = v; return true; }, has: (_, k) => k in m.cur });
}
function born(m) { // what it hangs on the window, in the scene and on the audio while it is being made comes down with it
  const { scene, audio } = m.home, had = new Set(scene.children), own = new Map(Object.keys(audio).filter(k => typeof audio[k] === 'function').map(k => [k, audio[k]])), hung = [];
  for (const t of [window, document]) t.addEventListener = function (...a) { hung.push([t, a]); return EventTarget.prototype.addEventListener.apply(t, a); };
  try { m.cur = m.make(); } finally { delete window.addEventListener; delete document.addEventListener; }
  const kids = scene.children.filter(o => !had.has(o)), fns = Object.keys(audio).filter(k => typeof audio[k] === 'function' && audio[k] !== own.get(k)); m.kids = kids;
  m.undo = [() => { for (const [t, [k, f, o]] of hung) t.removeEventListener(k, f, o); }, () => { for (const o of kids) { scene.remove(o); o.geometry?.dispose(); o.material?.dispose?.(); } }, () => { for (const k of fns) if (own.has(k)) audio[k] = own.get(k); else delete audio[k]; }];
}
/** keep: what in the scene belongs to more than one night */
function renew(scene, audio, base, keep) {
  for (const m of [...made].reverse()) { const c = m.cur; try { c.reset?.(); c.dispose?.(); for (const k in c.on && typeof c.on === 'object' ? c.on : {}) c.on[k].s?.stop?.(); for (const o of c.shots || []) o.stop?.(.2); } catch (e) { console.warn('old night', e); } for (const f of m.undo) f(); }
  for (const o of [...scene.children]) if (!base.has(o) && !keep.has(o)) scene.remove(o); buses(audio); for (const m of made) born(m);
}
function buses(audio) { // water, engines and tunes that are still running stay behind on the old ones
  const c = audio.c; if (!c || !audio.verb) return; const swap = (k, to) => { const old = audio[k]; if (!old || !to) return; const g = audio[k] = c.createGain(); g.connect(to); old.gain.cancelScheduledValues(0); old.gain.setTargetAtTime(0, c.currentTime, .06); setTimeout(() => old.disconnect(), 700); }, room = audio.room || {};
  audio.radioOff(); audio.radioEnd = 0; for (const k of ['fxBus', 'mus']) swap(k, room[k] || audio.master); swap('wood', audio.bed); swap('woodWet', audio.verb); audio.verb.disconnect(); const v = c.createGain(); v.gain.value = .9; audio.verb.connect(v).connect(audio.fxBus);
}

/** api: { net, audio, scene, others, menu, state(): { playing, ended, isHost, hostId, entered }, night(round), claim(), hello(), over(), keep(): things in the scene that stay } */
export function makeParty(api) {
  const { net, audio, scene, others, state } = api, base = new Set(scene.children); let since = 0, t = 0, late = null; for (const m of made) for (const o of m.kids) base.delete(o);
  const names = l => { const n = l.map(o => o.name || 'Volunteer'); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n.at(-1) : n[0]; }, here = o => o.r === net.round, next = o => o.r + (o.e ? 1 : 0);
  /** On to the next night. Whoever clicks first opens it, the rest come after. */
  function again() { const r = Math.max(net.round + 1, ...[...others.values()].filter(o => o.r !== undefined).map(next)); go(r); api.menu.again(); }
  function go(r) { since = 0; late = null; try { api.night(r); } catch (e) { console.error(e); location.reload(); } } // the link still has the code in it
  async function leave() { await Promise.race([net.leave(), new Promise(r => setTimeout(r, 700))]).catch(() => { }); location.hash = ''; location.reload(); }
  return {
    again, leave, renew: () => renew(scene, audio, base, new Set(api.keep())),
    /** The end card is up. The button on it, a small way out, and who has gone on already. */
    card(box) { const b = box.querySelector('button'); if (!b) return; b.onclick = () => again(); late = el('p', { className: 'note' }); const out = el('button', { type: 'button', className: 'link', textContent: others.size ? 'Leave the party' : 'Back to the front page', onclick: () => leave() }); out.style.marginTop = '0'; b.after(late, out); this.tell(); },
    tell() { if (!late) return; const on = [...others.values()].filter(o => o.r > net.round), inside = on.filter(o => o.g), wait = on.filter(o => !o.g), s = [inside.length ? `${names(inside)} went back in.` : '', wait.length ? `${names(wait)} ${wait.length > 1 ? 'are' : 'is'} waiting at the notice board.` : ''].filter(Boolean).join(' '); if (late.textContent !== s) late.textContent = s; late.hidden = !s; },
    /** Somebody said hello. If they are a night ahead of someone who is only standing at the notice board, that is where the party is. */
    met(o) { const s = state(); if (!s.playing && next(o) > net.round) go(next(o)); },
    /** Not in the same night as me, or the night is over: no body, no steps. True when that is all there is to it. */
    away(o, dt) { const s = state(); if (!s.ended && here(o)) return false; const b = o.body; if (b) { b.g.visible = false; if (b.lamp) b.lamp.visible = b.lens.visible = false; } audio.seat(o.id, dt, s.ended ? o.g && !here(o) : s.playing || o.g); return true; },
    tick(dt) { // somebody has to lead. The one who did last time, if they come along. Otherwise, after a while, the first of those who did
      if ((t -= dt) > 0) return; t = .5; this.tell(); const s = state(); if (s.playing || !s.entered || !net.round || s.isHost) return; const L = [...others.values()].filter(here); if (L.some(o => o.h || o.g)) { since = 0; return; } since += .5; if (since > (others.has(s.hostId) ? 10 : 1.5) && !L.some(o => o.id < net.id)) api.claim();
    },
  };
}
