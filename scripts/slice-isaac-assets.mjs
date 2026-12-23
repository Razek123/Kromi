// v1.0 · Pulido «Isaac»: suelo del Mundo 3, pilares/rompibles exclusivos por mundo y arcos del Muro Norte.
//   raw-assets/world3-floor-raw.png        → public/assets/maps/world3-floor.webp (fondo de arena, ≤ 1920 px)
//   raw-assets/pillars-breakables-raw.png  → public/assets/sprites/props/*.webp (3 filas × 4)
//     fila 1 · Mundo 1: pillar_stone_moss  barrel_wood    barrel_wood_dmg    barrel_wood_broken
//     fila 2 · Mundo 2: pillar_crystal     geode_crystal  geode_crystal_dmg  geode_crystal_broken
//     fila 3 · Mundo 3: pillar_obsidian    urn_obsidian   urn_obsidian_dmg   urn_obsidian_broken
//   raw-assets/isaac-doorways-raw.png      → public/assets/sprites/adventure/door_*_arch.webp (1 × 4)
//   raw-assets/debug-isaac-assets-check.png (y -doors-check.png): recortes sobre cuadriculado gris
// Uso: npm run slice-isaac
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { sliceIconSheet } from './lib/icon-sheet.mjs';

await mkdir('public/assets/maps', { recursive: true });
await mkdir('public/assets/sprites/props', { recursive: true });
await mkdir('public/assets/sprites/adventure', { recursive: true });

const floor = await sharp('raw-assets/world3-floor-raw.png')
  .resize({ width: 1920, withoutEnlargement: true, kernel: 'lanczos3' })
  .webp({ quality: 80, effort: 6 }).toFile('public/assets/maps/world3-floor.webp');
console.log(`✓ maps/world3-floor.webp  ${floor.width}×${floor.height} · ${(floor.size / 1024).toFixed(0)} KB`);

await sliceIconSheet({
  file: 'raw-assets/pillars-breakables-raw.png', rows: 3, cols: 4, outDir: 'public/assets/sprites/props',
  ids: ['pillar_stone_moss', 'barrel_wood', 'barrel_wood_dmg', 'barrel_wood_broken',
    'pillar_crystal', 'geode_crystal', 'geode_crystal_dmg', 'geode_crystal_broken',
    'pillar_obsidian', 'urn_obsidian', 'urn_obsidian_dmg', 'urn_obsidian_broken'],
  trimH: 200, glow: true, bgD: 56, minSpeck: 260,   // astillas grandes sí; motas lejanas no
  debugPath: 'raw-assets/debug-isaac-assets-check.png',
});

await sliceIconSheet({
  file: 'raw-assets/isaac-doorways-raw.png', rows: 1, cols: 4, outDir: 'public/assets/sprites/adventure',
  ids: ['door_alchemy_arch', 'door_forge_arch', 'door_treasure_arch', 'door_elite_arch'],
  trimH: 300, glow: true, bgD: 56,
  debugPath: 'raw-assets/debug-isaac-doors-check.png',
});
