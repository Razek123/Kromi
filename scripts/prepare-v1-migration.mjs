// Migración Beta → Kromi v1.0 (solo ARKADEN Studio; corre en tu computadora, NUNCA en el juego).
// NO SE EJECUTA SOLO: por defecto es --dry-run (cuenta y muestra, no borra nada).
//
//   1. Firebase Console › Configuración › Cuentas de servicio › "Generar nueva clave privada"
//      → scripts/serviceAccountKey.json (ignorado por Git; NUNCA la subas).
//   2. Ensayo (no toca nada):           node scripts/prepare-v1-migration.mjs
//   3. Respaldo + reinicio real:        node scripts/prepare-v1-migration.mjs --apply --yes-reset-player-progress
//
// Qué hace con --apply:
//   · Respalda cada player_progress/{uid} en scripts/v1-migration-backup-private-<fecha>.json (privado, no va a Git).
//   · Borra player_progress/{uid} (el progreso de la Beta vuelve a 0 en la v1.0).
//   · CONSERVA intactas: users, usernames, founder_rewards, beta_testers y beta_feedback.
//   · Muestra cuántos Fundadores (founder_rewards con betaRewardsEligible) recibirán sus beneficios v1.0 al entrar
//     (founders.js: Kromi Prototipo, Kromi Prisma 01, insignia, Saltar Tutorial, +150 Esencia y ★★).
// Nada de reglas ni despliegues: las reglas con isAdmin() ya están publicadas y este script no las toca.
import { writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const HERE = dirname(fileURLToPath(import.meta.url));
const KEY = join(HERE, 'serviceAccountKey.json');
const args = process.argv.slice(2);
const APPLY = args.includes('--apply') && args.includes('--yes-reset-player-progress');
const KEEP = ['users', 'usernames', 'founder_rewards', 'beta_testers', 'beta_feedback'];
const RESET = 'player_progress';

if (args.includes('--apply') && !APPLY) {
  console.error('Para borrar de verdad añade también --yes-reset-player-progress (protección contra accidentes).');
  process.exit(1);
}
if (!existsSync(KEY)) {
  console.error('Falta scripts/serviceAccountKey.json (ver instrucciones al inicio del archivo).');
  process.exit(1);
}
initializeApp({ credential: cert(KEY) });
const db = getFirestore();

async function main() {
  console.log(`\nKromi v1.0 · migración de la Beta  [${APPLY ? 'APLICAR' : 'ENSAYO --dry-run'}]\n`);
  for (const c of KEEP) {
    const n = (await db.collection(c).count().get()).data().count;
    console.log(`  conserva  ${c.padEnd(16)} ${n} documentos`);
  }
  const founders = (await db.collection('founder_rewards').where('betaRewardsEligible', '==', true).count().get()).data().count;
  console.log(`  Fundadores elegibles para los beneficios v1.0: ${founders}`);
  const snap = await db.collection(RESET).get();
  console.log(`  reinicia  ${RESET.padEnd(16)} ${snap.size} documentos\n`);
  if (!APPLY) {
    console.log('Ensayo terminado: no se borró nada. Revisa los números y, si están bien, corre con --apply --yes-reset-player-progress.');
    return;
  }
  const backup = join(HERE, `v1-migration-backup-private-${new Date().toISOString().slice(0, 10)}.json`);
  writeFileSync(backup, JSON.stringify(snap.docs.map((d) => ({ id: d.id, data: d.data() })), null, 1));
  console.log(`Respaldo guardado en ${backup} (privado: no lo subas a Git).`);
  let done = 0;
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    for (const d of snap.docs.slice(i, i + 400)) batch.delete(d.ref);
    await batch.commit();
    done += Math.min(400, snap.docs.length - i);
  }
  console.log(`Listo: ${done} documentos de ${RESET} reiniciados. users, usernames y founder_rewards intactos.`);
}
main().catch((e) => { console.error('Error:', e.message); process.exit(1); });
