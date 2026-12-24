// V56: compress the AYU island companion for the site (three.js loads it with the meshopt decoder).
// Usage: node tools/pipeline/opt-ayu-pet.mjs   (assets-src/v56/ayu-pet.glb → dist/client/academy/assets/ayu-pet.glb)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, meshopt, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const src = 'assets-src/v56/ayu-pet.glb', out = 'website/CyberQuest-v51/dist/client/academy/assets/ayu-pet.glb';
const doc = await io.read(src);
await doc.transform(dedup(), prune({ keepAttributes: true }), weld(), resample(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
fs.mkdirSync('website/CyberQuest-v51/dist/client/academy/assets', { recursive: true });
await io.write(out, doc);
console.log('ayu-pet', (fs.statSync(src).size / 1024).toFixed(0), 'KB →', (fs.statSync(out).size / 1024).toFixed(0), 'KB');
