// The first seconds, the same for everybody who walks in together: black, a car door, gravel, her voice, and then your light.
const $ = i => document.getElementById(i), STEPS = [1.55, 2.06, 2.58, 3.08, 3.52], TALK = 2.95;
/** api: { audio, me, after(seconds, fn), fade(from, to, seconds), flicker(seconds), done() } */
export function makeIntro({ audio, me, after, fade, flicker, done }) {
  let on = null;
  function key(e) { if (e.type === 'keydown' && /^(F\d+|Alt|Meta|AudioVolume.*)$/.test(e.key)) return; if (e.type !== 'keydown' && !document.pointerLockElement) return; if (e.type === 'keydown') { e.preventDefault(); e.stopImmediatePropagation(); } if (e.repeat || performance.now() - on.t0 < 500) return; end(true); } // the click that catches the mouse does not skip
  const listen = f => { for (const k of ['keydown', 'pointerdown']) f(k, key, true); };
  function end(skipped) {
    const o = on; if (!o) return; on = null; listen(removeEventListener); document.body.classList.remove('intro'); for (const s of o.src) try { s?.stop(); } catch { } if (skipped) { audio.radioOff(); audio.radioClick(); }
    me.lamp = true; audio.play('click', { gain: .3, rate: 2.2, verb: .03, vary: 0, dur: .14 }); flicker(.16); fade(1, 0, .4); done();
  }
  return {
    get on() { return !!on; }, end,
    start() {
      const o = on = { t0: performance.now(), src: [] }, q = { verb: .12, vary: .03 }, at = (s, f) => after(s, () => { if (on === o) f(); }); document.body.classList.add('intro'); listen(addEventListener); me.lamp = false; fade(1, 1, 1);
      o.src.push(audio.play('caropen', { ...q, gain: .5, when: .1 }), audio.play('cardoor', { ...q, gain: .9, when: .95 }), ...STEPS.map((s, i) => audio.play('gravel', { ...q, i, gain: .42 + .05 * (i % 2), when: s })));
      at(TALK, () => { const d = audio.radio('base_intro'); at(Math.max(1.5, d - .55), () => end(false)); }); // the light comes on as she lets go of the button
    },
  };
}
