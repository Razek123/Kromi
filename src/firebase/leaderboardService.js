// Ranking semanal del Abismo (Kromi v1.0) · Firestore lite. Solo se carga bajo demanda (leaderboard.js).
//   abyss_weekly_leaderboard/{weekId}/entries/{uid}  →  { uid, username, wave, score, founder, challenger,
//     favoriteSkinId, equippedTitleId, pinnedBadges (≤ 3), level, banner, updatedAt }   (Perfil de Pintor en la fila)
// weekId = semana ISO «YYYY-Www» (se reinicia sola cada lunes: la semana nueva es otra colección).
// Cada jugador escribe solo su documento y solo si mejora su puntaje (lo vuelven a comprobar las reglas).
import { doc, getDoc, setDoc, collection, query, orderBy, limit, where, getDocs, getCount, serverTimestamp } from 'firebase/firestore/lite';
import { getFirebaseAuth, getDb } from './firebaseConfig.js';

const entries = (weekId) => collection(getDb(), 'abyss_weekly_leaderboard', weekId, 'entries');

export async function submitWeekly(weekId, e) {
  const user = getFirebaseAuth().currentUser;
  if (!user) return false;
  const ref = doc(entries(weekId), user.uid);
  const cur = await getDoc(ref);
  if (cur.exists() && (cur.data().score | 0) >= e.score) return false;   // solo sube si supera su récord semanal
  await setDoc(ref, {
    uid: user.uid, username: e.username, wave: e.wave, score: e.score, founder: !!e.founder, challenger: !!e.challenger,
    favoriteSkinId: String(e.favoriteSkinId || 'none').slice(0, 32), equippedTitleId: String(e.equippedTitleId || '').slice(0, 40),
    pinnedBadges: (e.pinnedBadges || []).filter((k) => typeof k === 'string').map((k) => k.slice(0, 16)).slice(0, 3),
    level: e.level | 0, banner: String(e.banner || 'mint').slice(0, 12), updatedAt: serverTimestamp(),
  });
  return true;
}

// → { top: [entradas], me: entrada | null, rank: posición (1…) | 0 }
export async function loadWeekly(weekId, n = 20) {
  const uid = getFirebaseAuth().currentUser?.uid || '';
  const snap = await getDocs(query(entries(weekId), orderBy('score', 'desc'), limit(n)));
  const top = snap.docs.map((d) => d.data());
  let me = top.find((x) => x.uid === uid) || null, rank = me ? top.indexOf(me) + 1 : 0;
  if (!me && uid) {
    const mine = await getDoc(doc(entries(weekId), uid));
    if (mine.exists()) {
      me = mine.data();
      rank = (await getCount(query(entries(weekId), where('score', '>', me.score | 0)))).data().count + 1;
    }
  }
  return { top, me, rank };
}
