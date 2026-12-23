// Downloads the CC0/MIT source assets into a raw cache folder.
// usage: node tools/fetch-assets.mjs <cacheDir>
import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[2]; const UA = { 'User-Agent': 'asset-fetch-script/1.0' };
const jobs = [];
const add = (url, file) => jobs.push([url, path.join(out, file)]);
const J = async u => (await fetch(u, { headers: UA })).json();
const models = { fir_tree_01: '2k', fir_sapling: '1k', dead_tree_trunk: '2k', dead_tree_trunk_02: '2k', fern_02: '2k', tree_stump_01: '2k', tree_stump_02: '2k', pine_roots: '2k', root_cluster_01: '2k', dry_branches_medium_01: '2k', bark_debris_01: '1k', rock_moss_set_01: '2k', rock_moss_set_02: '2k', boulder_01: '2k', shrub_02: '1k', shrub_04: '1k', grass_medium_01: '1k', grass_medium_02: '1k', portable_searchlight: '2k', rubber_boots: '1k', rubber_duck_toy: '1k', small_plastic_torch: '1k', dirty_football: '1k', vintage_flashlight: '1k', outdoor_table_chair_set_01: '1k', moss_01: '1k', portable_generator: '1k', metal_jerrycan: '1k' };
for (const [m, res] of Object.entries(models)) {
  const f = await J(`https://api.polyhaven.com/files/${m}`); const g = f.gltf[res].gltf;
  add(g.url, `models/${m}/${m}.gltf`);
  for (const [k, v] of Object.entries(g.include)) add(v.url, `models/${m}/${k}`);
}
for (const t of ['forest_leaves_02', 'forrest_ground_01', 'mud_forest', 'pine_bark', 'bark_brown_02', 'weathered_planks', 'corrugated_iron_02']) {
  const f = await J(`https://api.polyhaven.com/files/${t}`);
  for (const [k, n] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['arm', 'arm'], ['Displacement', 'disp']]) if (f[k]) add(f[k]['4k'].jpg.url, `tex/${t}_${n}.jpg`);
}
for (const id of ['1299','1300','1301','0137','2889','0495','1024','1253','1843','0555','0621','0904','0936','1763','3617','3618','1400','0218','1929','1103','2195','0313','0589','0095','0374','2593','2594','2750','0306','2352','0683','1521','0850','0312','1104','1404','0516','0510','1526']) add(`https://bigsoundbank.com/UPLOAD/mp3/${id}.mp3`, `snd/${id}.mp3`);
const RB = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets/';
const av = { 'Professions/Construction_Female_01': ['f101', ['body', 'head']], 'Professions/Gardener_Male_01': ['m106', ['body', 'head']], 'Adults/Male_Adult_04': ['m006', ['body', 'head']], 'Professions/Wood_Male_01': ['m110', ['body', 'head']], 'Children/Male_Child_01': ['cm001', ['body', 'head']], 'Adults/Male_Adult_16': ['m019', ['body', 'head']] };
for (const [p, [id, parts]] of Object.entries(av)) { const n = path.basename(p);
  add(`${RB}Avatars/${p}/Export/${n}.fbx`, `avatars/${n}/${n}.fbx`);
  for (const q of parts) for (const c of ['color', 'normal']) add(`${RB}Avatars/${p}/Textures/${id}_${q}_${c}.tga`, `avatars/${n}/${id}_${q}_${c}.tga`);
  if (['m006', 'm106'].includes(id)) add(`${RB}Avatars/${p}/Textures/${id}_opacity_color.tga`, `avatars/${n}/${id}_opacity_color.tga`);
}
for (const [d, n] of [['static', 'm_idle_breathe_01'], ['static', 'm_idle_nervous_03'], ['static', 'm_crouch_idle'], ['static', 'm_idle_look_around_01'], ['xy', 'm_walk_neutral_01'], ['xy', 'm_run_neutral_01'], ['xy', 'm_walk_bruised'], ['xy', 'm_walk_drunk'], ['xy', 'm_run_injured'], ['static', 'f_crouch_idle'], ['static', 'm_sit_chair_breathe_01']]) add(`${RB}Animations/all_animations_max_motextr_${d}/${n}.max.fbx`, `anims/${n}.fbx`);
add('https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/LICENSE.md', 'rocketbox-LICENSE.txt');
let done = 0, fail = 0; const q = jobs.filter(([, f]) => !fs.existsSync(f)); console.log(jobs.length, 'files,', q.length, 'to get');
await Promise.all(Array.from({ length: 10 }, async () => { for (let j; (j = q.shift());) { const [u, f] = j; for (let t = 0; t < 3; t++) try { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(r.status); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); done++; break; } catch (e) { if (t === 2) { fail++; console.log('FAIL', u, e.message); } } } }));
console.log('done', done, 'failed', fail);
