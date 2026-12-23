import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { U, patch, groundMaterial } from './materials.js';
import { rng, smooth, lerp, asset } from './util.js'; import { plant } from './plant.js';
import { drawingTexture, posterTexture, tapeTexture } from './paper.js'; import { laySheet } from './sheet.js';

const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader();
export const loadGLB = n => gl.loadAsync(asset(n + '.glb'));
const NAMES = { stump1: 'tree_stump_01', stump2: 'tree_stump_02', log1: 'dead_tree_trunk', log2: 'dead_tree_trunk_02', branch: 'dry_branches_medium_01_', bark: 'bark_debris_01_', fern: 'fern_02_', shrub: 'shrub_02_' };
const G1 = ['mid_a', 'mid_b', 'mid_c', 'tall_a', 'tall_b', 'tall_c'];
function srcName(t) {
  let m; if (NAMES[t]) return NAMES[t]; if ((m = t.match(/^(branch|bark|fern|shrub)([a-d])$/))) return NAMES[m[1]] + m[2];
  if ((m = t.match(/^grassD(\d)$/))) return 'grass_medium_02_' + 'abcde'[m[1] - 1]; if ((m = t.match(/^grassG(\d)$/))) return 'grass_medium_01_' + G1[m[1] - 1] + '_LOD0';
  if ((m = t.match(/^(rock|pebble)(\d+)$/))) return `rock_moss_set_0${m[2] < 7 ? 1 : 2}_rock${String(m[2]).padStart(2, '0')}`; return t;
}

// Downloads are kept for the next forest. One that failed may be tried again.
const kept = {}, once = (k, f) => kept[k] ??= f().catch(e => { delete kept[k]; throw e; });
export async function loadAssets(q, progress) {
  const part = {}, size = {}, show = () => { let a = 0, b = 0; for (const k in size) { a += size[k] * (part[k] || 0); b += size[k]; } progress(a / b); };
  const j = (k, w, f) => { size[k] = w; return once(k, () => f(e => { if (e.lengthComputable) { part[k] = e.loaded / e.total * .97; show(); } })).then(v => { part[k] = 1; show(); return v; }); };
  const tex = (f, srgb) => tl.loadAsync(asset('ground/' + f + '.webp')).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  const [trees, props, places, ...ground] = await Promise.all([j('trees', 8, on => gl.loadAsync(asset('trees.glb'), on)), j('props', 28, on => gl.loadAsync(asset('props.glb'), on)), j('places', 2, on => gl.loadAsync(asset('places.glb'), on)), ...[0, 1, 2].map(i => j(`g${i}_${q.tex}`, q.tex === '4k' ? 13 : 5, () => Promise.all([tex(`g${i}_diff_${q.tex}`, 1), tex(`g${i}_nor_${q.tex}`), tex(`g${i}_orh`)]).then(([d, n, h]) => ({ d, n, h }))))]);
  for (const g of ground) for (const k in g) g[k].anisotropy = q.aniso; return { trees, props, places, ground };
}

export class World {
  constructor(scene, lay, as, q) {
    this.root = scene; this.scene = new THREE.Group(); scene.add(this.scene); this.lay = lay; this.q = q; this.sets = new Map(); this.bins = []; this.as = as; this.lib = {}; const mats = new Map();
    for (const g of [as.trees, as.props, as.places]) g.scene.traverse(o => { if (o.isMesh) o.material = this.mat(o.material, mats, q); });
    for (const g of [as.trees, as.props, as.places]) for (const o of g.scene.children) this.lib[o.name.replace(/\.\d+$/, '')] = o;
  }
  *grow() { this.terrain(this.as.ground, this.q); yield; this.props(); this.places(); yield; this.tape(); yield; yield* this.buildSets(); } // in steps, so the page can breathe in between
  mat(m, cache, q) {
    if (cache.has(m)) return cache.get(m); const n = m.name, tr = /^(bark$|twig|trunk_)/.test(n), leaf = /twig|fern|shrub|grass/.test(n), veg = /fern|shrub|grass/.test(n);
    for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = q.aniso;
    if (leaf) { m.transparent = false; m.alphaTest = .5; m.side = THREE.DoubleSide; m.depthWrite = true; } else if (!/glass/.test(n)) { m.transparent = false; }
    m.metalness = /searchlight|torch|flashlight/.test(n) ? m.metalness : 0; m.envMapIntensity = 0;
    patch(m, { wind: tr ? 'attr' : veg ? 'y' : 0, leaf, damp: /glass/.test(n) ? 0 : leaf ? .72 : /football|duck|boots|torch|chair|table/.test(n) ? .85 : .78, dark: /grass_medium_01|fern/.test(n) ? .55 : /twig/.test(n) ? .8 : /grass_medium_02/.test(n) ? .62 : .72 });
    cache.set(m, m); return m;
  }
  parts(name) { const o = this.lib[name]; if (!o) { console.warn('missing model', name); return []; } const r = []; o.updateMatrixWorld(true); o.traverse(c => { if (c.isMesh) r.push([c.geometry, c.material, c.matrixWorld]); }); return r; }
  clone(name) { const g = new THREE.Group(); for (const [ge, m, mw] of this.parts(name)) { const k = new THREE.Mesh(ge, m); k.applyMatrix4(mw); k.castShadow = k.receiveShadow = true; g.add(k); } return g; }
  // The ground is laid out in tiles as you get near them, so a big forest loads as fast as a small one. You never see more than a few of them.
  terrain(ground, q) { this.ground = new THREE.Group(); this.scene.add(this.ground); this.gmat = groundMaterial(ground, q.pom); this.tiles = new Map(); const B = this.lay.BASE; this.lay_(B.x, B.z - 9, 22); }
  lay_(cx, cz, rad, max = 1e9) { const T = 12, a = v => Math.floor(v / T); for (let i = a(cx - rad); i <= a(cx + rad); i++) for (let j = a(cz - rad); j <= a(cz + rad); j++) { const k = i * 4096 + j, x = (i + .5) * T, z = (j + .5) * T; if (this.tiles.has(k) || Math.hypot(x, z) > this.lay.R + 22 || (Math.max(Math.abs(x - cx), Math.abs(z - cz)) > T * .5 + 5 && max-- <= 0)) continue; this.tiles.set(k, this.tile(i * T, j * T, T)); }
    if (this.tiles.size > 150) for (const [k, o] of this.tiles) { const c = o.geometry.boundingSphere.center; if (Math.hypot(c.x - cx, c.z - cz) > 50) { this.ground.remove(o); o.geometry.dispose(); this.tiles.delete(k); } } }
  groundAt(x, z) { // the ground as it is drawn: straight between the corners of the tiles. bare() has bumps that are smaller than those
    const e = 12 / Math.round(12 * this.q.grid / 212), i = Math.floor(x / e), j = Math.floor(z / e), u = x / e - i, v = z / e - j, H = (a, b) => this.lay.bare((i + a) * e, (j + b) * e), b = H(1, 0), c = H(0, 1); if (u + v < 1) { const a = H(0, 0); return a + (b - a) * u + (c - a) * v; } const d = H(1, 1); return d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  tile(x0, z0, T) {
    const n = Math.round(T * this.q.grid / 212), H = this.lay.bare, B = this.lay.BASE, w = n + 3, h = new Float32Array(w * w), e = T / n, p = new Float32Array((n + 1) ** 2 * 3), nr = new Float32Array(p.length), mx = new Float32Array((n + 1) ** 2 * 2), ix = new Uint16Array(n * n * 6); let lo = 1e9, hi = -1e9;
    for (let j = 0, k = 0; j < w; j++) for (let i = 0; i < w; i++) h[k++] = H(x0 + (i - 1) * e, z0 + (j - 1) * e);
    for (let j = 0, k = 0, t = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) { const x = x0 + i * e, z = z0 + j * e, m = (j + 1) * w + i + 1, y = h[m], nx = h[m - 1] - h[m + 1], nz = h[m - w] - h[m + w], l = Math.hypot(nx, 2 * e, nz); p.set([x, y, z], k * 3); nr.set([nx / l, 2 * e / l, nz / l], k * 3); if (y < lo) lo = y; if (y > hi) hi = y;
      const pd = Math.min(this.lay.pathD(x, z), Math.hypot(x - B.x, z - B.z) - 4.5, Math.abs(this.lay.streamD(x, z)) - 1.7); mx[k * 2] = (1 - smooth(.35, 1.7, pd)) * .95; mx[k * 2 + 1] = smooth(.44, .6, this.lay.n1(x * .13 + 50, z * .13, 3)); if (i < n && j < n) { const b = k + n + 1; ix.set([k, b, k + 1, k + 1, b, b + 1], t); t += 6; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setAttribute('mixw', new THREE.BufferAttribute(mx, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + T / 2, (lo + hi) / 2, z0 + T / 2), Math.hypot(T * .71, (hi - lo) / 2 + .3)); const o = new THREE.Mesh(g, this.gmat); o.receiveShadow = true; this.ground.add(o); return o;
  }
  tape() { // strips of reflective barrier tape knotted round trunks
    const t = tapeTexture(), m = patch(new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .4 }), { retro: 2.9 }), geos = [];
    this.tapeMat = m; const r = rng(3); this.tapes = [new THREE.Group(), new THREE.Group()]; this.scene.add(...this.tapes); this.tapes[1].visible = false; let to = this.tapes[0];
    // measure each trunk so the tape sits on the bark instead of floating round it
    const prof = {}, M = new THREE.Matrix4(), v = new THREE.Vector3();
    const rc = new THREE.Raycaster(), hits = [], slice = (type, y) => { const ms = prof[type] ??= this.parts(type).filter(([, mt]) => !/twig/.test(mt.name)).map(([g, , mw]) => { const k = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); k.applyMatrix4(mw); k.updateMatrixWorld(true); return k; });
      const R = Array.from({ length: 12 }, (_, i) => { rc.set(new THREE.Vector3(0, y, 0), new THREE.Vector3(Math.sin(i / 12 * 6.2832), 0, Math.cos(i / 12 * 6.2832))); rc.far = .6; hits.length = 0; rc.intersectObjects(ms, false, hits); return hits.map(h => h.distance).find(d => d > .05) || 0; }); // from the core outward: the first wall is the bark
      const md = [...R].filter(Boolean).sort((a, b) => a - b)[3] || .13; return R.map(d => d && d < md * 1.35 ? d : md); };
    for (const s of [...this.lay.tape, ...this.lay.lure]) { if (s === this.lay.lure[0]) to = this.tapes[1]; const o = s.tree; M.fromArray(o.m || this.place(o)); const prf = slice(o.type, (s.y - o.y) / o.s), rad = an => { const u = ((an / 6.2832) % 1 + 1) % 1 * 12, i = u | 0; return lerp(prf[i], prf[(i + 1) % 12], u - i) + .008; };
      const N = 28, P = [], UV = [], IX = [], yl = (s.y - o.y) / o.s; for (let i = 0; i <= N; i++) { const an = i / N * 6.2832, rr = rad(an), sag = Math.sin(an + s.a) * .025 + Math.sin(an * 3 + s.a) * .006; for (const e of [0, 1]) { P.push(Math.sin(an) * (rr + e * .004), yl + sag + (e - .5) * .055 / o.s, Math.cos(an) * (rr + e * .004)); UV.push(e, i / N * 2); } if (i < N) { const b = i * 2; IX.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
      const ring = new THREE.BufferGeometry(); ring.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ring.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); ring.setIndex(IX); ring.applyMatrix4(M).computeVertexNormals(); to.add(new THREE.Mesh(ring, m)); // baked in: the tree is skewed, and an object can't be
      for (let k = 0; k < 2; k++) { const L = r.r(.28, .62), g = new THREE.PlaneGeometry(.055, L, 1, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = .5 - p.getY(i) / L; p.setZ(i, v * v * .06 + Math.sin(v * 5 + k * 2) * .02); p.setX(i, p.getX(i) + v * v * (k ? .05 : -.04)); p.setY(i, p.getY(i) - L / 2); } g.computeVertexNormals(); const q = new THREE.Mesh(g, m), al = s.a + 1.2 + k * .3; v.set(Math.sin(al) * (rad(al) + .008), yl + Math.sin(al + s.a) * .025, Math.cos(al) * (rad(al) + .008)).applyMatrix4(M); const an = Math.atan2(v.x - o.x, v.z - o.z); q.position.copy(v); q.rotation.y = an; to.add(q); } }
    for (const [i, s] of this.lay.tape.entries()) if (i % 3 === 1 && Math.abs(this.lay.streamD(s.x, s.z)) > 3) { const L = r.r(.5, 1.3), g = new THREE.PlaneGeometry(.055, L, 1, 14), p = g.attributes.position, a = r() * 6.28, x0 = s.x + Math.sin(a) * .7, z0 = s.z + Math.cos(a) * .7; for (let k = 0; k < p.count; k++) { const v = p.getY(k) / L, x = x0 + Math.cos(a) * (v * L) + Math.sin(v * 7 + i) * .1, z = z0 - Math.sin(a) * (v * L) + p.getX(k); p.setXYZ(k, x, this.groundAt(x, z) + .015 + Math.abs(Math.sin(v * 11 + i)) * .05, z); } g.computeVertexNormals(); this.tapes[1].add(new THREE.Mesh(g, m)); } // torn off, on the ground where it used to be
  }
  props() {
    const L = this.lay, H = L.height, S = this.scene, B = L.BASE; this.traceObjs = [];
    const at = (o, x, z, ry = 0, dy = 0, s = 1) => { o.position.set(x, H(x, z) + dy, z); o.rotation.y = ry; o.scale.setScalar(s); S.add(o); return o; };
    const tb = this.rest(at(this.clone('outdoor_table_chair_set_01_table'), B.x + 2.2, B.z + 1.2, .4), 'table'); const c = at(this.clone('outdoor_table_chair_set_01_chair_01'), B.x + 3.1, B.z + 1.9, 2.4); c.rotation.z = 1.45; c.position.y += .22;
    this.search = at(this.clone('portable_searchlight'), B.x + 2.2, B.z + 1.2, Math.PI + .1, .73); this.search.position.y = tb.matrix.elements[13] + .73;
    // the missing-person notice, on the tree closest to the path
    let bt = null, bd = 99; for (const t of L.trees) if (t.type[0] !== 'y') { const d = Math.hypot(t.x - (B.x - 2), t.z - (B.z - 9)); if (d < bd) { bd = d; bt = t; } }
    const po = new THREE.Mesh(new THREE.PlaneGeometry(.34, .48, 8, 8), patch(new THREE.MeshStandardMaterial({ map: posterTexture(), roughness: .55, side: THREE.DoubleSide }), { key: 'paper' })), an = Math.atan2(B.x - bt.x, B.z - bt.z), rr = .17 * bt.s; { const p = po.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getX(i) ** 2) * 2.2 + Math.max(0, p.getY(i) - .1) * Math.max(0, p.getX(i)) * 1.2); po.geometry.computeVertexNormals(); }
    po.position.set(bt.x + Math.sin(an) * (rr + .05), bt.y + 1.62, bt.z + Math.cos(an) * (rr + .05)); po.rotation.y = an; S.add(po); this.poster = po; this.posterTree = bt;
    // five traces
    const T = L.traces, mk = [() => at(this.clone('rubber_boots_dirty_l'), T[0].x, T[0].z, .6, -.01, .78), () => { const o = at(this.clone('small_plastic_torch'), T[1].x, T[1].z, 2, .01, .9); o.rotation.x = 0; return o; }, () => laySheet(this, drawingTexture(1), T[2], Math.atan2(L.route[2][3].x - T[2].x, L.route[2][3].z - T[2].z), 1).sheet, () => at(this.clone('dirty_football'), T[3].x, T[3].z, 1, -.01, .95), () => at(this.clone('rubber_duck_toy'), T[4].x, T[4].z, 2.4, 0, .42)];
    this.traceObjs = mk.map(f => f()); if (L.note) this.note = laySheet(this, drawingTexture(0), L.note, L.note.a, 0).sheet;
    for (const [i, t] of [[0, 'boot'], [1, 'torch'], [3, 'ball'], [4, 'duck']]) this.rest(this.traceObjs[i], t);
    this.denObj = this.rest(at(this.clone('root_cluster_01'), L.den.x, L.den.z, L.den.a), 'root');
  }
  rest(o, type) { o.matrix.fromArray(this.place({ type, x: o.position.x, z: o.position.z, s: o.scale.x, y: o.position.y, ry: o.rotation.y, tilt: 0, ta: 0 })); o.matrixAutoUpdate = false; return o; } // one of a kind, put down the way the forest is
  places() { // what people have left in the forest, and the water
    const L = this.lay, S = this.scene, at = (n, x, y, z, a, s = 1) => { const o = this.clone(n); o.position.set(x, y, z); o.rotation.y = a; o.scale.setScalar(s); o.traverse(m => { if (/glass/.test(m.material?.name)) m.castShadow = false; }); S.add(o); return o; }, on = (n, p, dy = 0, u = 0, v = 0, a = p.a, s = 1) => { const x = p.x + Math.cos(p.a) * u + Math.sin(p.a) * v, z = p.z - Math.sin(p.a) * u + Math.cos(p.a) * v; return at(n, x, L.bare(x, z) + dy, z, a, s); }, [b, t] = L.cross;
    this.bridge = at('bridge', b.x, b.y + b.up, b.z, b.a); this.broken = at('bridge_b', b.x, b.y + b.up, b.z, b.a); this.broken.visible = false; at('dead_tree_trunk', t.x, t.y + t.up - .6, t.z, t.a + Math.PI / 2, 2.22);
    for (const n of ['tower', 'shed']) this.rest(on(n, L[n]), n); this.rest(on('lean', L.gen), 'lean'); this.rest(on('portable_generator', L.gen, 0, .1, .05), 'gen'); this.rest(on('metal_jerrycan', L.gen, 0, -.62, -.4, L.gen.a + .7), 'can');
    const car = this.rest(on('car', L.CAR), 'car'); L.CAR.at = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(car.matrix); const door = this.clone('car_door'); door.position.set(.86, 0, -.225); car.add(door); const m = {}; car.traverse(o => { const k = o.material?.name.match(/^car_(dome|head|tail)$/)?.[1]; if (k) m[k] = o.material; }); this.car = { g: car, door, ...m };
    const n = 230, x0 = -L.R - 20, e = -2 * x0 / n, P = [], IX = []; for (let i = 0; i <= n; i++) { const x = x0 + i * e, z = L.streamZ(x), dz = (L.streamZ(x + .5) - L.streamZ(x - .5)), h = Math.hypot(1, dz); for (const k of [-2.15, 2.15]) P.push(x - dz / h * k, L.level(x) - .42, z + k / h); if (i < n) { const v = i * 2; IX.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(IX); g.computeVertexNormals(); this.water = new THREE.Mesh(g, waterMaterial()); this.water.receiveShadow = true; S.add(this.water);
  }
  second(on) { this.tapes[0].visible = this.bridge.visible = !on; this.tapes[1].visible = this.broken.visible = on; } // the way back: the bridge is down, and somebody has been at the tape
  *buildSets() {
    const cap = { big: 420, small: 900 }, seen = new Set(); this.lay.near(0, 0, 190, o => seen.add(o.type));
    const mk = (type, model, big) => { const n = big ? cap.big : cap.small, attr = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16).setUsage(THREE.DynamicDrawUsage), ms = this.parts(model).map(([g, m, mw]) => { const ge = unpack(g, mw), im = new THREE.InstancedMesh(ge, m, 1); im.instanceMatrix = attr; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.count = 0; this.scene.add(im); return im; }); return { attr, ms, n, cap: n }; };
    for (const t of seen) { yield; const model = srcName(t), big = /spruce|snag|young|rock|stump|log/.test(t), s = { hi: mk(t, model, big), big }; if (this.lib[model + '_l']) s.lo = mk(t, model + '_l', big); s.hgt = /spruce|snag/.test(t) ? 7 : /young/.test(t) ? 2 : .5; s.far = big ? this.q.far : /fern|shrub|sapling|branch/.test(t) ? this.q.mid : this.q.near; s.shadow = !/bark|pebble|grass/.test(t) || this.q.pom > 12; for (const l of [s.hi, s.lo]) if (l && !s.shadow) l.ms.forEach(m => m.castShadow = false); this.sets.set(t, s); }
  }
  // Another party code means another forest. Shared models and textures stay, everything built for this one goes.
  dispose() { this.root.remove(this.scene); this.scene.traverse(o => { if (o.isInstancedMesh) return; o.geometry?.dispose(); for (const m of [].concat(o.material || [])) if (m.map?.isCanvasTexture) m.map.dispose(); }); this.gmat.dispose(); for (const s of this.sets.values()) for (const l of [s.hi, s.lo]) if (l) for (const m of l.ms) { m.geometry.dispose(); m.dispose(); } for (const g of this.as.ground) for (const k in g) g[k].dispose(); }
  place(o) { // where a tree or a stone stands, worked out the first time somebody comes near it
    return plant(o, (x, z) => this.groundAt(x, z), this.lay.bare);
  }
  // Refill instance buffers with only what can matter this frame.
  update(cam, others = [], light = 0) { const F = 1 + .35 * light; // the big light throws trunks into relief further off
    const f = this._f ??= new THREE.Frustum(), pm = this._pm ??= new THREE.Matrix4(), sp = this._sp ??= new THREE.Sphere(); f.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const cx = cam.position.x, cz = cam.position.z, lod2 = (this.q.lod * (1 + .7 * light)) ** 2;
    for (const s of this.sets.values()) { s.hi.k = 0; if (s.lo) s.lo.k = 0; } this.lay_(cx, cz, this.q.far * F + 3, 2); for (const g of this.tapes) if (g.visible) for (const o of g.children) { const c = o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere), v = sp.center.copy(c.center).applyMatrix4(o.matrixWorld); o.visible = Math.hypot(v.x - cx, v.z - cz) < 24; } for (const o of this.ground.children) { const b = o.geometry.boundingSphere; o.visible = Math.hypot(b.center.x - cx, b.center.z - cz) < b.radius + this.q.far * F; }
    this.lay.near(cx, cz, this.q.far * F, o => { const s = this.sets.get(o.type), dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz; if (d2 > s.far * s.far * F * F) return; if (d2 > 9) { sp.center.set(o.x, o.y + s.hgt * o.s * .6, o.z); sp.radius = s.hgt * o.s * .75 + 1.6; if (!f.intersectsSphere(sp) && !others.some(p => (p.x - o.x) ** 2 + (p.z - o.z) ** 2 < 100)) return; }
      const l = s.lo && d2 > lod2 ? s.lo : s.hi; if (l.k < l.cap) l.attr.array.set(o.m || this.place(o), l.k++ * 16); });
    let tri = 0; for (const s of this.sets.values()) for (const l of [s.hi, s.lo]) if (l) { if (l.k) { l.attr.clearUpdateRanges(); l.attr.addUpdateRange(0, l.k * 16); l.attr.needsUpdate = true; } for (const m of l.ms) { m.count = l.k; m.visible = l.k > 0; tri += l.k * m.geometry.index.count / 3; } } this.tris = tri;
  }
}
// Black water, slowly on its way past. It shows nothing but the light you point at it.
const waterMaterial = () => patch(new THREE.MeshStandardMaterial({ color: 0x0a0d0b, roughness: .16, metalness: 0, envMapIntensity: 0, side: THREE.DoubleSide }), { key: 'water', extra: s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime; varying vec2 vW; float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); } float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); } float ww(vec2 p){ return wn(p * vec2(2.2, 4.) - vec2(uTime * 1.1, 0.)) * .6 + wn(p * vec2(6., 9.) - vec2(uTime * 2.3, uTime * .4)) * .28 + wn(p * 17. - vec2(uTime * 3.1, 0.)) * .12; }`)
    .replace('#include <normal_fragment_maps>', `{ float e = .03, a = ww(vW); vec3 n = normalize(vec3((a - ww(vW + vec2(e, 0.))) / e * .05, 1., (a - ww(vW + vec2(0., e))) / e * .05)); normal = normalize((viewMatrix * vec4(n, 0.)).xyz); }`);
} });
// Files store positions as small integers; expand to floats before scaling or they clip.
function unpack(g, mw) {
  const o = new THREE.BufferGeometry(); o.setIndex(g.index); for (const k of ['position', 'normal', 'uv', '_wind']) { const a = g.attributes[k]; if (!a) continue; const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); o.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); }
  return o.applyMatrix4(mw);
}
