// v1.0 · Campaña Parte 1: assets de aventura.
//   raw-assets/cromalia-world-map-raw.png  → public/assets/maps/cromalia-overworld.webp (≤ 2560 px, q86; Parte 2)
//   raw-assets/adventure-hud-icons-raw.png → public/assets/sprites/adventure/*.webp (8 íconos, 2 × 4)
//     fila 1 · puertas de ruta: door_alchemy door_forge door_treasure door_elite
//     fila 2 · HUD, mapa y guías: skill_prismatic_shield map_boss_node map_stage_node icon_tutorial_guide
//   raw-assets/debug-adventure-part1-check.png (cuadriculado gris para revisar los 8 recortes)
// Uso: npm run slice-adventure
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { sliceIconSheet } from './lib/icon-sheet.mjs';

await mkdir('public/assets/maps', { recursive: true });
await mkdir('public/assets/sprites/adventure', { recursive: true });

const map = await sharp('raw-assets/cromalia-world-map-raw.png')
  .resize({ width: 2560, withoutEnlargement: true, kernel: 'lanczos3' })
  .webp({ quality: 86, effort: 6 }).toFile('public/assets/maps/cromalia-overworld.webp');
console.log(`✓ maps/cromalia-overworld.webp  ${map.width}×${map.height} · ${(map.size / 1024).toFixed(0)} KB`);

await sliceIconSheet({
  file: 'raw-assets/adventure-hud-icons-raw.png', rows: 2, cols: 4, outDir: 'public/assets/sprites/adventure',
  ids: ['door_alchemy', 'door_forge', 'door_treasure', 'door_elite', 'skill_prismatic_shield', 'map_boss_node', 'map_stage_node', 'icon_tutorial_guide'],
  side: 192, glow: true,   // el orbe y el foco traen halo de luz: se conserva suave
  debugPath: 'raw-assets/debug-adventure-part1-check.png',
});
