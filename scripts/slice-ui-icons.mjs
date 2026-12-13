// v1.0 · Recorte de la hoja de íconos de UI (2 filas × 4 columnas, fondo blanco sólido):
//   raw-assets/ui-missions-icons-raw.png → public/assets/sprites/ui-icons/*.webp
//   raw-assets/debug-ui-icons-check.png (fondo gris cuadriculado para revisar bordes)
// Uso: npm run slice-ui-icons   (el recortador vive en scripts/lib/icon-sheet.mjs)
import { sliceIconSheet } from './lib/icon-sheet.mjs';

await sliceIconSheet({
  file: 'raw-assets/ui-missions-icons-raw.png', rows: 2, cols: 4, outDir: 'public/assets/sprites/ui-icons',
  ids: ['nav_wardrobe', 'nav_upgrades', 'nav_missions', 'nav_codex', 'mission_combat', 'mission_alchemy', 'mission_waves', 'nav_trails'],
  debugPath: 'raw-assets/debug-ui-icons-check.png',
});
