// Address of a file in public/assets. In a build it carries the stamp of its content (vite.config.js).
export const asset = p => { const v = import.meta.env.PROD && __STAMPS[p]; return 'assets/' + p + (v ? '?v=' + v : ''); };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) { let a = seed >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.pick = l => l[f() * l.length | 0]; return f; }
export function noise2(seed) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(h(i, j), h(i + 1, j), a), lerp(h(i, j + 1), h(i + 1, j + 1), a), b); };
  return (x, y, o = 3) => { let s = 0, a = .5, t = 0; for (let k = 0; k < o; k++) { s += a * n(x, y); t += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; } return s / t; };
}
export class Emitter { l = {}; on(k, f) { (this.l[k] ??= []).push(f); return this; } emit(k, ...a) { (this.l[k] || []).forEach(f => f(...a)); } }
