// Regalos de ARKADEN · lado del jugador: player_gifts/{uid}/pending/{giftId}. Las reglas solo dejan leer los propios
// y marcarlos como reclamados UNA vez; los crea el Panel Maestro (src/admin/adminService.js).
import { collection, doc, getDoc, getDocs, limit, query, serverTimestamp, updateDoc, where } from 'firebase/firestore/lite';
import { getDb, getFirebaseAuth } from './firebaseConfig.js';

const box = () => {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw Object.assign(new Error('sin sesión'), { code: 'kromi/no-session' });
  return collection(getDb(), 'player_gifts', user.uid, 'pending');
};
export async function listGifts() {
  const s = await getDocs(query(box(), where('claimed', '==', false), limit(10)));
  return s.docs.map((d) => ({ ...d.data(), id: d.id }));
}
export async function getGift(id) { const s = await getDoc(doc(box(), id)); return s.exists() ? { ...s.data(), id } : null; }
// Falla con permission-denied si ya estaba reclamado (otro equipo)
export async function claimGift(id, nonce) { await updateDoc(doc(box(), id), { claimed: true, claimedAt: serverTimestamp(), claimNonce: nonce }); }
