// Revisa (y si hace falta repara) la cuenta de UN tester de la Beta Cerrada. Solo ARKADEN Studio, en tu computadora.
// Usa la misma clave privada que el alta masiva: scripts/serviceAccountKey.json (ignorada por Git).
//
//   node scripts/tester-account.mjs correo@dominio.com            → solo diagnóstico (no cambia nada)
//   node scripts/tester-account.mjs correo@dominio.com --reset    → contraseña temporal NUEVA (KROMI-XXXX-XXXX),
//        correo marcado como verificado, cuenta habilitada, sesiones viejas cerradas y acceso activo en la whitelist.
//        Si la cuenta no existe en Firebase Auth, la crea igual que el alta masiva (npm run seed-beta).
//   Su @usuario, progreso y recompensas de Fundador NO se tocan (van ligados a su uid, que se conserva).
//
// La contraseña nueva se muestra en pantalla y se guarda en scripts/beta-credentials-private.csv (PRIVADO, no va a Git).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { randomInt } from 'node:crypto';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const HERE = dirname(fileURLToPath(import.meta.url));
const KEY = join(HERE, 'serviceAccountKey.json');
const CSV = join(HERE, 'beta-credentials-private.csv');
const FOUNDER_REWARDS = ['skin_beta_founder', 'power_prisma_founder', 'badge_beta_20'];
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const block = () => Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join('');
const tempPassword = () => `KROMI-${block()}-${block()}`;
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const yes = (b) => (b ? 'sí' : 'NO');
const when = (t) => (t ? new Date(t).toLocaleString('es-MX') : '—');

const args = process.argv.slice(2);
const RESET = args.includes('--reset');
const email = String(args.find((a) => !a.startsWith('--')) || '').trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Uso: node scripts/tester-account.mjs correo@dominio.com [--reset]');
  process.exit(1);
}
if (!existsSync(KEY)) { console.error(`✕ Falta ${KEY}\n  Descárgala en Firebase Console › Configuración › Cuentas de servicio.`); process.exit(1); }

function saveCsv(uid, pass, status) {
  const rows = new Map();
  if (existsSync(CSV)) {
    for (const line of readFileSync(CSV, 'utf8').split(/\r?\n/).slice(1)) {
      const cells = [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"'));
      if (cells.length >= 4 && cells[0]) rows.set(cells[0], cells);
    }
  }
  rows.set(email, [email, pass, uid, status]);
  writeFileSync(CSV, ['email,temp_password,uid,status', ...[...rows.values()].map((r) => r.map(csvCell).join(','))].join('\n') + '\n', { mode: 0o600 });
}

async function main() {
  initializeApp({ credential: cert(JSON.parse(readFileSync(KEY, 'utf8'))) });
  const auth = getAuth(), db = getFirestore();

  console.log(`\nKROMI · Cuenta de tester · ${email}${RESET ? ' · REPARAR (--reset)' : ' · solo diagnóstico'}\n`);
  let user = null;
  try { user = await auth.getUserByEmail(email); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; }

  // ---- Diagnóstico ----
  const problems = [];
  if (!user) {
    console.log('  Firebase Auth ........ NO EXISTE una cuenta con este correo');
    problems.push('No hay cuenta con este correo: por eso dice «Correo o contraseña incorrectos» y nunca llega el correo de recuperación. Revisa que el correo esté bien escrito.');
  } else {
    const prov = user.providerData.map((p) => p.providerId).join(', ') || '—';
    console.log(`  Firebase Auth ........ existe · uid ${user.uid}`);
    console.log(`  Correo verificado .... ${yes(user.emailVerified)}`);
    console.log(`  Habilitada ........... ${yes(!user.disabled)}`);
    console.log(`  Tipo de acceso ....... ${prov}`);
    console.log(`  Creada ............... ${when(user.metadata.creationTime)}`);
    console.log(`  Último inicio ........ ${when(user.metadata.lastSignInTime)}`);
    if (user.disabled) problems.push('La cuenta está DESHABILITADA en Firebase Auth.');
    if (!user.emailVerified) problems.push('El correo NO está verificado: aunque entre, las reglas le niegan el acceso a la Beta.');
    if (!user.providerData.some((p) => p.providerId === 'password')) problems.push('La cuenta no tiene contraseña (otro tipo de acceso).');
  }
  const tSnap = await db.collection('beta_testers').doc(email).get();
  const t = tSnap.exists ? tSnap.data() : null;
  if (!t) {
    console.log('  Whitelist ............ NO está en beta_testers');
    problems.push('No está en la whitelist (beta_testers): aunque entre, verá «acceso denegado».');
  } else {
    console.log(`  Whitelist ............ activo: ${yes(t.activo === true)} · @usuario: ${t.username || '— (aún sin elegir)'}`);
    if (t.activo !== true) problems.push('En la whitelist está como INACTIVO.');
    if (user && t.uid && t.uid !== user.uid) problems.push(`La whitelist apunta a otro uid (${t.uid}): la cuenta se recreó en algún momento.`);
  }
  if (user) {
    const u = await db.collection('users').doc(user.uid).get();
    console.log(`  Perfil (users) ....... ${u.exists ? 'sí · @' + (u.data().username || '?') : 'no'}`);
  }
  console.log('');
  if (problems.length) for (const p of problems) console.log('  ! ' + p);
  else if (user) console.log('  La cuenta está bien configurada: si no entra, la contraseña que usa NO es la vigente (p. ej. la cambió al vincular su correo).');

  if (!RESET) {
    console.log('\nPara darle una contraseña temporal nueva y dejar todo en orden:');
    console.log(`  node scripts/tester-account.mjs ${email} --reset\n`);
    return;
  }

  // ---- Reparación ----
  const pass = tempPassword();
  let status;
  if (user) {
    await auth.updateUser(user.uid, { password: pass, emailVerified: true, disabled: false });
    await auth.revokeRefreshTokens(user.uid);           // cierra sesiones viejas en otros dispositivos
    status = 'password_reset';
  } else {
    user = await auth.createUser({ email, password: pass, emailVerified: true, disabled: false });
    status = 'created';
  }
  const ref = db.collection('beta_testers').doc(email);
  if (t) await ref.set({ activo: true }, { merge: true });   // conserva su @usuario y recompensas
  else {
    await ref.set({ activo: true, username: null, betaRewardsUnlocked: false, rewards: [...FOUNDER_REWARDS],
      rewardsClaimedInLaunch: false, invitedAt: FieldValue.serverTimestamp() }, { merge: true });
    status += '+whitelisted';
  }
  saveCsv(user.uid, pass, status);
  console.log(`\n  ✓ Listo (${status}). Contraseña temporal nueva:  ${pass}`);
  console.log('    Envíasela SOLO a este tester por mensaje privado. Puede cambiarla en Ajustes › Cuenta › Cambiar contraseña.');
  console.log(`    Guardada en ${CSV} (PRIVADO: no lo subas a Git).\n`);
}

main().catch((e) => { console.error('✕', e.code || '', e.message); process.exit(1); });
