// A sheet of paper that has lain on the forest floor for a day: it follows the ground under it, it has been folded four times, one corner has started to curl, and a stone keeps it there.
import * as THREE from 'three'; import { U, patch } from './materials.js'; import { rng, smooth } from './util.js';
export const SIZE = [.42, .297]; // a page from a big drawing pad
const FOLD = t => 1 - Math.abs(Math.abs(t) - .5) * 2; // flat in the middle and at the edge, a ridge halfway
/** p: { x, z }, a: which way is up on it. Returns { sheet, stone }: whoever takes the sheet leaves the stone. */
export function laySheet(world, map, p, a, n) { // n: 0 or 1, which of the two
  const [W, H] = SIZE, r = rng(world.lay.seed ^ (n ? 3 : 7)), g = new THREE.PlaneGeometry(W, H, 32, 24), q = g.attributes.position, cs = Math.cos(a), sn = Math.sin(a), y0 = world.groundAt(p.x, p.z), st = { u: -.7, v: -.6 }, ph = r() * 6.28, e = r() < .5 ? -1 : 1;
  const at = (lx, lz) => [p.x + cs * lx + sn * lz, p.z - sn * lx + cs * lz];
  const lift = (u, v) => { const held = smooth(.1, .75, Math.hypot(u - st.u, (v - st.v) * .7)), c = Math.max(0, u + v * e - 1.02), d = Math.max(0, u - v * e - 1.3); // the corner that lifts, and the one that only thinks about it
    return .003 + held * (.0066 * FOLD(u) + .0045 * FOLD(v) + .0021 * (1 + Math.sin(u * 9 + ph) * Math.sin(v * 7 + ph * 2)) + .036 * c * c + .02 * d * d); };
  const worn = t => 1 - .011 * (1 + Math.sin(t * 34 + ph) * Math.sin(t * 87 + ph * 3)); // no edge is straight after a day out here
  for (let i = 0; i < q.count; i++) { let lx = q.getX(i), lz = -q.getY(i); const ex = Math.abs(lx) > W * .499, ez = Math.abs(lz) > H * .499; if (ex) lx *= worn(lz); if (ez) lz *= worn(lx * .7); const [x, z] = at(lx, lz); q.setXYZ(i, x - p.x, world.groundAt(x, z) - y0 + lift(lx / W * 2, lz / H * 2), z - p.z); } g.computeVertexNormals(); U.uSheet.value[n].set(p.x, p.z, sn, cs);
  const sheet = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ map, color: new THREE.Color(.3, .29, .26), roughness: .66, side: THREE.DoubleSide }), { key: 'sheet', retro: 1.3 })); /* grey and damp close up, and still pale from the last tree */ sheet.position.set(p.x, y0, p.z); sheet.castShadow = sheet.receiveShadow = true; world.scene.add(sheet);
  const stone = world.clone('rock_moss_set_02_rock' + r.pick(['08', '12', '07'])), b = new THREE.Box3().setFromObject(stone), s = r.r(.1, .118) / (b.max.x - b.min.x); stone.traverse(o => { if (o.isMesh) { o.material = patch(o.material.clone(), { wind: 0, leaf: false, damp: .78, dark: .72 }); o.material.color.setScalar(.5); } }); /* wet, so that it stands out from the paper */ const [x, z] = at(st.u * W / 2, st.v * H / 2); stone.scale.setScalar(s); stone.rotation.y = r() * 6.28; stone.position.set(x, world.groundAt(x, z) - (b.min.y + (b.max.y - b.min.y) * .2) * s, z); world.scene.add(stone);
  return { sheet, stone };
}
