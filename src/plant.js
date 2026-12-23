// Puts everything that stands or lies in the forest into the ground, as the ground is drawn. Worked out once for each thing, the first time somebody comes near it.
import * as THREE from 'three';
// Where each model meets the ground: x, y, z in centimetres, round the middle. The trees and stumps are scans with no bottom, and these are the highest points of the open edge, so it has to be all the way under. The rest are the lowest points out at the sides.
const FOOT = {
  spruceA: [30, -5, 54, 54, -2, 32, 58, 3, 1, 58, 12, -33, 49, 20, -51, 27, 20, -57, -11, 23, -59, -36, 21, -59, -52, 14, -30, -53, 6, 2, -51, -3, 30, -6, -6, 57],
  spruceB: [4, -5, 54, 60, -2, 37, 66, 4, 1, 66, 10, -38, 37, 13, -63, 4, 18, -70, -2, 17, -69, -37, 14, -60, -52, 10, -22, -56, 9, 2, -46, 7, 29, -25, 1, 54],
  stump1: [45, 1, 74, 70, 2, 11, 64, 2, -56, 44, 3, -73, -38, 3, -77, -70, 3, -1, -68, 3, 9, -31, 2, 78],
  stump2: [10, 4, 68, 76, 3, 3, 74, 4, -16, 26, 5, -68, -22, 3, -69, -76, 3, -5, -76, 3, 2, -2, 3, 69],
  log1: [33, 4, 10, 130, 4, 2, 82, 3, -5, 32, 5, -6, -48, 4, -9, -107, 7, -5, -96, 7, 7, -29, 4, 9],
  rock1: [44, 20, 129, 68, 16, 131, 91, 54, 73, 63, 20, -9, 44, 57, -97, 31, 54, -112, -41, 41, -118, -85, 23, -106, -75, 19, -54, -100, 0, 31, -78, 11, 70, -19, 25, 98],
  rock2: [59, 6, 132, 90, 3, 109, 96, 8, 67, 45, 20, -3, 28, 19, -27, 5, 21, -59, -54, 17, -131, -116, 1, -83, -105, 1, -72, -69, 5, 8, -54, 13, 42, -6, 15, 69],
  rock3: [40, 8, 76, 80, 9, 51, 82, 9, 41, 73, 17, -4, 53, 11, -62, 13, 10, -81, -35, 8, -76, -70, 8, -52, -86, 5, -14, -98, 5, 17, -89, 6, 52, -12, 10, 83],
  rock4: [35, 38, 64, 46, 13, 46, 59, 34, 25, 79, 22, -39, 55, 3, -65, 42, 5, -71, -38, 16, -79, -81, 1, -63, -74, 3, -39, -83, 15, 39, -79, 16, 47, -32, 30, 73],
  rock5: [28, 22, 98, 34, 13, 72, 38, 8, 27, 65, 4, -60, 73, 8, -75, 35, 15, -105, -6, 20, -131, -69, 29, -66, -75, 20, -40, -63, 17, 5, -44, 25, 86, -33, 28, 98],
  rock6: [23, 13, 126, 48, 25, 102, 91, 19, 7, 70, 8, 0, 59, 17, -105, 36, 10, -104, -4, 23, -74, -25, 30, -54, -79, 28, -3, -79, 10, 25, -62, 18, 50, -2, 14, 92],
  rock7: [32, 4, 43, 41, 3, 39, 58, 4, 2, 62, 8, -23, 5, 5, -44, -23, 5, -51, -50, 10, -46, -61, 14, -9, -68, 18, 17, -34, 17, 45],
  rock8: [0, 5, 25, 52, 1, 22, 55, 2, 5, 26, 1, -26, 1, 1, -35, -18, 0, -35, -51, 2, -38, -44, 5, 6, -42, 5, 17, -18, 7, 40],
  rock9: [2, 12, 35, 52, 8, 13, 73, 1, -3, 68, 5, -15, 1, 11, -39, -23, 4, -44, -52, 7, -13, -64, 6, 8, -47, 0, 40, -45, 2, 41],
  rock10: [3, 4, 40, 58, 1, 42, 92, 7, 20, 49, 26, -33, 8, 6, -50, -43, 7, -62, -64, 9, -60, -94, 18, 9, -72, 2, 66, -51, 0, 67],
  rock11: [38, 50, 53, 55, 44, 44, 79, 58, -16, 73, 8, -43, 42, 22, -58, -22, 51, -50, -64, 13, -34, -72, 22, -17, -72, 44, 23, -44, 44, 53],
  rock12: [0, 24, 44, 66, 18, 22, 62, 0, 7, 70, 10, -35, 1, 15, -63, -25, 8, -39, -52, 3, -15, -50, 4, -8, -64, 11, 20, -30, 12, 51],
  rock13: [33, 2, 44, 64, 10, 46, 57, 20, -7, 56, 22, -17, 6, 12, -43, -16, 3, -41, -49, 34, -32, -64, 35, -8, -71, 45, 22, -3, 21, 44],
  brancha: [0, 2, 55, 1, 6, -54, -6, 1, -62, -3, 0, 63],
  branchb: [3, 1, 39, -5, 0, -22, -5, 1, -16, -2, 0, 39],
  branchc: [0, 0, 30, 5, 1, 5, 4, 2, -15, -5, 3, -23, -4, 3, -9, -1, 0, 32],
  barka: [5, 1, 17, 7, 0, 6, 7, 0, -12, -2, 1, -14, -4, 2, 0, -3, 1, 10],
  barkb: [10, 3, 23, 1, 4, 1, -6, 0, -10, -8, 2, 4, -6, 3, 13],
  barkc: [4, 0, 22, 6, 2, -13, 4, 0, -27, -6, 1, 12, -4, 1, 17],
  barkd: [1, 3, 22, 4, 3, 9, 0, 2, -23, -2, 2, -22, -4, 2, 4, -3, 1, 29],
  boot: [4, 0, 9, 4, 0, 7, 4, 0, -7, -1, 0, -11, -4, 0, -5, -4, 0, 9],
  duck: [1, 0, 11, 7, 0, -5, 5, 0, -8, -2, 0, -10, -7, 0, -5, -1, 0, 11],
  torch: [0, 2, 11, 4, 0, 0, 2, 1, -3, -2, 1, -9, -3, 1, 4, -2, 0, 11],
  car: [85, 1, 153, 85, 1, -139, -85, 1, -139, -85, 1, 153],
  gen: [25, 0, 26, 38, 2, 27, 38, 2, -27, 25, 0, -26, -26, 0, -26, -36, 1, -27, -36, 1, 26, -26, 0, 26],
  can: [14, 1, 8, 16, 1, 8, 14, 1, -8, -14, 1, -8, -17, 2, -8, -14, 1, 8],
  table: [30, 1, 30, 31, 0, 30, 32, 0, -30, -32, 0, -30, -31, 0, 30, -30, 1, 30],
  tower: [108, -34, 108, 108, -34, -108, -108, -34, -108, -108, -34, 108],
  shed: [221, 0, 80, 263, 0, -21, 69, 0, -128, -125, 0, -218, -164, -10, -143, -163, -3, 162, -103, 0, 216],
  lean: [114, -30, 89, 114, -30, -99, -114, -30, -99, -114, -30, 89],
  root: [-7, 12, 130, 48, 5, 134, 185, 13, 85, 196, 30, 29, 206, 88, -25, 188, 117, -79, 161, 151, -108, 65, 148, -125, 36, 146, -131, -38, 132, -120, -119, 106, -105, -167, 86, -68, -199, 46, -23, -206, 21, 33, -111, 11, 104, -108, 11, 105],
  log2: [-165, 0, -20, -170, 5, 15, 195, 58, -20, 195, 58, 15], // lies on one branch and the far end
};
FOOT.snag = FOOT.spruceB; FOOT.ball = [6, 0, 0, -3, 0, 5, -3, 0, -5];
// [how far under the lowest point of the foot goes, how far it may be pushed down from where it would lie by itself, how steeply it may lean]. Metres at size 1
const HOW = { spruce: [.06, 9, .45], snag: [.06, 9, .45], stump: [.06, 9, .5], log: [.05, .16, .6], rock: [.12, .45, .5], pebble: [.06, .3, .5], branch: [.025, .08, .6], bark: [.012, .035, .7], root: [.08, 9, .45], car: [.02, .06, .3], shed: [.02, 9, .3], find: [.012, .05, .7], house: [.02, 9, 0] };
const Y = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), n = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4(), k = new THREE.Matrix4();
// o: a thing from the layout. G(x, z): height of the ground as it is drawn, bare: as the layout knows it. Sets o.y and o.m
export function plant(o, G, bare) {
  const t = o.type.replace('pebble', 'rock'), F = FOOT[t], how = HOW[o.type.match(/^(spruce|snag|stump|log|rock|pebble|branch|bark|root|car|shed|)/)[0] || (/tower|lean|table/.test(t) ? 'house' : 'find')], tree = /spruce|snag|root|car|shed/.test(t), s = o.s, c = Math.cos(o.ry), d = Math.sin(o.ry); q.setFromAxisAngle(a.set(Math.cos(o.ta), 0, Math.sin(o.ta)), o.tilt).multiply(q2.setFromAxisAngle(Y, o.ry));
  let gx = 0, gz = 0; const most = how[2];
  if (F) { // the plane through the ground under the whole foot, seen from the foot
    let N = 0, X = 0, Z = 0, H = 0, xx = 0, zz = 0, xz = 0, xh = 0, zh = 0; for (let i = 0; i < F.length; i += 3) { const x = (F[i] * c + F[i + 2] * d) * .01 * s, z = (F[i + 2] * c - F[i] * d) * .01 * s, h = G(o.x + x, o.z + z) - F[i + 1] * .01 * s; N++; X += x; Z += z; H += h; xx += x * x; zz += z * z; xz += x * z; xh += x * h; zh += z * h; }
    xx -= X * X / N; zz -= Z * Z / N; xz -= X * Z / N; xh -= X * H / N; zh -= Z * H / N; const D = xx * zz - xz * xz; if (D > 1e-9) { gx = (xh * zz - zh * xz) / D; gz = (zh * xx - xh * xz) / D; }
    const l = Math.hypot(gx, gz); if (l > most) { gx *= most / l; gz *= most / l; }
  } else if (!/young|sapling/.test(t)) { const e = .3; gx = (G(o.x + e, o.z) - G(o.x - e, o.z)) / 2 / e; gz = (G(o.x, o.z + e) - G(o.x, o.z - e)) / 2 / e; }
  if (tree) { m.makeRotationFromQuaternion(q).scale(v.setScalar(s)); k.set(1, 0, 0, 0, gx, 1, gz, 0, 0, 0, 1, 0, 0, 0, 0, 1); m.premultiply(k); } // the trunk stays upright and only the roots follow the slope: everything moves straight up or down, more the further out it is
  else m.makeRotationFromQuaternion(q.premultiply(q2.setFromUnitVectors(Y, n.set(-gx, 1, -gz).normalize()))).scale(v.setScalar(s));
  if (F) { let lo = 1e9, sum = 0; for (let i = 0; i < F.length; i += 3) { v.set(F[i], F[i + 1], F[i + 2]).multiplyScalar(.01).applyMatrix4(m); const h = G(o.x + v.x, o.z + v.z) - v.y; sum += h; if (h < lo) lo = h; } lo -= how[0] * s; o.y = most ? Math.max(lo, sum * 3 / F.length - how[1] * s) : Math.min(o.y, lo); } // what people built stands upright and only goes deeper, if a corner hangs
  else o.y += G(o.x, o.z) - bare(o.x, o.z); // plants: as deep as the layout says
  m.setPosition(o.x, o.y, o.z); return o.m = m.toArray(new Float32Array(16));
}
