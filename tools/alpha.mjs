// Packs colour + alpha maps into RGBA PNGs. usage: node tools/alpha.mjs <rawDir>
import sharp from 'sharp'; const R = process.argv[2];
const M = { twig: ['fir_tree_01/textures/fir_tree_01_twig_diff_2k.jpg', 'fir_tree_01', 2048], fern: ['fern_02/textures/fern_02_diff_2k.jpg', 'fern_02', 2048], shrub: ['shrub_02/textures/shrub_02_diff_1k.jpg', 'shrub_02', 1024], grass1: ['grass_medium_01/textures/grass_medium_01_diff_1k.jpg', 'grass_medium_01', 1024], grass2: ['grass_medium_02/textures/grass_medium_02_diff_1k.jpg', 'grass_medium_02', 1024] };
await Promise.all(Object.entries(M).map(async ([k, [d, a, n]]) => {
  const al = await sharp(`${R}/models/${a}/alpha.png`).resize(n, n).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const c = await sharp(`${R}/models/${d}`).resize(n, n).removeAlpha().raw().toBuffer(); const o = Buffer.alloc(n * n * 4), ch = al.info.channels;
  for (let i = 0; i < n * n; i++) { o[i * 4] = c[i * 3]; o[i * 4 + 1] = c[i * 3 + 1]; o[i * 4 + 2] = c[i * 3 + 2]; o[i * 4 + 3] = al.data[i * ch]; }
  await sharp(o, { raw: { width: n, height: n, channels: 4 } }).png({ compressionLevel: 3 }).toFile(`${R}/${k}_rgba.png`); console.log(k, ch);
}));
