// Packs scanned ground/bark sets: colour, normal, and AO/roughness/height in one map; 4K and 2K tiers.
import sharp from 'sharp'; import fs from 'node:fs'; const [R, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
await Promise.all(['forest_leaves_02', 'forrest_ground_01', 'mud_forest'].map(async (t, i) => {
  const f = k => `${R}/tex/${t}_${k}.jpg`;
  for (const [n, s] of [[4096, '4k'], [2048, '2k']]) { await sharp(f('diff')).resize(n, n).webp({ quality: 84 }).toFile(`${OUT}/g${i}_diff_${s}.webp`); await sharp(f('nor')).resize(n, n).webp({ quality: 86 }).toFile(`${OUT}/g${i}_nor_${s}.webp`); }
  const n = 2048, a = await sharp(f('arm')).resize(n, n).removeAlpha().raw().toBuffer(), h = await sharp(f('disp')).resize(n, n).normalise().toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true }), o = Buffer.alloc(n * n * 3), c = h.info.channels;
  for (let p = 0; p < n * n; p++) { o[p * 3] = a[p * 3]; o[p * 3 + 1] = a[p * 3 + 1]; o[p * 3 + 2] = h.data[p * c]; }
  await sharp(o, { raw: { width: n, height: n, channels: 3 } }).webp({ quality: 86 }).toFile(`${OUT}/g${i}_orh.webp`);
}));
console.log(fs.readdirSync(OUT).map(f => f + ' ' + (fs.statSync(OUT + '/' + f).size / 1e6).toFixed(1)).join('\n'));
