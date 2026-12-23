// Your own eyes. Light off: nothing at all. Stand in it long enough and you can just about tell there is a trunk at arm's length. Light on again: too much, for a moment.
import { damp, smooth } from './util.js';
export function makeEyes() {
  const e = { t: 0, dark: 0, glare: 0, expo: 1, smear: 0 };
  e.update = (dt, light) => { // light: 0 nothing reaches you, 1 a flashlight in your hand
    if (light < .12) e.t = Math.min(e.t + dt, 16); else { if (light > .6 && e.t > 1.5) e.glare = Math.max(e.glare, .25 + .75 * smooth(1.5, 11, e.t)); e.t = damp(e.t, 0, light > .6 ? 30 : 2 * light, dt); }
    e.dark = smooth(4.5, 14, e.t); e.glare = damp(e.glare, 0, 2.1, dt); if (e.glare < .004) e.glare = 0; e.expo = 1 + e.glare * 3.2; e.smear = e.glare * .55; return e;
  };
  return e;
}
