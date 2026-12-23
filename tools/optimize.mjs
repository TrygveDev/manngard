// Shrinks GLBs for the web: WebP textures, quantised + meshopt geometry. usage: optimize.mjs <in> <out> <maxTex> [smallRegex]
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { dedup, prune, resample, quantize, meshopt, weld } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'node:fs';
const [IN, OUT, MAX, SMALL] = process.argv.slice(2); await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(IN); const small = SMALL ? new RegExp(SMALL) : null;
await doc.transform(dedup(), prune({ keepAttributes: true, keepLeaves: true }), resample({ tolerance: 1e-4 }), weld());
const nor = new Set(doc.getRoot().listMaterials().map(m => m.getNormalTexture()).filter(Boolean));
await Promise.all(doc.getRoot().listTextures().map(async t => { const n = t.getName() || t.getURI(); const max = small && small.test(n) ? 1024 : +MAX; const im = sharp(Buffer.from(t.getImage())); const md = await im.metadata(); const a = md.hasAlpha && (await im.stats()).channels[3].min < 250;
  let p = sharp(Buffer.from(t.getImage())); if (!a) p = p.removeAlpha(); const b = await p.resize(Math.min(max, md.width), Math.min(max, md.height), { fit: 'inside' }).webp({ quality: nor.has(t) ? +(process.env.NQ || 84) : 82, alphaQuality: 95 }).toBuffer(); t.setImage(new Uint8Array(b)).setMimeType('image/webp').setURI(''); }));
doc.createExtension(ALL_EXTENSIONS.find(e => e.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true);
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }));
await io.write(OUT, doc); console.log(OUT.split('/').pop(), (fs.statSync(IN).size / 1e6).toFixed(1), '->', (fs.statSync(OUT).size / 1e6).toFixed(1), 'MB');
