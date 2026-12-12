// Alta masiva de la Beta Cerrada de KROMI (solo para ARKADEN Studio; corre en tu computadora, nunca en el juego).
//
//   1. Firebase Console › Configuración › Cuentas de servicio › "Generar nueva clave privada"
//      → guárdala como scripts/serviceAccountKey.json (ignorado por Git; NUNCA la subas).
//   2. Pega los correos reales en scripts/testers-private.json (ignorado por Git: el repo es público).
//      Si no existe, se usa scripts/testers-20.json (plantilla con correos de ejemplo).
//   3. npm run seed-beta            (o: node scripts/seed-beta-testers.mjs [lista.json] [--dry-run])
//
// Por cada correo:
//   · Firebase Auth: si no existe, crea la cuenta con contraseña temporal KROMI-XXXX-XXXX y emailVerified: true;
//     si ya existe, la conserva SIN tocar su contraseña.
//   · Firestore beta_testers/{correo}: activo: true, username: null, betaRewardsUnlocked: false, recompensas
//     de Fundador y rewardsClaimedInLaunch: false. Si el tester ya eligió su @usuario, no se sobrescribe nada.
//   · Exporta scripts/beta-credentials-private.csv (email,temp_password,uid,status) → PRIVADO, no va a Git.
//     Se puede correr varias veces (p. ej. al sumar testers): el CSV conserva las contraseñas ya generadas.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { randomInt } from 'node:crypto';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const HERE = dirname(fileURLToPath(import.meta.url));
const KEY = join(HERE, 'serviceAccountKey.json');
const CSV = join(HERE, 'beta-credentials-private.csv');
const FOUNDER_REWARDS = ['skin_beta_founder', 'power_prisma_founder', 'badge_beta_20'];
const args = process.argv.slice(2);
const DRY = args.includes('--dry-run');
const PRIVATE_LIST = join(HERE, 'testers-private.json');
const LIST = resolve(args.find((a) => !a.startsWith('--')) || (existsSync(PRIVATE_LIST) ? PRIVATE_LIST : join(HERE, 'testers-20.json')));

// Contraseña temporal legible: KROMI-XXXX-XXXX (sin 0/O/1/I/L para dictarla sin confusiones)
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const block = () => Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join('');
const tempPassword = () => `KROMI-${block()}-${block()}`;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

// Lee el CSV de una corrida anterior → Map(email → fila) para no perder contraseñas ya entregadas
function readPrevCsv() {
  const rows = new Map();
  if (!existsSync(CSV)) return rows;
  for (const line of readFileSync(CSV, 'utf8').split(/\r?\n/).slice(1)) {
    const cells = [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"'));
    if (cells.length >= 4 && cells[0]) rows.set(cells[0], cells);
  }
  return rows;
}

function readList() {
  if (!existsSync(LIST)) { console.error(`✕ No existe ${LIST}`); process.exit(1); }
  let raw;
  try { raw = JSON.parse(readFileSync(LIST, 'utf8')); } catch (e) { console.error(`✕ ${LIST} no es JSON válido: ${e.message}`); process.exit(1); }
  const arr = Array.isArray(raw) ? raw : raw.testers;
  if (!Array.isArray(arr)) { console.error('✕ El JSON debe ser un arreglo de correos (o { "testers": [...] })'); process.exit(1); }
  const out = [], seen = new Set();
  for (const item of arr) {
    const email = String(typeof item === 'string' ? item : item?.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) { console.warn(`  ! Correo inválido, se omite: "${email}"`); continue; }
    if (email.endsWith('@example.com')) { console.warn(`  ! Correo de ejemplo, se omite: ${email} (pega los correos reales)`); continue; }
    if (seen.has(email)) continue;
    seen.add(email); out.push(email);
  }
  return out;
}

async function main() {
  const emails = readList();
  console.log(`\nKROMI · Alta de Beta Cerrada · ${emails.length} correo(s) · ${LIST.split(/[\\/]/).pop()}${DRY ? ' · SIMULACIÓN (--dry-run)' : ''}\n`);
  if (!emails.length) { console.log('Nada que hacer. Escribe los correos reales en scripts/testers-private.json.'); return; }
  if (emails.length > 20) console.warn(`  ! Hay ${emails.length} correos: la beta cerrada está pensada para 20.\n`);
  if (DRY) { for (const e of emails) console.log('  · ' + e); return; }
  if (!existsSync(KEY)) { console.error(`✕ Falta ${KEY}\n  Descárgala en Firebase Console › Configuración › Cuentas de servicio.`); process.exit(1); }

  initializeApp({ credential: cert(JSON.parse(readFileSync(KEY, 'utf8'))) });
  const auth = getAuth(), db = getFirestore();
  const prev = readPrevCsv();
  const rows = [];

  for (const email of emails) {
    let uid = '', pass = '', status = '';
    try {
      // 1) Cuenta de Firebase Auth
      try {
        const u = await auth.getUserByEmail(email);
        uid = u.uid; status = 'existing_account';
      } catch (e) {
        if (e.code !== 'auth/user-not-found') throw e;
        pass = tempPassword();
        const u = await auth.createUser({ email, password: pass, emailVerified: true, disabled: false });
        uid = u.uid; status = 'created';
      }
      // 2) Whitelist beta_testers/{correo}
      const ref = db.collection('beta_testers').doc(email);
      const snap = await ref.get();
      const cur = snap.exists ? snap.data() : null;
      if (cur && typeof cur.username === 'string' && cur.username.trim()) {
        await ref.set({ activo: true }, { merge: true });          // ya hizo su onboarding: no se toca nada más
        status += '+onboarded_kept';
      } else {
        await ref.set({
          activo: true, username: null, betaRewardsUnlocked: false,
          rewards: [...FOUNDER_REWARDS], rewardsClaimedInLaunch: false,
          ...(cur ? {} : { invitedAt: FieldValue.serverTimestamp() }),
        }, { merge: true });
        status += cur ? '+whitelist_updated' : '+whitelisted';
      }
      console.log(`  ✓ ${email.padEnd(34)} ${status}${pass ? '  ' + pass : ''}`);
    } catch (e) {
      status = 'error:' + (e.code || e.message);
      console.error(`  ✕ ${email.padEnd(34)} ${status}`);
    }
    if (!pass && prev.get(email)?.[1]) pass = prev.get(email)[1];     // contraseña entregada en una corrida anterior
    rows.push([email, pass, uid, status]);
    prev.delete(email);
  }

  const all = [...rows, ...prev.values()];                            // testers de corridas anteriores que no están en esta lista
  writeFileSync(CSV, ['email,temp_password,uid,status', ...all.map((r) => r.map(csvCell).join(','))].join('\n') + '\n', { mode: 0o600 });
  const made = rows.filter((r) => r[3].startsWith('created')).length;
  console.log(`\nListo: ${made} cuenta(s) nueva(s), ${rows.length - made} existente(s) o con error.`);
  console.log(`Credenciales → ${CSV}`);
  console.log('⚠  ARCHIVO PRIVADO: NO lo subas a Git ni lo compartas por canales públicos. Envía a cada tester solo su contraseña.');
  console.log('   (Las cuentas que ya existían conservan su contraseña: su celda temp_password queda vacía.)\n');
}

main().catch((e) => { console.error('✕', e); process.exit(1); });
